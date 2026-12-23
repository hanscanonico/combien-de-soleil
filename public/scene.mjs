// The table and what the visitor can do with it: turn it, come closer, hold the sun, touch a spot.
import { Model, RADIUS, weather } from './model.mjs';
import { sunAt, instant } from './sun.mjs';
import { dayOn } from './charts.mjs';

const RAD = Math.PI / 180, clamp = (a, b, v) => Math.max(a, Math.min(b, v));
const INK = [.141, .122, .333], PIN = [.941, .275, .180], PALE = [.80, .77, .95];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const slow = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, land = t => 1 - (1 - t) ** 4;

/**
 * Events: `time` (the sun was moved by hand), `pick` { x, y, z, wall } in metres from the centre of the place, `hover` the same or null, `view` (the camera moved).
 */
export class Scene extends EventTarget {
  constructor({ canvas, ball, tags, cadre, year }) {
    super();
    const modest = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) < 4;
    Object.assign(this, { canvas, ball, tags, cadre, year, time: { day: 171, minutes: 840 }, fingers: new Map(), moves: [], quick: 2, free: false, steady: true, table: false, skyHills: null });
    this.model = new Model(canvas, { fine: !modest }); this.model.camera.far = 700;
    this.model.setRose(rose(), 190);
    this.step = this.step.bind(this);
    new ResizeObserver(() => { if (!this.free) this.fit(); this.wake(); }).observe(canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.dispatchEvent(new Event('restored')); });
    this.listen();
  }

  // ——— what is on the table ———

  /** Puts a place on the table. rise: it grows out of its plate. */
  async show(place, { open = null, rise = true } = {}) {
    this.place = place; this.model.setPlace(place); if (open) this.model.setOpen(open);
    const high = []; for (let k = 0; k < place.near.z.length; k += 37) high.push(place.near.z[k] - this.model.base); this.roofs = high.sort((p, q) => p - q)[Math.floor(high.length * .985)]; // the disc is seen whole, its roofs included
    this.skyHills = null; Object.assign(this.model.dome, { x: 0, y: 0, z: 0, size: RADIUS * 1.12 }); this.hoops(); this.moveSun(); this.fit();
    if (rise && !still.matches) { this.model.rise = 0.001; await this.animate(1300, t => { this.model.rise = land(t); this.model.cast = null; }); }
    this.model.rise = 1; this.model.cast = null; this.wake();
  }
  /** It sinks back into the plate, before another takes its place. */
  async sink() { if (!still.matches && this.place) await this.animate(420, t => { this.model.rise = Math.max(.001, 1 - slow(t)); this.model.cast = null; }); }
  /** hills: nine lists of 360 tangents, from farther(). */
  setHills(hills) { this.skyHills = hills; this.moveSun(); }
  /** The dome of the sun's paths moves over a spot, small when the camera is close. */
  setDome(x = 0, y = 0, z = 0) { Object.assign(this.model.dome, { x, y, z, size: this.domeSize() }); this.wake(); }
  domeSize() { return clamp(6, RADIUS * 1.12, this.model.camera.far * (this.table ? .21 : 1)); }

  // ——— time ———

  setTime(day, minutes) { const other = day !== this.time.day; this.time = { day, minutes }; if (other) this.hoops(); this.moveSun(); }
  sun(day = this.time.day, minutes = this.time.minutes) { return sunAt(instant(this.year, day, minutes), this.place.lat, this.place.lon); }
  moveSun() { if (!this.place) return; this.lightAt(this.time.day, this.time.minutes); this.wake(); }
  /** Lights the model as on that day at that hour, whatever the clock on the page says. */
  lightAt(day, minutes) {
    const s = this.sun(day, minutes); let hills;
    if (this.skyHills) { const a = Math.floor(s.az) % 360, f = s.az - Math.floor(s.az); hills = Float32Array.from(this.skyHills, h => h[a] * (1 - f) + h[(a + 1) % 360] * f); } else hills = new Float32Array(9);
    this.model.setSun(s.az, s.el, hills);
  }
  path(day) {
    const points = [];
    for (let m = 0; m <= 1440; m += 8) { const s = this.sun(day, m); if (s.el > -.6) points.push(this.model.toward(s.az, Math.max(s.el, 0))); }
    return points;
  }
  hoops() {
    if (!this.place) return;
    const night = this.night, thin = night ? PALE : INK; this.arcs ??= {};
    if (this.arcs.place !== this.place) this.arcs = { place: this.place, juin: this.path(dayOn(this.year, 6, 21)), mars: this.path(dayOn(this.year, 3, 21)), decembre: this.path(dayOn(this.year, 12, 21)) };
    this.model.setHoops([...(this.table && !this.held ? [] : [{ points: this.arcs.juin, ink: thin, wide: 1 }, { points: this.arcs.mars, ink: thin, wide: 1 }, { points: this.arcs.decembre, ink: thin, wide: 1 }]), { points: this.path(this.time.day), ink: PIN, wide: 2.3 }]);
  }

  // ——— the camera ———

  /** The disc, its compass and, on the front page, the paths of the sun fill the frame left free by the texts. */
  fit(keep = false) {
    const r = this.canvas.getBoundingClientRect(), c = this.cadre.getBoundingClientRect(), cam = this.model.camera; if (!r.width || !c.width) return;
    const a = cam.turn * RAD, t = cam.tilt * RAD, f = [Math.sin(a) * Math.cos(t), Math.cos(a) * Math.cos(t), Math.sin(t)], right = [-Math.cos(a), Math.sin(a), 0], up = [f[1] * right[2] - f[2] * right[1], f[2] * right[0] - f[0] * right[2], f[0] * right[1] - f[1] * right[0]];
    const points = [], unit = r.height / 2 / Math.tan(cam.fov * RAD / 2); for (let q = 0; q < 360; q += 8) points.push([Math.sin(q * RAD) * RADIUS * 1.24, Math.cos(q * RAD) * RADIUS * 1.24, this.model.foot]);
    if (this.table) for (let q = 0; q < 360; q += 15) points.push([Math.sin(q * RAD) * RADIUS, Math.cos(q * RAD) * RADIUS, this.roofs ?? 0]);
    if (!this.table && this.arcs) for (const path of [this.arcs.juin, this.arcs.mars, this.arcs.decembre]) path.forEach((v, i) => { if (i % 5 === 0) points.push(v.map(q => q * RADIUS * 1.14)); });
    let far = keep ? cam.far : 700, box; const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    for (let i = 0; i < (keep ? 1 : 6); i++) { box = [Infinity, -Infinity, Infinity, -Infinity]; for (const q of points) { const d = far - dot(f, q), x = dot(right, q) / d * unit, y = dot(up, q) / d * unit; box = [Math.min(box[0], x), Math.max(box[1], x), Math.min(box[2], y), Math.max(box[3], y)]; } if (!keep && i < 5) far *= Math.max((box[1] - box[0]) / c.width, (box[3] - box[2]) / c.height); }
    this.model.shift = [(r.width / 2 + (box[0] + box[1]) / 2 - (c.left + c.width / 2 - r.left)) / (r.width / 2), (c.top + c.height / 2 - r.top - r.height / 2 + (box[2] + box[3]) / 2) / (r.height / 2)];
    if (!keep) { Object.assign(cam, { x: 0, y: 0, z: 0, far }); this.home = far; this.free = false; } this.model.dome.size = this.domeSize(); this.wake();
  }
  /** Goes smoothly to another view: any of x, y, z, turn, tilt, far. */
  glide(to, ms = 900) {
    const cam = this.model.camera, from = { ...cam }; if (to.turn !== undefined) to = { ...to, turn: from.turn + ((to.turn - from.turn) % 360 + 540) % 360 - 180 };
    this.free = true; const go = t => { for (const k in to) cam[k] = from[k] + (to[k] - from[k]) * t; this.model.dome.size = this.domeSize(); };
    if (still.matches) { go(1); this.wake(); return Promise.resolve(); }
    return this.animate(ms, t => go(slow(t)), 'camera');
  }
  zoom(by, px, py) {
    const cam = this.model.camera, far = clamp(this.table ? 38 : 260, (this.home ?? 700) * 1.35, cam.far * by), k = far / cam.far, p = px === undefined ? null : this.model.pick(px, py);
    if (p) { cam.x = p.x + (cam.x - p.x) * k; cam.y = p.y + (cam.y - p.y) * k; cam.z = p.z + (cam.z - p.z) * k; } else cam.z *= k;
    cam.far = far; this.moved();
  }
  pan(dx, dy) {
    const cam = this.model.camera, r = this.canvas.getBoundingClientRect(), metre = 2 * Math.tan(cam.fov * RAD / 2) * cam.far / r.height, a = cam.turn * RAD, up = dy * metre / Math.max(.35, Math.sin(cam.tilt * RAD));
    cam.x += Math.cos(a) * dx * metre - Math.sin(a) * up; cam.y += -Math.sin(a) * dx * metre - Math.cos(a) * up; this.moved();
  }
  turn(dx, dy) { const cam = this.model.camera; cam.turn += dx * .3; cam.tilt = clamp(this.table ? 12 : 24, this.table ? 89.9 : 72, cam.tilt + dy * .22); this.moved(!this.table); }
  moved(keep = false) {
    const cam = this.model.camera, off = Math.hypot(cam.x, cam.y); if (off > RADIUS) { cam.x *= RADIUS / off; cam.y *= RADIUS / off; }
    this.moves = this.moves.filter(m => m.name !== 'camera'); if (!keep) this.free = true; this.model.dome.size = this.domeSize(); this.wake(); this.dispatchEvent(new Event('view'));
  }

  // ——— the loop: a picture only when something has changed ———

  animate(ms, step, name = '') { this.moves = this.moves.filter(m => !name || m.name !== name); return new Promise(done => { this.moves.push({ start: 0, ms, step, name, done }); this.wake(); }); }
  wake() { this.model.dirty = true; if (!this.waiting) { this.waiting = true; requestAnimationFrame(this.step); } }
  size(moving) {
    const r = this.canvas.getBoundingClientRect(); if (!r.width || !r.height) return false;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.4e6 / (r.width * r.height)), moving ? this.quick : 2), w = Math.round(r.width * ratio), h = Math.round(r.height * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.model.ratio = ratio; return true;
  }
  step(now) {
    this.waiting = false; if (this.lost || !this.place) return;
    const gap = now - (this.before ?? now); this.before = now;
    for (const m of [...this.moves]) { m.start ||= now; const t = Math.min(1, (now - m.start) / m.ms); m.step(t); if (t >= 1) { this.moves = this.moves.filter(o => o !== m); m.done(); } }
    // while things move, a slow machine gets a coarser picture; the fine one comes when they stop
    const moving = this.moves.length > 0 || this.fingers.size > 0 || this.held;
    if (moving && gap > 0 && gap < 400) { this.pace = (this.pace ?? 20) * .85 + gap * .15; if (this.pace > 42 && this.quick > .7) { this.quick = Math.max(.7, Math.min(this.quick, this.model.ratio) * .8); this.pace = 24; } }
    if (!this.size(moving)) return;
    const night = this.model.sun.el < -3; if (night !== this.night) { this.night = night; this.hoops(); }
    this.model.draw(); this.marks(); this.tone(); if (!this.shown) { this.shown = true; this.canvas.classList.add('la'); } this.dispatchEvent(new Event('drawn'));
    if (this.moves.length) this.wake(); else { this.before = undefined; if (moving) { clearTimeout(this.calmly); this.calmly = setTimeout(() => this.wake(), 180); } }
  }
  /** The page takes the colour of the table: yellow at noon, orange toward evening, violet at night. */
  tone() {
    if (!this.place) return;
    const { table } = weather(this.model.sun.el), css = `rgb(${table.map(v => Math.round(v * 255)).join(' ')})`; if (css === this.colour) return; this.colour = css;
    document.documentElement.style.setProperty('--table', css); document.body.classList.toggle('nuit', this.model.sun.el < -3.5);
  }
  /** The ball of the sun and the names of its paths, in HTML over the canvas. */
  marks() {
    const m = this.model, d = m.dome, at = v => m.project(d.x + v[0] * d.size, d.y + v[1] * d.size, d.z + v[2] * d.size), up = m.sun.el > 0, p = at(m.toward(m.sun.az, Math.max(m.sun.el, 0)));
    this.ball.hidden = !p; if (p) { this.ball.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; this.ball.classList.toggle('couche', !up); }
    const r = this.canvas.getBoundingClientRect();
    for (const tag of this.tags) {
      const path = this.arcs?.[tag.dataset.arc]; if (!path?.length || !d.show || this.table && !this.held) { tag.hidden = true; continue; }
      const ends = [[path[0], path[3]], [path[path.length - 1], path[path.length - 4]]].map(([a, b]) => [at(a), at(b)]).filter(([a, b]) => a && b), end = ends.sort((a, b) => b[0].x - a[0].x)[this.side === 'left' ? ends.length - 1 : 0];
      if (!end) { tag.hidden = true; continue; }
      const [a] = end, w = tag.offsetWidth, left = this.side === 'left'; tag.hidden = a.x < 8 || a.x > r.width - 8 || a.y < 8 || a.y > r.height - 8;
      tag.style.transform = `translate(${(left ? a.x - w - 8 : clamp(4, r.width - w - 4, a.x + 8)).toFixed(1)}px, ${(a.y - 10).toFixed(1)}px)`;
    }
  }

  // ——— hands ———

  at(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  listen() {
    const { canvas, ball, fingers } = this;
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button > 2) return;
      canvas.setPointerCapture(e.pointerId); const [x, y] = this.at(e); fingers.set(e.pointerId, { x, y, x0: x, y0: y, when: e.timeStamp, grab: fingers.size || e.button ? null : this.grabber?.(x, y), pan: e.button === 2 || e.button === 1 || e.shiftKey }); if (fingers.size > 1) for (const f of fingers.values()) f.far = true;
    });
    canvas.addEventListener('pointermove', e => {
      const f = fingers.get(e.pointerId), [x, y] = this.at(e);
      if (!f) { if (e.pointerType === 'mouse' && this.table) this.over(x, y); return; }
      const dx = x - f.x, dy = y - f.y; if (Math.hypot(x - f.x0, y - f.y0) > (e.pointerType === 'mouse' ? 4 : 10)) f.far = true;
      if (f.far && fingers.size === 1) { canvas.classList.add('pris'); if (f.grab) f.grab.move(x, y); else if (f.pan) this.pan(-dx, dy); else this.turn(dx, dy); }
      else if (fingers.size === 2) { const [a, b] = [...fingers.values()], other = a === f ? b : a, was = Math.hypot(f.x - other.x, f.y - other.y), is = Math.hypot(x - other.x, y - other.y); this.pan(-dx / 2, dy / 2); if (was > 10 && is > 10) this.zoom(was / is, (x + other.x) / 2, (y + other.y) / 2); }
      if (f.far) { f.x = x; f.y = y; }
    });
    const up = (e, cancel) => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); canvas.classList.remove('pris'); if (f.far) f.grab?.end?.(); if (!cancel && !f.far && !f.pan && e.timeStamp - f.when < 700) this.touch(f.x0, f.y0); this.wake(); };
    canvas.addEventListener('pointerup', e => up(e, false)); canvas.addEventListener('pointercancel', e => up(e, true)); canvas.addEventListener('contextmenu', e => { if (this.table) e.preventDefault(); });
    canvas.addEventListener('pointerleave', () => { if (this.table) this.dispatchEvent(new CustomEvent('hover', { detail: null })); });
    canvas.addEventListener('wheel', e => { if (!this.table && !e.ctrlKey) return; e.preventDefault(); this.zoom(Math.exp(clamp(-90, 90, e.deltaY * (e.deltaMode ? 24 : 1)) * (e.ctrlKey ? .009 : .0022)), ...this.at(e)); }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const move = { ArrowLeft: () => this.turn(-28, 0), ArrowRight: () => this.turn(28, 0), ArrowUp: () => e.shiftKey ? this.pan(0, 40) : this.turn(0, 24), ArrowDown: () => e.shiftKey ? this.pan(0, -40) : this.turn(0, -24), '+': () => this.zoom(.82), '=': () => this.zoom(.82), '-': () => this.zoom(1.22), Enter: () => { const c = this.cadre.getBoundingClientRect(), r = canvas.getBoundingClientRect(); this.touch(c.left + c.width / 2 - r.left, c.top + c.height / 2 - r.top); } }[e.key];
      if (move && (e.key !== 'Enter' || this.table)) { e.preventDefault(); move(); }
    });
    // the sun in hand
    ball.addEventListener('pointerdown', e => { ball.setPointerCapture(e.pointerId); this.held = true; ball.classList.add('pris'); this.hoops(); this.wake(); e.preventDefault(); ball.focus({ preventScroll: true }); this.dispatchEvent(new Event('grab')); });
    ball.addEventListener('pointermove', e => { if (this.held) this.follow(...this.at(e)); });
    for (const end of ['pointerup', 'pointercancel']) ball.addEventListener(end, () => { this.held = false; ball.classList.remove('pris'); this.hoops(); this.wake(); });
    ball.addEventListener('keydown', e => {
      const t = { ...this.time }, by = { ArrowLeft: [0, -10], ArrowRight: [0, 10], ArrowUp: [7, 0], ArrowDown: [-7, 0] }[e.key]; if (!by) return; e.preventDefault();
      const summer = this.season(t.day); this.told(summer.day(clamp(0, 182, summer.from + by[0])), clamp(300, 1320, t.minutes + by[1]));
    });
  }
  told(day, minutes) { this.setTime(day, minutes); this.dispatchEvent(new Event('time')); }
  /** Half of the year the day belongs to: from = days since the December solstice, going toward June or coming back from it. */
  season(day) { const u = (day + 10) % 365, rising = u <= 182; return { from: rising ? u : 365 - u, day: v => rising ? (v - 10 + 365) % 365 : (365 - v - 10 + 365) % 365 }; }
  /** The pointer pulls the sun: the hour and the day whose sun is nearest to it, looked for from where it is. */
  follow(px, py) {
    const m = this.model, d = m.dome, s = this.season(this.time.day), miss = (u, minutes) => { const p = this.sun(s.day(u), minutes); if (p.el < -.5) return Infinity; const v = m.toward(p.az, Math.max(p.el, 0)), q = m.project(d.x + v[0] * d.size, d.y + v[1] * d.size, d.z + v[2] * d.size); return q ? Math.hypot(q.x - px, q.y - py) : Infinity; };
    let u = s.from, minutes = clamp(300, 1320, this.time.minutes), best = miss(u, minutes);
    if (best === Infinity) { minutes = 780; best = miss(u, minutes); } // from the night, start again at noon
    for (const [du, dm] of [[16, 60], [6, 20], [2, 10], [1, 5]]) for (let turns = 0; turns < 30; turns++) {
      let better = null; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) { const nu = clamp(0, 182, u + a * du), nm = clamp(300, 1320, minutes + b * dm), e = miss(nu, nm); if (e < best - .01) { best = e; better = [nu, nm]; } }
      if (!better) break; [u, minutes] = better;
    }
    this.told(s.day(u), Math.round(minutes / 5) * 5);
  }
  /** Where the pointer meets the horizontal plane at height z. */
  plane(px, py, z) { const { from, way } = this.model.ray(px, py), t = (z - from[2]) / way[2]; return t > 0 && t < 3000 ? [from[0] + way[0] * t, from[1] + way[1] * t] : null; }
  touch(px, py) { const p = this.model.pick(px, py); if (p) this.dispatchEvent(new CustomEvent('pick', { detail: p })); }
  over(px, py) { this.pointer = [px, py]; if (this.looking) return; this.looking = true; requestAnimationFrame(() => { this.looking = false; this.dispatchEvent(new CustomEvent('hover', { detail: this.model.pick(...this.pointer) })); }); }
}

/** The compass drawn on the table: ticks every five degrees and the four letters. */
function rose() {
  const S = 2048, sheet = document.createElement('canvas'); sheet.width = sheet.height = S; const pen = sheet.getContext('2d'), size = 190, k = S / 2 / size; pen.translate(S / 2, S / 2); pen.fillStyle = '#241F55';
  for (let a = 0; a < 360; a += 5) { const main = a % 45 === 0; pen.save(); pen.rotate(a * RAD); pen.fillRect(-(main ? .8 : .35) * k, -(RADIUS + (main ? 13 : 9)) * k, (main ? 1.6 : .7) * k, (main ? 8 : 4) * k); pen.restore(); }
  pen.font = `${23 * k}px Affiche, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
  for (const [letter, a] of [['N', 0], ['E', 90], ['S', 180], ['O', 270]]) { pen.save(); pen.rotate(a * RAD); pen.translate(0, -(RADIUS + 28) * k); pen.fillText(letter, 0, 0); pen.restore(); }
  return sheet;
}
