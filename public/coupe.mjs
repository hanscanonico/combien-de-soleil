// A street cut across: your building looks south at the one opposite. In a straight street without gaps, the winter sun comes over that roof at noon or not at all:
// seen across the street, it is at its highest then. So the noon of each day says which floors have sun. Metres, y upwards.
import { sunAt, instant, dayOf } from './sun.mjs';
import { clip } from './guide.mjs';

export const FLOORS = 7, STOREY = 3, FACE = 7, BACK = .8, WIDE = 45, HIGH = 28, SOIL = 1.1; // storeys of your building, their height, where its street wall and the back of its rooms stand, the picture
const SILL = .95, LINTEL = 2.45, EYE = 1.7, D = Math.PI / 180;

/** The height of the sun at its highest, for each day of the year. */
export const noons = (year, lat, lon) => Array.from({ length: 365 }, (_, day) => sunAt(instant(year, day, dayOf(year, day, lat, lon).top), lat, lon).el);
/** How steeply one must look up from a floor's window to see over the roof opposite. */
export const steep = (floor, wide, high) => Math.atan2(high - (floor * STOREY + EYE), wide) / D;
/** The days without sun at a floor: null when there are none, 'toujours' when it never comes, or the first and the last. */
export function dark(floor, wide, high, sky) {
  const need = steep(floor, wide, high), sunny = sky.findIndex(h => h >= need); if (sunny < 0) return 'toujours'; if (sky.every(h => h >= need)) return null;
  let from = null, to; for (let d = sunny; d < sunny + 365; d++) if (sky[d % 365] < need) { from ??= d; to = d; } return { from: from % 365, to: to % 365, days: to - from + 1 }; // counted from a day that has sun, the dark days follow each other
}

const path = points => points.length ? 'M' + points.map(([x, y]) => `${x.toFixed(2)} ${(HIGH - SOIL - y).toFixed(2)}`).join('L') + 'Z' : '';
/** The outlines to draw for a street `wide` metres across, a building `high` metres high opposite, and the sun `alt` degrees up. */
export function cut({ wide, high, alt }) {
  const t = Math.tan(alt * D), edge = FACE + wide, over = clip([[0, 0], [edge, 0], [edge, high], [0, high]], t, -1, t * edge - high); // what lies under the ray that grazes the roof opposite
  const reach = high - wide * t, rooms = [];
  for (let k = 0; k < FLOORS; k++) {
    const base = k * STOREY, low = Math.max(base + SILL, reach), top = base + LINTEL; let beam = low < top ? [[FACE, low], [FACE, top], [FACE - 9, top - 9 * t], [FACE - 9, low - 9 * t]] : [];
    if (beam.length) beam = clip(clip(beam, 0, 1, base + .15), 1, 0, BACK); const floor = beam.filter(p => p[1] < base + .16).map(p => p[0]); rooms.push({ beam: path(beam), lit: reach < base + EYE, patch: floor.length ? [Math.min(...floor), Math.max(...floor)] : null });
  }
  const far = Math.max(1.6, Math.min(9, (HIGH - SOIL - 1.3 - high) / Math.sin(alt * D), (WIDE - 1.4 - edge) / Math.cos(alt * D)));
  return { shade: path(over), reach, rooms, sun: [edge + far * Math.cos(alt * D), HIGH - SOIL - high - far * Math.sin(alt * D)], ray: [[edge + far * Math.cos(alt * D), high + far * Math.sin(alt * D)], reach > 0 ? [FACE, reach] : [edge - high / t, 0]].map(([x, y]) => [x, HIGH - SOIL - y]) };
}
