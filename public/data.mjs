// Everything about a place comes straight from IGN, the national mapping agency, into the visitor's browser.
// Nothing here talks to our own server.

import { fromLambert, convergence } from './sun.mjs';

const WMS = 'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:2154';
const WFS = 'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:2154';
const GEO = 'https://data.geopf.fr/geocodage';

const SURFACE = 'IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'; // laser: roofs, trees, ground
const GROUND = 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'; // laser: ground alone
const CLASSES = 'IGNF_LIDAR-HD_CLASS'; // what each half metre is
const OLD_SURFACE = 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES.MNS'; // from photographs, where the laser has not been
const RELIEF = 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES';
const FAR = 'ELEVATION.ELEVATIONGRIDCOVERAGE.SRTM3'; // coarse, but it goes on beyond the border
const PHOTO = 'ORTHOIMAGERY.ORTHOPHOTOS';

export const KIND = { none: 0, ground: 1, building: 2, tree: 3, water: 4, relief: 5 };

export class DataError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

const pause = ms => new Promise(done => setTimeout(done, ms));

/** One request. IGN is quick but some answers get lost for ten seconds: after `late` ms we ask a second time and take the first to come. */
async function once(url, signal, late = 2500) {
  const stops = [new AbortController(), new AbortController()], give = () => stops.forEach(s => s.abort());
  signal?.addEventListener('abort', give, { once: true }); const patience = setTimeout(give, 35000);
  const get = async i => {
    const answer = await fetch(url, { signal: stops[i].signal, referrerPolicy: 'no-referrer', cache: i ? 'no-store' : 'default' }); // the browser's cache would make the second wait for the first
    if (!answer.ok) throw new DataError(`HTTP ${answer.status}`, answer.status);
    const body = await answer.blob(); // the whole answer, not only its first byte
    return { body, winner: i };
  };
  try {
    const first = get(0), second = pause(late).then(() => get(1));
    first.catch(() => {}); second.catch(() => {});
    const { body, winner } = await Promise.race([first, Promise.any([first, second])]);
    stops[1 - winner].abort();
    return body;
  } catch (e) { give(); throw e.errors?.find(f => f instanceof DataError) ?? e; } finally { clearTimeout(patience); signal?.removeEventListener('abort', give); }
}
/** The same, tried again twice when IGN is busy (429), too slow for itself (408) or stumbles (5xx, network). */
async function ask(url, signal) {
  for (let turn = 0; ; turn++) {
    try { return await once(url, signal); } catch (e) {
      if (signal?.aborted) throw e;
      const status = e.status ?? 0;
      if (turn >= 2 || (status >= 400 && status < 429 && status !== 408)) throw e instanceof DataError ? e : new DataError(e.message, 0);
      await pause(status === 429 ? 5200 : 700 * (turn + 1));
    }
  }
}
const json = async (url, signal) => JSON.parse(await (await ask(url, signal)).text());

const box = (x, y, half, n, shift = 0) => `&BBOX=${x - half - shift},${y - half + shift},${x + half - shift},${y + half + shift}&WIDTH=${n}&HEIGHT=${n}`;

/**
 * A square of heights, n × n cells, row 0 in the north. Cell (i, j) is centred on x = x0 + i·step, y = y0 - j·step.
 * IGN's own half-metre cells are centred on whole and half metres: we ask for exactly those, so nothing is resampled.
 */
async function heights(layer, x, y, half, n, signal) {
  const step = 2 * half / n, shift = step / 2;
  const buffer = await (await ask(`${WMS}&LAYERS=${layer}${box(x, y, half, n, shift)}&FORMAT=image/x-bil;bits=32`, signal)).arrayBuffer();
  if (buffer.byteLength !== n * n * 4) throw new DataError('unexpected answer', 502);
  const z = new Float32Array(buffer);
  let empty = 0;
  for (let k = 0; k < z.length; k++) if (!(z[k] > -90 && z[k] < 5000)) { z[k] = NaN; empty++; }
  return { z, n, step, x0: x - half, y0: y + half, empty: empty / z.length };
}

/** Holes (a few cells the laser did not reach) take the height of the nearest known cell on their row or column. */
export function fill(grid, value = 0) {
  if (!grid.empty) return grid;
  const { z, n } = grid;
  for (const [a, b] of [[1, n], [n, 1]]) for (let r = 0; r < n; r++) for (const way of [1, -1]) {
    let last = NaN;
    for (let q = 0; q < n; q++) { const k = r * b + (way > 0 ? q : n - 1 - q) * a; if (Number.isNaN(z[k])) { if (!Number.isNaN(last)) z[k] = last; } else last = z[k]; }
  }
  for (let k = 0; k < z.length; k++) if (Number.isNaN(z[k])) z[k] = value;
  return grid;
}

