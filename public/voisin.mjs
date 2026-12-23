// « Le voisin construit » : a garden on the round table, the building you push around it, and the hours that go.
import { guide } from './guide.mjs';
import { MONTHS, hours, fr, rampAt } from './charts.mjs';
import { skies, minutes, ground, box, gap, place, HOUSE, TOWNS, YEAR } from './jardin.mjs';
import { table } from './plan.mjs';

guide('voisin', 'projet');
const $ = id => document.getElementById(id), make = (tag, set = {}, ...inside) => { const e = document.createElement(tag); Object.assign(e, set); e.append(...inside); return e; };
const RADIUS = 32, LAND = { x0: -10, x1: 10, y0: -5.4, y1: 13 }, state = { town: 'Paris', month: 11, block: place({ wide: 16, deep: 10, high: 9 }, 0, 10) }; let sky, before, wish = 10;
const facing = b => Math.atan2(-b.x, -b.y) * 180 / Math.PI, SIDES = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'], side = b => SIDES[Math.round((facing(b) + 180) / 45) % 8];

// ——— the table ———

const plan = table($('jardin'), { scale: 8.7, cx: 330, cy: 326, radius: RADIUS }), { top, course } = plan.base(); plan.flat('pelouse', [[LAND.x0, LAND.y0], [LAND.x1, LAND.y0], [LAND.x1, LAND.y1], [LAND.x0, LAND.y1]]);
const N = 2 * RADIUS, stain = plan.carpet(top, N, 1); plan.flat('dalle', [[-3, -2], [3, -2], [3, 2.6], [-3, 2.6]]); for (const seam of [[[-1, -2], [-1, 2.6]], [[1, -2], [1, 2.6]], [[-3, -.5], [3, -.5]], [[-3, 1], [3, 1]]]) plan.flat('joint', seam);
const layers = plan.draw('g'), home = plan.draw('g', { class: 'maison' }, layers), cat = plan.cat(layers), pin = plan.draw('g', { class: 'epingle-ici' }, layers), block = plan.draw('g', { class: 'projet', tabindex: 0, role: 'application', 'aria-label': 'Le bâtiment. Faites-le glisser autour de la terrasse ; au clavier, les quatre flèches le déplacent d’un mètre.' }, layers);
{ const [cx, cy] = plan.at(0, 0); plan.draw('circle', { cx, cy, r: 9 }, pin); } plan.solid(home, HOUSE, { ridge: 2.6 });

// ——— the months ———

const bars = MONTHS.map((name, m) => { const kept = make('i', { className: 'garde' }), lost = make('i', { className: 'perd' }), said = make('span'), b = make('button', { type: 'button' }, said, lost, kept, make('b', { textContent: name[0].toUpperCase() })); b.addEventListener('click', () => { state.month = m; show(); }); b.addEventListener('pointerenter', () => tell(m)); $('barres').append(b); return { b, kept, lost, said, name }; }); $('barres').addEventListener('pointerleave', () => tell(state.month));
let after = [];
function tell(m) {
  const a = after[m], all = before[m], gone = all - a, year = before.reduce((x, y) => x + y), left = after.reduce((x, y) => x + y);
  $('reste').textContent = fr(`En ${MONTHS[m]}, la terrasse ${gone ? `garde ${a ? hours(a) : 'zéro minute'} de soleil sur ${hours(all)}` : `ne perd rien de ses ${hours(all)} de soleil`}, par ciel clair. ${year - left ? `Sur l’année, elle en perd ${Math.max(1, Math.round((1 - left / year) * 100))} %.` : 'Sur l’année, elle ne perd rien.'}`);
}
const violet = rampAt(0).map(Math.round);
function show() {
  const b = state.block, solid = box(b), away = gap(b); after = sky.map(s => minutes(s, [HOUSE, solid], 0, 0));
  bars.forEach(({ b: button, kept, lost, said, name }, m) => { kept.style.setProperty('--part', after[m] / 860); lost.style.setProperty('--part', (before[m] - after[m]) / 860); button.setAttribute('aria-pressed', String(m === state.month)); said.textContent = m === state.month ? fr(hours(after[m])) : ''; button.setAttribute('aria-label', fr(`${name} : ${hours(after[m])} sur ${hours(before[m])}`)); });
  const g = ground(sky[state.month], [HOUSE], [solid], N, 1); let best = -1, bed = null;
  stain(data => { for (let i = 0; i < N * N; i++) {
    data.set([...violet, Math.min(235, g.lost[i] * .56)], i * 4); const x = i % N + .5 - N / 2, y = N / 2 - (i / N | 0) - .5; if (Math.abs(x) > 9 || y > 1 || y < -5 || Math.abs(x) < 1.6 && Math.abs(y) < 1.6 || x > solid.x0 - 1 && x < solid.x1 + 1 && y > solid.y0 - 1 && y < solid.y1 + 1) continue; const worth = g.kept[i] - Math.hypot(x, y) * .7; if (worth > best) { best = worth; bed = [x, y]; }
  } });
  plan.solid(block, solid); plan.stack(layers, [[home, HOUSE], [block, solid], [pin, { x0: -1, x1: 1, y0: -1, y1: 1 }], [cat.g, cat.go(...bed ?? [-8, 0])]]); course(sky[state.month]);
  $('haut').value = b.high; $('haut-dit').textContent = fr(`${b.high.toLocaleString('fr-FR')} m`); $('loin').value = away; $('loin-dit').textContent = fr(`${Math.round(away)} m`); $('cote').value = facing(b); $('cote-dit').textContent = side(b); $('cote').setAttribute('aria-valuetext', side(b)); $('perte-dit').textContent = `Faites glisser le bâtiment. Le point rouge est votre terrasse ; en violet, les heures de soleil qu’il prend au sol en ${MONTHS[state.month]}.`; tell(state.month);
}
function town(name) { state.town = name; sky = skies(YEAR, ...TOWNS[name]); before = sky.map(s => minutes(s, [HOUSE], 0, 0)); }

