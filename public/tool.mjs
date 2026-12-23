// The panel beside the model: one spot, the whole map, a project next door, the file to keep.
import { pack } from './lien.mjs';
import { KIND, buildings, flights } from './data.mjs';
import { STATE } from './skyline.mjs';
import { calendarPixels, hours, time, dayName, dayOn, MONTHS, MONTH_STARTS, side, INK, FROM, TO, EVERY, SLOTS, rampAt, rampCss, fr } from './charts.mjs';
import { spotAt, windowAt, nameOf, sunOf, total, season, light, minutesOn, monthsText, WHAT, FLOOR, LEAVES } from './spots.mjs';
import { usual } from './clouds.mjs';
import { projectPanel } from './project.mjs';
import { dossierPanel } from './dossier.mjs';

const $ = id => document.getElementById(id), LETTERS = [...'JFMAMJJASOND'], n0 = v => Math.round(v).toLocaleString('fr-FR');
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v === undefined || v === null || v === false) continue; else if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list' && k !== 'style') n[k] = v; else n.setAttribute(k, v === true ? '' : v); n.append(...kids.flat().filter(q => q !== null && q !== undefined && q !== false).map(q => typeof q === 'string' ? fr(q) : q)); return n; };
export const pills = (label, choices, value, tell) => { const box = el('div', { class: 'pastilles', role: 'group', 'aria-label': label }); for (const [key, text] of choices) box.append(el('button', { type: 'button', 'aria-pressed': String(key === value), onclick: () => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.key === String(key))); tell(key); }, 'data-key': key }, text)); return box; };
const COLOURS = { [STATE.tree]: INK.tree, [STATE.building]: INK.building, [STATE.relief]: INK.relief, [STATE.wall]: INK.wall, [STATE.sun]: INK.sun, [STATE.night]: INK.night };

