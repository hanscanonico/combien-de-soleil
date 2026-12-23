// The address field, on the front page and on the guides: it proposes places while the visitor types, finds the one that was typed, or takes where they stand.
import { suggest, search, nearest } from './data.mjs';

const $ = id => document.getElementById(id);
/** Mainland France and Corsica, which IGN's laser covers. */
export const covered = (lon, lat) => lon > -5.6 && lon < 9.9 && lat > 41.2 && lat < 51.3;
export const ELSEWHERE = 'Pour le moment, seulement la France métropolitaine et la Corse.';

/** `go` is given { lon, lat, label }. */
export function addressField(go) {
  const field = $('adresse'), list = $('propositions'), notice = $('avis'); let offers = [], chosen = -1, asked, wait;
  const say = text => { notice.textContent = text; };
  function show(found) {
    offers = found; chosen = -1; list.replaceChildren(...found.map((o, i) => { const li = document.createElement('li'); li.id = 'proposition-' + i; li.role = 'option'; li.textContent = o.label; li.setAttribute('aria-selected', 'false'); li.addEventListener('pointerdown', e => { e.preventDefault(); go(o); }); return li; }));
    list.hidden = !found.length; field.setAttribute('aria-expanded', String(!!found.length)); field.removeAttribute('aria-activedescendant');
  }
  field.addEventListener('input', () => {
    clearTimeout(wait); asked?.abort(); say(''); const text = field.value.trim(); if (text.length < 4) return show([]);
    wait = setTimeout(async () => { const mine = asked = new AbortController(); try { const found = await suggest(text, { signal: mine.signal }); if (asked === mine) show(found.slice(0, 5)); } catch (e) { if (!mine.signal.aborted) show([]); } }, 220);
  });
  field.addEventListener('keydown', e => {
    if (e.key === 'Escape') return show([]);
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !offers.length) return; e.preventDefault(); chosen = (chosen + (e.key === 'ArrowDown' ? 1 : -1) + offers.length) % offers.length;
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === chosen))); field.setAttribute('aria-activedescendant', 'proposition-' + chosen);
  });
  field.addEventListener('blur', () => setTimeout(() => show([]), 150));
  $('recherche').addEventListener('submit', async e => {
    e.preventDefault(); if (chosen >= 0) return go(offers[chosen]); const text = field.value.trim(); if (!text) { field.focus(); return say('Tapez d’abord une adresse : un numéro, une rue, une commune.'); }
    clearTimeout(wait); asked?.abort(); say('Recherche de l’adresse…');
    try { const found = await search(text); if (!found || found.score < .35) return say('Cette adresse est introuvable. Ajoutez le code postal ou la commune.'); go(found); } catch { say('Le service d’adresses de l’IGN ne répond pas. Réessayez dans un instant.'); }
  });
  $('ici')?.addEventListener('click', () => {
    if (!navigator.geolocation) return say('Votre navigateur ne donne pas la position. Tapez l’adresse.'); say('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => { const label = await nearest(coords.longitude, coords.latitude).catch(() => null); go({ lon: coords.longitude, lat: coords.latitude, label: label ? 'Près du ' + label : 'Autour de vous' }); }, () => say('Position refusée ou introuvable. Tapez l’adresse.'), { enableHighAccuracy: true, timeout: 12000 });
  });
  return { field, say, close: () => show([]) };
}
