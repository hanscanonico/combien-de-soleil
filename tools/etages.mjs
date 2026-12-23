// How much sun the walls of town centres get, floor by floor and month by month, measured on IGN's laser survey: the figures of the page /quel-etage.
//   node tools/etages.mjs measure 0 10    the first ten of the twenty largest towns (20 1: the place measured beside them): about six seconds a square (raw figures in work/etages/)
//   node tools/etages.mjs gather          public/etages.json, what the page shows
//   node tools/etages.mjs page [--check]  writes the figures into public/quel-etage.html: the block's rows, and every <span data-mesure="sud.0.sans.11">
// In each town, eight squares of 300 m are drawn at random within 750 m of the town hall. A wall counts when it is at least 6 m long, belongs to a building of the
// BD TOPO at least 7 m high there, and has open ground before it. It is measured at its middle, 1.6 m above the ground and then every three metres up to the roof.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pixels } from './png.mjs';
import { loadPlace, pictures, buildings } from '../public/data.mjs';
import { skyline, sunTable, yearOf, STATE } from '../public/skyline.mjs';
import { sunOf, minutesOn } from '../public/spots.mjs';
import { toLambert } from '../public/sun.mjs';
import { dayOn, hours, fr, rampAt } from '../public/charts.mjs';

pictures.pixels = async b => pixels(Buffer.from(await b.arrayBuffer())).data;
const YEAR = 2026, MARCH = dayOn(YEAR, 3, 21), FLOORS = [1.6, 4.6, 7.6, 10.6, 13.6, 16.6], SQUARES = 8, WITHIN = 750, work = new URL('../work/etages/', import.meta.url).pathname; fs.mkdirSync(work, { recursive: true });
const [what, from = 0, many = 20] = process.argv.slice(2);

