// Serves the pages and counts, day by day, how many models and files were made. An address never comes here: it stays in the visitor's browser.
// node server/serve.mjs [port]      STATE: the folder of the counters (and of offre.json, once files are sold)      OLDER: the folder of the versions published before
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { counters } from './compte.mjs';
import { till } from './caisse.mjs';
import { turnstile } from './tourniquet.mjs';
import { HOME, password } from './annoncer.mjs';

const TYPES = { html: 'text/html; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', ttf: 'font/ttf', bin: 'application/octet-stream' };
const SAFE = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://data.geopf.fr; font-src 'self'; connect-src 'self' https://data.geopf.fr; worker-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'strict-transport-security': 'max-age=31536000', 'permissions-policy': 'geolocation=(self), camera=(), microphone=()', 'cross-origin-opener-policy': 'same-origin',
};
const FOREVER = 'public, max-age=31536000, immutable', FRESH = 'no-cache';

export function site({ folder, state = null, base = HOME, live = false, older = null }) {
  const count = counters(state), word = password(state), pay = till(state, base), may = { count: turnstile(150, 10), buy: turnstile(10, 10), ask: turnstile(80, 10) }, past = new Map();
  let files, version; const pages = new Map(); // '/quel-etage': the page of quel-etage.html
  const load = () => {
    ({ files, version } = read(folder)); pages.clear();
    // everything a page needs is asked for under the version's own folder and kept for good; its modules are announced at once instead of one after the other
    for (const [name, f] of files) if (name.endsWith('.html')) {
      const text = f.raw.toString(), needed = [], follow = m => { if (needed.includes(m) || !files.has(m)) return; needed.push(m); for (const [, to] of files.get(m).raw.toString().matchAll(/^import [^'"]*['"]\.\/([\w.-]+)['"]/gm)) follow(to); }; for (const [, m] of text.matchAll(/<script type="module" src="\/([\w.-]+)"/g)) follow(m);
      pages.set(name === 'index.html' ? '/' : '/' + name.slice(0, -5), pack(name, Buffer.from(text.replace(/(href|src)="\/([\w./-]+)"/g, (all, a, to) => files.has(to) ? `${a}="/v/${version}/${to}"` : all).replace('</head>', needed.slice(1).map(m => `<link rel="modulepreload" href="/v/${version}/${m}">`).join('\n') + '\n</head>'))));
    }
  };
  load();
  // a page opened before the site changed goes on asking for the modules of its own version
  if (older) for (const d of fs.readdirSync(older)) { const f = path.join(older, d, 'public'); if (fs.existsSync(path.join(f, 'index.html'))) { const v = read(f); if (v.version !== version) past.set(v.version, v.files); } }

  const send = (q, r, status, f, keep, more = {}) => {
    const accepted = String(q.headers['accept-encoding'] ?? ''), way = f.br && /\bbr\b/.test(accepted) ? 'br' : f.gz && /\bgzip\b/.test(accepted) ? 'gzip' : null, body = way === 'br' ? f.br : way ? f.gz : f.raw, tag = `"${f.tag}${way ? '-' + way : ''}"`;
    const H = { ...SAFE, 'content-type': f.type, 'cache-control': keep, etag: tag, ...(f.br ? { vary: 'accept-encoding' } : {}), ...more };
    if (status === 200 && String(q.headers['if-none-match'] ?? '').replace(/W\//g, '').split(/,\s*/).includes(tag)) { r.writeHead(304, H); return r.end(); }
    r.writeHead(status, { ...H, 'content-length': body.length, ...(way ? { 'content-encoding': way } : {}) }); r.end(q.method === 'HEAD' ? undefined : body);
  };
  const say = (q, r, status, value, type = 'json') => send(q, r, status, pack('x.' + type, Buffer.from(type === 'json' ? JSON.stringify(value) : value), false), 'no-store');

  return http.createServer(async (q, r) => {
    try {
      if (live) load();
      let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { return say(q, r, 400, 'Adresse illisible.', 'txt'); } const who = String(q.headers['cf-connecting-ip'] ?? q.socket.remoteAddress ?? '');
      if (q.method === 'POST') {
        if (!['same-origin', undefined].includes(q.headers['sec-fetch-site'])) return say(q, r, 403, {});
        const got = /^\/api\/compte\/([a-z]+)$/.exec(p); if (got) { q.resume(); return !may.count(who) || count.add(got[1]) ? (r.writeHead(204, SAFE), r.end()) : say(q, r, 404, {}); }
        if (p === '/api/achat') { q.resume(); if (!may.buy(who)) return say(q, r, 429, {}); const made = await pay.start(); return say(q, r, made ? 200 : 404, made ?? {}); }
        return say(q, r, 404, {});
      }
      if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405, { ...SAFE, allow: 'GET, HEAD, POST' }); return r.end(); }
      if (pages.has(p)) return send(q, r, 200, pages.get(p), FRESH);
      const plain = p.replace(/(\/index)?\.html$|\/$/, '') || '/'; if (pages.has(plain)) { r.writeHead(301, { ...SAFE, location: plain, 'cache-control': FRESH }); return r.end(); }
      if (p === '/api/sante') return say(q, r, 200, { version });
      if (p === '/api/achat') return may.ask(who) ? say(q, r, 200, await pay.paid(new URL(q.url, 'http://x').searchParams.get('recu'))) : say(q, r, 429, {});
      if (p === '/offre.json') return say(q, r, 200, pay.offer());
      if (p === '/robots.txt') return say(q, r, 200, `User-agent: *\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`, 'txt');
      if (word && p === `/${word}.txt`) return say(q, r, 200, word, 'txt');
      if (p === '/sitemap.xml') return say(q, r, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...pages.keys()].sort().map(at => `<url><loc>${base}${at}</loc></url>`).join('')}</urlset>\n`, 'xml');
      const v = /^\/v\/([0-9a-f]{12})\/(.+)$/.exec(p), name = v ? v[2] : p.slice(1), from = !v || v[1] === version || live ? files : past.get(v[1]); if (from?.has(name) && !name.endsWith('.html') && name !== 'offre.json') return send(q, r, 200, from.get(name), v && !(live && v[1] !== version) ? FOREVER : FRESH);
      return send(q, r, 404, pack('x.html', Buffer.from(LOST), false), 'no-store');
    } catch (e) { console.error(p404(q.url), e); if (!r.headersSent) say(q, r, 500, 'Une panne ici. Réessayez dans une minute.', 'txt'); else r.end(); }
  }).on('close', () => count.save());
}
const p404 = u => String(u).split('?')[0].slice(0, 80);
const LOST = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page introuvable</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;padding:2rem;background:#FFC31F;color:#241F55;font:600 1.1rem/1.5 system-ui"><p>Cette page n’existe pas.</p><p><a href="/" style="color:inherit">Voir le soleil chez vous</a></p></body></html>`;

/** Everything in a folder, and the version's name, which is made from what the files hold. */
function read(folder) {
  const files = new Map(), walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (!f.name.startsWith('.')) files.set(path.relative(folder, p).split(path.sep).join('/'), pack(f.name, fs.readFileSync(p))); } }; walk(folder);
  return { files, version: createHash('sha256').update([...files].sort(([a], [b]) => a < b ? -1 : 1).map(([name, f]) => name + f.tag).join('\n')).digest('hex').slice(0, 12) };
}
function pack(name, raw, squeeze = true) {
  const type = TYPES[name.split('.').pop()] ?? TYPES.bin, words = /^(text|application\/(json|xml)|image\/svg|font\/ttf)/.test(type), f = { raw, type, tag: createHash('sha256').update(raw).digest('base64url').slice(0, 16) };
  if (words && squeeze && raw.length > 800) { f.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }); f.gz = zlib.gzipSync(raw, { level: 9 }); }
  return f;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +(process.argv[2] ?? 8840), here = path.dirname(fileURLToPath(import.meta.url)), server = site({ folder: path.join(here, '../public'), state: process.env.STATE, base: process.env.BASE || undefined, live: !!process.env.LIVE, older: process.env.OLDER });
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => process.exit(0)); server.closeAllConnections(); });
}
