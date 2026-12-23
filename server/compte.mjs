// How many of each thing, per day of Paris. Nothing about who: no address, no visitor number, no hour.
import fs from 'node:fs';
import path from 'node:path';

export const THINGS = ['visite', 'etage', 'voisin', 'potager', 'maquette', 'endroit', 'carte', 'projet', 'dossier', 'lien', 'achat'];
export const today = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export function counters(folder, { every = 10000, most = 30 } = {}) {
  const file = folder && path.join(folder, 'compte.json'); let days = {}, wait = null, second = 0, seen = 0;
  if (file) { fs.mkdirSync(folder, { recursive: true }); if (fs.existsSync(file)) days = JSON.parse(fs.readFileSync(file, 'utf8')); }
  const save = () => { clearTimeout(wait); if (!wait || !file) return; wait = null; fs.writeFileSync(file + '.new', JSON.stringify(days, null, 1)); fs.renameSync(file + '.new', file); };
  return {
    /** One more. False when nothing of that name is counted. Past thirty a second, it is a machine playing: no more are counted. */
    add(what) { if (!THINGS.includes(what)) return false; const now = Date.now() / 1000 | 0; if (now !== second) { second = now; seen = 0; } if (++seen > most) return true; const d = days[today()] ??= {}; d[what] = (d[what] ?? 0) + 1; wait ??= setTimeout(save, every).unref(); return true; },
    save, get days() { return days; },
  };
}

// node server/compte.mjs folder: the table
if (process.argv[1]?.endsWith('compte.mjs')) { const { days } = counters(process.argv[2]); console.table(Object.fromEntries(Object.entries(days).slice(-31).map(([d, v]) => [d, Object.fromEntries(THINGS.map(t => [t, v[t] ?? 0]))]))); }