const PALETTE = [[207, 150, 70, KIND.ground], [90, 110, 40, KIND.ground], [70, 150, 60, KIND.tree], [180, 20, 20, KIND.building], [240, 0, 20, KIND.building], [40, 140, 140, KIND.water], [255, 0, 255, KIND.building], [150, 150, 150, KIND.none]];
/** The class map is a picture in flat colours: each pixel takes the class of the nearest colour in IGN's legend. */
export function classesOf(rgba) {
  const out = new Uint8Array(rgba.length / 4), known = new Map();
  for (let k = 0; k < out.length; k++) {
    if (rgba[4 * k + 3] < 128) continue;
    const r = rgba[4 * k], g = rgba[4 * k + 1], b = rgba[4 * k + 2], key = r << 16 | g << 8 | b;
    let kind = known.get(key);
    if (kind === undefined) {
      let best = Infinity;
      for (const [pr, pg, pb, what] of PALETTE) { const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2; if (d < best) { best = d; kind = what; } }
      known.set(key, kind);
    }
    out[k] = kind;
  }
  return out;
}

/** How a picture becomes pixels: the browser's way; the tests, which run without a browser, bring their own. */
export const pictures = {
  async pixels(blob) {
    const picture = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const canvas = new OffscreenCanvas(picture.width, picture.height), pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, 0, 0);
    return pen.getImageData(0, 0, picture.width, picture.height).data;
  },
};

/** The same surface with the vegetation taken away: what is left standing when the leaves have fallen, or the tree felled. */
export function without(grid, classes, ground) {
  const { z, n, step, x0, y0 } = grid, out = Float32Array.from(z), g = ground.n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    if (classes[k] !== KIND.tree) continue;
    const u = Math.max(0, Math.min(g - 1.001, (x0 + i * step - ground.x0) / ground.step)), v = Math.max(0, Math.min(g - 1.001, (ground.y0 - (y0 - j * step)) / ground.step));
    const a = u | 0, b = v | 0, p = u - a, q = v - b, c = b * g + a;
    const level = (ground.z[c] * (1 - p) + ground.z[c + 1] * p) * (1 - q) + (ground.z[c + g] * (1 - p) + ground.z[c + g + 1] * p) * q;
    if (level < z[k]) out[k] = level;
  }
  return out;
}

/**
 * All that is needed to know the sun around (x, y), Lambert-93 metres.
 * near: 300 m at 0.5 m; around: 1.2 km at 2 m; hills: 12 km at 25 m; far: 120 km at 250 m.
 * The hills are bare relief: with their woods the hours change by a minute or two a day, and IGN sometimes needs half a minute to answer.
 *
 * first: resolves as soon as the roofs and trees are there, enough to draw the model;
 * whole: resolves with everything the calculation needs.
 */
export function openPlace(x, y, { signal } = {}) {
  x = Math.round(x); y = Math.round(y);
  const [lon, lat] = fromLambert(x, y), place = { x, y, lon, lat, lean: convergence(lon), coarse: false };
  const laser = heights(SURFACE, x, y, 150, 600, signal), kinds = classes(x, y, 150, 600, signal), ground = heights(GROUND, x, y, 600, 300, signal);
  const rest = Promise.all([heights(SURFACE, x, y, 600, 600, signal), classes(x, y, 600, 600, signal), heights(RELIEF, x, y, 6000, 480, signal), heights(FAR, x, y, 60000, 480, signal)]);
  rest.catch(() => {}); // told once, by whole

  const first = (async () => {
    [place.near, place.kinds, place.ground] = await Promise.all([laser, kinds, ground]);
    if (place.near.empty > .3) { // the laser has not been here yet
      place.coarse = true;
      [place.near, place.ground] = await Promise.all([heights(OLD_SURFACE, x, y, 150, 600, signal), heights(RELIEF, x, y, 600, 300, signal)]);
      if (place.near.empty > .3) throw new DataError('no heights here', 404);
    }
    let low = Infinity, high = -Infinity; for (const v of place.near.z) { if (v < low) low = v; if (v > high) high = v; } if (!(high - low > .05)) throw new DataError('no heights here', 404); // abroad, IGN's answer is a square of nothing
    let level = 0, count = 0;
    for (const v of place.ground.z) if (!Number.isNaN(v)) { level += v; count++; }
    place.level = count ? level / count : 0;
    fill(place.near, place.level); fill(place.ground, place.level);
    if (place.coarse) guess(place.near, place.ground, place.kinds);
    place.bare = without(place.near, place.kinds, place.ground);
    return place;
  })();

  const whole = (async () => {
    await first;
    [place.around, place.kindsAround, place.hills, place.far] = await rest;
    if (place.coarse) place.around = await heights(OLD_SURFACE, x, y, 600, 600, signal);
    const { hills, far } = place; fill(place.around, place.level); fill(far, place.level);
    // IGN's relief stops at the border: beyond, the coarse one goes on
    for (let k = 0; k < hills.z.length && hills.empty; k++) if (Number.isNaN(hills.z[k])) hills.z[k] = at(far, hills.x0 + k % hills.n * hills.step, hills.y0 - (k / hills.n | 0) * hills.step);
    hills.empty = 0;
    if (place.coarse) guess(place.around, place.ground, place.kindsAround);
    place.bareAround = without(place.around, place.kindsAround, place.ground);
    return place;
  })();
  whole.catch(() => {});
  return { place, first, whole };
}
/** The same in one go. */
export const loadPlace = (x, y, options) => openPlace(x, y, options).whole;

