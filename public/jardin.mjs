// The calculation of the two guides that have an imaginary garden: how many hours of sun the ground gets around a few solids. Flat ground, clear sky, the middle of each month.
// Metres, x towards the east, y towards the north. A solid is a box standing on the ground, { x0, x1, y0, y1, high }, with a `ridge` that many metres above its walls when it is a house, or a ball in the air, { x, y, z, r }: the crown of a tree.
import { sunAt, instant } from './sun.mjs';
import { dayOn } from './charts.mjs';

export const HOUSE = { x0: -6.5, x1: 6.5, y0: 2.6, y1: 10.6, high: 5.6 }, KNEE = .6, EVERY = 10; // you sit about that high; the sun is looked at every ten minutes
export const TOWNS = { Lille: [50.63, 3.07], Paris: [48.86, 2.35], Strasbourg: [48.57, 7.75], Nantes: [47.22, -1.55], Lyon: [45.77, 4.84], Bordeaux: [44.84, -.58], Toulouse: [43.6, 1.44], Marseille: [43.3, 5.37] }, YEAR = 2026; // always the same year: the text of the page quotes these figures
const D = Math.PI / 180;

/** Where the sun stands during the day in the middle of each month: twelve lists of { x, y, up }, a unit step towards it and how much it climbs per metre. */
export function skies(year, lat, lon) {
  return Array.from({ length: 12 }, (_, m) => { const day = dayOn(year, m + 1, 15), out = []; for (let t = EVERY / 2; t < 1440; t += EVERY) { const { az, el } = sunAt(instant(year, day, t), lat, lon); if (el > .5) out.push({ x: Math.sin(az * D), y: Math.cos(az * D), up: Math.tan(el * D) }); } return out; });
}
/** Does a solid stand between a point and the sun? */
export function hides(b, px, py, pz, s) {
  if (b.r) { const x = b.x - px, y = b.y - py, z = b.z - pz, t = (x * s.x + y * s.y + z * s.up) / (1 + s.up * s.up); return t > 0 && x * x + y * y + z * z - t * t * (1 + s.up * s.up) < b.r * b.r; }
  let from = 0, to = Infinity; for (const [p, d, lo, hi] of [[px, s.x, b.x0, b.x1], [py, s.y, b.y0, b.y1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; } const a = (lo - p) / d, c = (hi - p) / d; from = Math.max(from, Math.min(a, c)); to = Math.min(to, Math.max(a, c)); }
  if (to <= from) return false; if (!b.ridge) return pz + from * s.up < b.high; // the ray climbs: it is at its lowest where it comes in
  const long = alongX(b), mid = long ? (b.y0 + b.y1) / 2 : (b.x0 + b.x1) / 2, half = long ? (b.y1 - b.y0) / 2 : (b.x1 - b.x0) / 2, p = long ? py : px, d = long ? s.y : s.x, over = t => pz + t * s.up - b.high - b.ridge * (1 - Math.abs(p + t * d - mid) / half), top = (mid - p) / d;
  return over(from) < 0 || (top > from && top < to && over(top) < 0); // under a roof, or where the ray passes the ridge
}
/** A roof has its ridge along the longer side of the house. */
const alongX = b => b.x1 - b.x0 >= b.y1 - b.y0;
/** Minutes of sun at a point on such a day. */
export const minutes = (sky, boxes, px, py, pz = KNEE) => sky.reduce((n, s) => n + (boxes.some(b => hides(b, px, py, pz, s)) ? 0 : EVERY), 0);

/** The box of a building `wide` by `deep`, its centre at (x, y). */
export const box = ({ x, y, wide, deep, high }) => ({ x0: x - wide / 2, x1: x + wide / 2, y0: y - deep / 2, y1: y + deep / 2, high });
/** From the terrace to the nearest point of a building. */
export const gap = b => { const q = box(b); return Math.hypot(Math.max(q.x0, -q.x1, 0), Math.max(q.y0, -q.y1, 0)); };
/** The building set on one side of the terrace, `away` metres from it: 0° is due south, 90° west, -90° east. */
export function place(b, side, away) { let lo = 0, hi = 90; const at = t => ({ ...b, x: -Math.sin(side * D) * t, y: -Math.cos(side * D) * t }); for (let i = 0; i < 30; i++) { const t = (lo + hi) / 2; if (gap(at(t)) < away) lo = t; else hi = t; } return at(hi); }

/** The outline of a solid's shadow on the plane at `level`: pushed away from the sun, wrapped together. */
function shadow(b, s, level) {
  if (b.r) { const far = (b.z - level) / s.up, r = b.r * 1.0057, wide = r * Math.sqrt(1 + 1 / (s.up * s.up)); return Array.from({ length: 24 }, (_, i) => /* 24 corners, a little further out: the area of the true ellipse */ { const a = i * Math.PI / 12, u = Math.cos(a) * wide, v = Math.sin(a) * r; return [b.x - s.x * far + s.x * u - s.y * v, b.y - s.y * far + s.y * u + s.x * v]; }); }
  const points = [], thrown = (x, y, z) => { const far = Math.max(0, z - level) / s.up; points.push([x - s.x * far, y - s.y * far]); }; for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) { points.push([x, y]); thrown(x, y, b.high); }
  if (b.ridge) for (const end of [0, 1]) alongX(b) ? thrown(end ? b.x1 : b.x0, (b.y0 + b.y1) / 2, b.high + b.ridge) : thrown((b.x0 + b.x1) / 2, end ? b.y1 : b.y0, b.high + b.ridge);
  points.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const half = list => { const out = []; for (const p of list) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0]) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
  return [...half(points), ...half(points.reverse())];
}
/** What a day leaves on the ground: minutes of sun kept, and lost to `theirs`, on n × n cells around the origin, row 0 in the north. Same answer as asking `minutes` for each cell, but quick enough to follow a finger. */
export function ground(sky, mine, theirs, n, cell, level = KNEE) {
  const kept = new Uint16Array(n * n).fill(sky.length * EVERY), lost = new Uint16Array(n * n), dark = new Int16Array(n * n).fill(-1), edge = n * cell / 2;
  const cover = (outline, each) => { let lo = Infinity, hi = -Infinity; for (const p of outline) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let j = Math.max(0, Math.ceil((edge - hi) / cell - .5)); j < n && edge - (j + .5) * cell >= lo; j++) { const y = edge - (j + .5) * cell; let a = Infinity, b = -Infinity; for (let i = 0; i < outline.length; i++) { const p = outline[i], q = outline[(i + 1) % outline.length]; if (p[1] > y === q[1] > y) continue; const x = p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); a = Math.min(a, x); b = Math.max(b, x); } for (let i = Math.max(0, Math.ceil((a + edge) / cell - .5)); i < n && (i + .5) * cell - edge <= b; i++) each(j * n + i); } };
  sky.forEach((s, k) => { const take = into => c => { if (dark[c] === k) return; dark[c] = k; kept[c] -= EVERY; if (into) into[c] += EVERY; }; for (const b of mine) cover(shadow(b, s, level), take()); for (const b of theirs) cover(shadow(b, s, level), take(lost)); });
  return { kept, lost };
}

