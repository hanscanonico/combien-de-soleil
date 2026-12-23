import { unpack } from './lien.mjs';
import { Scene } from './scene.mjs';
import { village } from './village.mjs';
import { Crew } from './crew.mjs';
import { openPlace, suggest, search, nearest, photograph, DataError } from './data.mjs';
import { toLambert, fromLambert, clock, dayOf } from './sun.mjs';
import { time, dayName, dayOn, MONTH_STARTS, FROM, TO, INK } from './charts.mjs';

const $ = id => document.getElementById(id), body = document.body, clamp = (a, b, v) => Math.max(a, Math.min(b, v));
const now = clock(Date.now()), YEAR = now.year, TODAY = Math.min(364, now.day);
export const app = { year: YEAR, today: now, place: null, label: '', version: null, shown: null, crew: null, panels: {}, mode: 'endroit' };
const still = matchMedia('(prefers-reduced-motion: reduce)'), marks = [...document.querySelectorAll('[data-jour]')].map(b => ({ b, day: b.dataset.jour ? dayOn(YEAR, ...b.dataset.jour.split('-').map(Number)) : TODAY }));

// ——— the scene ———

let scene;
try {
  scene = app.scene = new Scene({ canvas: $('maquette'), ball: $('soleil'), tags: [...document.querySelectorAll('.arceau')], cadre: $('cadre'), year: YEAR });
} catch (e) {
  body.classList.add('sans-maquette'); $('avis').textContent = 'Votre navigateur ne sait pas dessiner la maquette : il lui manque WebGL 2. Essayez avec une version récente de Firefox, Chrome, Edge ou Safari.';
  console.error(e);
}

