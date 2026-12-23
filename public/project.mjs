// What does not exist yet, or would no longer: a volume put down on the model, a tree or a building taken away. Then, before and after.
import { KIND, at } from './data.mjs';
import { hours, INK } from './charts.mjs';
import { sunOf, total, LEAVES } from './spots.mjs';
import { el, pills } from './tool.mjs';

const RAD = Math.PI / 180, clamp = (a, b, v) => Math.max(a, Math.min(b, v));

/** Draws the project on copies of the heights. Returns { near, bare, kinds, shown, box }: shown is for the model, where the new volumes have a kind of their own; box holds every changed cell, or is null. */
export function drawn(place, blocks, gone) {
  const { near, kinds, ground } = place, n = near.n, z = Float32Array.from(near.z), bare = Float32Array.from(place.bare), what = Uint8Array.from(kinds), shown = Uint8Array.from(kinds), box = [n, n, 0, 0], grow = (i, j) => { if (i < box[0]) box[0] = i; if (j < box[1]) box[1] = j; if (i > box[2]) box[2] = i; if (j > box[3]) box[3] = j; };
  for (const k of gone) { const i = k % n, j = k / n | 0, low = at(ground, near.x0 + i * near.step, near.y0 - j * near.step); z[k] = Math.min(z[k], low); bare[k] = Math.min(bare[k], low); what[k] = shown[k] = KIND.ground; grow(i, j); }
  for (const b of blocks) {
    const c = Math.cos(b.turn * RAD), s = Math.sin(b.turn * RAD), half = Math.hypot(b.wide, b.deep) / 2 + 1; b.base = at(ground, place.x + b.x, place.y + b.y);
    for (let j = Math.max(0, Math.floor((150 - b.y - half) * 2)); j <= Math.min(n - 1, Math.ceil((150 - b.y + half) * 2)); j++) for (let i = Math.max(0, Math.floor((b.x + 150 - half) * 2)); i <= Math.min(n - 1, Math.ceil((b.x + 150 + half) * 2)); i++) {
      const x = i / 2 - 150 - b.x, y = 150 - j / 2 - b.y, u = x * c + y * s, v = -x * s + y * c; if (Math.abs(u) > b.wide / 2 || Math.abs(v) > b.deep / 2) continue;
      const top = b.base + b.high + (b.roof === 'pente' ? b.rise * (1 - Math.abs(v) / (b.deep / 2)) : 0), k = j * n + i; if (top > z[k]) { z[k] = top; what[k] = KIND.building; shown[k] = 9; } if (top > bare[k]) bare[k] = top; grow(i, j);
    }
  }
  return { near: z, bare, kinds: what, shown, box: box[2] >= box[0] ? box : null };
}
/** The cells of the tree or the building under a touch. */
function whole(place, x, y, reach) {
  const n = place.near.n, i0 = clamp(0, n - 1, Math.round((x + 150) * 2)), j0 = clamp(0, n - 1, Math.round((150 - y) * 2)), kind = place.kinds[j0 * n + i0], out = []; if (kind !== KIND.tree && kind !== KIND.building) return { kind, cells: out };
  if (kind === KIND.building) for (const b of place.buildings ?? []) for (const ring of b.rings) if (inside(ring, place.x + x, place.y + y)) { // IGN's outline, a metre wider
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]); for (let j = Math.floor((place.y + 150 - Math.max(...ys) - 1.5) * 2); j <= (place.y + 150 - Math.min(...ys) + 1.5) * 2; j++) for (let i = Math.floor((Math.min(...xs) - place.x + 150 - 1.5) * 2); i <= (Math.max(...xs) - place.x + 150 + 1.5) * 2; i++) if (i >= 0 && j >= 0 && i < n && j < n && place.kinds[j * n + i] !== KIND.tree && within(ring, place.x + i / 2 - 150, place.y + 150 - j / 2, 1.2)) out.push(j * n + i);
    return { kind, cells: out };
  }
  const seen = new Set([j0 * n + i0]), queue = [[i0, j0]]; while (queue.length && out.length < 12000) { const [i, j] = queue.pop(); out.push(j * n + i); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, q = j + b, k = q * n + p; if (p < 0 || q < 0 || p >= n || q >= n || seen.has(k) || place.kinds[k] !== kind || (kind === KIND.tree && Math.hypot(p - i0, q - j0) > reach * 2)) continue; seen.add(k); queue.push([p, q]); } }
  return { kind, cells: out };
}
const inside = (ring, x, y) => { let is = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < (ring[j][0] - ring[i][0]) * (y - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) is = !is; return is; };
const within = (ring, x, y, far) => { if (inside(ring, x, y)) return true; for (let i = 1; i < ring.length; i++) { const [ax, ay] = ring[i - 1], dx = ring[i][0] - ax, dy = ring[i][1] - ay, t = clamp(0, 1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < far) return true; } return false; };

