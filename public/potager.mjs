// « Où mettre le potager ? » : a garden on the round table, a bed to push around, and the vegetables that would like the place.
import { guide, letters } from './guide.mjs';
import { MONTHS, hours, fr, rampAt, rampCss, monthsText } from './charts.mjs';
import { skies, plot, plotMap, bedOf, TOWNS, YEAR, PLOT, ROOF, FIRST, MAP, BED } from './jardin.mjs';
import { table } from './plan.mjs';

guide('potager', 'avril');
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches, { n: N, cell: CELL } = MAP, { wide: WIDE, deep: DEEP } = BED;
const state = { ...FIRST, town: 'Paris', month: 3, pick: null }; let sky, house, hedges, maps = [], bedHours = [], cat = null;

// ——— the table ———

const plan = table($('jardin'), { scale: 15.4, cx: 330, cy: 326, radius: 18 }), { top, course } = plan.base(), lawn = plan.carpet(top, N, CELL), layers = plan.draw('g'), group = (kind, set = {}) => plan.draw('g', { class: kind, ...set }, layers), hand = name => ({ tabindex: 0, role: 'application', 'aria-label': `${name}. Faites-le glisser ; au clavier, les quatre flèches le déplacent.` });
const home = group('maison'), fences = Array.from({ length: 5 }, () => group('haie')), bed = group('carre', hand('Le carré de potager')), puss = plan.cat(layers), tree = group('arbre', hand('L’arbre')), label = plan.draw('g', { class: 'etiquette' }), stake = plan.draw('path', { class: 'tige' }, label), holder = plan.draw('g', {}, label), plate = plan.draw('g', { class: 'plaque' }, holder); plan.draw('rect', { x: -47, y: -40, width: 94, height: 40, rx: 4 }, plate); const said = plan.draw('text', { x: 0, y: -12 }, plate);

function build() { // everything that does not move by hand
  ({ house, hedges } = plot(state.side, state.hedge)); plan.centre(Math.sign(house.x0 + house.x1) * 4.3, Math.sign(house.y0 + house.y1) * 4.3); plan.solid(home, house, { ridge: ROOF }); fences.forEach((g, i) => hedges[i] ? plan.solid(g, hedges[i], { windows: false }) : g.replaceChildren()); layout(); sun();
}
const treeAt = t => { const [x, y] = plan.at(t.x, t.y), [u, v] = plan.at(t.x, t.y, 4.4), r = 2.4 * plan.scale; tree.replaceChildren(); plan.draw('path', { class: 'tronc', d: `M${x} ${y}L${u} ${v}` }, tree); plan.draw('circle', { class: 'feuilles', cx: u, cy: v, r }, tree); plan.draw('path', { class: 'jour', d: `M${u - r * .1} ${v - r * .86}A${r * .87} ${r * .87} 0 0 1 ${u + r * .5} ${v + r * .71}A${r * 1.05} ${r * 1.05} 0 0 0 ${u - r * .1} ${v - r * .86}Z` }, tree); };
const bedAt = ({ x, y }) => { bed.replaceChildren(); plan.flat('cadre', [[x - WIDE / 2 - .12, y - DEEP / 2 - .12], [x + WIDE / 2 + .12, y - DEEP / 2 - .12], [x + WIDE / 2 + .12, y + DEEP / 2 + .12], [x - WIDE / 2 - .12, y + DEEP / 2 + .12]], bed); plan.flat('terre', [[x - WIDE / 2, y - DEEP / 2], [x + WIDE / 2, y - DEEP / 2], [x + WIDE / 2, y + DEEP / 2], [x - WIDE / 2, y + DEEP / 2]], bed); for (let j = -1; j <= 1; j++) for (let i = -3; i <= 3; i++) { const [cx, cy] = plan.at(x + i * .55, y + j * .78); plan.draw('circle', { class: 'pousse', cx, cy, r: 3.4 }, bed); } };
function layout() {
  treeAt(state.tree); bedAt(state.bed); const { x, y } = state.bed, r = 2.4, under = cat ? puss.go(...cat, 20) : { x0: 0, x1: 0, y0: 0, y1: 0 }, [a, b] = plan.at(x, y), [, c] = plan.at(x, y, 3);
  plan.stack(layers, [[home, house], ...hedges.map((h, i) => [fences[i], h]), [bed, { x0: x - WIDE / 2, x1: x + WIDE / 2, y0: y - DEEP / 2, y1: y + DEEP / 2 }], [puss.g, under], [tree, { x0: state.tree.x - r, x1: state.tree.x + r, y0: state.tree.y - r, y1: state.tree.y + r }]]);
  stake.setAttribute('d', `M${a} ${b}V${c}`); holder.setAttribute('transform', `translate(${a.toFixed(1)} ${c.toFixed(1)})`);
}

// ——— the hours ———

