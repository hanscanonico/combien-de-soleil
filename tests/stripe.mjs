// An imitation of Stripe, with its payment page: two links, to pay and to give up. What it was asked is kept in `asked`.
import http from 'node:http';

export async function stripe({ price = null } = {}) {
  const sessions = new Map(), asked = [], page = { 'content-type': 'text/html' };
  const server = http.createServer((q, r) => {
    let body = ''; q.on('data', c => body += c); q.on('end', () => {
      const u = new URL(q.url, 'http://x'), say = (status, o) => { r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }, id = u.pathname.split('/').pop(), s = sessions.get(id);
      if (u.pathname.startsWith('/pay/')) { // what the buyer sees
        const what = u.searchParams.get('do'); if (!what) { r.writeHead(200, page); return r.end('<!doctype html><title>Stripe</title><a id="pay" href="?do=pay">pay</a> <a id="leave" href="?do=leave">leave</a>'); }
        if (what === 'pay') s.payment_status = 'paid'; r.writeHead(302, { location: (what === 'pay' ? s.success_url : s.cancel_url).replace('{CHECKOUT_SESSION_ID}', id) }); return r.end();
      }
      const form = Object.fromEntries(new URLSearchParams(body)); asked.push({ method: q.method, url: q.url, key: q.headers.authorization, form });
      if (q.method === 'GET') return s ? say(200, s) : say(404, { error: {} });
      const made = { id: `cs_test_payment${sessions.size + 1}`, payment_status: 'unpaid', created: 1766480400, amount_total: price ?? +form['line_items[0][price_data][unit_amount]'], success_url: form.success_url, cancel_url: form.cancel_url }; made.url = `http://127.0.0.1:${server.address().port}/pay/${made.id}`; sessions.set(made.id, made); say(200, made);
    });
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); return { server, asked, sessions, at: `http://127.0.0.1:${server.address().port}` };
}
/** An invented seller, with everything the law wants. */
export const SELLER = { nom: 'Camille Exemple, entrepreneur individuel', adresse: '1 rue Inventée, 49000 Essai', siret: '000 000 000 00000', courriel: 'bonjour@exemple.example', telephone: '01 00 00 00 00', mediateur: 'Médiation Exemple, https://mediation.example' };