/** Violet where the project takes sun in that month, yellow where it gives some back; nothing where the ground itself has changed. */
export function lossPixels(before, after, was, is, month) {
  const cells = was.length, rgba = new Uint8Array(cells * 4); let most = 0;
  for (let k = 0; k < cells; k++) { if (Math.abs(was[k] - is[k]) > .3) continue; const d = after[k * 12 + month] - before[k * 12 + month], s = clamp(0, 1, (Math.abs(d) - .08) / 2.2); if (s <= 0) continue; if (-d > most) most = -d; rgba.set(d < 0 ? [74, 66, 170] : [255, 190, 20], 4 * k); rgba[4 * k + 3] = 70 + 185 * s; }
  return { rgba, most };
}
/** The way the long side runs, in words: 0° is from west to east, turning towards the north. */
export const along = b => ['d’ouest en est', 'du sud-ouest au nord-est', 'du sud au nord', 'du sud-est au nord-ouest'][Math.round((b.turn + (b.wide < b.deep ? 90 : 0)) % 180 / 45) % 4];

const metres = v => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m`;

export function projectPanel(app) {
  const box = document.getElementById('p-projet'), scene = app.scene, model = scene.model; let blocks = [], gone = new Set(), touches = [], chosen = null, tool = null, shown = 'apres', serial = 0, last = null, note = '', reach = 5, wait = null, table = null, loss = null;
  const active = () => blocks.length > 0 || gone.size > 0;
  /** The heights change at once on the model; the numbers follow. */
  function redraw() {
    const place = app.place, got = drawn(place, blocks, gone), old = last; last = got.box; const all = [got.box, old].filter(Boolean); if (!all.length) return;
    const changed = { ...place, near: { ...place.near, z: got.near }, bare: got.bare, kinds: got.kinds, shown: got.shown }, union = [Math.min(...all.map(b => b[0])), Math.min(...all.map(b => b[1])), Math.max(...all.map(b => b[2])), Math.max(...all.map(b => b[3]))]; panel.after = active() ? { place: changed, got } : null;
    model.change(shown === 'apres' ? changed : place, union); scene.wake(); clearTimeout(wait); wait = setTimeout(count, 40);
  }
  function count() {
    app.note(); const before = app.now; if (loss) { loss = null; model.setLayer(null); }
    if (!active()) { app.now = app.version; app.before = null; } else { const { place, got } = panel.after; app.now = { name: `projet-${++serial}`, from: app.version, place, near: got.near, bare: got.bare, kinds: got.kinds, year: app.year }; app.before = app.version; }
    if (before && before !== app.version && before !== app.now) setTimeout(() => app.crew.forget(before), 1500); app.again(); app.project = active() ? { blocks: blocks.map(b => ({ ...b })), gone: gone.size } : null;
  }
  function show(which) { shown = which; const place = which === 'apres' && panel.after ? panel.after.place : app.place; if (last) model.change(place, last); scene.wake(); }
  const slider = (text, key, from, to, step, say = metres) => { const out = el('output', {}, say(chosen[key])), id = 'reglage-' + key; return el('div', { class: 'reglage' }, el('label', { htmlFor: id }, text), out, el('input', { id, type: 'range', min: from, max: to, step, value: chosen[key], oninput: e => { chosen[key] = +e.target.value; out.textContent = say(chosen[key]); if (shown !== 'apres') { shown = 'apres'; panel.draw(); } redraw(); } })); };
  const panel = {
    /** The hours of every cell without the project and with it, worked out once. */
    async both() {
      const version = app.now, leaves = app.leaves, bareMonths = LEAVES[leaves]; if (app.map?.version !== app.version || app.map.leaves !== leaves) app.map = { version: app.version, leaves, hours: await app.crew.map(app.version, { bareMonths }) };
      if (panel.map?.version !== version || panel.map.leaves !== leaves) panel.map = { version, leaves, hours: await app.crew.map(version, { bareMonths }) }; return [app.map.hours, panel.map.hours];
    },
    after: null, show: which => { const place = which === 'apres' && panel.after ? panel.after.place : app.place; if (last) model.change(place, last); },
    /** What the web address keeps of a project, and how it comes back: trees and buildings are taken away again by the same touches. */
    state: () => ({ blocks, touches }),
    restore(study) { blocks = study.blocks.map(b => ({ id: ++serial, ...b })); touches = []; gone = new Set(); for (const t of study.touches) { const { cells } = whole(app.place, t.x, t.y, t.reach); if (cells.length) { touches.push(t); for (const k of cells) gone.add(k); } } chosen = blocks[0] ?? null; if (active()) redraw(); },
    reset() { clearTimeout(wait); touches = []; blocks = []; gone = new Set(); chosen = null; tool = null; shown = 'apres'; last = null; note = ''; loss = null; panel.after = null; app.before = null; app.project = null; },
    enter() { panel.draw(); }, leave() { tool = null; scene.canvas.classList.remove('pose'); if (loss) { loss = null; model.setLayer(null); scene.wake(); } if (shown === 'avant' && active()) show('apres'); },
    fresh() { if (table) table.replaceWith(table = results()); }, chosen() { panel.draw(); },
    pick(hit) {
      if (!app.now) return; note = '';
      if (tool === 'poser') { if (!active()) app.count('projet'); const b = { id: ++serial, x: hit.x, y: hit.y, wide: 10, deep: 8, high: 5.5, roof: 'pente', rise: 2.5, turn: 0 }; blocks.push(b); chosen = b; tool = null; shown = 'apres'; redraw(); }
      else if (tool === 'oter') { const block = blocks.find(b => over(b, hit.x, hit.y)); if (block) { blocks = blocks.filter(b => b !== block); if (chosen === block) chosen = null; } else { const { kind, cells } = whole(app.place, hit.x, hit.y, reach); if (!cells.length) { note = 'Il n’y a ni arbre ni bâtiment à cet endroit.'; return panel.draw(); } for (const k of cells) gone.add(k); touches.push({ x: hit.x, y: hit.y, reach }); note = kind === KIND.tree ? 'Arbre enlevé. Touchez encore pour en enlever davantage.' : 'Bâtiment enlevé.'; } shown = 'apres'; redraw(); }
      else { const block = blocks.find(b => over(b, hit.x, hit.y)); if (block) chosen = block; else { app.add(hit); return; } }
      panel.draw();
    },
    draw() {
      scene.canvas.classList.toggle('pose', !!tool); const kids = [el('h2', {}, 'Et si l’on construisait là ?'), el('p', {}, 'Le voisin dépose un permis, vous pensez à une extension ou à couper un arbre. Posez le volume, puis comparez.'),
        el('div', { class: 'pastilles' }, el('button', { type: 'button', 'aria-pressed': String(tool === 'poser'), onclick: () => { tool = tool === 'poser' ? null : 'poser'; note = ''; panel.draw(); } }, 'Poser un bâtiment'), el('button', { type: 'button', 'aria-pressed': String(tool === 'oter'), onclick: () => { tool = tool === 'oter' ? null : 'oter'; note = ''; panel.draw(); } }, 'Enlever un arbre ou un bâtiment'))];
      if (!app.now) kids.push(el('p', { class: 'attente', role: 'status' }, 'Il manque encore les rues voisines et les collines…'));
      if (tool === 'poser') kids.push(el('p', { role: 'status' }, el('strong', {}, 'Touchez la maquette'), ' là où il serait construit.')); if (tool === 'oter') kids.push(el('p', { role: 'status' }, el('strong', {}, 'Touchez'), ' l’arbre ou le bâtiment à enlever.'), el('div', { class: 'reglage' }, el('label', { htmlFor: 'rayon' }, 'Largeur de l’arbre'), el('output', {}, metres(reach * 2)), el('input', { id: 'rayon', type: 'range', min: 4, max: 30, step: 1, value: reach * 2, oninput: e => { reach = +e.target.value / 2; e.target.previousSibling.textContent = metres(reach * 2); } })));
      if (note) kids.push(el('p', { role: 'status' }, note));
      if (blocks.length > 1) kids.push(pills('Vos bâtiments', blocks.map((b, i) => [b.id, `Bâtiment ${i + 1}`]), chosen?.id, id => { chosen = blocks.find(b => b.id === id); panel.draw(); }));
      if (chosen) kids.push(el('h3', {}, blocks.length > 1 ? `Bâtiment ${blocks.indexOf(chosen) + 1}` : 'Le bâtiment'), el('p', { class: 'petit' }, 'Faites-le glisser sur la maquette pour le déplacer.'), slider('Longueur', 'wide', 2, 50, .5), slider('Largeur', 'deep', 2, 30, .5), slider('Hauteur des murs', 'high', 1, 30, .1), pills('Forme du toit', [['pente', 'Toit à deux pentes'], ['plat', 'Toit plat']], chosen.roof, v => { chosen.roof = v; redraw(); panel.draw(); }), chosen.roof === 'pente' && slider('Hauteur du toit', 'rise', .5, 10, .1), slider('Orientation', 'turn', 0, 179, 1, v => `${v}°`), el('button', { class: 'lien', type: 'button', onclick: () => { blocks = blocks.filter(b => b !== chosen); chosen = blocks[blocks.length - 1] ?? null; redraw(); panel.draw(); } }, 'Retirer ce bâtiment'));
      table = null; if (active()) {
        kids.push(el('h3', {}, 'Avant et après'), pills('Montrer la maquette', [['avant', 'Sans le projet'], ['apres', 'Avec le projet']], shown, v => { show(v); }), table = results(),
          el('h3', {}, 'Sur la carte'), el('p', {}, 'Le soleil que le projet enlève, ou rend, tout autour.'), pills('Carte de la différence', [['non', 'Masquer'], ['11', 'Décembre'], ['2', 'Mars'], ['5', 'Juin']], loss?.month ?? 'non', difference), el('p', { class: 'attente', id: 'ecart-attente', role: 'status', hidden: true }, 'Calcul des deux cartes…'),
          el('p', { class: 'petit' }, 'Un calcul n’est pas une expertise. Pour un recours ou un litige, un géomètre-expert ou un architecte peut constater les volumes réels.'), el('button', { class: 'lien', type: 'button', onclick: () => { blocks = []; touches = []; gone = new Set(); chosen = null; note = ''; redraw(); panel.draw(); } }, 'Tout annuler'));
      }
      const top = box.scrollTop; box.replaceChildren(...kids.filter(Boolean)); box.scrollTop = top;
    },
  };
  function results() {
    if (!app.spots.length) return el('div', {}, el('p', {}, 'Quel endroit surveiller ? Votre terrasse, une fenêtre…'), el('button', { class: 'plein', type: 'button', onclick: () => app.show('endroit') }, 'Choisir un endroit'));
    return el('div', {}, ...app.spots.map(s => {
      if (!s.result || !s.before) return el('p', { class: 'attente' }, `Calcul pour « ${s.name} »…`); const a = sunOf(s.before.year, app.leaves), b = sunOf(s.result.year, app.leaves);
      const row = (name, u, v, say = hours) => { const d = Math.round((v - u) / 5) * 5; return el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, say(u)), el('td', {}, say(v)), el('td', {}, Math.abs(d) < 5 ? 'pareil' : (d < 0 ? '− ' : '+ ') + say(Math.abs(d)))); };
      const year = [total(a) * 60, total(b) * 60], long = m => `${Math.round(m / 60).toLocaleString('fr-FR')} h`; return el('table', { class: 'compare' }, el('caption', {}, s.name), el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Soleil par jour'), el('th', { scope: 'col' }, 'Sans'), el('th', { scope: 'col' }, 'Avec'), el('th', { scope: 'col' }, 'Écart'))), el('tbody', {}, row('Décembre', a[11], b[11]), row('Mars', a[2], b[2]), row('Juin', a[5], b[5]), el('tr', {}, el('th', { scope: 'row' }, 'Dans l’année'), el('td', {}, long(year[0])), el('td', {}, long(year[1])), el('td', {}, Math.abs(year[1] - year[0]) < 60 ? 'pareil' : (year[1] < year[0] ? '− ' : '+ ') + long(Math.abs(year[1] - year[0]))))));
    }));
  }
  /** Violet where the project takes sun, yellow where it gives some back. */
  async function difference(month) {
    if (month === 'non') { loss = null; model.setLayer(null); scene.wake(); return; } const say = document.getElementById('ecart-attente'), version = app.now; if (say) say.hidden = false;
    try {
      await panel.both(); if (app.now !== version || app.mode !== 'projet') return;
      loss = { month }; model.setLayer(lossPixels(app.map.hours, panel.map.hours, app.place.near.z, version.place.near.z, +month).rgba); scene.wake();
    } catch (e) { console.error(e); } finally { if (say) say.hidden = true; }
  }
  const over = (b, x, y) => { const c = Math.cos(b.turn * RAD), s = Math.sin(b.turn * RAD), dx = x - b.x, dy = y - b.y; return Math.abs(dx * c + dy * s) < b.wide / 2 + .8 && Math.abs(-dx * s + dy * c) < b.deep / 2 + .8; };
  /** A block under the pointer is dragged on the ground instead of turning the table. */
  scene.grabber = (px, py) => {
    if (app.mode !== 'projet' || tool || shown !== 'apres') return null; const hit = model.pick(px, py), b = hit && blocks.find(q => over(q, hit.x, hit.y)); if (!b) return null; const z = b.base - model.base, from = scene.plane(px, py, z); if (!from) return null; const dx = b.x - from[0], dy = b.y - from[1];
    return { move(x, y) { const p = scene.plane(x, y, z); if (!p) return; const nx = p[0] + dx, ny = p[1] + dy; if (Math.hypot(nx, ny) > 135) return; b.x = nx; b.y = ny; if (chosen !== b) { chosen = b; panel.draw(); } redraw(); }, end() {} };
  };
  return panel;
}
void INK;
