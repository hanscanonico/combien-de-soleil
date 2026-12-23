import test from 'node:test'; import assert from 'node:assert/strict';
import { HERE, HOUSE, WALL, TREE, RIDGE, instead } from './ign.mjs'; import { pixels } from '../tools/png.mjs';
import { loadPlace, pictures, flights, buildings, suggest, search, nearest, KIND, DataError } from '../public/data.mjs';
import { skyline, sunTable, yearOf, STATE } from '../public/skyline.mjs'; import { mapOf } from '../public/sweep.mjs';
import { sunAt, instant } from '../public/sun.mjs'; import { spotAt, windowAt, sunOf, obstacles, light, FLOOR } from '../public/spots.mjs'; import { drawn } from '../public/project.mjs';

pictures.pixels = async blob => pixels(Buffer.from(await blob.arrayBuffer())).data; const RAD = Math.PI / 180, near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} should be within ${e} of ${b}`);
instead(); const place = await loadPlace(HERE.x, HERE.y), table = sunTable(place.lat, place.lon, 2026), year = (x, y, z, facing = null, from = .7, p = place) => yearOf(skyline(p, HERE.x + x, HERE.y + y, z, 1440, from), table, facing), level = (x, y) => 100 + x * .01;

test('the invented place is read as it was made', () => {
  assert.equal(place.coarse, false); near(place.level, 100, .1, 'level'); const k = (x, y) => (150 - y) * 2 * 600 + (x + 150) * 2;
  assert.equal(place.kinds[k(15, 0)], KIND.building); assert.equal(place.kinds[k(TREE.x, TREE.y)], KIND.tree); assert.equal(place.kinds[k(50, 30)], KIND.water); assert.equal(place.kinds[k(0, 0)], KIND.ground);
  near(place.near.z[k(15, 0)], 106.15, .01, 'roof'); near(place.bare[k(TREE.x, TREE.y)], 99.8, .02, 'under the tree');
});

test('in the open, only the mountain counts: hours worked out apart, by plain geometry', () => {
  // the ridge is a straight edge three kilometres south on the grid, 600 m high, seen lower for the curve of the Earth and the bending of light
  const got = year(120, 0, level(120) + .3); let worst = 0;
  for (const day of [0, 45, 79, 120, 171, 230, 265, 310, 354]) {
    let mine = 0, his = 0; for (let m = 0; m < 1440; m += 5) { const s = sunAt(instant(2026, day, m + 2.5), place.lat, place.lon), a = (s.az - place.lean) * RAD, south = -Math.cos(a), far = south > .02 ? RIDGE.south / south : Infinity, edge = Number.isFinite(far) && far < 55000 ? Math.atan((RIDGE.high - 1.5 - far * far / (2 * 6371000 / .87)) / far) / RAD : -1; if (s.el > Math.max(0, edge)) mine += 5; }
    for (let k = day * 288; k < (day + 1) * 288; k++) if (got.cells[k] === STATE.sun) his += 5; worst = Math.max(worst, Math.abs(mine - his));
  }
  assert.ok(worst <= 15, `within a quarter of an hour every day, not ${worst} min`);
});

test('four metres north of the wall, the sun shows where the geometry says, give or take half a cell', () => {
  const got = year(-40, WALL.y1 + 4, level(-40) + .3), top = WALL.high - .3; let beyond = 0, days = 0;
  const minutes = (day, far) => { let sum = 0; for (let m = 0; m < 1440; m += 5) { const s = sunAt(instant(2026, day, m + 2.5), place.lat, place.lon), a = (s.az - place.lean) * RAD, south = -Math.cos(a), reach = south > .02 ? far / south : Infinity, x = -40 + Math.sin(a) * reach, wall = x > WALL.x0 - .25 && x < WALL.x1 + .25 ? Math.atan((top + level(x) - level(-40)) / reach) / RAD : 0, ridge = south > .02 ? Math.atan(600 * south / RIDGE.south) / RAD : 0, east = Math.sin(a), at = WALL.y1 + 4 - south * (HOUSE.x0 + 40) / east, house = east > .1 && Math.abs(at) < HOUSE.y1 + .25 ? Math.atan((HOUSE.high - .3 + level(HOUSE.x0) - level(-40)) * east / (HOUSE.x0 + 40)) / RAD : 0; if (s.el > Math.max(0, wall, ridge, house)) sum += 5; } return sum; };
  for (let day = 0; day < 365; day += 9) { const far = minutes(day, 4), close = minutes(day, 3.75); let his = 0; for (let k = day * 288; k < (day + 1) * 288; k++) if (got.cells[k] === STATE.sun) his += 5; beyond += Math.max(0, Math.min(far, close) - his, his - Math.max(far, close)); days++; }
  assert.ok(beyond / days < 3, `${(beyond / days).toFixed(1)} min a day beyond the two`); assert.equal(sunOf(got, 'toujours')[11] < 5, true, 'no sun in December'); assert.ok(got.year.building > 500);
});

test('the shade of a tree is counted apart', () => {
  const got = year(TREE.x, TREE.y + 9, level(TREE.x) + .3); assert.ok(got.year.tree > 200, `${got.year.tree} h`); const with_ = sunOf(got, 'toujours'), bare = sunOf(got, 'hiver'), none = sunOf(got, 'sans'); assert.ok(none[11] > with_[11] + 30); near(bare[11], none[11], .01, 'December without leaves'); near(bare[6], with_[6], .01, 'July in leaf');
});

test('a window looks one way only, and knows its floor', () => {
  const hit = { x: 15, y: HOUSE.y0, z: 104.3 - 99, wall: true }, place2 = { ...place, buildings: [{ rings: [[[HOUSE.x0, HOUSE.y0], [HOUSE.x1, HOUSE.y0], [HOUSE.x1, HOUSE.y1], [HOUSE.x0, HOUSE.y1], [HOUSE.x0, HOUSE.y0]].map(([x, y]) => [HERE.x + x, HERE.y + y])] }] }, s = spotAt(place2, hit, 99);
  assert.equal(s.sort, 'fenetre'); near(s.facing, 180 + place.lean, .01, 'facing south'); assert.equal(FLOOR(s.up), 'au 1er étage'); const south = year(s.x, s.y, s.z, s.facing, s.from), north = year(15, HOUSE.y1 + .9, 104, (place.lean + 360) % 360, 1.1);
  assert.ok(sunOf(south, 'toujours')[11] > 200); assert.ok(sunOf(north, 'toujours')[11] < 5); assert.ok(sunOf(north, 'toujours')[5] > 60, 'June mornings and evenings'); const again = windowAt(place2, +s.x.toFixed(2), +s.y.toFixed(2), +s.facing.toFixed(2), 0, +s.up.toFixed(2)); near(again.z, s.z, .02, 'the same window from its link');
});

test('the map of every spot agrees with the study of one', async () => {
  const map = await mapOf(place, table, { sectors: 120 }); let off = 0, count = 0; for (const [x, y] of [[-40, -6], [0, 0], [25, 0], [25, 8], [-20, 39], [-60, -30], [15, 12], [8, 2], [30, -20], [-15, 20]]) { const one = sunOf(year(x, y, place.near.z[(150 - y) * 1200 + (x + 150) * 2] + .3), 'toujours'), k = ((150 - y) * 1200 + (x + 150) * 2) * 12; for (const m of [2, 5, 8, 11]) { off += Math.abs(map[k + m] * 60 - one[m]); count++; } }
  assert.ok(off / count < 14, `mean difference ${(off / count).toFixed(1)} min a day`);
});

test('a building put down takes sun from the north of it, and only there', () => {
  const block = { x: 80, y: -20, wide: 12, deep: 8, high: 6, roof: 'plat', rise: 0, turn: 0 }, got = drawn(place, [block], new Set()), after = { ...place, near: { ...place.near, z: got.near }, bare: got.bare, kinds: got.kinds }, december = (p, x, y) => sunOf(year(x, y, level(x) + .3, null, .7, p), 'toujours')[11];
  assert.ok(december(after, 80, -10) < december(place, 80, -10) - 120); near(december(after, 80, -40), december(place, 80, -40), 1, 'to the south'); near(place.near.z[(150 + 20) * 1200 + (80 + 150) * 2], 100.8, .01, 'the place itself is untouched');
  const gone = drawn(place, [], new Set([...Array(600 * 600).keys()].filter(k => place.kinds[k] === KIND.tree))), felled = { ...place, near: { ...place.near, z: gone.near }, bare: gone.bare, kinds: gone.kinds }; assert.ok(december(felled, TREE.x, TREE.y + 9) > december(place, TREE.x, TREE.y + 9) + 30);
});

test('what hides the sun is named, with its distance and its side', () => {
  const sky = skyline(place, HERE.x - 40, HERE.y - 6, level(-40) + .3), y = yearOf(sky, table), list = obstacles(sky, table, y.cells, place); assert.equal(list[0].kind, KIND.building); near(list[0].far, 5, 2, 'distance'); assert.match(list[0].side, /sud/); assert.equal(light([0, 0, 0, 0, 0, 400]), 'Plein soleil'); assert.equal(light([0, 0, 0, 0, 0, 200]), 'Mi-ombre'); assert.equal(light([0, 0, 0, 0, 0, 100]), 'Ombre');
});

test('where the laser has not been, and abroad', async () => {
  let back = instead({ laser: false }); const old = await loadPlace(HERE.x, HERE.y); assert.equal(old.coarse, true); assert.equal(old.kinds[300 * 600 + 330], KIND.building); back();
  back = instead({ nothing: true }); await assert.rejects(loadPlace(HERE.x, HERE.y), e => e instanceof DataError && e.status === 404); back();
});

test('dates, buildings and addresses', async () => {
  assert.deepEqual(await flights(HERE.x, HERE.y), { laser: 'juillet 2021', leaves: true, photo: '2024' }); assert.equal((await buildings(HERE.x, HERE.y))[0].rings[0].length, 5); assert.equal((await suggest('1 rue inventée')).length, 2); assert.equal((await search('1 rue inventée')).label, '1 Rue Inventée 49000 Essai'); assert.match(await nearest(-1, 47), /Inventée/);
});
