// The address of a study: the place, the spots and the project, written after the # of the web address, which browsers never send to a server.
const SORTS = { sol: 's', toit: 't', eau: 'e', arbre: 'a', fenetre: 'f' }, LEAVES = ['toujours', 'hiver', 'sans'];
const n = v => String(Math.round(v * 100) / 100);

export function pack(place, { spots = [], blocks = [], touches = [], leaves = 'toujours' } = {}) {
  const parts = [`${place.x},${place.y}`]; if (leaves !== 'toujours') parts.push('f' + leaves);
  for (const s of spots) parts.push('p' + [SORTS[s.sort], n(s.x), n(s.y), ...(s.sort === 'fenetre' ? [n(s.up), n(s.facing)] : []), encodeURIComponent(s.name)].join(','));
  for (const b of blocks) parts.push('b' + [b.x, b.y, b.wide, b.deep, b.high, b.roof === 'pente' ? b.rise : 0, b.turn].map(n).join(','));
  for (const t of touches) parts.push('o' + [t.x, t.y, t.reach].map(n).join(','));
  return '#' + parts.join(';');
}

/** What the map of the hours can show: its name in a link, its name on the button, its months. */
export const PERIODS = { potager: ['Avril à septembre', [3, 4, 5, 6, 7, 8]], annee: ['L’année', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], mars: ['Mars', [2]], avril: ['Avril', [3]], juin: ['Juin', [5]], septembre: ['Septembre', [8]], decembre: ['Décembre', [11]] };
/** Null when it is not a place. What does not make sense is left out: a link may have been cut, or tampered with. */
export function unpack(hash) {
  const [first, ...rest] = String(hash).replace(/^#/, '').split(';'), at = /^(\d{5,7}),(\d{7})$/.exec(first); if (!at) return null;
  const out = { x: +at[1], y: +at[2], leaves: 'toujours', spots: [], blocks: [], touches: [] }, inside = (x, y) => Math.hypot(x, y) <= 212;
  for (const part of rest.slice(0, 60)) {
    const kind = part[0], bits = part.slice(1).split(','), v = bits.map(Number);
    if (kind === 'f' && LEAVES.includes(bits[0])) out.leaves = bits[0];
    if (kind === 'v' && (bits[0] === 'projet' || Object.hasOwn(PERIODS, bits[0]))) out.view = bits[0]; // what to open first: the project, or the map for these months. Only a link written by hand says it
    if (kind === 'p' && out.spots.length < 6) {
      const sort = Object.keys(SORTS).find(k => SORTS[k] === bits[0]), wall = sort === 'fenetre', numbers = v.slice(1, wall ? 5 : 3); if (!sort || numbers.length < (wall ? 4 : 2) || !numbers.every(Number.isFinite) || !inside(v[1], v[2])) continue; let name = ''; try { name = decodeURIComponent(bits[wall ? 5 : 3] ?? ''); } catch { /* cut in the middle of a letter */ }
      out.spots.push({ sort, x: v[1], y: v[2], ...(wall ? { up: Math.max(.8, Math.min(300, v[3])), facing: Math.round(((v[4] % 360 + 360) % 360) * 100) / 100 } : {}), name: name.trim().slice(0, 40) });
    }
    if (kind === 'b' && out.blocks.length < 12 && v.length === 7 && v.every(Number.isFinite) && inside(v[0], v[1])) { const [x, y, wide, deep, high, rise, turn] = v, to = (a, b, q) => Math.max(a, Math.min(b, q)); out.blocks.push({ x, y, wide: to(2, 50, wide), deep: to(2, 30, deep), high: to(1, 30, high), roof: rise > 0 ? 'pente' : 'plat', rise: rise > 0 ? to(.5, 10, rise) : 2.5, turn: to(0, 179, turn) }); }
    if (kind === 'o' && out.touches.length < 40 && v.length === 3 && v.every(Number.isFinite) && inside(v[0], v[1])) out.touches.push({ x: v[0], y: v[1], reach: Math.max(2, Math.min(15, v[2])) });
  }
  return out;
}
