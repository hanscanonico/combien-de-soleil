// « À quel étage a-t-on du soleil ? » : the block whose windows are measured walls, the street cut across, the twenty towns, the two fists.
import { guide, letters } from './guide.mjs';
import { MONTHS, hours, time, fr, rampAt, dayName, dayOn } from './charts.mjs';
import { dayOf } from './sun.mjs';
import { TOWNS } from './jardin.mjs';
import { noons, dark, cut, FLOORS, STOREY, FACE, BACK, WIDE, HIGH, SOIL } from './coupe.mjs';

guide('etage');
const $ = id => document.getElementById(id), make = (tag, set = {}, ...inside) => { const e = document.createElement(tag); Object.assign(e, set); e.append(...inside); return e; };
const STOREYS = ['Rez-de-chaussée', '1er étage', '2e étage', '3e étage', '4e étage', '5e étage', '6e étage'], AT = ['Au rez-de-chaussée', ...STOREYS.slice(1).map(s => 'Au ' + s)], FACES = { sud: 'au sud', est: 'à l’est', ouest: 'à l’ouest' };
const RANK = ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième', 'Septième', 'Huitième', 'Neuvième', 'Dixième', 'Onzième', 'Douzième', 'Treizième', 'Quatorzième', 'Quinzième', 'Seizième', 'Dix-septième', 'Dix-huitième', 'Dix-neuvième', 'Vingtième'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, YEAR = new Date().getFullYear(), FULL = 480; // a wall's whole winter day: eight hours are the brightest colour
const ink = minutes => { const c = rampAt(Math.min(1, minutes / FULL) * 12); return `rgb(${c.map(Math.round).join(' ')})`; }, inMonth = m => 'en ' + MONTHS[m];
document.querySelectorAll('.bande').forEach(letters); $('echelle').style.background = `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => ink(i / 12 * FULL)).join(', ')})`;

// ——— the street ———

const svg = $('dessin'), N = 'http://www.w3.org/2000/svg', draw = (tag, set, into = svg) => { const e = document.createElementNS(N, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); into.append(e); return e; }, Y = y => HIGH - SOIL - y, street = { wide: 12, high: 18, day: dayOn(YEAR, 12, 21), town: 'Paris', sky: [] };
draw('rect', { class: 'air', width: WIDE, height: Y(0) }); const shade = draw('path', { class: 'ombre' }), facing = draw('g', { class: 'en-face' }), mine = draw('g', { class: 'chez-vous' });
draw('path', { class: 'platre', d: `M-1 ${Y(0)}V${Y(21.3)}H${FACE}V${Y(0)}Z` }, mine); const rooms = Array.from({ length: FLOORS }, (_, k) => { const b = k * STOREY; draw('rect', { class: 'piece', x: BACK, y: Y(b + 2.85), width: FACE - .3 - BACK, height: 2.7 }, mine); draw('rect', { class: 'piece', x: FACE - .35, y: Y(b + 2.45), width: .4, height: 1.5 }, mine); return draw('path', { class: 'rayon' }, mine); });
const glow = draw('path', { class: 'touche' }), ray = draw('line', { class: 'rasant' }), sun = draw('circle', { class: 'disque-soleil', r: .85 }); draw('rect', { class: 'trottoir', y: Y(0), width: WIDE, height: SOIL });
const walker = draw('g', { class: 'encre' }); draw('path', { d: 'M-.24 -1.28Q0 -1.5 .24 -1.28L.17 0H-.17Z' }, walker); draw('circle', { cy: -1.62, r: .17 }, walker);
const cat = draw('g', { class: 'encre chat' }); draw('path', { d: 'M.2 0C-.05 -.5 .25 -.78 .62 -.74C1 -.72 1.5 -.7 1.72 -.36C1.8 -.2 1.8 -.06 1.76 0Z' }, cat); draw('path', { d: 'M.08 -.52C.05 -.66 .07 -.82 .1 -1L.3 -.86H.46L.66 -1C.7 -.82 .7 -.66 .66 -.52C.6 -.34 .16 -.34 .08 -.52Z' }, cat); draw('path', { class: 'queue', d: 'M1.7 -.07C2.1 -.02 2.2 -.3 2 -.42' }, cat);