const mapOf = m => plotMap(sky[m], { house, hedges }, state.tree); let later;
function sun(whole = true) { // the whole year takes a moment: while the tree is in the hand, only the month that is shown
  clearTimeout(later); if (whole) maps = sky.map((_, m) => mapOf(m)); else { maps[state.month] = mapOf(state.month); later = setTimeout(() => { sun(); show(); }, 140); }
}
const violet = rampAt(0).map(Math.round), PACKETS = [...document.querySelectorAll('.sachet')].map(b => ({ b, who: b.dataset.pour, need: +b.dataset.besoin, when: b.querySelector('.quand') }));
const inside = (x, y) => Math.abs(x) < PLOT.x && Math.abs(y) < PLOT.y, five = v => Math.round(v / 5) * 5, enough = (v, need) => five(v) >= need * 60; // the figure that is shown is the one that decides
function show() {
  const map = maps[state.month], need = state.pick?.need ?? 0; let best = -1, sunny = null;
  lawn(data => { for (let k = 0; k < N * N; k++) { const x = (k % N + .5) * CELL - 11, y = 11 - ((k / N | 0) + .5) * CELL; if (!inside(x, y)) continue; const poor = !enough(map[k], need), c = rampAt(map[k] / 60); data.set(poor ? [...violet, 215] : [...c.map(Math.round), 255], k * 4); if (Math.abs(x) < 9 && Math.abs(y) < 7 && Math.hypot(x - state.tree.x, y - state.tree.y) > 1.5) { const worth = map[k] - (cat ? Math.hypot(x - cat[0], y - cat[1]) * 3 : 0); if (worth > best) { best = worth; sunny = [x, y]; } } } });
  cat = sunny; bedHours = maps.map(m => bedOf(m, state.bed)); layout(); course(sky[state.month]);
  const now = five(bedHours[state.month]), h = now / 60, month = MONTHS[state.month], text = now ? hours(now) : '0 min'; said.textContent = fr(text);
  $('carre-dit').textContent = fr(`En ${month}, le carré reçoit ${now ? hours(now) : 'zéro minute'} de soleil par jour, par ciel clair. ${h >= 6 ? 'C’est assez pour tout, tomates comprises.' : h >= 4 ? 'C’est assez pour les petits pois et les radis, pas pour les tomates.' : h >= 2 ? 'C’est assez pour les épinards et la menthe, trop peu pour le reste.' : 'C’est trop peu, même pour les épinards.'}`);
  for (const p of PACKETS) { p.b.classList.toggle('ombre', h < p.need); p.when.textContent = monthsText(bedHours.flatMap((v, m) => enough(v, p.need) ? [m] : [])) || 'jamais assez'; p.b.setAttribute('aria-pressed', String(p === state.pick)); }
  $('mois').value = state.month; $('mois').setAttribute('aria-valuetext', month); $('mois-dit').textContent = month[0].toUpperCase() + month.slice(1); $('haie-dit').textContent = state.hedge ? fr(`${state.hedge.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} m`) : 'aucune';
  $('carte-dit').textContent = state.pick ? fr(`En violet, moins de ${state.pick.need} heures de soleil en ${month} : trop peu pour ${state.pick.who}.`) : `Faites glisser le carré, ou l’arbre. Les couleurs donnent les heures de soleil au sol en ${month}.`;
}
const clamp = (v, m) => Math.max(-m, Math.min(m, v)), putBed = (x, y) => ({ x: clamp(x, PLOT.x - WIDE / 2 - .3), y: clamp(y, PLOT.y - DEEP / 2 - .3) }), putTree = (x, y) => ({ x: clamp(x, PLOT.x - 1.5), y: clamp(y, PLOT.y - 1.5) });
plan.handle(bed, () => [state.bed.x, state.bed.y], (x, y) => { halt(); state.bed = putBed(x, y); show(); }); plan.handle(tree, () => [state.tree.x, state.tree.y], (x, y) => { halt(); state.tree = putTree(x, y); sun(false); show(); });
$('mois').addEventListener('input', e => { halt(); state.month = +e.target.value; show(); }); $('haie').addEventListener('input', e => { halt(); state.hedge = +e.target.value; build(); show(); }); $('cote').addEventListener('change', e => { halt(); state.side = e.target.value; build(); show(); });
$('lieu').append(...Object.keys(TOWNS).map(t => new Option(t, t, t === state.town, t === state.town))); const town = t => { sky = skies(YEAR, ...TOWNS[state.town = t]); }; $('lieu').addEventListener('change', e => { halt(); town(e.target.value); sun(); show(); });
for (const p of PACKETS) p.b.addEventListener('click', () => { halt(); state.pick = state.pick === p ? null : p; show(); });
$('meilleure').addEventListener('click', () => { // the place whose poorest month, from April to September, is the richest
  halt(); let best = -1, to = state.bed; for (let y = -6; y <= 6; y += .5) for (let x = -7; x <= 7; x += .5) { let poor = Infinity, sum = 0; for (let m = 3; m < 9; m++) { const v = bedOf(maps[m], { x, y }); poor = Math.min(poor, v); sum += v; } const worth = poor + sum * .02; if (worth > best) { best = worth; to = { x, y }; } }
  const from = state.bed, t0 = performance.now(), mine = trip, step = t => { if (mine !== trip) return; const k = still ? 1 : Math.min(1, (t - t0) / 600), e = k * k * (3 - 2 * k); state.bed = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }; show(); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
});
letters($('mois-lettres')); $('echelle').style.background = rampCss(12); town(state.town); build();

// spring comes, once
const goal = state.month; let coming = !still, trip = 0; const halt = () => { trip++; if (coming) { coming = false; state.month = goal; } }; // the hand comes first
if (coming) { state.month = 0; show(); const next = () => { if (!coming) return; state.month++; show(); if (state.month < goal) setTimeout(next, 480); else coming = false; }; setTimeout(next, 900); } else show();
