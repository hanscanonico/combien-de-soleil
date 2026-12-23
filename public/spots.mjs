// From a touch on the model to a spot whose year can be calculated, and from that year to words.
import { KIND, at } from './data.mjs';
import { STATE } from './skyline.mjs';
import { side } from './charts.mjs';

const RAD = Math.PI / 180, SPAN = 300;
export const LEAVES = { // which part of the trees' shade is let through, month by month
  toujours: new Array(12).fill(0), hiver: [1, 1, 1, .5, 0, 0, 0, 0, 0, 0, .5, 1], sans: new Array(12).fill(1),
};
const cell = (place, x, y) => { const n = place.near.n, i = Math.max(0, Math.min(n - 1, Math.round((x + SPAN / 2) / place.near.step))), j = Math.max(0, Math.min(n - 1, Math.round((SPAN / 2 - y) / place.near.step))); return j * n + i; };

/** Which way a wall faces: the free side of it within four metres. Unit vector on the grid. */
function outward(place, z, x, y, level) {
  let sx = 0, sy = 0; for (let q = -8; q <= 8; q++) for (let p = -8; p <= 8; p++) { const far = p * p + q * q; if (!far || far > 64) continue; const free = z[cell(place, x + p / 2, y + q / 2)] < level - .4 ? 1 : -1, w = free / (6 + far); sx += p * w; sy += q * w; }
  const l = Math.hypot(sx, sy); return l > .05 ? [sx / l, sy / l] : null;
}
/** The nearest drawn wall (IGN's outlines) that looks the same way within 25° corrects the staircase of the half-metre cells. */
function straighten(place, x, y, n) {
  let best = 3.2, out = n;
  for (const b of place.buildings ?? []) for (const ring of b.rings) for (let i = 1; i < ring.length; i++) {
    const ax = ring[i - 1][0] - place.x, ay = ring[i - 1][1] - place.y, dx = ring[i][0] - ring[i - 1][0], dy = ring[i][1] - ring[i - 1][1], l = Math.hypot(dx, dy); if (l < 1.5) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (l * l))), far = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (far > best) continue;
    let nx = dy / l, ny = -dx / l; if (nx * n[0] + ny * n[1] < 0) { nx = -nx; ny = -ny; } if (nx * n[0] + ny * n[1] > Math.cos(25 * RAD)) { best = far; out = [nx, ny]; }
  }
  return out;
}

/** A window just in front of its wall, by its level or by its height above the foot of the wall. */
export function windowAt(place, x, y, facing, level, above = null) {
  const a = (facing - place.lean) * RAD, foot = Math.min(place.bare[cell(place, x + Math.sin(a), y + Math.cos(a))], place.bare[cell(place, x, y)]), up = above ?? Math.max(.8, level - foot);
  return { sort: 'fenetre', x, y, z: foot + up, up, foot, facing, from: 1.1 };
}

/** hit: { x, y, z, wall } from the model, metres from the centre, z above its base. */
export function spotAt(place, hit, base) {
  const k = cell(place, hit.x, hit.y), kind = place.kinds[k], ground = at(place.ground, place.x + hit.x, place.y + hit.y), surface = place.near.z[k], level = base + hit.z;
  if (hit.wall && kind !== KIND.tree && level > ground + .3) {
    const solid = place.bare, n = outward(place, solid, hit.x, hit.y, level);
    if (n) {
      const [nx, ny] = straighten(place, hit.x, hit.y, n); let x = hit.x, y = hit.y; for (let i = 0; i < 14 && solid[cell(place, x, y)] > level - .3; i++) { x += nx * .25; y += ny * .25; }
      return windowAt(place, x + nx * .7, y + ny * .7, (Math.atan2(nx, ny) / RAD + place.lean + 360) % 360, level);
    }
  }
  if (kind === KIND.tree && surface - ground > 1.5) return { sort: 'arbre', x: hit.x, y: hit.y, z: ground + .3, up: .3, foot: ground, facing: null, from: .7 };
  const high = surface - ground > 2 && kind !== KIND.water; return { sort: high ? 'toit' : kind === KIND.water ? 'eau' : 'sol', x: hit.x, y: hit.y, z: surface + .3, up: .3, foot: surface, facing: null, from: .7 };
}
export const FLOOR = up => up < 2.6 ? 'au rez-de-chaussée' : up < 5.4 ? 'au 1er étage' : `au ${Math.round((up - 1.2) / 2.8)}e étage`;
const NAMES = { fenetre: 'Fenêtre', arbre: 'Sous l’arbre', toit: 'Toit', eau: 'Au bord de l’eau', sol: 'Jardin' };
export function nameOf(spot, others) { const first = NAMES[spot.sort], taken = new Set(others.map(o => o.name)); if (!taken.has(first)) return first; for (let i = 2; ; i++) if (!taken.has(`${first} ${i}`)) return `${first} ${i}`; }

