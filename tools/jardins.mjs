// Writes into the two guides that have an imaginary garden the figures their text quotes, from the same calculation as their drawings. node tools/jardins.mjs [--check]
//   data-calcul="Paris 9 10 0 12"   the sun a terrace keeps: town, height, distance, side (0 south, 90 west), month; « perte » at the end: what it loses; height 0: no building
//   data-ombre="Paris 12"           the length of a shadow at noon on the 21st of the month, for a height of one
//   data-carre="nord -3 -5.5 4"     the sun of a kitchen-garden bed in Paris: the garden's side of the house, the bed's place, month
import fs from 'node:fs';
import { skies, minutes, box, place, plot, plotMap, bedOf, HOUSE, TOWNS, YEAR, FIRST } from '../public/jardin.mjs';
import { hours, fr, dayOn } from '../public/charts.mjs';
import { sunAt, instant, dayOf } from '../public/sun.mjs';

const terrace = (town, high, away, side, month) => minutes(skies(YEAR, ...TOWNS[town])[month - 1], +high ? [HOUSE, box(place({ wide: 16, deep: 10, high: +high }, +side, +away))] : [HOUSE], 0, 0);
const figures = {
  calcul: (town, high, away, side, month, lost) => { const left = terrace(town, high, away, side, month); return fr(hours(lost ? terrace(town, 0, away, side, month) - left : left)); },
  ombre: (town, month) => { const at = TOWNS[town], day = dayOn(YEAR, +month, 21); return (1 / Math.tan(sunAt(instant(YEAR, day, dayOf(YEAR, day, ...at).top), ...at).el * Math.PI / 180)).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); },
  carre: (side, x, y, month) => fr(hours(Math.round(bedOf(plotMap(skies(YEAR, ...TOWNS.Paris)[month - 1], plot(side, FIRST.hedge), FIRST.tree), { x: +x, y: +y }) / 5) * 5)),
};
for (const name of ['voisin-construit', 'ou-mettre-le-potager']) {
  const file = new URL(`../public/${name}.html`, import.meta.url), before = fs.readFileSync(file, 'utf8'), after = before.replace(/(<span data-(calcul|ombre|carre)="([^"]+)">)[^<]*(<\/span>)/g, (_, a, kind, what, z) => a + figures[kind](...what.split(' ')) + z);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, after); else if (after !== before) { console.error(`${name}.html and its calculation disagree: node tools/jardins.mjs`); process.exitCode = 1; }
}
