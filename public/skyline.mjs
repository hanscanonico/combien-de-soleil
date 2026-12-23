// The skyline seen from one spot, and the year of sun it leaves.

import { sunAt, instant, daysIn, monthOf } from './sun.mjs';
import { KIND } from './data.mjs';

const RAD = Math.PI / 180;
const CURVE = (1 - 0.13) / (2 * 6371000); // the ground falls away with distance; the air bends some of it back

/**
 * Looks from (x, y, z) toward every direction. For each of n directions (0 = true north, clockwise):
 * el: how high the obstacles rise, in degrees (0 when the view is open);
 * hard: the same without the vegetation; dist and kind: the obstacle that rises highest; at: where it stands.
 * place.near.z and place.bare may be another version of the heights (a project drawn on them).
 */
export function skyline(place, x, y, z, n = 1440, from = .7) {
  const el = new Float32Array(n), hard = new Float32Array(n), dist = new Float32Array(n), kind = new Uint8Array(n), hx = new Float32Array(n), hy = new Float32Array(n);
  const levels = [
    { g: place.near, all: place.near.z, bare: place.bare, kinds: place.kinds, d: .3 },
    { g: place.around, all: place.around.z, bare: place.bareAround, kinds: place.kindsAround, d: 1.4 },
    { g: place.hills, all: place.hills.z, bare: place.hills.z, kinds: null, d: 17 },
    { g: place.far, all: place.far.z, bare: place.far.z, kinds: null, d: 180 },
  ];
  for (let a = 0; a < n; a++) {
    const angle = (a * 360 / n - place.lean) * RAD, sx = Math.sin(angle), sy = Math.cos(angle);
    let top = 0, bareTop = 0, where = 0, what = 0, d = from;
    for (const { g, all, bare, kinds, d: stride } of levels) {
      const N = g.n, inv = 1 / g.step;
      let u = (x + sx * d - g.x0) * inv + .5, v = (g.y0 - y - sy * d) * inv + .5; // + .5: the integer part is then the nearest cell
      const du = sx * stride * inv, dv = -sy * stride * inv;
      while (u >= 0 && v >= 0 && u < N && v < N) {
        const k = (v | 0) * N + (u | 0), down = z + d * d * CURVE, h = all[k] - down;
        if (h > top * d) { top = h / d; where = d; what = kinds ? kinds[k] || KIND.building : KIND.relief; }
        const b = bare[k] - down;
        if (b > bareTop * d) bareTop = b / d;
        u += du; v += dv; d += stride;
      }
    }
    el[a] = Math.atan(top) / RAD; hard[a] = Math.atan(bareTop) / RAD; dist[a] = where;
    kind[a] = what === KIND.ground ? KIND.relief : what; hx[a] = x + sx * where; hy[a] = y + sy * where;
  }
  return { n, x, y, z, el, hard, dist, kind, hx, hy };
}

/** What stands between a spot and the sun at one instant. */
export const STATE = { night: 0, sun: 1, tree: 2, building: 3, relief: 4, wall: 5 };

/** Where the sun is, all year, every `every` minutes of French legal time: computed once for a place. */
export function sunTable(lat, lon, year, every = 5) {
  const days = daysIn(year), slots = 1440 / every, az = new Float32Array(days * slots), el = new Float32Array(days * slots);
  for (let d = 0; d < days; d++) for (let s = 0; s < slots; s++) { const p = sunAt(instant(year, d, (s + .5) * every), lat, lon); az[d * slots + s] = p.az; el[d * slots + s] = p.el; }
  return { year, days, slots, every, az, el, month: Uint8Array.from({ length: days }, (_, d) => monthOf(year, d)) };
}

/**
 * The year against a skyline. facing: for a window, the direction its wall looks to (true degrees), else null.
 * cells: one STATE for each day and slot; sun and tree: minutes per day, by month.
 */
export function yearOf(sky, table, facing = null) {
  const { days, slots, every, az, el, month } = table, cells = new Uint8Array(days * slots), sun = new Float64Array(12), tree = new Float64Array(12), lost = new Float64Array(6), length = new Float64Array(12);
  for (let k = 0; k < cells.length; k++) {
    const h = el[k];
    if (h <= 0) continue;
    const a = Math.round(az[k] * sky.n / 360) % sky.n, m = month[k / slots | 0];
    let state;
    if (facing !== null && Math.cos((az[k] - facing) * RAD) <= 0.02) state = STATE.wall;
    else if (h > sky.el[a]) state = STATE.sun;
    else if (h > sky.hard[a]) state = STATE.tree;
    else state = sky.kind[a] === KIND.relief ? STATE.relief : STATE.building;
    cells[k] = state; lost[state]++;
    if (state === STATE.sun) sun[m]++; else if (state === STATE.tree) tree[m]++;
  }
  for (let d = 0; d < days; d++) length[month[d]]++;
  for (let m = 0; m < 12; m++) { sun[m] *= every / length[m]; tree[m] *= every / length[m]; }
  const hours = s => lost[s] * every / 60;
  return { cells, sun, tree, year: { sun: hours(STATE.sun), tree: hours(STATE.tree), building: hours(STATE.building), relief: hours(STATE.relief), wall: hours(STATE.wall) } };
}