export function wire(app) {
  if (app.wired) { app.reset(); return; } app.wired = true; const scene = app.scene, model = scene.model; let bothered;
  Object.assign(app, { spots: [], current: null, leaves: 'toujours', open: true });

  // ——— tabs ———
  const tabs = ['endroit', 'carte', 'projet', 'dossier'], tab = m => $('o-' + m);
  app.show = mode => { if (app.mode !== mode) app.panels[app.mode]?.leave?.(); app.mode = mode; for (const m of tabs) { tab(m).setAttribute('aria-selected', String(m === mode)); tab(m).tabIndex = m === mode ? 0 : -1; $('p-' + m).hidden = m !== mode; } app.panels[mode]?.enter?.(); };
  tabs.forEach((m, i) => { tab(m).addEventListener('click', () => app.show(m)); tab(m).addEventListener('keydown', e => { const to = { ArrowRight: i + 1, ArrowLeft: i + 3 }[e.key]; if (to !== undefined) { const next = tabs[to % 4]; app.show(next); tab(next).focus(); } }); });

  // ——— spots and their pins ———
  const pins = $('reperes');
  app.reset = () => { clearTimeout(noting); for (const s of app.spots) s.pin.remove(); app.spots = []; app.current = null; app.leaves = 'toujours'; app.map = null; app.cellsOfDay = null; app.usual = null; app.flights = null; app.panels.projet?.reset?.(); app.panels.dossier?.reset?.(); app.show('endroit'); };
  /** The web address always holds the whole study: reloading, a bookmark or a link sent to somebody brings it all back. */
  let noting = null, outlines = null; const study = () => { const { blocks = [], touches = [] } = app.panels.projet.state(); return pack(app.place, { spots: app.spots, blocks, touches, leaves: app.leaves }); };
  app.note = () => { clearTimeout(noting); noting = setTimeout(() => { if (app.view === 'lieu' && app.now) history.replaceState(history.state, '', study()); }, 500); }; app.link = () => location.origin + '/' + study();
  app.restore = async study => {
    const place = app.place; app.leaves = study.leaves; for (const s of study.spots) { const at = { x: s.x, y: s.y, z: model.height(s.x, s.y), wall: false }; app.add(at, s.name || undefined, s.sort === 'fenetre' ? windowAt(place, s.x, s.y, s.facing, 0, s.up) : null); }
    if (study.blocks.length || study.touches.length) { if (study.touches.length) await outlines; if (app.place === place) { app.panels.projet.restore(study); if (app.spots.length) app.show('projet'); } }
  };
  app.add = (hit, name, ready = null) => {
    if (app.spots.length >= 6) app.remove(app.spots[0]); if (!app.spots.length && !name) app.count('endroit'); const spot = { ...(ready ?? spotAt(app.place, hit, model.base)), id: (app.serial = (app.serial ?? 0) + 1) }; spot.name = name ?? nameOf(spot, app.spots);
    spot.pin = el('button', { class: 'epingle', type: 'button' }, el('span')); drag(spot); app.spots.push(spot); pins.append(spot.pin); choose(spot); return spot;
  };
  app.remove = spot => { app.note(); spot.pin.remove(); app.spots = app.spots.filter(s => s !== spot); if (app.current === spot) choose(app.spots[app.spots.length - 1] ?? null); else number(); };
  const number = () => app.spots.forEach((s, i) => { s.pin.firstChild.textContent = i + 1; s.pin.setAttribute('aria-label', `${s.name}, endroit ${i + 1}`); s.pin.setAttribute('aria-pressed', String(s === app.current)); });
  function choose(spot) { app.current = spot; number(); if (spot) { scene.setDome(spot.x, spot.y, spot.z - model.base); work(spot); } else { scene.setDome(); app.cellsOfDay = null; } app.panels.endroit.draw(); app.strips(); app.panels[app.mode]?.chosen?.(); }
  app.choose = choose;
  /** The year of a spot. While a pin is dragged only the last place asked for is calculated. */
  async function work(spot) {
    app.note(); if (!app.now) { spot.wanting = true; return; } if (spot.busy) { spot.again = true; return; } spot.busy = true;
    do { spot.again = false; const version = app.now, asked = { x: app.place.x + spot.x, y: app.place.y + spot.y, z: spot.z, facing: spot.facing, from: spot.from }; let got;
      try { got = await app.crew.spot(version, asked); if (app.before) spot.before = (await app.crew.spot(app.before, asked)); else spot.before = null; } catch (e) { console.error(e); spot.busy = false; return; }
      if (!app.spots.includes(spot)) return; spot.result = got; if (spot === app.current) { app.cellsOfDay = day => runs(got.year.cells, day); app.panels.endroit.draw(); app.strips(); } app.panels[app.mode]?.fresh?.(spot);
    } while (spot.again); spot.busy = false;
  }
  app.work = work; app.again = () => { for (const s of app.spots) work(s); };
  /** Once every spot has its year. Refuses when the place changes meanwhile. */
  app.settled = async () => { const place = app.place, end = Date.now() + 90000; while (app.spots.some(s => !s.result || s.busy)) { if (app.place !== place || Date.now() > end) throw new Error('the spots are not ready'); await new Promise(ok => setTimeout(ok, 80)); } };
  const runs = (cells, day) => { const out = []; let from = 0; for (let s = 1; s <= SLOTS; s++) if (s === SLOTS || cells[day * SLOTS + s] !== cells[day * SLOTS + from]) { const c = cells[day * SLOTS + from]; if (c) out.push([from * EVERY, s * EVERY, COLOURS[c]]); from = s; } return out; };
  function drag(spot) {
    let grip = null; const pin = spot.pin, move = e => { const r = scene.canvas.getBoundingClientRect(), hit = model.pick(e.clientX - r.left - grip.dx, e.clientY - r.top - grip.dy); if (!hit) return; const next = spotAt(app.place, hit, model.base); if (next.sort !== spot.sort && /^(Jardin|Fenêtre|Toit|Sous l’arbre|Au bord de l’eau)( \d)?$/.test(spot.name)) spot.name = nameOf(next, app.spots.filter(s => s !== spot)); Object.assign(spot, next); scene.setDome(spot.x, spot.y, spot.z - model.base); work(spot); };
    pin.addEventListener('pointerdown', e => { pin.setPointerCapture(e.pointerId); const p = model.project(spot.x, spot.y, spot.z - model.base), r = scene.canvas.getBoundingClientRect(); grip = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left - p.x, dy: e.clientY - r.top - p.y, far: false }; e.preventDefault(); });
    pin.addEventListener('pointermove', e => { if (!grip) return; if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 5) { if (!grip.far && app.current !== spot) choose(spot); grip.far = true; } if (grip.far) move(e); });
    for (const end of ['pointerup', 'pointercancel']) pin.addEventListener(end, () => { if (grip && !grip.far) { choose(spot); app.show(app.mode === 'carte' ? 'carte' : app.mode); } grip = null; });
    pin.addEventListener('keydown', e => { const by = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }[e.key]; if (by) { e.preventDefault(); const hit = { x: spot.x + by[0], y: spot.y + by[1], wall: false }; hit.z = model.height(hit.x, hit.y); Object.assign(spot, spotAt(app.place, hit, model.base)); scene.setDome(spot.x, spot.y, spot.z - model.base); work(spot); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(spot); } });
  }
  scene.addEventListener('drawn', () => { if (app.view !== 'lieu') { for (const s of app.spots) s.pin.hidden = true; return; } for (const s of app.spots) { const p = model.project(s.x, s.y, s.z - model.base); s.pin.hidden = !p; if (!p) continue; s.pin.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; if (!scene.fingers.size) { const hit = model.pick(p.x, p.y), eye = model.eye, near = hit ? Math.hypot(hit.x - eye[0], hit.y - eye[1], hit.z - eye[2]) : Infinity, own = Math.hypot(s.x - eye[0], s.y - eye[1], s.z - model.base - eye[2]); s.pin.classList.toggle('derriere', near < own - 2.5); } } });
  scene.addEventListener('pick', ({ detail }) => { const mine = app.panels[app.mode]?.pick; if (mine) return mine(detail); if (app.mode === 'dossier') app.show('endroit'); app.add(detail); });

  app.panels.endroit = spotPanel(app); app.panels.carte = mapPanel(app); app.panels.projet = projectPanel(app); app.panels.dossier = dossierPanel(app);
  app.panels.endroit.ready = () => { const place = app.place; app.count('maquette'); outlines = buildings(place.x, place.y).then(b => { place.buildings = b; }, () => {}); app.facts = Promise.allSettled([outlines, usual(place.lat, place.lon, place.level).then(u => { if (app.place === place) { app.usual = u; app.panels.endroit.draw(); } }), flights(place.x, place.y).then(f => { if (app.place === place) { app.flights = f; app.panels.endroit.draw(); } })]); app.panels.endroit.state = null; app.panels.endroit.draw(); for (const s of app.spots) if (s.wanting) { s.wanting = false; work(s); } };
  addEventListener('resize', () => { clearTimeout(bothered); bothered = setTimeout(() => app.panels.endroit.tick(), 120); });
  app.reset();
}