/** Minutes of sun a day, month by month, with the trees counted as one likes. */
export const sunOf = (year, leaves) => Float64Array.from(year.sun, (v, m) => v + year.tree[m] * LEAVES[leaves][m]);
const LENGTH = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Hours of sun in the year. */
export const total = months => months.reduce((a, v, m) => a + v * LENGTH[m], 0) / 60;
/** The mean from April to September, the season of the garden, in minutes a day. */
export const season = months => { let a = 0, d = 0; for (let m = 3; m < 9; m++) { a += months[m] * LENGTH[m]; d += LENGTH[m]; } return a / d; };
/** The gardeners' words, by the Royal Horticultural Society's marks: hours of direct sun at midsummer. */
export const light = months => { const h = months[5] / 60; return h >= 6 ? 'Plein soleil' : h >= 3 ? 'Mi-ombre' : 'Ombre'; };
/** Minutes of sun on one day, the trees counted as for the rest. */
export function minutesOn(cells, day, leaves, month) { let sun = 0, tree = 0; for (let k = day * 288; k < (day + 1) * 288; k++) { if (cells[k] === STATE.sun) sun += 5; else if (cells[k] === STATE.tree) tree += 5; } return sun + tree * LEAVES[leaves][month]; }

/** What stands in the way, the greediest first: neighbouring directions whose obstacles touch make one obstacle. */
export function obstacles(sky, table, cells, place) {
  const lost = new Float32Array(sky.n), month = new Map();
  for (let k = 0; k < cells.length; k++) { const s = cells[k]; if (s !== STATE.tree && s !== STATE.building && s !== STATE.relief) continue; const a = Math.round(table.az[k] * sky.n / 360) % sky.n; lost[a] += table.every / 60; const key = a * 12 + table.month[k / table.slots | 0]; month.set(key, (month.get(key) ?? 0) + table.every / 60); }
  const groups = []; let g = null;
  for (let a = 0; a < sky.n; a++) {
    if (!sky.kind[a] || sky.el[a] < .5) { g = null; continue; }
    const near = g && g.kind === sky.kind[a] && (sky.kind[a] === KIND.relief ? true : Math.hypot(sky.hx[a] - g.lx, sky.hy[a] - g.ly) < 3 + sky.dist[a] * .06);
    if (!near) groups.push(g = { kind: sky.kind[a], from: a, hours: 0, sum: 0, close: Infinity, months: new Float64Array(12), px: 0, py: 0 });
    g.lx = sky.hx[a]; g.ly = sky.hy[a]; g.to = a; g.hours += lost[a]; g.sum += lost[a] * a; for (let m = 0; m < 12; m++) g.months[m] += month.get(a * 12 + m) ?? 0; if (sky.dist[a] < g.close) g.close = sky.dist[a]; g.px += sky.hx[a] * lost[a]; g.py += sky.hy[a] * lost[a];
  }
  return groups.filter(o => o.hours >= 12).sort((a, b) => b.hours - a.hours).slice(0, 5).map(o => {
    const az = o.sum / o.hours * 360 / sky.n, most = Math.max(...o.months), when = o.months.map((v, m) => v > most * .45 ? m : -1).filter(m => m >= 0);
    return { kind: o.kind, hours: o.hours, az, side: side(az), far: o.close, when, x: o.px / o.hours - place.x, y: o.py / o.hours - place.y };
  });
}
const SHORT = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « de novembre à février » */
export function monthsText(list) {
  if (!list.length) return ''; if (list.length >= 11) return 'toute l’année'; const has = new Set(list), start = list.find(m => !has.has((m + 11) % 12)); let end = start; while (has.has((end + 1) % 12)) end = (end + 1) % 12;
  const run = (end - start + 12) % 12 + 1; if (run < list.length) { const second = list.find(m => !has.has((m + 11) % 12) && m !== start); let e2 = second; while (has.has((e2 + 1) % 12)) e2 = (e2 + 1) % 12; return `surtout en ${SHORT[start]} et en ${SHORT[second]}`; }
  return run === 1 ? `en ${SHORT[start]}` : run === 2 ? `en ${SHORT[start]} et ${SHORT[end]}` : `${/^[aeiouéèo]/.test(SHORT[start]) ? 'd’' : 'de '}${SHORT[start]} à ${SHORT[end]}`;
}
export const WHAT = { [KIND.tree]: 'Arbres', [KIND.building]: 'Bâtiment', [KIND.relief]: 'Relief', [KIND.water]: 'Bâtiment' };
