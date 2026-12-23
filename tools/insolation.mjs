// From the monthly records of Météo-France (1991–2020) to one small file: for each station, the share of the possible sunshine really measured, month by month.
import fs from 'node:fs';
// node tools/insolation.mjs folder    each .csv line there: station;name;latitude;longitude;altitude;yyyymm;minutes of sunshine (INST), from data.gouv.fr, "Données climatologiques de base - mensuelles"
import path from 'node:path'; import { sunAt, instant, monthOf } from '../public/sun.mjs';
const D = process.argv[2] + path.sep, OUT = new URL('../public/insolation.json', import.meta.url);
const all = new Map();
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.csv'))) for (const line of fs.readFileSync(D + f, 'utf8').split('\n')) {
  const [id, name, lat, lon, alt, when, minutes] = line.split(';'); if (!minutes) continue;
  if (!all.has(id)) all.set(id, { id, name, lat: +lat, lon: +lon, alt: +alt, months: Array.from({ length: 12 }, () => []) });
  all.get(id).months[+when.slice(4, 6) - 1].push(+minutes / 60);
}
const stations = [...all.values()].filter(s => Math.min(...s.months.map(m => m.length)) >= 15);
for (const s of stations) {
  const possible = new Float64Array(12), count = new Float64Array(12); // hours when the sun is above a flat horizon, in a common year
  for (let d = 0; d < 365; d++) { const m = monthOf(2023, d); count[m]++; for (let q = 2.5; q < 1440; q += 5) if (sunAt(instant(2023, d, q), s.lat, s.lon).el > 0) possible[m] += 5 / 60; }
  s.hours = s.months.map(m => m.reduce((a, b) => a + b) / m.length); s.share = s.hours.map((h, m) => h / possible[m]); s.year = s.hours.reduce((a, b) => a + b);
}
const R = Math.PI / 180, away = (a, b) => { const x = (a.lon - b.lon) * Math.cos((a.lat + b.lat) / 2 * R), y = a.lat - b.lat; return Math.hypot(x, y) * 111.2; };
const guess = (p, from, climb, k) => { const near = from.map(s => [Math.hypot(away(p, s), Math.abs(p.alt - s.alt) * climb), s]).sort((a, b) => a[0] - b[0]).slice(0, k); let w = 0; const out = new Float64Array(12); for (const [d, s] of near) { const v = 1 / (d + 5) ** 2; w += v; s.share.forEach((q, m) => out[m] += q * v); } return out.map(v => v / w); };
for (const climb of [0, .05, .1, .2]) for (const k of [1, 3, 5, 8]) {
  let sum = 0, worst = 0, who = '', yearly = 0, big = 0;
  for (const s of stations) { const g = guess(s, stations.filter(o => o !== s), climb, k); const errors = s.share.map((q, m) => Math.abs(g[m] - q)); sum += errors.reduce((a, b) => a + b) / 12; const y = s.hours.reduce((a, h, m) => a + h * g[m] / s.share[m], 0), e = Math.abs(y - s.year) / s.year; yearly += e; if (e > .1) big++; if (e > worst) { worst = e; who = s.name; } }
  console.log(`100 m of height = ${climb * 100} km, ${k} neighbours: a month is off by ${(sum / stations.length * 100).toFixed(1)} points, a year by ${(yearly / stations.length * 100).toFixed(1)} %, more than 10 % off at ${big} of ${stations.length}, worst ${(worst * 100).toFixed(0)} % at ${who}`);
}
const nice = n => n.toLowerCase().replace(/(^|[\s\-'(])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase());
fs.writeFileSync(OUT, JSON.stringify(stations.sort((a, b) => a.id < b.id ? -1 : 1).map(s => [nice(s.name), +s.lat.toFixed(3), +s.lon.toFixed(3), Math.round(s.alt), s.share.map(q => Math.round(q * 100))])).replaceAll('],[', '],\n['));
console.log(fs.statSync(OUT).size, 'bytes'); console.log(stations.filter((_, i) => i % 24 === 0).map(s => `${nice(s.name)} ${Math.round(s.year)} h, Dec ${(s.share[11] * 100).toFixed(0)} %, July ${(s.share[6] * 100).toFixed(0)} %`).join('\n'));