/** Writes the hour and the day everywhere they are shown. */
export function setTime(day, minutes, { quiet = false } = {}) {
  if (!scene) return;
  if (day !== scene.time.day || minutes !== scene.time.minutes || !quiet) scene.setTime(day, minutes);
  $('heure').value = minutes; $('jour').value = day; $('heure-dite').textContent = time(minutes); $('jour-dit').textContent = dayName(YEAR, day);
  $('heure').setAttribute('aria-valuetext', time(minutes)); $('jour').setAttribute('aria-valuetext', dayName(YEAR, day)); $('heure-soleil').textContent = time(minutes);
  if (app.place) for (const m of marks) m.b.setAttribute('aria-pressed', String(m.day === day));
  if (day !== setTime.day) { setTime.day = day; strips(); }
  app.panels[app.mode]?.tick?.();
}
/** The two strips under the sliders: the day in the colours of its light, the year with its months. */
export function strips() {
  if (!scene?.place) return;
  for (const id of ['bande-jour', 'bande-annee']) {
    const c = $(id), r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); if (!r.width) continue; c.width = r.width * k; c.height = r.height * k;
    const pen = c.getContext('2d'), w = c.width, h = c.height;
    if (id === 'bande-jour') {
      const { rise, set } = dayOf(YEAR, scene.time.day, scene.place.lat, scene.place.lon), at = m => (m - 300) / 1020 * w; pen.fillStyle = INK.night; pen.fillRect(0, 0, w, h);
      const g = pen.createLinearGradient(at(rise - 25), 0, at(set + 25), 0), long = set - rise + 50, s = m => clamp(0, 1, m / long); for (const [m, c] of [[0, INK.night], [25, '#FF9A5C'], [95, '#FFE9B0'], [long - 95, '#FFE9B0'], [long - 25, '#FF9A5C'], [long, INK.night]]) g.addColorStop(s(m), c); pen.fillStyle = g; pen.fillRect(at(rise - 25), 0, at(set + 25) - at(rise - 25), h);
      const cells = app.cellsOfDay?.(scene.time.day); if (cells) for (const [a, b, ink] of cells) { pen.fillStyle = ink; pen.fillRect(Math.floor(at(a)), 0, Math.ceil(at(b) - at(a)) + 1, h); }
      pen.fillStyle = INK.night; for (let m = 360; m < 1320; m += 60) { const x = Math.round(at(m)); const dark = m < rise || m > set; pen.fillStyle = dark ? '#FFFFFF66' : '#241F5566'; pen.fillRect(x, m % 180 ? h * .72 : h * .45, k, h); }
    } else {
      const starts = MONTH_STARTS(YEAR); pen.font = `600 ${11.5 * k}px Kumbh, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      for (let m = 0; m < 12; m++) { const a = starts[m] / 365 * w, b = starts[m + 1] / 365 * w; pen.fillStyle = m % 2 ? '#FFFFFF' : '#ECEAFB'; pen.fillRect(a, 0, b - a + 1, h); pen.fillStyle = INK.night; pen.fillText('JFMAMJJASOND'[m], (a + b) / 2, h / 2 + k); }
    }
  }
}

if (scene) {
  new ResizeObserver(() => strips()).observe($('bande-jour'));
  $('heure').addEventListener('input', e => { stop(); setTime(scene.time.day, +e.target.value); }); $('jour').addEventListener('input', e => { stop(); setTime(+e.target.value, scene.time.minutes); });
  scene.addEventListener('time', () => { stop(); setTime(scene.time.day, scene.time.minutes, { quiet: true }); });
  scene.addEventListener('grab', () => { stop(); body.classList.add('tenu'); });
  scene.addEventListener('drawn', () => { $('heure-soleil').style.transform = $('soleil').style.transform + ' translate(-50%, 27px)'; $('heure-soleil').hidden = $('soleil').hidden || app.view === 'lieu' && !scene.held; $('glisser').hidden = $('soleil').hidden || app.view === 'lieu' || body.classList.contains('tenu'); $('glisser').style.transform = $('soleil').style.transform + ' translate(-50%, 58px)'; });
  for (const m of marks) m.b.addEventListener('click', () => { stop(); setTime(m.day, scene.time.minutes < 420 || scene.time.minutes > 1100 ? 780 : scene.time.minutes); });
  $('marche').addEventListener('click', () => playing ? stop() : play());
  addEventListener('resize', () => strips());
}
let playing = null;
/** The day goes by, from sunrise to sunset. */
function play() {
  const day = scene.time.day, { rise, set } = dayOf(YEAR, day, scene.place.lat, scene.place.lon), start = scene.time.minutes >= set - 20 || scene.time.minutes < rise ? rise - 10 : scene.time.minutes; let before = null, m = start; const mine = playing = {}; $('marche').setAttribute('aria-pressed', 'true');
  const step = t => { if (playing !== mine) return; if (before !== null) m += Math.min(90, t - before) * .058; before = t; if (m > set + 12) { setTime(day, Math.round(set)); return stop(); } setTime(day, Math.min(1320, m)); requestAnimationFrame(step); }; requestAnimationFrame(step);
}
function stop() { if (!playing) return; playing = null; $('marche').setAttribute('aria-pressed', 'false'); setTime(scene.time.day, Math.round(scene.time.minutes / 5) * 5); }

// ——— the front page: a village in the round, and the day going by over it ———

let home;
async function front() {
  app.view = 'accueil'; body.dataset.vue = 'accueil'; body.classList.remove('vide'); $('fiche').hidden = true; document.title = front.title; scene.table = false; scene.side = 'right';
  home ??= await village(new URL('./bram.bin', import.meta.url)).catch(e => { console.error(e); return null; }); if (!home || app.view !== 'accueil') return;
  Object.assign(scene.model.camera, { turn: 25, tilt: 33, x: 0, y: 0, z: 0 }); scene.model.photoMix = 0; scene.model.setLayer(null); scene.place = home;
  const good = dayOf(YEAR, TODAY, home.lat, home.lon), end = now.minutes > good.rise + 60 && now.minutes < good.set - 60 ? now.minutes : 870; // at night, the middle of the afternoon
  setTime(TODAY, Math.round(still.matches ? end : good.rise + 30));
  const up = scene.show(home, { open: home.open }); strips(); if (still.matches) return;
  await up; const from = good.rise + 30, mine = playing = {}; await scene.animate(3600, t => { if (playing === mine) setTime(TODAY, from + (end - from) * (1 - (1 - t) ** 3)); }, 'heure'); if (playing === mine) { playing = null; setTime(TODAY, Math.round(end / 5) * 5); }
}
front.title = document.title;

// ——— addresses ———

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
$('ici').addEventListener('click', () => {
  if (!navigator.geolocation) return say('Votre navigateur ne donne pas la position. Tapez l’adresse.'); say('Recherche de votre position…');
  navigator.geolocation.getCurrentPosition(async ({ coords }) => { const label = await nearest(coords.longitude, coords.latitude).catch(() => null); go({ lon: coords.longitude, lat: coords.latitude, label: label ? 'Près du ' + label : 'Autour de vous' }); }, () => say('Position refusée ou introuvable. Tapez l’adresse.'), { enableHighAccuracy: true, timeout: 12000 });
});
for (const b of document.querySelectorAll('[data-lieu]')) b.addEventListener('click', () => { const [x, y] = b.dataset.lieu.split(',').map(Number), [lon, lat] = fromLambert(x, y); go({ lon, lat, x, y, label: b.dataset.nom }); });
$('autre-adresse').addEventListener('click', () => { location.hash = ''; front(); setTimeout(() => field.select(), 60); });

// ——— a place ———

/** One more of something today, for the server's daily counters: only the word is sent. */
app.count = what => { if (!navigator.webdriver) navigator.sendBeacon?.('/api/compte/' + what); };

function go({ lon, lat, label, x, y }) {
  show([]); if (!(lon > -5.6 && lon < 9.9 && lat > 41.2 && lat < 51.3)) return say('Pour le moment, seulement la France métropolitaine et la Corse.');
  if (x === undefined) [x, y] = toLambert(lon, lat); x = Math.round(x); y = Math.round(y); app.label = label ?? ''; const hash = `#${x},${y}`; if (location.hash.split(';')[0] !== hash) history.pushState({ label: app.label }, '', hash); arrive(x, y);
}
let coming, serial = 0;
async function arrive(x, y, study = null) {
  if (!scene) return; coming?.abort(); const mine = coming = new AbortController(); stop(); say('');
  app.view = 'lieu'; body.dataset.vue = 'lieu'; body.classList.remove('vide'); scene.table = true; scene.side = 'right'; app.place = app.now = app.version = null; $('fiche').hidden = false; $('lieu-nom').textContent = app.label || 'Un endroit en France'; document.title = `${app.label || 'Un endroit en France'} : combien de soleil`; app.crew?.clear(); app.crew ??= new Crew(); scrollTo(0, 0);
  const tool = await import('./tool.mjs').catch(e => { console.error(e); }); if (mine.signal.aborted) return; if (!tool) { $('p-endroit').textContent = 'Le site vient de changer. Rechargez la page.'; return; } tool.wire(app); app.panels.endroit.waiting('Les toits et les arbres arrivent de l’IGN…'); scene.sink(); const opening = openPlace(x, y, { signal: mine.signal });
  try {
    const place = await opening.first; if (mine.signal.aborted) return; app.place = place; scene.model.photoMix = 0; $('vue-photo').setAttribute('aria-pressed', 'false'); scene.model.setLayer(null); Object.assign(scene.model.camera, { turn: 195, tilt: 46 });
    const noon = scene.time.minutes < 500 || scene.time.minutes > 1080; scene.place = place; setTime(TODAY, noon ? 840 : Math.round(scene.time.minutes / 5) * 5); scene.show(place); app.panels.endroit.waiting('Il manque encore les rues voisines et les collines…');
    await opening.whole; if (mine.signal.aborted) return;
    app.version = app.now = { name: `lieu-${++serial}`, place, year: YEAR }; scene.model.setAround(place.around); scene.wake(); app.panels.endroit.ready(); if (study) app.restore(study); if (app.mode !== 'endroit') app.panels[app.mode].enter(); app.bought?.();
    app.crew.hills(app.now).then(h => { if (!mine.signal.aborted) scene.setHills(h); }); app.crew.open(app.now).then(open => { if (!mine.signal.aborted) { place.open = open; scene.model.setOpen(open); scene.wake(); } });
  } catch (e) {
    if (mine.signal.aborted) return; console.error(e); body.classList.toggle('vide', !app.place); const none = e instanceof DataError && e.status === 404;
    app.panels.endroit.fault(none ? 'L’IGN n’a pas de relevé des hauteurs à cet endroit. Essayez une adresse voisine, en France métropolitaine ou en Corse.' : 'Les serveurs de l’IGN ne répondent pas pour le moment. Réessayez dans une minute.', none ? null : () => arrive(x, y, study));
  }
}
function route() {
  const study = unpack(location.hash); if (!study) { if (app.view !== 'accueil') front().then(() => { if (location.hash.length > 1) document.querySelector(CSS.escape ? '#' + CSS.escape(location.hash.slice(1)) : 'body')?.scrollIntoView(); }); return; }
  const { x, y } = study; app.label = history.state?.label ?? ''; arrive(x, y, study); if (!app.label) nearest(...fromLambert(x, y)).then(l => { if (l && !app.label) { app.label = 'Près du ' + l; $('lieu-nom').textContent = app.label; document.title = `${app.label} : combien de soleil`; } }).catch(() => {});
}
addEventListener('popstate', () => { if (scene) route(); });

$('rideau').addEventListener('input', e => { $('deux').style.setProperty('--coupe', e.target.value + '%'); });

// ——— how the model is looked at ———

$('vue-photo').addEventListener('click', async () => {
  const on = $('vue-photo').getAttribute('aria-pressed') !== 'true', place = app.place; if (!place) return; $('vue-photo').setAttribute('aria-pressed', String(on));
  if (on && !place.photo) { try { place.photo = await photograph(place.x, place.y); scene.model.setPhoto(place.photo); } catch { $('vue-photo').setAttribute('aria-pressed', 'false'); return; } }
  if (app.place !== place) return; if (on) scene.model.setPhoto(place.photo); const from = scene.model.photoMix; scene.animate(still.matches ? 1 : 420, t => { scene.model.photoMix = from + ((on ? 1 : 0) - from) * t; });
});
$('vue-dessus').addEventListener('click', () => { const on = $('vue-dessus').getAttribute('aria-pressed') !== 'true'; $('vue-dessus').setAttribute('aria-pressed', String(on)); scene.glide(on ? { tilt: 89.9, turn: 180 } : { tilt: 46, turn: 195 }); });
$('vue-plus').addEventListener('click', () => scene.glide({ far: Math.max(38, scene.model.camera.far * .62) }, 350)); $('vue-moins').addEventListener('click', () => { const far = scene.model.camera.far / .62; if (far >= scene.home) { scene.glide({ far: scene.home, x: 0, y: 0, z: 0 }, 450).then(() => { scene.free = false; }); } else scene.glide({ far }, 350); });

Object.assign(app, { setTime, stop, strips, toDegrees: fromLambert, dayLength(m) { const { rise, set } = dayOf(YEAR, MONTH_STARTS(YEAR)[m] + 14, app.place.lat, app.place.lon); return set - rise; } });
app.count('visite');
if (scene) { window.soleil = app; if (location.search.includes('recu=')) app.returning = (await import('./dossier.mjs')).comeBack(app); document.fonts.ready.then(route); if (app.receipt) say('Votre paiement est arrivé, mais ce navigateur n’a pas gardé le lieu. Retapez l’adresse : le dossier se fera sans payer de nouveau.'); }
