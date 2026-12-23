// What the guides share: the address field, which opens the front page on the place, and the day's counter.
import { addressField, covered, ELSEWHERE } from './adresse.mjs';
import { toLambert } from './sun.mjs';

/** `page` is the word added to the day's counter, `view` what the front page opens first: see `unpack` in lien.mjs. */
export function guide(page, view = '') {
  const { say } = addressField(({ lon, lat, label }) => {
    if (!covered(lon, lat)) return say(ELSEWHERE); const hash = '#' + toLambert(lon, lat).map(Math.round).join(',');
    try { sessionStorage.setItem('lieu', JSON.stringify({ hash, label })); } catch { /* the place will be named after the nearest address */ } location.href = '/' + hash + (view && ';v' + view); // what follows the # is never sent to the server
  });
  if (!navigator.webdriver) navigator.sendBeacon?.('/api/compte/' + page);
}

/** The strip of the twelve months under a slider: letters, one shade in two. */
export const letters = strip => strip.replaceChildren(...[...'JFMAMJJASOND'].map(l => { const b = document.createElement('b'); b.textContent = l; return b; }));

/** The part of a convex polygon where a·x + b·y ≥ c. */
export function clip(points, a, b, c) {
  const out = [], side = p => a * p[0] + b * p[1] - c;
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length], u = side(p), v = side(q); if (u >= 0) out.push(p);
    if (u >= 0 !== v >= 0) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