/** The twenty largest communes of mainland France, with their town halls (geo.api.gouv.fr). */
async function towns() {
  const file = path.join(work, 'communes.json'); if (!fs.existsSync(file)) { const all = await (await fetch('https://geo.api.gouv.fr/communes?fields=nom,code,population,mairie')).json(); fs.writeFileSync(file, JSON.stringify(all.filter(c => c.population && !/^9[78]/.test(c.code)).sort((a, b) => b.population - a.population).slice(0, 20))); }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
/** Measured the same way and shown beside the towns, but not counted with them: Montpellier's town hall moved to a new district in 2011, so its old centre is measured apart, around the place de la Canourgue. */
const BESIDE = [{ nom: 'Montpellier, vieux centre', code: '34172x', population: null, mairie: { coordinates: [3.8743, 43.6127] } }];
/** Always the same squares for the same town. */
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cell = (x, y) => Math.round((150 - y) * 2) * 600 + Math.round((x + 150) * 2);
/** Minutes a day in December with the sun less than 65 degrees from facing the wall: it then comes into the room instead of grazing the wall. */
const entering = (cells, t, face) => { let n = 0, days = 0; for (let k = 0; k < cells.length; k++) { if (t.month[k / t.slots | 0] !== 11) continue; if (k % t.slots === 0) days++; if (cells[k] === STATE.sun && Math.cos((t.az[k] - face) * Math.PI / 180) > .4226) n++; } return Math.round(n * t.every / days); };

/** IGN sometimes loses an answer: a square is asked for again before giving up. */
async function patiently(ask) { for (let turn = 0; ; turn++) try { return await ask(); } catch (e) { if (turn === 5) throw e; console.log('  again:', e.message); await new Promise(done => setTimeout(done, 4000 * (turn + 1))); } }

async function measure(town) {
  if (fs.existsSync(path.join(work, town.code + '.json.gz'))) return;
  const [cx, cy] = toLambert(...town.mairie.coordinates), r = random(+town.code.replace(/\D/g, '7')), at = [], rows = []; let tries = 0, bare = 0;
  while (at.length < SQUARES && tries++ < 4000) { const a = r() * 2 * Math.PI, d = WITHIN * Math.sqrt(r()), x = Math.round(cx + d * Math.cos(a)), y = Math.round(cy + d * Math.sin(a)); if (at.every(p => Math.hypot(p[0] - x, p[1] - y) > 260)) at.push([x, y]); }
  for (const [n, [X, Y]] of at.entries()) {
    const t = Date.now(), kept = path.join(work, `${town.code}-${n}.json`); if (fs.existsSync(kept)) { const had = JSON.parse(fs.readFileSync(kept, 'utf8')); had ? rows.push(...had) : bare++; continue; }
    const place = await patiently(async () => { const p = await loadPlace(X, Y).catch(e => { if (e.status === 404) return null; throw e; }); if (p) p.buildings = await buildings(X, Y); if (p && !p.buildings) throw Error('no walls'); return p; });
    if (!place || place.coarse) { bare++; fs.writeFileSync(kept, 'null'); console.log(town.nom.padEnd(14), n, X, Y, 'no heights here'); continue; } const before = rows.length; // sea, harbour
    const table = sunTable(place.lat, place.lon, YEAR), ground = (x, y) => place.ground.z[Math.round((600 - y) / 4) * 300 + Math.round((x + 600) / 4)]; let walls = 0;
    for (const b of place.buildings) for (const ring of b.rings) for (let i = 0; i + 1 < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[i + 1], len = Math.hypot(bx - ax, by - ay), mx = (ax + bx) / 2 - X, my = (ay + by) / 2 - Y; if (len < 6 || Math.hypot(mx, my) > 120) continue;
      let nx = (by - ay) / len, ny = -(bx - ax) / len; const foot = ground(mx, my), high = s => place.near.z[cell(mx + nx * s, my + ny * s)] - foot; if (high(2.5) > 3) { nx = -nx; ny = -ny; } if (high(2.5) > 2.5 || high(1.5) > 2.5) continue; const roof = high(-2); if (roof < 7) continue;
      const face = (Math.atan2(nx, ny) * 180 / Math.PI + place.lean + 360) % 360; if (Math.abs(face - 180) > 135) continue; walls++; // the walls that look north are left out
      for (const [floor, up] of FLOORS.entries()) { if (up > roof - 1.2) break; const year = yearOf(skyline(place, X + mx + nx * .9, Y + my + ny * .9, foot + up, 720, 1.1), table, face); rows.push([n, Math.round(mx * 2), Math.round(my * 2), Math.round(face), Math.round(roof), floor, minutesOn(year.cells, MARCH, 'hiver', 2), entering(year.cells, table, face), ...[...sunOf(year, 'hiver')].map(Math.round)]); }
    }
    fs.writeFileSync(kept, JSON.stringify(rows.slice(before)));
    console.log(town.nom.padEnd(14), n, X, Y, walls, 'walls', ((Date.now() - t) / 1000).toFixed(1) + ' s');
  }
  fs.writeFileSync(path.join(work, town.code + '.json.gz'), zlib.gzipSync(JSON.stringify({ nom: town.nom, code: town.code, population: town.population, lat: town.mairie.coordinates[1], at, bare, rows })));
}

function gather(list) {
  const once = rows => [...new Map(rows.map(r => [r.slice(0, 6).join(), r])).values()]; // a wall drawn twice counts once
  const read = t => ({ lon: t.mairie.coordinates[0], ...JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(work, t.code + '.json.gz')))) }), all = list.map(read).map(t => ({ ...t, rows: once(t.rows) })), five = v => Math.round(v / 5) * 5, LEAST = 25;
  /** For each floor: how many walls, and for each month twenty values, one for each twentieth of the walls, from the darkest to the brightest. */
  const table = rows => FLOORS.map((_, f) => { const on = rows.filter(r => r[5] === f); if (on.length < LEAST) return null; return { n: on.length, mois: Array.from({ length: 12 }, (_, m) => { const v = on.map(r => r[8 + m]).sort((a, b) => a - b); return Array.from({ length: 20 }, (_, q) => five(v[Math.floor((q + .5) / 20 * v.length)])); }), sans: Array.from({ length: 12 }, (_, m) => Math.round(100 * on.filter(r => r[8 + m] < 3).length / on.length)), mars21: [90, 180, 240].map(least => Math.round(100 * on.filter(r => r[6] >= least).length / on.length)), entre: Math.round(100 * on.filter(r => r[7] < 3).length / on.length) }; });
  /** How far chance alone could move the share without sun in December: the squares are drawn again 600 times, and eight draws in ten fall between the two figures. */
  const doubt = (rows, floor) => {
    const squares = [...Map.groupBy(rows.filter(r => r[5] === floor), r => r[0]).values()].map(g => [g.filter(r => r[8 + 11] < 3).length, g.length]); if (squares.reduce((a, g) => a + g[1], 0) < LEAST) return null; const r = random(7), draws = Array.from({ length: 600 }, () => { let dark = 0, all = 0; for (let i = 0; i < squares.length; i++) { const g = squares[r() * squares.length | 0]; dark += g[0]; all += g[1]; } return 100 * dark / all; }).sort((a, b) => a - b); return [draws[60], draws[540]].map(Math.round);
  };
  const side = (rows, a, b) => rows.filter(r => r[3] >= a && r[3] < b), walls = rows => new Set(rows.map(r => r.slice(0, 4).join())).size, whole = all.flatMap((t, i) => t.rows.map(r => [i * 100 + r[0], ...r.slice(1)]));
  const out = { faites: new Date().toISOString().slice(0, 10), moins: LEAST, carres: all.reduce((a, t) => a + new Set(t.rows.map(r => r[0])).size, 0), doute: FLOORS.map((_, f) => doubt(side(whole, 135, 225), f)), sud: table(side(whole, 135, 225)), est: table(side(whole, 45, 135)), ouest: table(side(whole, 225, 315)), murs: { sud: walls(side(whole, 135, 225)), est: walls(side(whole, 45, 135)), ouest: walls(side(whole, 225, 315)) }, villes: [...all, ...BESIDE.map(read).map(t => ({ ...t, rows: once(t.rows), beside: true }))].map(t => ({ ...(t.beside ? { apart: true } : {}), nom: t.nom, lat: +t.lat.toFixed(2), lon: +t.lon.toFixed(2), murs: walls(side(t.rows, 135, 225)), doute: FLOORS.map((_, f) => doubt(side(t.rows, 135, 225), f)), sud: table(side(t.rows, 135, 225)) })) };
  fs.writeFileSync(new URL('../public/etages.json', import.meta.url), JSON.stringify(out)); return out;
}

