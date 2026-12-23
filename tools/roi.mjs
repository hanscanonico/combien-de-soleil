// The sun on both sides of one wall of the King's kitchen garden, in Versailles, for the guide « Où mettre le potager ? ».
// node tools/roi.mjs measure   from IGN's laser heights, writes tools/roi.json (needs the network)
// node tools/roi.mjs page [--check]   writes these figures into the page
import fs from 'node:fs';
import { hours, fr, MONTHS } from '../public/charts.mjs';
const JSON_FILE = new URL('roi.json', import.meta.url), PAGE = new URL('../public/ou-mettre-le-potager.html', import.meta.url), [what, check] = process.argv.slice(2), median = l => [...l].sort((a, b) => a - b)[l.length >> 1];

if (what === 'measure') {
  const { loadPlace, pictures, at, flights } = await import('../public/data.mjs'), { sunTable } = await import('../public/skyline.mjs'), { mapOf } = await import('../public/sweep.mjs'), { pixels } = await import('./png.mjs'); pictures.pixels = async b => pixels(Buffer.from(await b.arrayBuffer())).data;
  const x = 635478, y = 6855706, FROM = [59.6, 15.4], TO = [120, -9.1], AWAY = 1, place = await loadPlace(x, y), n = place.near.n, map = mapOf(place, sunTable(place.lat, place.lon, 2026, 5), { sectors: 240 }); // the wall's two ends, in metres from the centre
  const cell = (u, v) => Math.round((150 - v) * 2) * n + Math.round((u + 150) * 2), above = (u, v) => place.near.z[cell(u, v)] - at(place.ground, x + u, y + v), long = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1]), a = [(TO[0] - FROM[0]) / long, (TO[1] - FROM[1]) / long], b = [-a[1], a[0]]; // along the wall; across it, to the north
  const high = [], sides = { nord: [], midi: [] };
  for (let s = 2; s < long - 2; s += .5) { let crest = 0, where = 0; for (let d = -4; d <= 4; d += .25) { const h = above(FROM[0] + a[0] * s + b[0] * d, FROM[1] + a[1] * s + b[1] * d); if (h > crest) { crest = h; where = d; } } if (crest < 1.6 || crest > 4.5) continue; high.push(crest); for (const [side, sign] of [['nord', 1], ['midi', -1]]) { const u = FROM[0] + a[0] * s + b[0] * (where + sign * AWAY), v = FROM[1] + a[1] * s + b[1] * (where + sign * AWAY); if (above(u, v) < .5) sides[side].push(cell(u, v)); } }
  const months = list => Array.from({ length: 12 }, (_, m) => Math.round(median(list.map(k => map[k * 12 + m])) * 60)), out = { long: Math.round(long), high: Math.round(median(high) * 10) / 10, faces: Math.round((Math.atan2(-b[0], -b[1]) * 180 / Math.PI + 360) % 360), away: AWAY, spots: { nord: sides.nord.length, midi: sides.midi.length }, flight: await flights(x, y), nord: months(sides.nord), midi: months(sides.midi) };
  fs.writeFileSync(JSON_FILE, JSON.stringify(out) + '\n'); console.log(out);
} else {
  const d = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')), before = fs.readFileSync(PAGE, 'utf8'), say = m => fr(m ? hours(m) : '0'), bar = (side, m) => `<span class="${side}" style="--h:${(d[side][m] / 600).toFixed(3)}"><em>${say(d[side][m])}</em></span>`;
  const rows = MONTHS.map((name, m) => `\n        <li><b><span class="lu-seul">${name}, côté sud puis côté nord</span><span aria-hidden="true">${name[0].toUpperCase()}</span></b>${bar('midi', m)}${bar('nord', m)}</li>`).join('') + '\n      ';
  const said = { haut: fr(`${d.high.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} m`), long: fr(`${d.long} m`) }, after = before.replace(/<!--roi-->[^]*<!--\/roi-->/, `<!--roi-->${rows}<!--/roi-->`).replace(/(<(?:span|b) data-roi="([^"]+)">)[^<]*(<\/)/g, (_, a, k, z) => { const [side, m] = k.split('.'); return a + (said[k] ?? say(d[side][m])) + z; });
  if (!check) fs.writeFileSync(PAGE, after); else if (after !== before) { console.error('ou-mettre-le-potager.html and tools/roi.json disagree: node tools/roi.mjs page'); process.exitCode = 1; }
}
