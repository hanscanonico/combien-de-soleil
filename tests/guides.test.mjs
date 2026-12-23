import test from 'node:test'; import assert from 'node:assert/strict';
import { noons, steep, dark, cut, FLOORS } from '../public/coupe.mjs'; import { sunAt, instant } from '../public/sun.mjs'; import { dayOn } from '../public/charts.mjs';
import { skies, minutes, ground, box, place, gap, hides, plot, plotMap, crown, bedOf, HOUSE, FIRST, MAP, LOW, KNEE, ROOF, TOWNS, YEAR, EVERY } from '../public/jardin.mjs';
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`), PARIS = TOWNS.Paris;

test('a street cut across: the noon sun against the roof opposite', () => {
  const sky = noons(YEAR, ...PARIS); near(Math.min(...sky), 90 - PARIS[0] - 23.44, .1, 'the lowest noon'); near(Math.max(...sky), 90 - PARIS[0] + 23.44, .1, 'the highest');
  near(steep(0, 12, 18), 53.64, .05); const days = Array.from({ length: FLOORS }, (_, f) => dark(f, 12, 18, sky)); assert.equal(days[6], null, 'above the roof the sun is always there'); assert.equal(dark(0, 2, 60, sky), 'toujours');
  const long = days.slice(0, 6).map(d => d?.days ?? 0); assert.deepEqual(long, [...long].sort((a, b) => b - a)); assert.ok(long[0] > 200 && days[0].from > days[0].to, 'the dark days pass over the new year');
  for (const d of [days[1].from, days[1].to]) assert.ok(sky[d] < steep(1, 12, 18)); assert.ok(sky[days[1].from - 1] >= steep(1, 12, 18) && sky[days[1].to + 1] >= steep(1, 12, 18), 'the day before and the day after have sun');
});
test('the dark days of a floor are all there, and follow each other, even when there are only a few of them or a few of the others', () => {
  let few = 0; for (const town of ['Lille', 'Marseille']) { const sky = noons(YEAR, ...TOWNS[town]); for (let wide = 4; wide <= 30; wide += 2) for (let high = 3; high <= 24; high++) for (let f = 0; f < FLOORS; f++) {
    const d = dark(f, wide, high, sky), count = sky.filter(h => h < steep(f, wide, high)).length; assert.equal(d === 'toujours' ? 365 : d?.days ?? 0, count, `${town} ${wide} ${high} ${f}`); if (!d?.days) continue; for (let k = 0; k < d.days; k++) assert.ok(sky[(d.from + k) % 365] < steep(f, wide, high)); if (count > 340 || count < 25) few++;
  } } assert.ok(few > 20, `${few} of them`);
});
test('the ray that is drawn lights the floors that are counted', () => {
  for (const alt of [8, 17.7, 30, 45, 64]) for (const high of [6, 18, 26]) { const c = cut({ wide: 12, high, alt }); assert.equal(c.rooms.length, FLOORS); c.rooms.forEach((r, f) => assert.equal(r.lit, alt > steep(f, 12, high), `floor ${f}, sun at ${alt}°, ${high} m`)); assert.doesNotMatch(JSON.stringify(c), /null,null|NaN/); }
});
test('the hours of a terrace: the day without walls, then what a building takes', () => {
  const sky = skies(YEAR, ...PARIS); near(minutes(sky[5], [], 0, 0) / 60, 16, .5, 'a day of June, above half a degree'); near(minutes(sky[11], [], 0, 0) / 60, 8.1, .4, 'a day of December');
  for (let m = 0; m < 12; m++) { const alone = minutes(sky[m], [HOUSE], 0, 0); let last = alone; for (const high of [3, 6, 9, 12, 18]) { const b = { wide: 16, deep: 10, high, x: 0, y: -15 }, now = minutes(sky[m], [HOUSE, box(b)], 0, 0); assert.ok(now <= last, 'a higher building never gives sun back'); last = now; } }
  for (const side of [-90, 0, 37, 90, 180]) near(gap(place({ wide: 16, deep: 10, high: 9 }, side, 10)), 10, .01, 'ten metres on that side:');
  assert.equal(minutes(sky[11], [HOUSE, box(place({ wide: 16, deep: 10, high: 9 }, 180, 12))], 0, 0), minutes(sky[11], [HOUSE], 0, 0), 'to the north it takes nothing in winter');
});
test('the shadows painted on the ground say what each spot sees of the sun', () => {
  for (const month of [0, 3, 5, 8]) {
    const sky = skies(YEAR, ...PARIS)[month], mine = [{ ...HOUSE, ridge: 2.2 }], theirs = [box({ wide: 16, deep: 10, high: 9, x: 4, y: -16 })], n = 40, cell = 1.05, { kept, lost } = ground(sky, mine, theirs, n, cell);
    for (let j = 0; j < n; j += 3) for (let i = 0; i < n; i += 3) { const x = (i + .5) * cell - n * cell / 2, y = n * cell / 2 - (j + .5) * cell, all = minutes(sky, mine, x, y), left = minutes(sky, [...mine, ...theirs], x, y); assert.equal(kept[j * n + i], left, `month ${month}, ${x} ${y}`); assert.equal(lost[j * n + i], all - left); }
  }
});
test('a roof hides the sun as a fine staircase would', () => {
  let seed = 7, off = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (const long of [true, false]) { const h = long ? { x0: -6, x1: 6, y0: -4, y1: 4, high: 5.2 } : { x0: -4, x1: 4, y0: -6, y1: 6, high: 5.2 }, stairs = Array.from({ length: 80 }, (_, k) => { const e = k / 20, high = 5.2 + 2.6 * (k + .5) / 80; return long ? { ...h, y0: h.y0 + e, y1: h.y1 - e, high } : { ...h, x0: h.x0 + e, x1: h.x1 - e, high }; });
    for (let i = 0; i < 1500; i++) { const a = r() * 2 * Math.PI, sun = { x: Math.cos(a), y: Math.sin(a), up: .05 + r() * 1.6 }, x = r() * 40 - 20, y = r() * 40 - 20; if (hides({ ...h, ridge: 2.6 }, x, y, LOW, sun) !== stairs.some(b => hides(b, x, y, LOW, sun))) off++; } } assert.ok(off < 12, `${off} rays of 3000`);
});
test('what the page says of a hedge: two metres back in April, three in March, and the ground has its whole day of sun', () => {
  const hedge = { x0: -10, x1: 10, y0: -.8, y1: 0, high: FIRST.hedge }, left = (m, back) => minutes(skies(YEAR, ...PARIS)[m], [hedge], 0, back, LOW), all = m => minutes(skies(YEAR, ...PARIS)[m], [], 0, 0, LOW);
  assert.equal(left(3, 2), all(3)); assert.equal(left(2, 3), all(2)); assert.ok(left(2, 2) < all(2) && left(3, 1) < all(3));
});
test('the kitchen garden: a round tree is painted almost as exactly, and its bed is measured on the map', () => {
  const garden = plot(FIRST.side, FIRST.hedge), solids = [{ ...garden.house, ridge: ROOF }, ...garden.hedges, crown(FIRST.tree)], { n, cell } = MAP; let off = 0;
  for (const month of [3, 8]) { const sky = skies(YEAR, ...PARIS)[month], map = plotMap(sky, garden, FIRST.tree); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const by = Math.abs(map[j * n + i] - minutes(sky, solids, (i + .5) * cell - n * cell / 2, n * cell / 2 - (j + .5) * cell, LOW)); if (by) off++; assert.ok(by <= 2 * EVERY, `${by} minutes`); } }
  assert.ok(off < 2 * n * n * .025, `${off} cells differ`); const april = plotMap(skies(YEAR, ...PARIS)[3], garden, FIRST.tree); near(bedOf(april, FIRST.bed), 325, 8, 'the bed the page opens on'); assert.ok(bedOf(april, { x: 0, y: 0 }) > 600);
  const open = plotMap(skies(YEAR, ...PARIS)[3], plot(FIRST.side, 0), { x: 90, y: 90 }), closed = plotMap(skies(YEAR, ...PARIS)[3], garden, { x: 90, y: 90 }); assert.ok(open.every((v, i) => v >= closed[i]), 'a hedge never gives sun');
});
test('the middle of the month is the fifteenth, and the sun of the drawing is that of the tables', () => { const day = dayOn(YEAR, 4, 15), s = skies(YEAR, ...PARIS)[3]; let up = 0; for (let t = EVERY / 2; t < 1440; t += EVERY) if (sunAt(instant(YEAR, day, t), ...PARIS).el > .5) up++; assert.equal(s.length, up); for (const { x, y } of s) near(Math.hypot(x, y), 1, 1e-9); assert.ok(KNEE > LOW); });
