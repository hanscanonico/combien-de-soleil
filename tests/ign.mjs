// An invented corner of France, answered the way IGN's services answer: the tests need neither the network nor anybody's address.
// A gentle slope; a house; a long wall running east and west; a round tree; a pond; and a mountain three kilometres to the south.
import zlib from 'node:zlib';

export const HERE = { x: 400000, y: 6700000, name: '1 Rue Inventée, 49000 Essai' };
export const HOUSE = { x0: 10, x1: 20, y0: -4, y1: 4, high: 6 }, WALL = { x0: -70, x1: -10, y0: -10.5, y1: -10, high: 4 }, TREE = { x: -20, y: 30, r: 4, high: 8 }, POND = { x0: 40, x1: 60, y0: 20, y1: 40 }, RIDGE = { south: 3000, high: 600 };
const RAW = 'image/x-bil;bits=32', ground = (x, y) => 100 + (x - HERE.x) * .01, relief = (x, y) => y < HERE.y - RIDGE.south ? 100 + RIDGE.high : ground(x, y), into = (b, u, v) => u >= b.x0 && u <= b.x1 && v >= b.y0 && v <= b.y1;
const what = (x, y) => { const u = x - HERE.x, v = y - HERE.y; return into(HOUSE, u, v) || into(WALL, u, v) ? 'built' : Math.hypot(u - TREE.x, v - TREE.y) <= TREE.r ? 'tree' : into(POND, u, v) ? 'water' : 'ground'; };
const surface = (x, y) => { const u = x - HERE.x, v = y - HERE.y, k = what(x, y); return ground(x, y) + (k === 'tree' ? TREE.high : into(HOUSE, u, v) ? HOUSE.high : into(WALL, u, v) ? WALL.high : 0); };
const COLOURS = { ground: [207, 150, 70], built: [180, 20, 20], tree: [70, 150, 60], water: [40, 140, 140] };

export function png(w, h, colour) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) raw.set(colour(i, j), j * (w * 3 + 1) + 1 + i * 3);
  const chunk = (name, body) => { const b = Buffer.concat([Buffer.from(name, 'latin1'), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length, 0); b.copy(out, 4); out.writeUInt32BE(zlib.crc32(b), b.length + 4); return out; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}

/** laser: has it flown here; nothing: abroad. */
export function answer(address, { laser = true, nothing = false, at = [-1.02, 47.32] } = {}) {
  const u = new URL(address), q = Object.fromEntries([...u.searchParams].map(([k, v]) => [k.toUpperCase(), v])), json = o => ({ status: 200, type: 'application/json', body: Buffer.from(JSON.stringify(o)) });
  if (u.pathname.startsWith('/geocodage/completion')) return json({ status: 'OK', results: /inv/i.test(q.TEXT) ? [{ fulltext: HERE.name, x: at[0], y: at[1] }, { fulltext: '2 Rue Inventée, 49000 Essai', x: at[0] + .001, y: at[1] }] : [] });
  if (u.pathname.startsWith('/geocodage/')) return json({ type: 'FeatureCollection', features: /invent/i.test(q.Q ?? 'invent') ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties: { label: HERE.name.replace(',', ''), score: .9 } }] : [] });
  if (u.pathname.startsWith('/wfs')) {
    const ring = b => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]].map(([x, y]) => [HERE.x + x, HERE.y + y, 100]);
    if (/batiment/.test(q.TYPENAMES)) return json({ features: [{ properties: { cleabs: 'BATIMENT1', hauteur: HOUSE.high, nombre_d_etages: 2, usage_1: 'Résidentiel', nature: 'Indifférenciée' }, geometry: { type: 'MultiPolygon', coordinates: [[ring(HOUSE)]] } }] });
    return json({ features: [{ properties: /LIDAR/.test(q.TYPENAMES) ? { date_debut_acquisition: '2021-07-19Z', date_fin_acquisition: '2021-07-20Z' } : { pva: '2024' } }] });
  }
  if (!u.pathname.startsWith('/wms-r')) return { status: 404, type: 'text/plain', body: Buffer.from('') };
  const [x0, y0, x1, y1] = q.BBOX.split(',').map(Number), w = +q.WIDTH, h = +q.HEIGHT, X = i => x0 + (i + .5) * (x1 - x0) / w, Y = j => y1 - (j + .5) * (y1 - y0) / h, layer = q.LAYERS;
  if (q.FORMAT !== RAW) { if (/CLASS/.test(layer)) return { status: 200, type: 'image/png', body: png(w, h, (i, j) => COLOURS[what(X(i), Y(j))]) }; return { status: 200, type: 'image/png', body: png(w, h, (i, j) => ({ ground: [120, 150, 90], built: [190, 110, 80], tree: [50, 90, 50], water: [60, 90, 130] })[what(X(i), Y(j))]) }; }
  const of = /LIDAR-HD_MNS/.test(layer) ? (laser && !nothing ? surface : null) : /LIDAR-HD_MNT/.test(layer) ? (laser && !nothing ? ground : null) : /HIGHRES\.MNS/.test(layer) ? (nothing ? null : surface) : relief, z = new Float32Array(w * h); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) z[k++] = of ? of(X(i), Y(j)) : -9999;
  return { status: 200, type: RAW, body: Buffer.from(z.buffer) };
}
/** Puts these answers in the place of fetch, for the tests that run without a browser. */
export function instead(options) { const real = globalThis.fetch; globalThis.fetch = async (url, o) => { const a = String(url); if (!a.startsWith('https://data.geopf.fr/')) return real(url, o); const { status, type, body } = answer(a, options); return new Response(body, { status, headers: { 'content-type': type } }); }; return () => { globalThis.fetch = real; }; }
