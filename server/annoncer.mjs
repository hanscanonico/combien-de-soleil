// Tells the search engines that share IndexNow (Bing and those that draw on it) that pages are new or have changed. Google does not take part.
// node server/annoncer.mjs /quel-etage /voisin-construit      without a page: all of them. STATE and BASE as for the server
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const HOME = 'https://soleil.vantage-ledger.com';
/** The word that proves the announcement comes from this site: the engines read it at /<word>.txt. Made once, kept beside the counters. */
export function password(folder) {
  if (!folder) return null; const file = path.join(folder, 'indexnow.key');
  try { if (!fs.existsSync(file)) { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(file, randomBytes(16).toString('hex') + '\n', { mode: 0o600 }); } const word = fs.readFileSync(file, 'utf8').trim(); return /^[\da-zA-Z-]{8,128}$/.test(word) ? word : null; } catch { return null; }
}
export async function announce(pages, { state, base = HOME, to = 'https://api.indexnow.org/indexnow' }) {
  const key = password(state); if (!key) throw new Error('STATE must be the folder of the counters');
  const known = [...(await (await fetch(base + '/sitemap.xml')).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), urlList = pages.length ? pages.map(p => base + p) : known, unknown = urlList.filter(u => !known.includes(u)); if (unknown.length || !urlList.length) throw new Error('no such page: ' + unknown.join(' '));
  const { status } = await fetch(to, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/${key}.txt`, urlList }) }); return { status, urlList };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { status, urlList } = await announce(process.argv.slice(2), { state: process.env.STATE, base: process.env.BASE || HOME }); console.log(status, status < 300 ? 'received:' : 'refused:', urlList.join(' ')); if (status >= 300) process.exitCode = 1; }