let places = TOWNS; const offer = () => $('latitude').replaceChildren(...Object.keys(places).sort((a, b) => a.localeCompare(b, 'fr')).map(n => new Option(n, n, n === street.town, n === street.town))); offer(); $('date').value = street.day; // a few towns until all of them are here
const seasons = Array.from({ length: FLOORS }, (_, i) => FLOORS - 1 - i).map(k => { const when = make('em'), strip = make('span', { className: 'saison' }), li = make('li', {}, make('b', { textContent: STOREYS[k] }), strip, when); li.style.setProperty('--etage', k); $('saisons').append(li); return { k, li, strip, when }; }), date = d => dayName(YEAR, d, { day: 'numeric', month: 'short' });
function relief() {
  const { wide, high, sky } = street, edge = FACE + wide; $('large-dit').textContent = fr(`${wide} m`); $('haut-dit').textContent = fr(`${high} m`); facing.replaceChildren(); draw('path', { d: `M${edge} ${Y(0)}V${Y(high)}H${WIDE}V${Y(0)}Z` }, facing); for (let y = STOREY; y < high - 1; y += STOREY) draw('path', { class: 'niveau', d: `M${edge} ${Y(y)}H${WIDE}` }, facing);
  for (const { k, strip, when, li } of seasons) { const d = dark(k, wide, high, sky); li.classList.toggle('clair', !d); strip.style.background = !d ? 'var(--soleil)' : d === 'toujours' ? 'var(--ombre)' : `linear-gradient(90deg, ${(d.from > d.to ? [['ombre', d.to + 1], ['soleil', d.from], ['ombre', 365]] : [['soleil', d.from], ['ombre', d.to + 1], ['soleil', 365]]).map(([c, to]) => `var(--${c}) 0 ${to / 3.65}%`).join(', ')})`; when.textContent = fr(d === 'toujours' ? 'jamais de soleil à midi' : d ? `sans soleil du ${date(d.from)} au ${date(d.to)}` : 'du soleil toute l’année'); }
  light();
}
function light() {
  const { wide, high, day, sky } = street, alt = sky[day], c = cut({ wide, high, alt }), top = 21.3; shade.setAttribute('d', c.shade); c.rooms.forEach((r, k) => rooms[k].setAttribute('d', r.beam)); const from = Math.max(0, c.reach); glow.setAttribute('d', from < top ? `M${FACE} ${Y(from)}V${Y(top)}` : '');
  sun.setAttribute('cx', c.sun[0]); sun.setAttribute('cy', c.sun[1]); for (const [i, k] of [[0, 1], [1, 2]]) { ray.setAttribute('x' + k, c.ray[i][0]); ray.setAttribute('y' + k, c.ray[i][1]); }
  const bed = c.rooms.findIndex(r => r.patch && r.patch[1] - r.patch[0] > .8), at = bed < 0 ? [2.6, Y(top)] : [Math.max(1.3, Math.min(FACE - 2.7, (c.rooms[bed].patch[0] + c.rooms[bed].patch[1]) / 2 - 1)), Y(bed * STOREY + .15)]; cat.setAttribute('transform', `translate(${at.join(' ')})`); walker.setAttribute('transform', `translate(${FACE + wide * .5} ${Y(0)})`); $('saisons').style.setProperty('--jour', `${(day + .5) / 3.65}%`); $('date').setAttribute('aria-valuetext', dayName(YEAR, day));
  const low = c.rooms.findIndex(r => r.lit), place = street.town.startsWith('Le ') ? 'au ' + street.town.slice(3) : 'à ' + street.town, deep = 2.3 / Math.tan(alt * Math.PI / 180); $('coupe-dit').textContent = fr(`Le ${dayName(YEAR, day)} ${place}, le soleil est au plus haut vers ${time(dayOf(YEAR, day, ...places[street.town]).top)}, à ${Math.round(alt)}° au-dessus de l’horizon. ${low < 0 ? 'Il passe au-dessus de tous les étages dessinés.' : (low === 0 ? 'Il entre à tous les étages' : `Il entre à partir du ${STOREYS[low]}`) + (deep < FACE - BACK ? ` et avance de ${deep.toLocaleString('fr-FR', { maximumFractionDigits: alt > 40 ? 1 : 0 })} m dans la pièce.` : ' et va jusqu’au fond de la pièce.')}`);
}
const sky = () => { street.sky = noons(YEAR, ...places[street.town]); };
for (const [id, key] of [['large', 'wide'], ['haut', 'high']]) $(id).addEventListener('input', e => { street[key] = +e.target.value; relief(); }); $('date').addEventListener('input', e => { street.day = +e.target.value; light(); }); $('latitude').addEventListener('change', e => { street.town = e.target.value; sky(); relief(); }); sky(); relief();

