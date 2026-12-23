import test from 'node:test'; import assert from 'node:assert/strict';
import { sunAt, instant, clock, dayOf, offset, toLambert, fromLambert, convergence } from '../public/sun.mjs';

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} should be within ${e} of ${b}`);

test('the sun agrees with the example worked out by the NREL algorithm', () => {
  // Reda and Andreas, 2003: 17 October 2003, 19:30:30 UT, 39.742476 N, 105.1786 W: zenith 50.11162°, azimuth 194.34024°
  const s = sunAt(Date.UTC(2003, 9, 17, 19, 30, 30), 39.742476, -105.1786);
  near(90 - s.el, 50.11162, 0.02, 'zenith angle'); near(s.az, 194.34024, 0.02, 'azimuth');
});

test('sunrise and sunset in Paris, 21 June and 21 December 2026', () => {
  const hm = m => Math.floor(m / 60) * 100 + m % 60, day = (mo, d) => (Date.UTC(2026, mo, d) - Date.UTC(2026, 0, 1)) / 86400000;
  const june = dayOf(2026, day(5, 21), 48.8566, 2.3522), dec = dayOf(2026, day(11, 21), 48.8566, 2.3522);
  near(june.rise, 5 * 60 + 47, 2, 'June sunrise'); near(june.set, 21 * 60 + 58, 2, 'June sunset');
  near(dec.rise, 8 * 60 + 41, 2, 'December sunrise'); near(dec.set, 16 * 60 + 56, 2, 'December sunset'); assert.ok(hm(700));
});

test('French clocks change on the last Sundays of March and October', () => {
  assert.equal(offset(Date.UTC(2026, 2, 29, 0, 59)), 60); assert.equal(offset(Date.UTC(2026, 2, 29, 1, 0)), 120);
  assert.equal(offset(Date.UTC(2026, 9, 25, 0, 59)), 120); assert.equal(offset(Date.UTC(2026, 9, 25, 1, 0)), 60);
  assert.equal(instant(2026, 171, 720), Date.UTC(2026, 5, 21, 10)); assert.equal(instant(2026, 0, 720), Date.UTC(2026, 0, 1, 11));
  for (const m of [Date.UTC(2026, 6, 14, 15, 30), Date.UTC(2026, 11, 31, 22, 59)]) { const c = clock(m); assert.equal(instant(c.year, c.day, c.minutes), m); }
});

test('Lambert-93: IGN gives the same figures, and back again', () => {
  // from the geocoding service of IGN itself (longitude, latitude, x, y)
  for (const [lon, lat, x, y] of [[2.102677, 43.249204, 627082.47, 6239304.62], [6.85753, 44.088673, 1008793.62, 6339729.75], [6.192966, 44.81729, 952355.53, 6418228.65]]) {
    const [a, b] = toLambert(lon, lat); near(a, x, 0.2, 'x'); near(b, y, 0.2, 'y');
    const [c, d] = fromLambert(a, b); near(c, lon, 1e-9, 'longitude'); near(d, lat, 1e-9, 'latitude');
  }
});

test('the grid leans away from north as the formula says', () => {
  for (const lon of [-4.5, 0, 3, 7.3]) {
    const [x, y] = toLambert(lon, 48), [u, v] = toLambert(lon, 48.001);
    near(Math.atan2(u - x, v - y) * 180 / Math.PI, -convergence(lon), 1e-3, `north at ${lon}°`);
  }
});