// ——— one spot ———

function spotPanel(app) {
  const box = $('p-endroit'), scene = app.scene, year = app.year, fill = (...kids) => box.replaceChildren(...kids.filter(Boolean)); let live = null;
  const panel = {
    state: null,
    waiting(text) { panel.state = { text }; panel.draw(); }, fault(text, again) { panel.state = { fault: text, again }; panel.draw(); },
    draw() {
      const spot = app.current; live = null;
      if (panel.state?.fault) return fill(el('h2', {}, 'Rien à montrer ici'), el('p', {}, panel.state.fault), panel.state.again && el('button', { class: 'plein', type: 'button', onclick: panel.state.again }, 'Réessayer'));
      if (!spot) return fill(el('h2', {}, 'Touchez un endroit de la maquette'), el('p', {}, 'Une terrasse, un carré de potager, une fenêtre, un toit : ses heures de soleil s’affichent ici, mois par mois.'), el('p', { class: 'petit' }, 'Glissez pour tourner la table. La molette ou deux doigts pour approcher. Le bouton Photo aide à se repérer.'), (app.place?.coarse || app.flights?.laser) && el('p', { class: 'petit' }, dated(app)), panel.state && el('p', { class: 'attente', role: 'status' }, panel.state.text));
      const name = el('input', { class: 'nom', value: spot.name, maxLength: 40, 'aria-label': 'Nom de cet endroit', list: 'noms', oninput: e => { spot.name = e.target.value || 'Endroit'; app.note(); const b = box.querySelector('[data-key="' + spot.id + '"]'); if (b) b.textContent = label(spot); } });
      const label = s => `${app.spots.indexOf(s) + 1}. ${s.name}`, several = app.spots.length > 1 && pills('Vos endroits', app.spots.map(s => [s.id, label(s)]), spot.id, id => app.choose(app.spots.find(s => s.id === id)));
      const names = el('datalist', { id: 'noms' }, ...['Terrasse', 'Potager', 'Balcon', 'Salon', 'Cuisine', 'Chambre', 'Piscine', 'Véranda', 'Pelouse', 'Serre', 'Panneaux solaires'].map(value => el('option', { value })));
      if (!spot.result) return fill(several, name, names, el('p', { class: 'attente', role: 'status' }, panel.state?.text ?? 'Calcul de l’année…'));
      const { year: Y, sky, obstacles } = spot.result, months = sunOf(Y, app.leaves), keep = box.scrollTop, share = app.usual?.share, warm = season(months), kind = light(months);
      const where = spot.sort === 'fenetre' ? `Façade ${side(spot.facing).replace(/^(au |à l’)/, '')}, ${FLOOR(spot.up)}.` : spot.sort === 'arbre' ? 'Au sol, sous un arbre : le relevé ne voit pas à travers les feuilles, le vrai chiffre est un peu plus haut.' : null;
      live = calendar(app, Y.cells); const now = el('p', { class: 'maintenant' });
      const bars = monthBars(app, spot), sky_ = el('canvas', { class: 'ciel', role: 'img', 'aria-label': 'Le ciel vu de cet endroit, avec ce qui le cache et la course du soleil' });
      const sunny = total(months), clouded = share && months.reduce((a, v, m) => a + v / 60 * [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m] * share[m], 0);
      fill(several, el('div', {}, name, names, where && el('p', { class: 'petit' }, where)),
        el('p', { class: 'grand' }, Math.max(...months) < 3 ? 'Jamais de soleil direct, à aucun moment de l’année.' : `${months[5] < 3 ? 'Aucun soleil' : hours(months[5]) + ' de soleil par jour'} en juin, ${months[11] < 3 ? 'aucun' : hours(months[11])} en décembre.`),
        spot.before && el('p', { class: 'petit' }, `Avec votre projet. Sans lui : ${hours(sunOf(spot.before.year, app.leaves)[5])} en juin, ${hours(sunOf(spot.before.year, app.leaves)[11])} en décembre.`),
        Math.max(...months) >= 3 && el('p', {}, el('strong', {}, spot.sort === 'fenetre' ? `${hours(minutesOn(Y.cells, dayOn(app.year, 3, 21), app.leaves, 2))} le 21 mars.` : `${kind}.`), spot.sort === 'fenetre' ? ' Comme repère, la norme européenne EN 17037 recommande au moins 1 h 30 un jour comme celui-là, et 4 h pour un niveau élevé.' : ` ${{ 'Plein soleil': 'Les jardiniers le comptent à partir de six heures en juin', 'Mi-ombre': 'C’est ce que les jardiniers comptent entre trois et six heures en juin', Ombre: 'Les jardiniers le disent sous trois heures en juin' }[kind]}. D’avril à septembre : ${hours(warm)} par jour en moyenne.`),
        live.node, keys(Y), now, el('h3', {}, 'Combien par jour, mois par mois'), bars.node, Y.year.tree > 4 && el('p', {}, 'Les arbres enlèvent ', el('strong', {}, `${n0(Y.year.tree)} heures`), ' par an à cet endroit. Comment les compter ?'), Y.year.tree > 4 && pills('Compter les arbres', [['toujours', 'Toujours verts'], ['hiver', 'Nus en hiver'], ['sans', 'Sans arbres']], app.leaves, v => { app.leaves = v; app.note(); panel.draw(); }),
        share && el('p', { class: 'petit' }, `Par ciel clair, ${n0(sunny)} heures de soleil dans l’année. Avec les nuages habituels, comptez-en environ ${n0(clouded / 10) === '0' ? n0(clouded) : (Math.round(clouded / 10) * 10).toLocaleString('fr-FR')}, d’après les mesures de Météo-France de 1991 à 2020 autour d’ici.`),
        obstacles.length > 0 && el('h3', {}, 'Ce qui cache le soleil'), obstacles.length > 0 && el('ul', { class: 'obstacles' }, ...obstacles.map(o => el('li', {}, el('span', {}, o.kind === KIND.relief ? `Relief ${o.side}` : `${WHAT[o.kind]} à ${o.far < 10 ? Math.max(1, Math.round(o.far)) : Math.round(o.far / 5) * 5} m ${o.side}`), el('strong', {}, `${n0(o.hours)} h par an`), el('span', { class: 'petit' }, monthsText(o.when))))),
        el('h3', {}, 'Le ciel vu d’ici'), sky_, el('p', { class: 'petit' }, 'De l’est à l’ouest en passant par le sud : ce qui dépasse de l’horizon et les chemins du soleil en juin, en mars et en décembre. En rouge, celui du jour choisi.'),
        el('p', { class: 'petit' }, el('a', { href: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${wgs(app, spot)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Voir la rue dans Google Street View'), '. Google reçoit alors la position de cet endroit.'), app.flights?.laser && el('p', { class: 'petit' }, dated(app)),
        el('button', { class: 'lien', type: 'button', onclick: () => app.remove(spot) }, 'Retirer cet endroit'));
      box.scrollTop = keep; live.now = now; live.sky = sky_; live.result = spot.result; live.bars = bars; live.spot = spot; panel.tick();
    },
    /** The hour or the day has changed. */
    tick() {
      if (!live) return; const { day, minutes } = scene.time; live.at(day, minutes); live.bars.at(day); drawSky(app, live.sky, live.result.sky, live.spot);
      const s = live.result.year.cells[day * SLOTS + Math.min(SLOTS - 1, Math.floor(minutes / EVERY))], sun = scene.sun(), { sky } = live.result, a = Math.round(sun.az * sky.n / 360) % sky.n, far = sky.dist[a], at = far < 10 ? Math.max(1, Math.round(far)) : Math.round(far / 5) * 5;
      live.now.textContent = fr(`Le ${dayName(year, day)} à ${time(minutes)} : ` + (s === STATE.sun ? 'au soleil.' : s === STATE.night ? 'le soleil est sous l’horizon.' : s === STATE.wall ? 'le soleil est derrière la façade.' : s === STATE.relief ? `à l’ombre du relief, ${side(sun.az)}.` : s === STATE.tree ? `à l’ombre d’un arbre, à ${at} m ${side(sun.az)}.` : `à l’ombre d’un bâtiment, à ${at} m ${side(sun.az)}.`));
    },
  };
  return panel;
}
const dated = app => app.place.coarse ? 'Ici, le laser de l’IGN n’est pas encore passé : les hauteurs viennent de photographies aériennes, moins précises.' : `Les hauteurs datent de ${app.flights.laser}. Ce qui a été construit, planté ou coupé depuis manque : l’onglet « Un projet » permet de l’ajouter.`;
const wgs = (app, spot) => { const [lon, lat] = app.toDegrees(app.place.x + spot.x, app.place.y + spot.y); return `${lat.toFixed(6)},${lon.toFixed(6)}`; };
const keys = Y => el('ul', { class: 'cles' }, ...[[INK.sun, 'Soleil', true], [INK.tree, 'Ombre d’un arbre', Y.year.tree > 0], [INK.building, Y.year.wall > 0 ? 'Ombre d’un bâtiment ou derrière la façade' : 'Ombre d’un bâtiment', Y.year.building + Y.year.wall > 0], [INK.relief, 'Ombre du relief', Y.year.relief > 2], [INK.night, 'Nuit', true]].filter(k => k[2]).map(([c, t]) => el('li', {}, el('i', { style: `background:${c}` }), t)));

/** One column a day, one row every five minutes: the whole year at a glance, and a way to choose the hour. */
function calendar(app, cells) {
  const sheet = el('canvas'), pic = calendarPixels(cells, app.year, LEAVES[app.leaves]); sheet.width = pic.width; sheet.height = pic.height; sheet.getContext('2d').putImageData(new ImageData(pic.data, pic.width, pic.height), 0, 0);
  const line = el('span', { class: 'croix v' }), dot = el('span', { class: 'croix o' }), area = el('div', { class: 'aire' }, sheet, line, dot), span = (TO - FROM) * 60;
  const node = el('figure', { class: 'calendrier' }, ...[6, 9, 12, 15, 18, 21].map(h => el('span', { class: 'h', style: `top:calc(${(h - FROM) / (TO - FROM)} * var(--haut))` }, `${h} h`)), area, el('div', { class: 'm', 'aria-hidden': 'true' }, ...LETTERS.map(l => el('span', {}, l))));
  node.setAttribute('role', 'img'); node.setAttribute('aria-label', 'Calendrier de l’année : pour chaque jour et chaque heure, soleil ou ombre');
  const set = e => { const r = area.getBoundingClientRect(), days = pic.width; app.setTime(Math.max(0, Math.min(364, Math.floor((e.clientX - r.left) / r.width * days))), Math.max(300, Math.min(1320, Math.round((FROM * 60 + (e.clientY - r.top) / r.height * span) / 5) * 5))); }; let down = false;
  area.addEventListener('pointerdown', e => { down = true; if (e.pointerType === 'mouse') area.setPointerCapture(e.pointerId); app.stop(); set(e); }); area.addEventListener('pointermove', e => { if (down) set(e); }); for (const end of ['pointerup', 'pointercancel']) area.addEventListener(end, () => { down = false; });
  return { node, at(day, minutes) { const x = (day + .5) / pic.width * 100, y = (minutes - FROM * 60) / span * 100; line.style.left = dot.style.left = x + '%'; dot.style.top = y + '%'; } };
}

/** Twelve columns: the length of the day in pale, the sun in yellow, what the trees take in green. */
function monthBars(app, spot) {
  const Y = spot.result.year, months = sunOf(Y, app.leaves), long = MONTHS.map((_, m) => app.dayLength(m)), most = 16.5 * 60, node = el('ol', { class: 'mois' }), said = el('p', { class: 'dit' }), starts = MONTH_STARTS(app.year);
  const text = m => { const tree = Y.sun[m] + Y.tree[m] - months[m]; return fr(`${MONTHS[m][0].toUpperCase() + MONTHS[m].slice(1)} : ${months[m] < 3 ? 'pas de soleil' : hours(months[m]) + ' de soleil par jour'}${tree > 6 ? `, ${hours(tree)} de plus sans les arbres` : ''}, sur ${hours(long[m])} de jour.`); };
  MONTHS.forEach((name, m) => { const tree = Math.max(0, Y.sun[m] + Y.tree[m] - months[m]); node.append(el('li', {}, el('button', { type: 'button', 'aria-label': text(m), onclick: () => { app.stop(); app.setTime(starts[m] + 14, app.scene.time.minutes); }, onpointerenter: () => { said.textContent = text(m); } }, el('span', { class: 'duree', style: `height:${long[m] / most * 100}%` }), tree > 2 && el('span', { class: 'barre', style: `height:${tree / most * 100}%;background:${INK.tree}` }), months[m] > 1 && el('span', { class: 'barre', style: `height:${months[m] / most * 100}%;background:${INK.sun}` })), el('b', { 'aria-hidden': 'true' }, LETTERS[m]))); });
  return { node: el('div', {}, node, said), at(day) { const m = new Date(Date.UTC(app.year, 0, 1 + day)).getUTCMonth(); if (m === this.m) return; this.m = m;[...node.children].forEach((li, i) => li.classList.toggle('choisi', i === m)); said.textContent = text(m); } };
}
/** The skyline as one would see it turning from the east to the west, and the sun's paths over it. */
export function drawSky(app, canvas, sky, spot, { width = canvas.clientWidth, ratio = Math.min(2, devicePixelRatio || 1), today = true, tall: share = .46 } = {}) {
  const scene = app.scene, w = width || 380, h = Math.round(w * share), pen = canvas.getContext('2d'); if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); canvas.style.height = h + 'px'; } pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  const A = 45, B = 315, foot = h - 20, tall = 74, X = az => (az - A) / (B - A) * w, Y = e => foot - e / tall * (foot - 4); pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#FFF6DC'; pen.fillRect(0, 0, w, foot);
  const fill = (values, colour, only) => { pen.fillStyle = colour; for (let x = 0; x < w; x += .5) { const a = Math.round((A + x / w * (B - A)) * sky.n / 360) % sky.n; if (!only || only(a)) pen.fillRect(x, Y(Math.min(tall, values[a])), .9, foot - Y(Math.min(tall, values[a]))); } };
  fill(sky.el, INK.tree, a => sky.el[a] > sky.hard[a] + .3); fill(sky.hard, INK.building, a => sky.kind[a] !== KIND.relief); fill(sky.hard, INK.relief, a => sky.kind[a] === KIND.relief);
  const path = (day, colour, wide) => { pen.strokeStyle = colour; pen.lineWidth = wide; pen.beginPath(); let on = false; for (let m = 240; m < 1330; m += 6) { const s = scene.sun(day, m); if (s.el < 0 || s.az < A || s.az > B) { on = false; continue; } if (on) pen.lineTo(X(s.az), Y(s.el)); else { pen.moveTo(X(s.az), Y(s.el)); on = true; } } pen.stroke(); };
  for (const month of [6, 3, 12]) path(dayOn(app.year, month, 21), INK.ink, 1.1);
  if (today) { const { day, minutes } = scene.time; path(day, INK.pin, 2.4); const s = scene.sun(day, minutes); pen.font = '600 11.5px Kumbh, sans-serif'; pen.textAlign = 'center'; for (const t of [360, 540, 720, 900, 1080, 1200]) { const q = scene.sun(day, t); if (q.el < 1 || q.az < A + 6 || q.az > B - 6) continue; pen.fillStyle = INK.pin; pen.beginPath(); pen.arc(X(q.az), Y(q.el), 2.8, 0, 7); pen.fill(); pen.fillStyle = INK.ink; const text = `${t / 60} h`, tw = pen.measureText(text).width; pen.fillStyle = '#FFFFFFD8'; pen.fillRect(X(q.az) - tw / 2 - 3, Y(q.el) - 21, tw + 6, 14); pen.fillStyle = INK.ink; pen.fillText(text, X(q.az), Y(q.el) - 10); } if (s.el > 0 && s.az > A && s.az < B) { pen.fillStyle = INK.pin; pen.beginPath(); pen.arc(X(s.az), Y(s.el), 7.5, 0, 7); pen.fill(); pen.strokeStyle = '#fff'; pen.lineWidth = 2; pen.stroke(); } }
  pen.fillStyle = INK.ink; pen.fillRect(0, foot, w, 1.5); pen.font = '600 12px Kumbh, sans-serif'; pen.textAlign = 'center'; for (const [az, t] of [[90, 'est'], [135, 'sud-est'], [180, 'sud'], [225, 'sud-ouest'], [270, 'ouest']]) { pen.fillRect(X(az) - .5, foot, 1, 5); pen.fillText(t, X(az), h - 3); } void spot;
}

// ——— the whole map ———

function mapPanel(app) {
  const box = $('p-carte'), scene = app.scene, PERIODS = [['potager', 'Avril à septembre', [3, 4, 5, 6, 7, 8]], ['annee', 'L’année', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], ['decembre', 'Décembre', [11]], ['mars', 'Mars', [2]], ['juin', 'Juin', [5]]]; let period = PERIODS[0], reading = null, values = null, running = null;
  const tip = el('span', { class: 'lecture', hidden: true }); $('reperes').append(tip);
  const mean = () => { const map = app.map.hours, cells = map.length / 12, out = new Float32Array(cells); let w = 0; for (const m of period[2]) { w += LENGTHS[m]; for (let k = 0, o = m; k < cells; k++, o += 12) out[k] += map[o] * LENGTHS[m]; } for (let k = 0; k < cells; k++) out[k] /= w; return out; };
  const paint = () => { values = mean(); const rgba = new Uint8Array(values.length * 4), ramp = Array.from({ length: 256 }, (_, i) => rampAt(i / 16)); for (let k = 0; k < values.length; k++) { const c = ramp[Math.min(255, values[k] * 16 | 0)]; rgba[4 * k] = c[0]; rgba[4 * k + 1] = c[1]; rgba[4 * k + 2] = c[2]; rgba[4 * k + 3] = 255; } scene.model.setLayer(rgba); scene.wake(); };
  const current = () => !!app.map && app.map.version === app.now && app.map.leaves === app.leaves;
  const panel = {
    enter() { panel.draw(); if (!app.now) return; if (current()) return paint(); compute(); },
    leave() { scene.model.setLayer(null); scene.wake(); tip.hidden = true; values = null; },
    draw() {
      const ready = current();
      box.replaceChildren(...[el('h2', {}, 'Le soleil partout à la fois'), el('p', {}, 'Combien d’heures de soleil par jour, tous les cinquante centimètres : sur l’herbe, les terrasses et les toits.'), pills('Période', PERIODS.map(p => [p[0], p[1]]), period[0], key => { period = PERIODS.find(p => p[0] === key); if (current()) paint(); }),
        el('div', {}, el('div', { class: 'echelle', style: `background:${rampCss()}` }), el('div', { class: 'graduations' }, ...[0, 3, 6, 9, 12].map(h => el('span', {}, `${h} h`)))), !ready && el('p', { class: 'attente', role: 'status', id: 'carte-attente' }, app.now ? 'Calcul des ombres de toute l’année…' : 'Il manque encore les rues voisines et les collines…'),
        ready && el('p', { class: 'petit' }, 'Passez sur la maquette pour lire un chiffre. Touchez pour voir le détail d’un endroit.'), ready && el('button', { class: 'plein', type: 'button', onclick: best }, 'Trouver le coin le plus ensoleillé'), ready && el('p', { class: 'petit' }, 'Cherché au sol, à moins de vingt mètres du centre de la vue.')].filter(Boolean));
    },
    pick(hit) { app.show('endroit'); app.add(hit); }, fresh() {}, chosen() {},
  };
  const LENGTHS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  async function compute() {
    const version = app.now, leaves = app.leaves; if (running?.version === version && running.leaves === leaves) return; const mine = running = { version, leaves }; app.count('carte'); try { const map = await app.crew.map(version, { bareMonths: LEAVES[leaves], tell: s => { const p = $('carte-attente'); if (p && running === mine) p.textContent = `Calcul des ombres de toute l’année… ${Math.round(s * 100)} %`; } }); if (running !== mine || app.now !== version) return; app.map = { version, leaves, hours: map }; if (app.mode === 'carte' && current()) { panel.draw(); paint(); } } catch (e) { console.error(e); const p = $('carte-attente'); if (p && running === mine) p.textContent = 'Le calcul n’a pas abouti. Rechargez la page.'; } finally { if (running === mine) running = null; }
  }
  /** The sunniest patches of ground, two metres wide, near the middle of the view, at least five metres apart. */
  function best() {
    const { x, y } = scene.model.camera, n = app.place.near.n, at = (i, j) => j * n + i, found = [], ci = Math.round((x + 150) * 2), cj = Math.round((150 - y) * 2), marks = [];
    for (let j = Math.max(3, cj - 40); j < Math.min(n - 3, cj + 40); j += 2) for (let i = Math.max(3, ci - 40); i < Math.min(n - 3, ci + 40); i += 2) { if (Math.hypot(i - ci, j - cj) > 40) continue; let s = 0, ok = true; for (let q = -2; q <= 2 && ok; q++) for (let p = -2; p <= 2; p++) { const k = at(i + p, j + q); if (app.place.kinds[k] !== KIND.ground || Math.abs(app.place.near.z[k] - app.place.near.z[at(i, j)]) > .5) { ok = false; break; } s += values[k]; } if (ok) marks.push([s / 25, i, j]); }
    marks.sort((a, b) => b[0] - a[0]); for (const m of marks) { if (found.every(f => Math.hypot(f[1] - m[1], f[2] - m[2]) > 10)) found.push(m); if (found.length === 1) break; }
    if (!found.length) return; const [, i, j] = found[0], hit = { x: i / 2 - 150, y: 150 - j / 2, wall: false }; hit.z = app.place.near.z[at(i, j)] - scene.model.base; app.show('endroit'); app.add(hit, 'Coin le plus ensoleillé');
  }
  scene.addEventListener('hover', ({ detail }) => { if (app.mode !== 'carte' || !values || !detail) { tip.hidden = true; return; } const n = app.place.near.n, i = Math.max(0, Math.min(n - 1, Math.round((detail.x + 150) * 2))), j = Math.max(0, Math.min(n - 1, Math.round((150 - detail.y) * 2))); reading = values[j * n + i]; tip.hidden = false; tip.textContent = `${hours(reading * 60)} par jour`; tip.style.transform = `translate(${scene.pointer[0] + 14}px, ${scene.pointer[1] - 34}px)`; });
  return panel;
}