// ——— two fists ———

{
  const p = $('poings'), k = 11, h = 288, put = (tag, set) => draw(tag, set, p), high = name => noons(YEAR, ...TOWNS[name])[dayOn(YEAR, 12, 21)];
  put('path', { class: 'toits', d: `M232 ${h}V236L262 214L292 236V${h}M292 ${h}V206H372V${h}M372 ${h}V230L410 204L448 230V${h}M448 ${h}V244H560V${h}Z` }); put('path', { class: 'horizon', d: `M0 ${h}H560` });
  for (const i of [1, 0]) { const y = h - 110 * (i + 1); put('path', { class: 'manche', d: `M0 ${y + 24}H62V${y + 92}H0Z` }); put('path', { class: 'main', d: `M58 ${y + 14}Q60 ${y + 3} 78 ${y + 3}H128Q150 ${y + 3} 150 ${y + 20}Q152 ${y + 29} 146 ${y + 30}Q156 ${y + 34} 154 ${y + 46}Q153 ${y + 55} 147 ${y + 57}Q155 ${y + 62} 152 ${y + 73}Q150 ${y + 81} 144 ${y + 83}Q149 ${y + 90} 144 ${y + 99}Q140 ${y + 107} 126 ${y + 107}H84Q60 ${y + 107} 58 ${y + 94}Z` }); for (const d of [30, 57, 83]) put('path', { class: 'pli', d: `M146 ${y + d}H104` }); put('path', { class: 'main', d: `M70 ${y + 16}Q88 ${y + 4} 112 ${y + 12}Q128 ${y + 18} 122 ${y + 28}Q116 ${y + 34} 98 ${y + 30}Q86 ${y + 40} 74 ${y + 38}` }); }
  for (const name of ['Lille', 'Paris', 'Lyon', 'Marseille']) { const a = high(name), y = h - a * k; put('path', { class: 'mesure', d: `M160 ${y}H300` }); put('circle', { class: 'disque-soleil', cx: 316, cy: y, r: 9 }); put('text', { x: 334, y: y + 6 }).textContent = `${name}, ${a.toFixed(0)}°`; }
}

// ——— the block, the towns, the table: what was measured ———

