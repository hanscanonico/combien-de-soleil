// French typography in the page's texts: no line may start with « ? » or end with « 14 ». node tools/typo.mjs [--check]
import fs from 'node:fs';
const file = new URL('../public/index.html', import.meta.url), before = fs.readFileSync(file, 'utf8'), N = '\u00a0';
const mend = t => t.replace(/ ([?!:;»%])/g, N + '$1').replace(/« /g, '«' + N).replace(/(\d) (h|m|km|cm|%)(?![\wà-ÿ])/g, `$1${N}$2`).replace(/(\d) h (\d)/g, `$1${N}h${N}$2`).replace(new RegExp(`(\\d)${N}h (\\d)`, 'g'), `$1${N}h${N}$2`);
const [head, body] = before.split('<body'), after = [head, body.replace(/>([^<]+)</g, (_, t) => `>${mend(t)}<`).replace(/ (alt|aria-label|placeholder)="([^"]*)"/g, (_, a, t) => ` ${a}="${mend(t)}"`)].join('<body');
if (process.argv.includes('--check')) { if (after !== before) { console.error('typography to mend: node tools/typo.mjs'); process.exit(1); } } else fs.writeFileSync(file, after);
