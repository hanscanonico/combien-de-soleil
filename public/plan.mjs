// The round table seen from the west-north-west, the way architects draw a model without perspective: plans true, heights straight up. For the two guides that have a garden.
const NS = 'http://www.w3.org/2000/svg', D = Math.PI / 180;

/** `scale` pixels to the metre, the table's centre at (cx, cy), `radius` in metres. */
export function table(svg, { scale, cx, cy, radius, turn = 110, tall = .62 }) {
  const U = [Math.sin(turn * D), Math.cos(turn * D)], V = [Math.cos(turn * D), -Math.sin(turn * D)]; // in metres east and north: what goes up on the screen, what goes right
  let ox = 0, oy = 0; const carpets = [], from = (x, y) => [cx + scale * (x * V[0] + y * V[1]), cy - scale * (x * U[0] + y * U[1])], at = (x, y, z = 0) => { const [X, Y] = from(x - ox, y - oy); return [X, Y - scale * tall * z]; }, back = (X, Y) => { const a = (X - cx) / scale, b = (cy - Y) / scale; return [ox + a * V[0] + b * U[0], oy + a * V[1] + b * U[1]]; };
  const draw = (tag, set = {}, into = svg) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); into.append(e); return e; }, line = points => 'M' + points.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', flat = (kind, points, into) => draw('path', { class: kind, d: line(points.map(p => at(...p))) }, into);
  /** A face, unless it is turned away from the eye. */
  const face = (into, kind, points) => { const q = points.map(p => at(...p)); if (q.reduce((a, p, i) => { const n = q[(i + 1) % q.length]; return a + p[0] * n[1] - n[0] * p[1]; }, 0) < 0) return !!draw('path', { class: kind, d: line(q) }, into); };
  return {
    at, back, draw, line, flat, scale,
    /** The point that stands in the middle of the table. */
    centre(x, y) { ox = x; oy = y; for (const lay of carpets) lay(); },
    /** The table, its shade on the page, its compass; what is drawn in the returned group stays on the table. */
    base() {
      draw('circle', { class: 'sur-table', cx: cx - 34, cy: cy + 40, r: radius * scale }); draw('circle', { class: 'tranche', cx, cy: cy + 17, r: radius * scale }); draw('circle', { class: 'plateau', cx, cy, r: radius * scale }); draw('circle', { cx, cy, r: radius * scale }, draw('clipPath', { id: 'rond' }));
      const top = draw('g', { 'clip-path': 'url(#rond)' }), course = draw('path', { class: 'course' }), rim = radius + 32 / scale;
      for (const [l, a] of [['N', 0], ['E', 90], ['S', 180], ['O', 270]]) { const [x, y] = from(Math.sin(a * D) * rim, Math.cos(a * D) * rim); draw('text', { class: 'cardinal', x, y: y + (y > cy + 60 ? 24 : 9) }).textContent = l; }
      return { top, course: sky => course.setAttribute('d', 'M' + sky.map(s => from(s.x * (radius + 10 / scale), s.y * (radius + 10 / scale)).map(v => v.toFixed(1)).join(' ')).join('L')) }; // where the sun goes round, that day
    },
    /** A picture of the ground, n × n cells of `cell` metres around the centre, row 0 in the north. */
    carpet(into, n, cell) { const half = n * cell / 2, s = scale * cell, paper = document.createElement('canvas'); paper.width = paper.height = n; const image = draw('image', { width: n, height: n, preserveAspectRatio: 'none' }, into), pen = paper.getContext('2d'), lay = () => image.setAttribute('transform', `matrix(${[V[0] * s, -U[0] * s, -V[1] * s, U[1] * s, ...at(-half, half)].join(' ')})`); lay(); carpets.push(lay); return paint => { const data = pen.createImageData(n, n); paint(data.data); pen.putImageData(data, 0, 0); image.setAttribute('href', paper.toDataURL()); }; },
    /** The faces of a box that the eye sees: a flat roof or a ridge along its longer side, and windows. */
    solid(into, { x0, x1, y0, y1, high }, { ridge = 0, windows = true } = {}) {
      into.replaceChildren(); const top = high + ridge, long = x1 - x0 >= y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, put = (kind, points) => face(into, kind, points);
      const west = put('clair', [[x0, y1, 0], [x0, y0, 0], [x0, y0, high], ...ridge && long ? [[x0, my, top]] : [], [x0, y1, high]]), north = put('sombre', [[x1, y1, 0], [x0, y1, 0], [x0, y1, high], ...ridge && !long ? [[mx, y1, top]] : [], [x1, y1, high]]);
      if (!ridge) put('toit soleil', [[x0, y0, high], [x1, y0, high], [x1, y1, high], [x0, y1, high]]);
      else if (long) { put('toit', [[x1, y1, high], [x0, y1, high], [x0, my, top], [x1, my, top]]); put('toit soleil', [[x0, y0, high], [x1, y0, high], [x1, my, top], [x0, my, top]]); }
      else { put('toit', [[x1, y0, high], [x1, y1, high], [mx, y1, top], [mx, y0, top]]); put('toit soleil', [[x0, y1, high], [x0, y0, high], [mx, y0, top], [mx, y1, top]]); }
      if (windows) for (let z = .9; z + 1.6 <= high; z += 3) { const row = (from, to, point) => { const n = Math.floor((to - from) / 2.9), wide = (to - from) / n; for (let i = 0; i < n; i++) { const c = from + (i + .5) * wide; flat('carreau', [[c - .6, z], [c + .6, z], [c + .6, z + 1.4], [c - .6, z + 1.4]].map(([a, h]) => [...point(a), h]), into); } }; if (west) row(y0, y1, a => [x0, a]); if (north) row(x0, x1, a => [a, y1]); }
    },
    /** The cat of the house; it goes where it is told. */
    cat(into) {
      const g = draw('g', { class: 'chat' }, into); draw('path', { d: 'M.2 0C-.05 -.5 .25 -.78 .62 -.74C1 -.72 1.5 -.7 1.72 -.36C1.8 -.2 1.8 -.06 1.76 0Z' }, g); draw('path', { d: 'M.08 -.52C.05 -.66 .07 -.82 .1 -1L.3 -.86H.46L.66 -1C.7 -.82 .7 -.66 .66 -.52C.6 -.34 .16 -.34 .08 -.52Z' }, g); draw('path', { class: 'queue', d: 'M1.7 -.07C2.1 -.02 2.2 -.3 2 -.42' }, g);
      return { g, go(x, y, size = 15) { const [a, b] = at(x, y); g.setAttribute('transform', `translate(${(a - .87 * size).toFixed(1)} ${(b + .4 * size).toFixed(1)}) scale(${size})`); return { x0: x - 1, x1: x + 1, y0: y - 1, y1: y + 1 }; } }; // the ground it covers
    },
    /** Where on the ground a pointer is. */
    spot(e) { const q = svg.getBoundingClientRect(), k = svg.viewBox.baseVal, z = Math.min(q.width / k.width, q.height / k.height); return back((e.clientX - q.left - (q.width - k.width * z) / 2) / z, (e.clientY - q.top - (q.height - k.height * z) / 2) / z); },
    /** Lets a group be moved by hand and with the arrow keys, a metre at a time. `where()` tells its place, `move(x, y)` asks for another. */
    handle(g, where, move) {
      let held = null; g.addEventListener('pointerdown', e => { if (held || e.button > 0) return; const [x, y] = this.spot(e), [a, b] = where(); held = { by: e.pointerId, x: x - a, y: y - b }; svg.setPointerCapture(e.pointerId); e.preventDefault(); g.focus({ preventScroll: true }); svg.classList.add('tenu'); });
      svg.addEventListener('pointermove', e => { if (held?.by !== e.pointerId) return; const [x, y] = this.spot(e); move(x - held.x, y - held.y); }); for (const end of ['pointerup', 'pointercancel']) svg.addEventListener(end, e => { if (held?.by !== e.pointerId) return; held = null; svg.classList.remove('tenu'); });
      g.addEventListener('keydown', e => { const step = { ArrowRight: V, ArrowLeft: V.map(v => -v), ArrowUp: U, ArrowDown: U.map(v => -v) }[e.key]; if (!step) return; e.preventDefault(); const [a, b] = where(); move(a + step[0], b + step[1]); });
    },
    /** What is nearer to the eye is drawn later: further west or further north. Each group with the ground it covers; where two overlap, the order of the list. The one that has the keyboard stays in its place and the others go round it: put in again, it would lose the keyboard. */
    stack(layer, list) {
      const left = [...list], order = [], front = (a, b) => a.x1 <= b.x0 || a.y0 >= b.y1;
      while (left.length) { const i = Math.max(0, left.findIndex(([, a]) => left.every(([, b]) => a === b || !front(a, b) || front(b, a)))); order.push(left.splice(i, 1)[0][0]); }
      if (order.some((g, i) => g !== layer.children[i])) { const k = Math.max(0, order.indexOf(document.activeElement)); order[k].before(...order.slice(0, k)); order[k].after(...order.slice(k + 1)); }
    },
  };
}