function measured(data) {
  const town = name => data.villes.find(v => v.nom === name); places = Object.fromEntries(data.villes.filter(v => !v.apart).map(v => [v.nom, [v.lat, v.lon]])); offer();
  const rows = [...document.querySelectorAll('[data-etage]')].map(row => ({ row, floor: +row.dataset.etage, share: row.querySelector('.part'), cell: row.querySelector('.fenetres'), panes: [...row.querySelectorAll('.fenetres i')] })), show = { month: 11, face: 'sud', town: '' };
  function paint() {
    const set = show.town ? town(show.town).sud : data[show.face];
    for (const { floor, share, cell, panes, row } of rows) {
      const f = set[floor]; row.classList.toggle('inconnu', !f); share.textContent = f ? fr(`${f.sans[show.month]} %`) : '–'; cell.setAttribute('aria-label', f ? hours(f.mois[show.month][10]) : 'trop peu de façades mesurées');
      panes.forEach((p, i) => { p.style.background = f ? ink(f.mois[show.month][i]) : ''; });
    }
    $('facade-dit').textContent = `Façades ${FACES[show.face]} ${inMonth(show.month)}, ${show.town ? 'à ' + show.town.replace(/^Le /, 'le ') : 'dans vingt villes'}`.replace('à le ', 'au ');
    $('mois').value = show.month; $('mois').setAttribute('aria-valuetext', MONTHS[show.month]); $('ville').value = show.town; for (const b of document.querySelectorAll('[data-cote]')) b.setAttribute('aria-pressed', String(b.dataset.cote === show.face)); table(set); if (said) say(...said);
  }
  let said = null; const REST = $('fenetre-dite').textContent;
  function say(floor, i) {
    const f = (show.town ? town(show.town).sud : data[show.face])[floor]; if (!f) { $('fenetre-dite').textContent = `${AT[floor]}, moins de ${data.moins} façades mesurées : trop peu pour en dire quelque chose.`; return; }
    const v = f.mois[show.month][i]; $('fenetre-dite').textContent = fr(`${RANK[i]} façade sur vingt ${AT[floor].toLowerCase()} : ${v ? hours(v) + ' de soleil par jour' : 'aucun soleil'} ${inMonth(show.month)}, par ciel clair.`);
  }
  for (const { panes, floor } of rows) panes.forEach((p, i) => { const on = () => { document.querySelector('.fenetres .lue')?.classList.remove('lue'); p.classList.add('lue'); said = [floor, i]; say(floor, i); }; p.addEventListener('pointerenter', on); p.addEventListener('click', on); });
  $('facade').addEventListener('pointerleave', () => { document.querySelector('.fenetres .lue')?.classList.remove('lue'); said = null; $('fenetre-dite').textContent = REST; });
  $('ville').append(...data.villes.map(v => v.nom).sort((a, b) => a.localeCompare(b, 'fr')).map(n => new Option(n, n)));
  $('mois').addEventListener('input', e => { halt(); show.month = +e.target.value; paint(); }); $('ville').addEventListener('change', e => { halt(); show.town = e.target.value; show.face = 'sud'; paint(); });
  for (const b of document.querySelectorAll('[data-cote]')) b.addEventListener('click', () => { halt(); show.face = b.dataset.cote; if (show.face !== 'sud') show.town = ''; paint(); });

  /** The figures themselves, for whoever wants to read them. */
  const named = i => { const th = make('th', { scope: 'row' }, make('span', { textContent: STOREYS[i] })); th.dataset.court = i ? STOREYS[i].split(' ')[0] : 'RdC'; return th; };
  function table(set) {
    const head = make('tr', {}, make('th', { scope: 'col', textContent: 'Étage' }), ...['Façades', 'Décembre', 'Mars', 'Juin', '1 h 30 le 21 mars'].map(t => make('th', { scope: 'col', textContent: fr(t) }))), body = set.map((f, i) => make('tr', {}, named(i), ...(f ? [f.n.toLocaleString('fr-FR'), ...[11, 2, 5].map(m => f.mois[m][10] ? hours(f.mois[m][10]) : 'aucune'), `${f.mars21[0]} %`] : ['–', '–', '–', '–', '–']).map(t => make('td', { textContent: fr(String(t)) })))).reverse();
    $('chiffres-dit').textContent = fr(`Façades ${FACES[show.face]}, ${show.town || 'vingt villes'}. Heures de soleil par jour, par ciel clair : la moitié des façades a davantage. La dernière colonne donne la part des façades qui ont au moins une heure et demie de soleil le 21 mars.`); $('chiffres').replaceChildren(make('thead', {}, head), make('tbody', {}, ...body));
  }

  // winter climbs the block, from June to December, once
  let playing = !still; const halt = () => { if (playing) { playing = false; show.month = 11; } };
  if (playing) { show.month = 5; paint(); (async () => { await document.fonts.ready; for (let m = 5; m <= 11 && playing; m++) { show.month = m; paint(); await new Promise(done => setTimeout(done, m === 5 ? 900 : 430)); } playing = false; })(); } else paint();

  // ——— the towns

  $('points').append(make('li', { className: 'regle', ariaHidden: 'true' }, make('span'), make('span', { className: 'axe' }, ...['0', '50', '100 %'].map(t => make('span', { textContent: fr(t) }))), make('span')), ...data.villes.filter(v => v.sud[1]).sort((a, b) => a.sud[1].sans[11] - b.sud[1].sans[11]).map(v => {
    const s = v.sud[1].sans[11], [lo, hi] = v.doute[1], b = make('button', { type: 'button', className: 'lien', textContent: v.nom }), li = make('li', {}, b, make('span', { className: 'axe', ariaHidden: 'true' }, make('i', { className: 'plage' }), make('i', { className: 'point' })), make('strong', { textContent: fr(`${s} %`) })); li.style.cssText = `--part:${s}%;--bas:${lo}%;--haut:${hi}%`; li.title = `Entre ${lo} et ${hi} % selon les quartiers tirés`;
    b.addEventListener('click', () => { halt(); Object.assign(show, { town: v.nom, face: 'sud', month: 11 }); paint(); $('facade').scrollIntoView({ block: 'center' }); }); return li;
  }));
}
const data = await fetch(new URL('./etages.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null);
if (data) measured(data); else { $('fenetre-dite').textContent = 'Les mesures ne se sont pas chargées : ici, seul décembre s’affiche. Rechargez la page pour voir les autres mois et chaque ville.'; for (const e of document.querySelectorAll('#mois, #ville, [data-cote]')) e.disabled = true; }
