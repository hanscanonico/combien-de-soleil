// Where the sun is, what the clock says, and how the national map grid (Lambert-93) sits on the globe.

const RAD = Math.PI / 180;
const DAY = 86400000;

/**
 * The sun seen from a place: true azimuth (degrees from north, clockwise) and height above a flat horizon,
 * lifted by the air's refraction. Meeus, Astronomical Algorithms, chapters 16, 22 and 25; good to 0.01°.
 */
export function sunAt(ms, lat, lon) {
  const days = ms / DAY - 10957.5; // since noon on 1 January 2000, universal time
  const t = (days + 70 / 86400) / 36525; // the Earth's clock runs about 70 s behind the planets'
  const anomaly = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * RAD;
  const centre = Math.sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + Math.sin(2 * anomaly) * (0.019993 - 0.000101 * t) + Math.sin(3 * anomaly) * 0.000289;
  const node = (125.04 - 1934.136 * t) * RAD;
  const along = (280.46646 + t * (36000.76983 + 0.0003032 * t) + centre - 0.00569 - 0.00478 * Math.sin(node)) * RAD;
  const tilt = (23.4392911 - 0.0130042 * t + 0.00256 * Math.cos(node)) * RAD;
  const right = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
  const decl = Math.asin(Math.sin(tilt) * Math.sin(along));
  const hour = (280.46061837 + 360.98564736629 * days + lon) * RAD - right;
  const phi = lat * RAD;
  const sinH = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hour);
  const height = Math.asin(sinH) / RAD;
  const az = Math.atan2(-Math.cos(decl) * Math.sin(hour), Math.sin(decl) * Math.cos(phi) - Math.cos(decl) * Math.sin(phi) * Math.cos(hour)) / RAD;
  return { az: (az + 360) % 360, el: height + refraction(height), true: height };
}

/** How much the air lifts the sun, in degrees (Sæmundsson); below the horizon it fades out. */
export function refraction(h) {
  if (h > 85) return 0;
  const at = Math.max(h, -1);
  const r = 1.02 / Math.tan((at + 10.3 / (at + 5.11)) * RAD) / 60;
  return h < -1 ? r * Math.max(0, 1 + (h + 1) / 4) : r;
}

// ——— legal time in metropolitan France ———

const lastSunday = (year, month) => {
  const end = new Date(Date.UTC(year, month + 1, 0));
  return Date.UTC(year, month, end.getUTCDate() - end.getUTCDay(), 1);
};
/** Minutes ahead of universal time: 60 in winter, 120 between the last Sundays of March and October. */
export function offset(ms) {
  const y = new Date(ms).getUTCFullYear();
  return ms >= lastSunday(y, 2) && ms < lastSunday(y, 9) ? 120 : 60;
}
/** The instant when French clocks show this many minutes after midnight, on a day of the year (0 = 1 January). */
export function instant(year, day, minutes) {
  const noon = Date.UTC(year, 0, 1 + day, 11);
  return noon + (minutes - 11 * 60 - offset(noon)) * 60000;
}
/** The other way round: { year, day, minutes, date } on French clocks. */
export function clock(ms) {
  const d = new Date(ms + offset(ms) * 60000), year = d.getUTCFullYear();
  return { year, day: Math.floor((Date.UTC(year, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(year, 0, 1)) / DAY), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d };
}
export const daysIn = year => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
export const monthOf = (year, day) => new Date(Date.UTC(year, 0, 1 + day)).getUTCMonth();

/** Minutes after midnight when the sun rises, stands highest and sets over a flat horizon. */
export function dayOf(year, day, lat, lon) {
  const el = m => sunAt(instant(year, day, m), lat, lon);
  let top = 720;
  for (let m = 660, best = -90; m <= 900; m += 5) { const h = el(m).true; if (h > best) { best = h; top = m; } }
  const cross = (a, b) => { // the sun's upper edge touches the horizon: centre at -0.27° once lifted
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (el(m).el > -0.27) b = m; else a = m; }
    return (a + b) / 2;
  };
  return { rise: cross(top - 660, top), top, set: cross(top + 660, top) };
}

// ——— Lambert-93 (EPSG:2154), figures published by IGN ———

const E = 0.08181919104281579, N = 0.7256077650532670, C = 11754255.4260960, XS = 700000, YS = 12655612.0498760;

export function toLambert(lon, lat) {
  const s = Math.sin(lat * RAD), l = Math.atanh(s) - E * Math.atanh(E * s);
  const r = C * Math.exp(-N * l), g = N * (lon - 3) * RAD;
  return [XS + r * Math.sin(g), YS - r * Math.cos(g)];
}
export function fromLambert(x, y) {
  const r = Math.hypot(x - XS, y - YS), g = Math.atan2(x - XS, YS - y), l = -Math.log(r / C) / N;
  let phi = 2 * Math.atan(Math.exp(l)) - Math.PI / 2;
  for (let i = 0; i < 8; i++) phi = Math.asin(Math.tanh(l + E * Math.atanh(E * Math.sin(phi))));
  return [3 + g / N / RAD, phi / RAD];
}
/** The grid's "up" is not north away from 3° east: subtract this from a true azimuth to get an angle on the grid. */
export const convergence = lon => N * (lon - 3);
