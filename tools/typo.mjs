// French typography in the pages' texts: no line may start with « ? » or end with « 14 ». node tools/typo.mjs [--check]
import fs from 'node:fs';
const folder = new URL('../public/', import.meta.url), N = '\u00a0', check = process.argv.includes('--check'); let wrong = 0;
const mend = t => t.replace(/ ([?!:;»%])/g, N + '$1').replace(/« /g, '«' + N).replace(/(\d) (h|m|km|cm|min|%)(?![\wà-ÿ])/g, `$1${N}$2`).replace(/(\d) h (\d)/g, `$1${N}h${N}$2`).replace(new RegExp(`(\\d)${N}h (\\d)`, 'g'), `$1${N}h${N}$2`).replace(/(\d) (\d{3})(?!\d)/g, `$1${N}$2`);
for (const name of fs.readdirSync(folder).filter(f => f.endsWith('.html'))) {
  const file = new URL(name, folder), before = fs.readFileSync(file, 'utf8'), [head, body] = before.split('<body'), after = [head, body.replace(/>([^<]+)</g, (_, t) => `>${mend(t)}<`).replace(/ (alt|aria-label|placeholder)="([^"]*)"/g, (_, a, t) => ` ${a}="${mend(t)}"`)].join('<body');
  if (after === before) continue; if (check) { console.error(`${name}: typography to mend: node tools/typo.mjs`); wrong++; } else fs.writeFileSync(file, after);
}
process.exit(wrong ? 1 : 0);
