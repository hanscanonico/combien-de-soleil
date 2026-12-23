// The long calculations, away from the page so that it never freezes.
import { skyline, sunTable, yearOf } from './skyline.mjs';
import { mapOf, openness, farther } from './sweep.mjs';
import { obstacles } from './spots.mjs';

const places = new Map(); let table = null;
const jobs = {
  place({ name, place, year }) { places.set(name, place); if (table?.year !== year || table.lat !== place.lat || table.lon !== place.lon) table = Object.assign(sunTable(place.lat, place.lon, year), { lat: place.lat, lon: place.lon }); return [true]; },
  /** A project changes the heights of the square and nothing else. */
  change({ name, from, near, bare, kinds }) { const place = places.get(from); places.set(name, { ...place, near: { ...place.near, z: near }, bare, kinds }); return [true]; },
  forget({ name }) { places.delete(name); return [true]; },
  spot({ name, x, y, z, facing, from }) { const place = places.get(name), sky = skyline(place, x, y, z, 1440, from), year = yearOf(sky, table, facing); return [{ sky, year, obstacles: obstacles(sky, table, year.cells, place) }, [sky.el.buffer, sky.hard.buffer, sky.dist.buffer, sky.kind.buffer, sky.hx.buffer, sky.hy.buffer, year.cells.buffer]]; },
  open({ name }) { const open = openness(places.get(name), 24); return [open, [open.buffer]]; },
  hills({ name }) { const hills = farther(places.get(name), Array.from({ length: 360 }, (_, a) => a)); return [hills, hills.map(h => h.buffer)]; },
  map({ name, part, sectors, bareMonths }, tell) { const map = mapOf(places.get(name), table, { part, sectors, trees: m => bareMonths[m], done: tell }); return [map, [map.buffer]]; },
};
onmessage = ({ data: { id, what, args } }) => {
  try { const [result, moved] = jobs[what](args, share => postMessage({ id, share })); postMessage({ id, result }, moved ?? []); } catch (e) { postMessage({ id, fault: String(e?.message ?? e) }); }
};
