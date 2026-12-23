// The till. It stays shut until the state folder holds stripe.key and an offre.json with a price in cents and everything the law wants said about the seller:
// {"ouvert": true, "prix": 900, "vendeur": {"nom", "adresse", "siret", "courriel", "telephone", "mediateur"}}.   node server/caisse.mjs folder   says what is missing.
// Stripe takes the payment on its own page; here we only ask Stripe whether a payment has been made. Neither side ever learns the address studied.
// No event to receive from Stripe: nothing is sent or stored when somebody pays. The file is made in the buyer's browser, which asks here first,
// today or in a month, whether its payment went through; a payment that takes days simply answers "not yet" until then. The receipt is all a buyer
// needs, on any device: it stands in the link on the last page of the file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '2026-09-30.endive', LABEL = 'combien-de-soleil-qhzkwvtm';
const SELLER = { nom: 'nom', adresse: 'adresse', siret: 'SIRET', courriel: 'courriel', telephone: 'téléphone', mediateur: 'médiateur de la consommation' }, USUAL = { tva: 'TVA non applicable, article 293 B du code général des impôts', hebergeur: 'assuré par le vendeur, à la même adresse' };

/** What keeps the till shut, in the owner's language; nothing when it can open. */
export function missing(o, key) {
  const want = []; if (o?.ouvert !== true) want.push('« ouvert » n’est pas à true'); if (!Number.isInteger(o?.prix) || o.prix < 100 || o.prix > 50000) want.push('« prix » doit être un nombre de centimes, par exemple 900');
  for (const [k, name] of Object.entries(SELLER)) if (typeof o?.vendeur?.[k] !== 'string' || o.vendeur[k].trim().length < 3) want.push(`il manque, pour le vendeur : ${name}`);
  if (!/^\d{14}$/.test(String(o?.vendeur?.siret ?? '').replace(/\s/g, '')) && !want.some(w => w.includes('SIRET'))) want.push('le SIRET doit avoir quatorze chiffres'); if (!/^(rk|sk)_/.test(key)) want.push('la clé de Stripe (stripe.key) n’est pas là'); return want;
}

export function till(folder, base, { api = process.env.STRIPE_API || 'https://api.stripe.com' } = {}) {
  const read = name => { try { return fs.readFileSync(path.join(folder, name), 'utf8').trim(); } catch { return ''; } };
  const open = () => { if (!folder) return null; let o; try { o = JSON.parse(read('offre.json') || '{}'); } catch { return null; } const key = read('stripe.key'); return missing(o, key).length ? null : { prix: o.prix, key, vendeur: Object.fromEntries([...Object.keys(SELLER), ...Object.keys(USUAL)].map(k => [k, String(o.vendeur[k] || USUAL[k]).trim()])) }; };
  const ask = async (key, way, form) => {
    const answer = await fetch(`${api}/v1/checkout/sessions${way}`, { method: form ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}`, 'stripe-version': VERSION }, body: form && new URLSearchParams(form), signal: AbortSignal.timeout(15000) });
    if (answer.status === 404) return null; if (!answer.ok) throw new Error(`Stripe answers ${answer.status}`); return answer.json();
  };
  const known = new Map(); // a payment made stays made; "not yet" is asked again after a few seconds
  return {
    offer() { const o = open(); return o ? { ouvert: true, prix: o.prix, vendeur: o.vendeur } : { ouvert: false }; },
    /** Opens a payment page. Null while nothing is sold. */
    async start() {
      const o = open(); if (!o) return null;
      const made = await ask(o.key, '', { mode: 'payment', locale: 'fr', submit_type: 'pay', integration_identifier: LABEL, 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(o.prix), 'line_items[0][price_data][product_data][name]': 'Dossier d’ensoleillement (PDF)', 'metadata[retractation]': 'renonciation expresse, fourniture immédiate', success_url: `${base}/?recu={CHECKOUT_SESSION_ID}`, cancel_url: `${base}/?recu=non` });
      return { id: made.id, url: made.url };
    },
    /** Has it been paid, how much and when, as Stripe says it. */
    async paid(id) {
      const o = open(); if (!o || !/^cs_(live|test)_\w{8,120}$/.test(id ?? '')) return { paye: false }; const before = known.get(id); if (before && (before.answer.paye || Date.now() - before.at < 4000)) return before.answer;
      const s = await ask(o.key, '/' + id), answer = s?.payment_status === 'paid' ? { paye: true, prix: s.amount_total ?? null, le: s.created ? s.created * 1000 : null } : { paye: false }; if (known.size >= 5000) known.clear(); known.set(id, { answer, at: Date.now() }); return answer;
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { const read = f => { try { return fs.readFileSync(path.join(process.argv[2] ?? '.', f), 'utf8').trim(); } catch { return ''; } }; let o = null; try { o = JSON.parse(read('offre.json')); } catch { console.log('offre.json est absent ou mal écrit.'); } const want = missing(o, read('stripe.key')); console.log(want.length ? 'La caisse reste fermée :\n- ' + want.join('\n- ') : `La caisse est ouverte : ${o.prix / 100} € le dossier.`); }
