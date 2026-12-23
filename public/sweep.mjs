// The sun on every spot at once. For one direction, the 300 m square is read in parallel lines that start on the
// sun's side. Along a line, a stack keeps only the obstacles that can still hide something further on (their upper
// hull), so the skyline of each cell is found in a step or two instead of a walk of hundreds.

const RAD = Math.PI / 180;
const STEPS = 1024; // heights above the horizon are counted as u = t / (1 + t), t the tangent: fine near the horizon, no arctangent needed
const LIFT = .3; // metres above the surface: the noise of the laser is not an obstacle
const slot = degrees => { const t = Math.tan(Math.max(0, Math.min(89.9, degrees)) * RAD); return t / (1 + t); };

/** What the hills beyond the street hide, seen from nine points of the square: tangents, by direction. */
export function farther(place, directions) {
  const out = [];
  for (const dy of [150, 0, -150]) for (const dx of [-150, 0, 150]) {
    const x = place.x + dx, y = place.y + dy, i = Math.min(599, Math.max(0, 300 + dx / place.near.step)), j = Math.min(599, Math.max(0, 300 - dy / place.near.step)), z = Math.min(place.bare[j * 600 + i], place.near.z[j * 600 + i]) + 1.5;
    out.push(Float32Array.from(directions, az => {
      const angle = (az - place.lean) * RAD, sx = Math.sin(angle), sy = Math.cos(angle); let top = 0, d = 600;
      for (const [g, stride] of [[place.hills, 17], [place.far, 180]]) for (;; d += stride) {
        const u = (x + sx * d - g.x0) / g.step + .5, v = (g.y0 - y - sy * d) / g.step + .5;
        if (!(u >= 0 && v >= 0 && u < g.n && v < g.n)) break;
        const t = (g.z[(v | 0) * g.n + (u | 0)] - z - d * d * 6.83e-8) / d; if (t > top) top = t;
      }
      return top;
    }));
  }
  return out;
}

/**
 * How high the obstacles rise toward one direction (true azimuth, degrees), for every cell of the square, written in `out`
 * as whole steps of u = t / (1 + t). `stand` holds the surface one stands on, `near` and `around` the heights that hide:
 * with the vegetation, or without. hills: nine tangents from farther().
 */
export function sweep(place, azimuth, hills, near, around, out) {
  const n = place.near.n, step = place.near.step, stand = place.near.z, wideGrid = place.around;
  const angle = (azimuth - place.lean) * RAD, sx = Math.sin(angle), sy = Math.cos(angle);
  const wide = Math.abs(sx) >= Math.abs(sy); // the lines run along the rows, or along the columns
  const main = wide ? sx : -sy, slope = -(wide ? -sy : sx) / Math.abs(main), ds = step / Math.abs(main), back = main > 0;
  const shift = new Int32Array(n); let low = 0, high = 0;
  for (let t = 0; t < n; t++) { shift[t] = Math.round(slope * t); if (shift[t] < low) low = shift[t]; if (shift[t] > high) high = shift[t]; }
  const S = new Float64Array(n + 1500), Z = new Float64Array(n + 1500); // the stack: where the obstacles stand on the line, and how high
  const N = wideGrid.n, inv = 1 / wideGrid.step, dx = sx * inv, dy = -sy * inv, stride = 2.4;
  const along = wide ? 1 : n, across = wide ? n : 1, [h0, h1, h2, h3, h4, h5, h6, h7, h8] = hills;
  for (let line = -high; line < n - low; line++) {
    let t = 0; while (t < n && (line + shift[t] < 0 || line + shift[t] >= n)) t++;
    if (t === n) continue;
    let top = 0;
    // what stands on this line outside the square, farthest first
    const m0 = back ? n - 1 - t : t, o0 = line + shift[t], i0 = wide ? m0 : o0, j0 = wide ? o0 : m0;
    const ux = (place.near.x0 + i0 * step - wideGrid.x0) * inv + .5, vy = (wideGrid.y0 - place.near.y0 + j0 * step) * inv + .5;
    let far = 1e4;
    if (dx > 1e-9) far = Math.min(far, (N - .01 - ux) / dx); else if (dx < -1e-9) far = Math.min(far, -ux / dx);
    if (dy > 1e-9) far = Math.min(far, (N - .01 - vy) / dy); else if (dy < -1e-9) far = Math.min(far, -vy / dy);
    for (let d = far; d > 1.5; d -= stride) {
      const z = around[(vy + dy * d | 0) * N + (ux + dx * d | 0)], s = t * ds - d;
      while (top > 1 && (Z[top - 1] - Z[top - 2]) * (s - S[top - 2]) <= (z - Z[top - 2]) * (S[top - 1] - S[top - 2])) top--;
      S[top] = s; Z[top++] = z;
    }
    for (; t < n; t++) {
      const o = line + shift[t]; if (o < 0 || o >= n) break;
      const m = back ? n - 1 - t : t, k = m * along + o * across, s = t * ds, eye = stand[k] + LIFT;
      // the hills, between the nine points where they were looked at
      const p = (wide ? m : o) * 2 / n, q = (wide ? o : m) * 2 / n;
      let tan = q < 1
        ? p < 1 ? (h0 * (1 - p) + h1 * p) * (1 - q) + (h3 * (1 - p) + h4 * p) * q : (h1 * (2 - p) + h2 * (p - 1)) * (1 - q) + (h4 * (2 - p) + h5 * (p - 1)) * q
        : p < 1 ? (h3 * (1 - p) + h4 * p) * (2 - q) + (h6 * (1 - p) + h7 * p) * (q - 1) : (h4 * (2 - p) + h5 * (p - 1)) * (2 - q) + (h7 * (2 - p) + h8 * (p - 1)) * (q - 1);
      if (top > 0) { // the steepest view back over the stack
        let e = top - 1, view = (Z[e] - eye) / (s - S[e]);
        while (e > 0) { const next = (Z[e - 1] - eye) / (s - S[e - 1]); if (next <= view) break; view = next; e--; }
        if (view > tan) tan = view;
      }
      out[k] = tan / (1 + tan) * STEPS + 1;
      const z = near[k];
      while (top > 1 && (Z[top - 1] - Z[top - 2]) * (s - S[top - 2]) <= (z - Z[top - 2]) * (S[top - 1] - S[top - 2])) top--;
      S[top] = s; Z[top++] = z;
    }
  }
  return out;
}