/** The page with the figures in it: what is read before the script has run, and by search engines. */
function page(check) {
  const file = new URL('../public/quel-etage.html', import.meta.url), before = fs.readFileSync(file, 'utf8'), data = JSON.parse(fs.readFileSync(new URL('../public/etages.json', import.meta.url), 'utf8')), names = ['Rez-de-chaussée', '1er étage', '2e étage', '3e étage', '4e étage', '5e étage'], short = ['RdC', '1er', '2e', '3e', '4e', '5e'];
  const ink = m => `rgb(${rampAt(Math.min(1, m / 480) * 12).map(Math.round).join(' ')})`, value = at => { const keys = at.split('.'), v = keys.reduce((o, k) => Array.isArray(o) && isNaN(k) ? o.find(t => t.nom === k) : o[k], data); return keys.includes('mois') ? hours(v) : /sans|mars21|entre|doute/.test(at) ? `${v} %` : keys.at(-1) === 'environ' ? v : v.toLocaleString('fr-FR').replace(/\s/g, ' '); };
  const rows = [5, 4, 3, 2, 1, 0].map(f => { const r = data.sud[f]; return `<div role="row" data-etage="${f}"><b role="rowheader" data-court="${short[f]}"><span>${names[f]}</span></b><span role="cell" class="part">${r.sans[11]} %</span><div role="cell" class="fenetres" aria-label="${hours(r.mois[11][10])}">${r.mois[11].map(m => `<i style="background:${ink(m)}"></i>`).join('')}</div></div>`; }).join('\n        ');
  const after = before.replace(/<!--etages-->[\s\S]*?<!--\/etages-->/, () => fr(`<!--etages-->\n        ${rows}\n        <!--/etages-->`)).replace(/(<span data-mesure="([^"]+)">)[^<]*(<\/span>)/g, (_, a, at, z) => a + fr(value(at)) + z);
  if (!check) fs.writeFileSync(file, after); else if (after !== before) { console.error('the page and its figures disagree: node tools/etages.mjs page'); process.exit(1); }
}

if (what === 'page') { page(process.argv.includes('--check')); process.exit(); }
const list = await towns();
if (what === 'measure') for (const t of [...list, ...BESIDE].slice(+from, +from + +many)) await measure(t);
if (what === 'gather') { const o = gather(list); console.log(o.carres, 'squares', o.murs); for (const s of ['sud', 'est', 'ouest']) o[s].forEach((f, i) => f && console.log(s, i, 'n', f.n, 'without sun in December', f.sans[11] + '%', 'none coming in', f.entre + '%', 'medians Dec/Mar/Jun', [11, 2, 5].map(m => f.mois[m][10]).join('/'), '21 March >=1h30, 3h, 4h', f.mars21.join('/'), s === 'sud' ? 'by chance ' + o.doute[i].join('-') : '')); for (const t of o.villes) console.log(t.nom.padEnd(14), t.murs, 'walls | December without sun, ground to fifth:', t.sud.map((f, i) => f ? `${f.sans[11]} [${t.doute[i].join('-')}] ` : '-').join(' ')); }
