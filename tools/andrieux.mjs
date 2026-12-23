// Les Andrieux, Valgaudemar: the hamlet that loses the sun for a hundred days. Does the calculation find the dates?
import { loadPlace, pictures, at } from '../public/data.mjs'; import { skyline, sunTable } from '../public/skyline.mjs'; import { sunAt, instant } from '../public/sun.mjs'; import { pixels } from './png.mjs';
pictures.pixels = async blob => pixels(Buffer.from(await blob.arrayBuffer())).data;
const [x, y] = (process.argv[2] ?? '950102,6418512').split(',').map(Number), t0 = Date.now(), place = await loadPlace(x, y); console.log('data', Date.now() - t0, 'ms', place.lat.toFixed(4), place.lon.toFixed(4), 'altitude', at(place.ground, x, y).toFixed(0), 'm', place.coarse ? 'coarse' : 'laser');
const day = d => new Date(Date.UTC(2027, 0, 1 + d)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
for (const [dx, dy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [60, 0], [-60, 0]]) {
  const t = Date.now(), z = at(place.ground, x + dx, y + dy) + 1.5, sky = skyline({ ...place, near: { ...place.near, z: place.bare } , around: { ...place.around, z: place.bareAround } }, x + dx, y + dy, z), ms = Date.now() - t; let first = null, last = null, dark = 0;
  for (let d = 0; d < 365; d++) { let lit = 0; for (let m = 420; m < 1200; m += 2) { const s = sunAt(instant(2027, d, m), place.lat, place.lon); if (s.el > sky.el[Math.round(s.az * 4) % 1440]) lit += 2; } if (!lit) { dark++; if (d > 180 && first === null) first = d; if (d < 180) last = d; } }
  console.log(`${dx} m east, ${dy} m north: no sun for ${dark} days, from ${first === null ? '-' : day(first)} to ${last === null ? '-' : day(last)}; skyline at south ${sky.el[720].toFixed(1)}° (${(sky.dist[720] / 1000).toFixed(1)} km away), in ${ms} ms`);
}
