// The two drawings of an answer: the calendar of the year (one column a day, one row every five minutes) and the twelve months.
import { STATE } from './skyline.mjs';

export const INK = { night: '#241F55', sun: '#FFC31F', tree: '#5FA35E', building: '#7F79C2', relief: '#A9A4DA', wall: '#7F79C2', ink: '#241F55', pin: '#F0452E' };
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const FROM = 5, TO = 22; // hours shown

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const SHADES = []; for (const [name, state] of Object.entries(STATE)) SHADES[state] = rgb(INK[name]);

export const EVERY = 5, SLOTS = 1440 / EVERY; // the calendar counts by five minutes
/** The calendar as a picture, one pixel per day and per slot. through: how much light the trees let pass, by month. */
export function calendarPixels(cells, year, through = null) {
  const days = cells.length / SLOTS, top = FROM * 60 / EVERY, rows = (TO - FROM) * 60 / EVERY, data = new Uint8ClampedArray(days * rows * 4);
  for (let d = 0; d < days; d++) {
    const t = through?.[new Date(Date.UTC(year, 0, 1 + d)).getUTCMonth()] ?? 0, tree = SHADES[STATE.tree].map((v, i) => v + (SHADES[STATE.sun][i] - v) * t * .8);
    for (let r = 0; r < rows; r++) { const s = cells[d * SLOTS + top + r], c = s === STATE.tree ? tree : SHADES[s], o = (r * days + d) * 4; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255; }
  }
  return { data, width: days, height: rows };
}
/** The colour of a number of hours a day on the map: violet without sun, yellow with a lot. */
const RAMP = [[0, '#332C7A'], [1.5, '#5B57A6'], [3.5, '#A25C98'], [5.5, '#E2685A'], [7.5, '#F98F3A'], [10, '#FFB524'], [12, '#FFD93A']].map(([h, c]) => [h, rgb(c)]);
export function rampAt(h) { let i = 1; while (i < RAMP.length - 1 && RAMP[i][0] < h) i++; const [a, u] = RAMP[i - 1], [b, v] = RAMP[i], t = Math.max(0, Math.min(1, (h - a) / (b - a))); return u.map((q, k) => q + (v[k] - q) * t); }
export const rampCss = (most = 12) => `linear-gradient(90deg, ${RAMP.map(([h, c]) => `rgb(${c.join(' ')}) ${h / most * 100}%`).join(', ')})`;

/** « 9 h 05 », « 40 min » */
export function hours(minutes) {
  const m = Math.round(minutes / 5) * 5;
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`;
}
/** « 14 h 35 » */
/** French typography: what must not be parted at the end of a line is held by a space that does not break. */
export const fr = s => s.replace(/ ([?!:;»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (h|m|min|km|cm)(?![\wà-ÿ])/g, '$1\u00a0$2').replace(/(\d\u00a0h) (\d)/g, '$1\u00a0$2').replace(/(\d) (\d{3})(?!\d)/g, '$1\u00a0$2');
export const time = minutes => `${Math.floor(minutes / 60)} h ${String(Math.round(minutes) % 60).padStart(2, '0')}`;
export const dayName = (year, day, options = { day: 'numeric', month: 'long' }) => new Date(Date.UTC(year, 0, 1 + day)).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' }).replace(/^1 /, '1er ');
/** The day of the year of a date: the 21st of March is day 79, or 80 in a leap year. */
export const dayOn = (year, month, date) => (Date.UTC(year, month - 1, date) - Date.UTC(year, 0, 1)) / 86400000;
export const MONTH_STARTS = year => Array.from({ length: 13 }, (_, m) => (Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / 86400000);

const SIDES = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'];
export const side = az => SIDES[Math.round((az % 360 + 360) % 360 / 45) % 8];
/** « de novembre à février » */
export function monthsText(list) {
  if (!list.length) return ''; if (list.length >= 11) return 'toute l’année'; const has = new Set(list), start = list.find(m => !has.has((m + 11) % 12)); let end = start; while (has.has((end + 1) % 12)) end = (end + 1) % 12;
  const run = (end - start + 12) % 12 + 1; if (run < list.length) { const second = list.find(m => !has.has((m + 11) % 12) && m !== start); let e2 = second; while (has.has((e2 + 1) % 12)) e2 = (e2 + 1) % 12; return `surtout en ${MONTHS[start]} et en ${MONTHS[second]}`; }
  return run === 1 ? `en ${MONTHS[start]}` : run === 2 ? `en ${MONTHS[start]} et ${MONTHS[end]}` : `${/^[aeiouéèo]/.test(MONTHS[start]) ? 'd’' : 'de '}${MONTHS[start]} à ${MONTHS[end]}`;
}
