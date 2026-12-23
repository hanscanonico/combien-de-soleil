// The fast way against the slow way, on a real place: the same cells, the same hours?
import fs from 'node:fs'; import { loadPlace, pictures } from '../public/data.mjs'; import { skyline, sunTable, yearOf } from '../public/skyline.mjs'; import { mapOf, openness } from '../public/sweep.mjs'; import { pixels } from './png.mjs';
pictures.pixels = async blob => pixels(Buffer.from(await blob.arrayBuffer())).data;
const [x, y] = (process.argv[2] ?? '842350,6520650').split(',').map(Number), place = await loadPlace(x, y), table = sunTable(place.lat, place.lon, 2027, 5); let t = Date.now(); const open = openness(place); console.log('openness', Date.now() - t, 'ms, mean', (open.reduce((a, b) => a + b, 0) / open.length / 255).toFixed(3));
for (const sectors of (process.argv[3] ?? "60,120").split(",").map(Number)) {
  t = Date.now(); const map = mapOf(place, table, { sectors }), ms = Date.now() - t; let sum = 0, big = 0, worst = 0, bias = 0; const N = 300; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let q = 0; q < N; q++) { const i = 20 + rnd() * 560 | 0, j = 20 + rnd() * 560 | 0, k = j * 600 + i, sky = skyline(place, place.near.x0 + i * .5, place.near.y0 - j * .5, place.near.z[k] + .3, 1440, .5), slow = yearOf(sky, table); let e = 0; for (let m = 0; m < 12; m++) e += map[k * 12 + m] - slow.sun[m] / 60; e /= 12; bias += e; sum += Math.abs(e); if (Math.abs(e) > .5) big++; worst = Math.max(worst, Math.abs(e)); }
  console.log(`${sectors} directions: ${ms} ms; mean difference ${(60 * sum / N).toFixed(1)} min a day (bias ${(60 * bias / N).toFixed(1)}), ${big} of ${N} beyond half an hour, worst ${(worst * 60).toFixed(0)} min`);
}