// ——— the garden of the kitchen-garden guide: 20 m by 16, a house on one side, a hedge on the others, a tree ———

export const PLOT = { x: 10, y: 8 }, LOW = .3, ROOF = 2.6; // half its sides; the height where the hours are counted, that of young plants; the roof above the walls
const SIDES = { sud: { x0: -6, x1: 6, y0: 8, y1: 16 }, nord: { x0: -6, x1: 6, y0: -16, y1: -8 }, ouest: { x0: 10, x1: 18, y0: -6, y1: 6 }, est: { x0: -18, x1: -10, y0: -6, y1: 6 } }; // by the side of the house where the garden lies
export const FIRST = { side: 'nord', hedge: 1.8, tree: { x: 6, y: 1.5 }, bed: { x: -3, y: -5.5 } }, MAP = { n: 44, cell: .5 }; // the garden as the page opens on it, whose figures its text quotes
/** The house, and the pieces of hedge that close the garden. */
export function plot(side, high) {
  const house = { ...SIDES[side], high: 5.2 }, { x, y } = PLOT, e = .8, runs = [['sud', { x0: -x - e, x1: x + e, y0: y, y1: y + e }], ['nord', { x0: -x - e, x1: x + e, y0: -y - e, y1: -y }], ['ouest', { x0: x, x1: x + e, y0: -y - e, y1: y + e }], ['est', { x0: -x - e, x1: -x, y0: -y - e, y1: y + e }]];
  const hedges = !high ? [] : runs.flatMap(([s, b]) => s !== side ? [b] : s === 'sud' || s === 'nord' ? [{ ...b, x1: house.x0 }, { ...b, x0: house.x1 }] : [{ ...b, y1: house.y0 }, { ...b, y0: house.y1 }]).map(b => ({ ...b, high })); return { house, hedges };
}
export const crown = ({ x, y }) => ({ x, y, z: 4.4, r: 2.4 });
/** Minutes of sun on the plot, on such a day. */
export const plotMap = (sky, { house, hedges }, tree) => ground(sky, [{ ...house, ridge: ROOF }, ...hedges, crown(tree)], [], MAP.n, MAP.cell, LOW).kept;
export const BED = { wide: 4, deep: 2.5 };
/** The mean over a bed, its centre at (x, y), of a map of the plot. */
export function bedOf(kept, { x, y }) { const { n, cell } = MAP, { wide, deep } = BED; let sum = 0, many = 0; const half = n * cell / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.abs((i + .5) * cell - half - x) <= wide / 2 && Math.abs(half - (j + .5) * cell - y) <= deep / 2) { sum += kept[j * n + i]; many++; } return sum / many; }