/** Neither on your land nor off the table. */
const free = b => { const q = box(b), corner = Math.hypot(Math.max(-q.x0, q.x1), Math.max(-q.y0, q.y1)); return corner < RADIUS - .4 && !(q.x0 < LAND.x1 && q.x1 > LAND.x0 && q.y0 < LAND.y1 && q.y1 > LAND.y0); };
/** As near as possible to where it is wanted: there, or slid along one axis, or where it was. */
const put = (x, y) => [[x, y], [x, state.block.y], [state.block.x, y]].map(([x, y]) => ({ ...state.block, x, y })).find(free) ?? state.block;
/** On that side and at that distance, or the nearest distance that is free. */
function turned(side, away) { for (let more = 0; more < 40; more += .5) for (const d of [away + more, away - more]) { if (d < 5) continue; const b = place(state.block, side, d); if (free(b)) return b; } return state.block; }
plan.handle(block, () => [state.block.x, state.block.y], (x, y) => { halt(); state.block = put(x, y); wish = gap(state.block); show(); });
$('haut').addEventListener('input', e => { halt(); state.block = { ...state.block, high: +e.target.value }; show(); }); $('loin').addEventListener('input', e => { halt(); wish = +e.target.value; state.block = turned(facing(state.block), wish); show(); }); $('cote').addEventListener('input', e => { halt(); state.block = turned(+e.target.value, wish); show(); });
$('lieu').append(...Object.keys(TOWNS).map(t => new Option(t, t, t === state.town, t === state.town))); $('lieu').addEventListener('change', e => { town(e.target.value); show(); chart(); });

// ——— what is left, by height and distance ———

function chart() {
  const m = +$('mois').value, HIGH = [4, 7, 10, 13], AWAY = [5, 10, 15, 20, 30], cell = (h, d) => { const left = minutes(sky[m], [HOUSE, box(place({ wide: 16, deep: 10, high: h }, 0, d))], 0, 0), c = rampAt(left / 60).map(Math.round); return make('td', { style: `background:rgb(${c.join(' ')});color:${left < 330 ? '#fff' : '#241F55'}`, textContent: fr(left ? hours(left) : '0') }); };
  $('tableau').replaceChildren(make('thead', {}, make('tr', {}, make('th', { scope: 'col', textContent: 'Hauteur' }), ...AWAY.map(d => make('th', { scope: 'col', textContent: fr(`à ${d} m`) })))), make('tbody', {}, ...HIGH.map(h => make('tr', {}, make('th', { scope: 'row', textContent: fr(`${h} m`) }), ...AWAY.map(d => cell(h, d)))))); $('tableau-dit').textContent = fr(`Soleil d’une terrasse en ${MONTHS[m]} à ${state.town}, avec un bâtiment de 16 m de large au sud. Sans lui : ${hours(before[m])}.`);
}
$('mois').append(...MONTHS.map((n, i) => new Option(n, i, i === 11, i === 11))); $('mois').addEventListener('change', chart); town('Paris'); chart();

// the building goes up, once
const goal = state.block.high; let rising = !matchMedia('(prefers-reduced-motion: reduce)').matches; const halt = () => { if (rising) { rising = false; state.block = { ...state.block, high: goal }; } };
if (rising) { const from = performance.now() + 700, step = t => { if (!rising) return; const k = Math.max(0, Math.min(1, (t - from) / 1500)); state.block = { ...state.block, high: Math.max(.7, Math.round(goal * (1 - (1 - k) ** 3) * 20) / 20) }; show(); if (k < 1) requestAnimationFrame(step); else { halt(); show(); } }; requestAnimationFrame(step); } else show();