const classes = async (x, y, half, n, signal) => classesOf(await pictures.pixels(await ask(`${WMS}&LAYERS=${CLASSES}${box(x, y, half, n, half / n)}&FORMAT=image/png`, signal)));

/** Without the class map, whatever stands more than 2 m above the ground counts as built, until the outlines of the buildings say more. */
function guess(grid, ground, kinds) {
  for (let j = 0, k = 0; j < grid.n; j++) for (let i = 0; i < grid.n; i++, k++) kinds[k] = grid.z[k] - at(ground, grid.x0 + i * grid.step, grid.y0 - j * grid.step) > 2 ? KIND.building : KIND.ground;
}

/** The height of the nearest cell. */
export function at(grid, x, y) {
  const i = Math.max(0, Math.min(grid.n - 1, Math.round((x - grid.x0) / grid.step))), j = Math.max(0, Math.min(grid.n - 1, Math.round((grid.y0 - y) / grid.step)));
  return grid.z[j * grid.n + i];
}

/** The aerial photograph of the 300 m square, 25 cm per pixel. */
export async function photograph(x, y, { signal, size = 1200 } = {}) {
  return createImageBitmap(await ask(`${WMS}&LAYERS=${PHOTO}${box(Math.round(x), Math.round(y), 150, size, .25)}&FORMAT=image/jpeg`, signal));
}

/** The buildings of the 300 m square: outline, height, floors when IGN knows them. */
export async function buildings(x, y, { signal } = {}) {
  const found = await json(`${WFS}&TYPENAMES=BDTOPO_V3:batiment&COUNT=1000&PROPERTYNAME=cleabs,hauteur,nombre_d_etages,usage_1,nature,geometrie&BBOX=${x - 170},${y - 170},${x + 170},${y + 170},EPSG:2154`, signal);
  return found.features.map(f => ({ id: f.properties.cleabs, height: f.properties.hauteur, floors: f.properties.nombre_d_etages, use: f.properties.usage_1, nature: f.properties.nature, rings: f.geometry.coordinates.map(polygon => polygon[0].map(p => [p[0], p[1]])) }));
}

/** When the laser and the camera flew over: { laser: 'juillet 2021', leaves: were the trees in leaf, photo: '2024' }. */
export async function flights(x, y, { signal } = {}) {
  const spot = `&BBOX=${x - 1},${y - 1},${x + 1},${y + 1},EPSG:2154`, read = name => json(`${WFS}&TYPENAMES=${name}&COUNT=6${spot}`, signal).then(f => f.features.map(q => q.properties), () => []);
  const [laser, photo] = await Promise.all([read('IGNF_LIDAR-HD_METADONNEE:metadata'), read('ORTHOIMAGERY.ORTHOPHOTOS.GRAPHE-MOSAIQUAGE:graphe_bdortho')]), end = laser[0]?.date_fin_acquisition ?? laser[0]?.date_debut_acquisition, day = end && new Date(end.slice(0, 10) + 'T12:00:00Z'), years = [...new Set(photo.map(p => p.pva).filter(Boolean))].sort();
  return { laser: day ? day.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : null, leaves: day ? day.getUTCMonth() >= 4 && day.getUTCMonth() <= 9 : null, photo: years.length ? years.join(' ou ') : null };
}

// ——— addresses ———

/** What the visitor may be typing: up to six places. */
export async function suggest(text, { signal } = {}) {
  const found = await json(`${GEO}/completion/?type=StreetAddress,PositionOfInterest&maximumResponses=6&text=${encodeURIComponent(text)}`, signal);
  return (found.results ?? []).filter(r => Number.isFinite(r.x)).map(r => ({ label: r.fulltext, lon: r.x, lat: r.y }));
}
/** The best answer to what was typed. */
export async function search(text, { signal } = {}) {
  const found = (await json(`${GEO}/search?limit=1&q=${encodeURIComponent(text)}`, signal)).features?.[0];
  return found ? { label: found.properties.label, lon: found.geometry.coordinates[0], lat: found.geometry.coordinates[1], score: found.properties.score } : null;
}
/** The address nearest to a point, for somebody standing there. */
export async function nearest(lon, lat, { signal } = {}) {
  const found = (await json(`${GEO}/reverse?limit=1&index=address&lon=${lon}&lat=${lat}`, signal)).features?.[0];
  return found?.properties.label ?? null;
}