/**
 * Hours of sun per day for every cell, by month: Float32Array of n × n × 12.
 * table: from sunTable(). trees(month): how much light goes through the crowns, 0 (leaves) to 1 (no trees at all).
 * sectors: how many directions make the full circle. part: [index, count] when several workers share the job.
 */
export function mapOf(place, table, { sectors = 240, trees = () => 0, part = [0, 1], done = () => {} } = {}) {
  const { days, slots, every, az, el, month } = table, width = 360 / sectors, cells = place.near.n ** 2, out = new Float32Array(cells * 12), length = new Float32Array(12), use = new Set();
  for (let d = 0; d < days; d++) length[month[d]]++;
  const counts = new Map(); // direction → month → how long the sun is there, by height
  for (let k = 0; k < az.length; k++) if (el[k] > 0) {
    const s = Math.round(az[k] / width) % sectors, m = month[k / slots | 0], key = s * 12 + m; use.add(s);
    let list = counts.get(key); if (!list) counts.set(key, list = new Float32Array(STEPS + 2)); list[Math.min(STEPS - 1, slot(el[k]) * STEPS | 0)] += every / 60 / length[m];
  }
  for (const list of counts.values()) for (let u = STEPS - 1; u >= 0; u--) list[u] += list[u + 1]; // hours with the sun at this height or more
  const order = [...use].sort((a, b) => a - b).filter((_, i) => i % part[1] === part[0]), hills = farther(place, order.map(s => s * width));
  const crown = new Uint16Array(cells), hard = new Uint16Array(cells);
  order.forEach((s, i) => {
    const seen = hills.map(h => h[i]), azimuth = s * width; let bareToo = false;
    for (let m = 0; m < 12; m++) if (counts.has(s * 12 + m) && trees(m) > 0) bareToo = true;
    sweep(place, azimuth, seen, place.near.z, place.around.z, crown);
    if (bareToo) sweep(place, azimuth, seen, place.bare, place.bareAround, hard);
    for (let m = 0; m < 12; m++) {
      const list = counts.get(s * 12 + m); if (!list) continue;
      const through = trees(m);
      if (through > 0) for (let k = 0, o = m; k < cells; k++, o += 12) { const full = list[crown[k]]; out[o] += full + (list[hard[k]] - full) * through; }
      else for (let k = 0, o = m; k < cells; k++, o += 12) out[o] += list[crown[k]];
    }
    done((i + 1) / order.length);
  });
  return out;
}

/** How much of the sky each cell sees, 0 to 255: the soft light in the shade of the model. */
export function openness(place, sectors = 32) {
  const cells = place.near.n ** 2, sum = new Float32Array(cells), rise = new Uint16Array(cells), light = new Float32Array(STEPS + 2), hills = farther(place, Array.from({ length: sectors }, (_, s) => s * 360 / sectors));
  for (let u = 1; u <= STEPS; u++) { const t = (u - .5) / (STEPS - u + .5); light[u] = 1 / (1 + t * t); }
  for (let s = 0; s < sectors; s++) { sweep(place, s * 360 / sectors, hills.map(h => h[s]), place.near.z, place.around.z, rise); for (let k = 0; k < cells; k++) sum[k] += light[rise[k]]; }
  return Uint8Array.from(sum, v => Math.round(v / sectors * 255));
}
