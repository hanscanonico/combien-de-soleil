import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
import { today } from '../server/compte.mjs'; import { announce, password } from '../server/annoncer.mjs'; import http from 'node:http'; import { turnstile } from '../server/tourniquet.mjs'; import { stripe, SELLER as seller } from './stripe.mjs';

const pages = new URL('../public', import.meta.url).pathname, state = fs.mkdtempSync(path.join(os.tmpdir(), 'soleil-')), on = s => new Promise(ok => s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}`)));
const shop = await stripe(), fake = shop.server, seen = shop.asked;
process.env.STRIPE_API = shop.at; const { site } = await import('../server/serve.mjs'), server = site({ folder: pages, state, base: 'https://soleil.example' }), at = await on(server), get = (p, o) => fetch(at + p, o);
test.after(async () => { await Promise.all([server, fake].map(s => new Promise(ok => { s.close(ok); s.closeAllConnections(); }))); fs.rmSync(state, { recursive: true, force: true }); });

test('everything the page asks for exists, and is kept for good under its version', async () => {
  const html = await (await get('/')).text(), wanted = [...new Set([...html.matchAll(/<(?!a )[^>]*?(?:href|src)="(\/[^"#]+)"/g)].map(m => m[1]))]; assert.ok(wanted.length > 15); for (const u of wanted) { const a = await get(u); assert.equal(a.status, 200, u); assert.match(a.headers.get('cache-control'), /immutable/, u); assert.ok((await a.arrayBuffer()).byteLength > 0); }
  for (const f of fs.readdirSync(pages).filter(f => f.endsWith('.mjs'))) for (const [, to] of fs.readFileSync(path.join(pages, f), 'utf8').matchAll(/(?:from|import\(|new URL\()\s*['"]\.\/([\w./-]+)['"]/g)) assert.ok(fs.existsSync(path.join(pages, to)), `${f} asks for ${to}`);
  const share = /og:image" content="https:\/\/[^/]+(\/[^"]+)"/.exec(html)[1]; assert.equal((await get(share)).status, 200);
});
test('an announcement to the search engines: the pages that exist, and the word that proves who speaks', async () => {
  const heard = [], engine = http.createServer((q, r) => { let body = ''; q.on('data', d => body += d).on('end', () => { heard.push(JSON.parse(body)); r.writeHead(202).end(); }); }), to = await on(engine), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'soleil-'));
  const door = net.createServer(), base = await on(door), { port } = door.address(); await new Promise(ok => door.close(ok)); const mine = site({ folder: pages, state: folder, base }); await new Promise(ok => mine.listen(port, '127.0.0.1', ok)); // the site has to know its own address before it opens
  try {
    const word = password(folder); assert.match(word, /^[\da-f]{32}$/); assert.equal(password(folder), word, 'made once'); assert.equal(password(null), null);
    const file = await fetch(`${base}/${word}.txt`); assert.equal(file.status, 200); assert.match(file.headers.get('content-type'), /^text\/plain/); assert.equal(await file.text(), word); assert.equal((await fetch(`${base}/${'0'.repeat(32)}.txt`)).status, 404);
    assert.deepEqual(await announce(['/quel-etage'], { state: folder, base, to }), { status: 202, urlList: [base + '/quel-etage'] }); assert.deepEqual(heard[0], { host: `127.0.0.1:${port}`, key: word, keyLocation: `${base}/${word}.txt`, urlList: [base + '/quel-etage'] });
    await announce([], { state: folder, base, to }); assert.ok(heard[1].urlList.length >= 4 && heard[1].urlList.includes(base + '/'), 'all the pages');
    await assert.rejects(announce(['/nulle-part'], { state: folder, base, to }), /no such page/); await assert.rejects(announce(['/'], { state: null, base, to }), /STATE/); assert.equal(heard.length, 2, 'nothing else was sent');
  } finally { for (const s of [engine, mine]) { s.close(); s.closeAllConnections(); } fs.rmSync(folder, { recursive: true, force: true }); }
});
test('every page has one address, says so, and is announced to search engines', async () => {
  const names = fs.readdirSync(pages).filter(f => f.endsWith('.html')).map(f => f === 'index.html' ? '/' : '/' + f.slice(0, -5)), map = await (await get('/sitemap.xml')).text(); assert.deepEqual([...map.matchAll(/<loc>https:\/\/soleil\.example([^<]*)<\/loc>/g)].map(m => m[1]), names.sort());
  for (const p of names) {
    const html = await (await get(p)).text(), one = (re, what) => { const all = [...html.matchAll(re)]; assert.equal(all.length, 1, `${p}: ${what}`); return all[0][1]; };
    assert.equal(one(/<link rel="canonical" href="https:\/\/soleil\.vantage-ledger\.com([^"]*)"/g, 'canonical'), p); assert.ok(one(/<title>([^<]+)<\/title>/g, 'title').length < 110, p); const about = one(/<meta name="description" content="([^"]+)"/g, 'description').length; assert.ok(about > 90 && about < 240, `${p}: ${about} letters`); one(/<h1[^>]*>([\s\S]*?)<\/h1>/g, 'h1');
    const share = await get(new URL(one(/og:image" content="([^"]+)"/g, 'picture to share')).pathname); assert.equal(share.status, 200, p); assert.equal(share.headers.get('content-type'), 'image/jpeg'); assert.ok((await share.arrayBuffer()).byteLength > 20000, p);
    for (const [, to] of html.matchAll(/href="(\/[^"#v][^"#]*)"/g)) assert.equal((await get(to)).status, 200, `${p} leads to ${to}`);
    for (const wrong of p === '/' ? ['/index.html'] : [p + '/', p + '.html']) { const a = await get(wrong, { redirect: 'manual' }); assert.equal(a.status, 301, wrong); assert.equal(a.headers.get('location'), p); }
  }
  const { version } = await (await get('/api/sante')).json(); assert.equal((await get(`/v/${version}/index.html`)).status, 404); assert.equal((await fetch(at + '//elsewhere.example/index.html', { redirect: 'manual' })).headers.get('location'), '/', 'nobody is sent elsewhere');
});
test('answers are compressed, checked again by their tag, and shut in', async () => {
  const a = await get('/', { headers: { 'accept-encoding': 'br' } }); assert.equal(a.headers.get('content-encoding'), 'br'); assert.match(a.headers.get('content-security-policy'), /default-src 'none'/); assert.equal(a.headers.get('referrer-policy'), 'no-referrer'); assert.equal((await get('/', { headers: { 'accept-encoding': 'br', 'if-none-match': a.headers.get('etag') } })).status, 304);
  assert.equal((await get('/nothing')).status, 404); assert.equal((await get('/%E0%A4%A')).status, 400); assert.equal((await get('/', { method: 'DELETE' })).status, 405); assert.match(await (await get('/robots.txt')).text(), /soleil\.example\/sitemap/); assert.match(await (await get('/api/sante')).text(), /version/);
  const raw = await new Promise(ok => { const s = net.connect(new URL(at).port, '127.0.0.1', () => s.write('GET /v/000000000000/../../../server/serve.mjs HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')); let t = ''; s.on('data', d => t += d); s.on('end', () => ok(t)); }); assert.match(raw, /^HTTP\/1\.1 404/);
});
test('things are counted by the day, and nothing else is kept', async () => {
  for (const [what, status] of [['visite', 204], ['visite', 204], ['dossier', 204], ['motdepasse', 404]]) assert.equal((await get('/api/compte/' + what, { method: 'POST', body: '12 rue des Tilleuls' })).status, status); assert.equal((await get('/api/compte/visite', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  const other = site({ folder: pages, state: path.join(state, 'b') }), b = await on(other); await fetch(b + '/api/compte/carte', { method: 'POST' }); await new Promise(ok => { other.close(ok); other.closeAllConnections(); }); const kept = fs.readFileSync(path.join(state, 'b/compte.json'), 'utf8'); assert.deepEqual(JSON.parse(kept), { [today()]: { carte: 1 } });
});
test('nothing is for sale until the owner opens the till; then the key never leaves the server', async () => {
  const offer = async () => (await get('/offre.json')).json(); assert.deepEqual(await offer(), { ouvert: false }); assert.equal((await get('/api/achat', { method: 'POST' })).status, 404); const write = o => fs.writeFileSync(path.join(state, 'offre.json'), JSON.stringify(o));
  write({ ouvert: true, prix: 900, vendeur: seller }); assert.deepEqual(await offer(), { ouvert: false }, 'no key yet'); fs.writeFileSync(path.join(state, 'stripe.key'), 'rk_test_secret\n'); for (const k of Object.keys(seller)) { write({ ouvert: true, prix: 900, vendeur: { ...seller, [k]: '' } }); assert.deepEqual(await offer(), { ouvert: false }, `the law wants the seller’s ${k}`); }
  write({ ouvert: true, prix: 900, vendeur: { ...seller, note: 'private' } }); const open = await offer(); assert.equal(open.prix, 900); assert.equal(open.vendeur.nom, seller.nom); assert.match(open.vendeur.tva, /293 B/); assert.ok(!('note' in open.vendeur)); assert.doesNotMatch(JSON.stringify(open), /rk_test/);
  assert.deepEqual(await (await get('/api/achat', { method: 'POST' })).json(), { id: 'cs_test_payment1', url: shop.at + '/pay/cs_test_payment1' }); assert.equal(seen[0].key, 'Bearer rk_test_secret'); assert.equal(seen[0].form['line_items[0][price_data][unit_amount]'], '900'); assert.equal(seen[0].form.success_url, 'https://soleil.example/?recu={CHECKOUT_SESSION_ID}'); assert.ok(!('payment_method_types[0]' in seen[0].form));
  await get('/api/achat', { method: 'POST' }); shop.sessions.get('cs_test_payment2').payment_status = 'paid';
  const paid = async id => (await get('/api/achat?recu=' + encodeURIComponent(id))).json(); assert.deepEqual(await paid('cs_test_payment1'), { paye: false }); assert.deepEqual(await paid('cs_test_payment2'), { paye: true, prix: 900, le: 1766480400000 }, 'the price and the date are Stripe’s'); assert.deepEqual(await paid('cs_test_unknown1'), { paye: false });
  const before = seen.length; await paid('cs_test_payment2'); await paid('cs_test_payment1'); assert.deepEqual(await paid('../customers'), { paye: false }); assert.deepEqual(await paid(''), { paye: false }); assert.equal(seen.length, before, 'Stripe is not asked twice in a row, nor about nonsense');
});
test('one visitor alone can neither drown the counters nor tire Stripe out', async () => {
  const from = (who, p, o = {}) => get(p, { ...o, headers: { 'cf-connecting-ip': who } }), before = seen.length, many = await Promise.all(Array.from({ length: 30 }, () => from('192.0.2.7', '/api/achat', { method: 'POST' }))); assert.equal(many.filter(a => a.status === 200).length, 10); assert.equal(many.filter(a => a.status === 429).length, 20); assert.equal(seen.length - before, 10); assert.equal((await from('192.0.2.8', '/api/achat', { method: 'POST' })).status, 200, 'somebody else still buys');
  const gate = turnstile(2, 10); assert.deepEqual(['2001:db8:1:2::1', '2001:db8:1:2:9::3', '2001:db8:1:2:a:b:c:d', '2001:db8:1:3::1'].map(gate), [true, true, false, true], 'half of an IPv6 address says whose it is'); const crowd = turnstile(9, 10, { crowd: 2 }); assert.deepEqual(['a', 'b', 'c', 'a'].map(crowd), [true, true, false, true]);
});
test('a page opened before the site changed still finds the modules of its own version', async () => {
  const shelf = path.join(state, 'versions'), old = path.join(shelf, 'abc/public'); fs.cpSync(pages, old, { recursive: true }); fs.appendFileSync(path.join(old, 'tool.mjs'), '\n// as it was before\n'); fs.mkdirSync(path.join(shelf, 'unfinished')); const alone = site({ folder: old }), a = await on(alone), was = (await (await fetch(a + '/api/sante')).json()).version; await new Promise(ok => { alone.close(ok); alone.closeAllConnections(); });
  const next = site({ folder: pages, older: shelf }), b = await on(next), now = (await (await fetch(b + '/api/sante')).json()).version; assert.notEqual(now, was); const text = async v => { const r = await fetch(`${b}/v/${v}/tool.mjs`); return r.ok ? r.text() : r.status; }; assert.match(await text(was), /as it was before/); assert.doesNotMatch(await text(now), /as it was before/); assert.equal(await text('0123456789ab'), 404, 'a version nobody knows is not answered with another one'); await new Promise(ok => { next.close(ok); next.closeAllConnections(); });
});
