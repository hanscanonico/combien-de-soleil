// The file to keep: a PDF written here, in the browser. Nothing of it is sent anywhere.
import { KIND, photograph } from './data.mjs';
import { Pdf } from './pdf.mjs';
import { calendarPixels, fr, hours, time, dayName, dayOn, MONTHS, MONTH_STARTS, side, INK, FROM, TO, monthsText } from './charts.mjs';
import { sunOf, total, season, light, minutesOn, WHAT, FLOOR, LEAVES } from './spots.mjs';
import { el, drawSky } from './tool.mjs';
import { lossPixels, along } from './project.mjs';
import { terms, euros } from './vente.mjs';
import { unpack } from './lien.mjs';

const W = 595.28, M = 48, IN = W - 2 * M, DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], PALE = '#F1F0FA', RULE = '#D5D2EE', SOFT = '#4A4580', long = v => v.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
const ABRIDGED = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jpeg = (canvas, q = .86) => new Promise((yes, no) => canvas.toBlob(async b => b ? yes({ jpeg: new Uint8Array(await b.arrayBuffer()), w: canvas.width, h: canvas.height }) : no(new Error('jpeg')), 'image/jpeg', q));

/** One picture of the model, w × h pixels, and where the spots fall on it. The screen gets its own picture back at the next frame, once for all those that were asked for together. */
async function shoot(app, { w, h, day, minutes, camera, shift = [0, 0], photo = 0, layer = null, dome = false, spots }) {
  const scene = app.scene, m = scene.model, c = m.canvas, keep = { camera: { ...m.camera }, shift: m.shift, dome: { ...m.dome }, photoMix: m.photoMix, layerMix: m.layerMix, ratio: m.ratio }, size = [c.width, c.height], out = document.createElement('canvas'); out.width = w; out.height = h; const pen = out.getContext('2d'); pen.imageSmoothingQuality = 'high';
  Object.assign(m.camera, { x: 0, y: 0, z: 0, fov: 30 }, camera); m.shift = shift; m.dome.show = dome; m.photoMix = photo; m.layerMix = layer ? 1 : 0; if (layer) m.setLayer(layer); m.ratio = 2; c.width = w * 2; c.height = h * 2; scene.lightAt(day, minutes); m.draw(); pen.drawImage(c, 0, 0, w, h);
  const marks = spots.map(s => m.spot(s.x, s.y, s.z - m.base));
  Object.assign(m.camera, keep.camera); Object.assign(m.dome, keep.dome); Object.assign(m, { shift: keep.shift, photoMix: keep.photoMix, layerMix: keep.layerMix, ratio: keep.ratio }); [c.width, c.height] = size; if (layer) m.setLayer(null); m.matrices(...size); scene.moveSun();
  return { ...await jpeg(out), marks };
}

export async function build(app, { title, reference, specimen = false, order = null }, tell = () => {}) {
  const place = app.place; await app.settled(); await Promise.race([app.facts, new Promise(done => setTimeout(done, 9000))]); if (app.place !== place) throw new Error('another place');
  // from here on the file speaks of what was on the table now, even if a pin moves meanwhile; another address stops it
  const pdf = new Pdf(), year = app.year, project = app.project, share = app.usual?.share, spots = app.spots.map(s => ({ ...s })), version = app.now, radius = 140, MARCH = dayOn(year, 3, 21), JUNE = dayOn(year, 6, 21), DECEMBER = dayOn(year, 12, 21);
  const shot = options => { if (app.place !== place) throw new Error('another place'); return shoot(app, { spots, ...options }); };
  await Promise.all([...[['texte', 'kumbh-400'], ['gras', 'kumbh-700'], ['titre', 'affiche']].map(([k, f]) => pdf.font(k, new URL(`./fonts/${f}.ttf`, import.meta.url)))]); if (!place.photo) place.photo = await photograph(place.x, place.y).catch(() => null); tell(.12);
  const p = pdf, T = (s, x, y, o) => p.text(fr(s), x, y, o), P = (s, x, y, w, o) => p.paragraph(fr(s), x, y, w, o), H = (s, y, size = 22) => { T(s, M, y, { font: 'titre', size }); return y + size * .9; }, months = r => sunOf(r.year, app.leaves), day = v => v < 3 ? 'aucun' : hours(v);
  const pin = (x, y, i, r = 7) => { p.disc(x, y, r, INK.ink, '#FFFFFF'); T(String(i), x, y + r * .42, { font: 'gras', size: r * 1.25, colour: '#FFFFFF', align: .5 }); };

  // ——— the cover ———
  p.page(); const cover = await shot({ w: 1190, h: 940, day: MARCH, minutes: 900, camera: { turn: 200, tilt: 40, far: 705 }, shift: [0, .2] }); p.picture(cover, 0, 0, W, 470); cover.marks.forEach(([u, v], i) => pin(u * W, v * 470 - 8, i + 1, 8));
  T('Combien de soleil', M, 46, { font: 'titre', size: 12 }); let y = 82; for (const line of p.lines(fr(title), IN, 'titre', 25)) { p.text(line, M, y, { font: 'titre', size: 25 }); y += 29; } if (reference) T(reference, M, y - 6, { size: 11 });
  y = H('En résumé', 508, 18) + 8; const columns = [[M, 'Soleil par jour', 0], [290, 'Décembre', 1], [352, 'Mars', 1], [414, 'Juin', 1], [480, 'Avril–sept.', 1], [W - M, 'Dans l’année', 1]]; for (const [x, t, a] of columns) T(t, x, y, { font: 'gras', size: 9, align: a }); y += 7;
  const row = (name, r, strong = true, mark = null) => { const m = months(r); p.line([[M, y], [W - M, y]], { colour: RULE }); y += 15; if (mark) pin(M + 7, y - 3.5, mark, 6.5); T(name, M + (mark ? 20 : 20), y, { font: strong ? 'gras' : 'texte', size: 10 }); [m[11], m[2], m[5], season(m)].forEach((v, i) => T(day(v), columns[i + 1][0], y, { size: 10, align: 1, font: strong ? 'gras' : 'texte' })); T(`${long(Math.round(total(m)))} h`, W - M, y, { size: 10, align: 1, font: strong ? 'gras' : 'texte' }); y += 7; };
  spots.forEach((s, i) => { if (s.before) { row(`${s.name}, aujourd’hui`, s.before, false, i + 1); row('avec le projet', s.result); } else row(s.name, s.result, true, i + 1); });
  y = P(`Heures de soleil direct par ciel clair${app.leaves === 'toujours' ? ', ombre des arbres comprise' : app.leaves === 'hiver' ? ', arbres comptés sans feuilles en hiver' : ', sans compter l’ombre des arbres'}. ${app.flights?.laser ? `Toits, arbres et terrain relevés par laser en ${app.flights.laser} (IGN). ` : ''}Calcul du ${dayName(app.today.year, app.today.day, { day: 'numeric', month: 'long', year: 'numeric' })}.`, M, y + 16, IN, { size: 9, colour: SOFT }); tell(.25);

  // ——— a page for each spot ———
  for (const [i, s] of spots.entries()) {
    p.page(); const r = s.result, m = months(r), Y = r.year; y = 66; pin(M + 9, y - 7, i + 1, 9.5); T(s.name, M + 26, y, { font: 'titre', size: 24 }); y += 20;
    const where = s.sort === 'fenetre' ? `Façade ${side(s.facing).replace(/^(au |à l’)/, '')}, ${FLOOR(s.up)}, à ${(Math.round(s.up * 10) / 10).toLocaleString('fr-FR')} m du sol.` : `${{ sol: 'Au sol', toit: 'Sur un toit', eau: 'Au bord de l’eau', arbre: 'Au sol, sous un arbre' }[s.sort]}, altitude ${Math.round(s.foot)} m.`; T(where + (project ? ' Chiffres avec le projet.' : ''), M, y, { size: 10, colour: SOFT });
    if (place.photo) { const c = document.createElement('canvas'), half = 28, k = place.photo.width / 300; c.width = c.height = 560; c.getContext('2d').drawImage(place.photo, (s.x + 150 - half) * k, (150 - s.y - half) * k, 2 * half * k, 2 * half * k, 0, 0, 560, 560); const pic = await jpeg(c), q = 132; p.picture(pic, W - M - q, 44, q, q); pin(W - M - q / 2, 44 + q / 2, i + 1); const ten = 10 / (2 * half) * q; p.line([[W - M - q + 8, 44 + q - 9], [W - M - q + 8 + ten, 44 + q - 9]], { colour: '#FFFFFF', width: 2 }); T('10 m', W - M - q + 8, 44 + q - 14, { size: 8, colour: '#FFFFFF', font: 'gras' }); T('N', W - M - 12, 58, { size: 10, colour: '#FFFFFF', font: 'gras', align: .5 }); p.line([[W - M - 12, 74], [W - M - 12, 62], [W - M - 15, 66], [W - M - 12, 62], [W - M - 9, 66]], { colour: '#FFFFFF', width: 1.3 }); }
    y += 26; const wide = IN - 150; y = P(Math.max(...m) < 3 ? 'Jamais de soleil direct, à aucun moment de l’année.' : `${day(m[5])} de soleil par jour en juin, ${day(m[11])} en décembre.`, M, y, wide, { font: 'titre', size: 15, lead: 1.3 }) + 4; y = P(s.sort === 'fenetre' ? `${hours(minutesOn(Y.cells, 79, app.leaves, 2))} de soleil le 21 mars. Comme repère, la norme européenne EN 17037 recommande au moins 1 h 30 un jour comme celui-là, 3 h pour un niveau moyen et 4 h pour un niveau élevé.` : `${light(m)} au sens des jardiniers (${{ 'Plein soleil': 'six heures ou plus en juin', 'Mi-ombre': 'de trois à six heures en juin', Ombre: 'moins de trois heures en juin' }[light(m)]}). D’avril à septembre : ${hours(season(m))} par jour en moyenne.`, M, y, wide);
    if (share) y = P(`Par ciel clair, ${long(Math.round(total(m)))} heures de soleil dans l’année ; avec les nuages habituels, environ ${long(Math.round(m.reduce((a, v, k) => a + v / 60 * DAYS[k] * share[k], 0) / 10) * 10)}.`, M, y, wide); y = Math.max(y, 190) + 16;
    T('L’année, jour par jour', M, y, { font: 'gras', size: 11 }); y += 10; const px = calendarPixels(Y.cells, year, LEAVES[app.leaves]), k = 4, rgb = new Uint8Array(px.width * k * px.height * 3); for (let b = 0; b < px.height; b++) for (let a = 0; a < px.width * k; a++) { const o = (b * px.width * k + a) * 3, q = (b * px.width + (a / k | 0)) * 4; rgb[o] = px.data[q]; rgb[o + 1] = px.data[q + 1]; rgb[o + 2] = px.data[q + 2]; }
    const cx = M + 30, cw = IN - 30, ch = 170; p.picture({ rgb, w: px.width * k, h: px.height }, cx, y, cw, ch); for (const h of [6, 9, 12, 15, 18, 21]) { const v = y + (h - FROM) / (TO - FROM) * ch; T(`${h} h`, cx - 6, v + 3, { size: 8.5, align: 1 }); } const starts = MONTH_STARTS(year); ABRIDGED.forEach((n, q) => T(n, cx + (starts[q] + starts[q + 1]) / 2 / px.width * cw, y + ch + 12, { size: 8, align: .5 })); y += ch + 28;
    let kx = cx; for (const [c, t, on] of [[INK.sun, 'Soleil', 1], [INK.tree, 'Ombre d’un arbre', Y.year.tree > 0], [INK.building, 'Ombre d’un bâtiment', Y.year.building + Y.year.wall > 0], [INK.relief, 'Ombre du relief', Y.year.relief > 2], [INK.night, 'Nuit', 1]]) if (on) { p.rect(kx, y - 7, 9, 9, c); T(t, kx + 13, y, { size: 8.5 }); kx += 13 + p.width(fr(t), 'texte', 8.5) + 14; } y += 24;
    const cell = cw / 12, line = (name, values, bold, bg) => { if (bg) p.rect(M, y - 11, IN, 16, bg); T(name, M + 4, y, { size: 8.5, font: bold ? 'gras' : 'texte' }); values.forEach((v, q) => T(v, M + 118 + (IN - 122) / 12 * (q + 1), y, { size: 8.5, align: 1, font: bold ? 'gras' : 'texte' })); y += 16; }, short = v => v < 3 ? '0' : `${Math.floor(Math.round(v / 5) * 5 / 60)}:${String(Math.round(v / 5) * 5 % 60).padStart(2, '0')}`; void cell;
    line('Heures par jour', [...'JFMAMJJASOND'], true); if (s.before) line('Aujourd’hui', [...months(s.before)].map(short)); line(s.before ? 'Avec le projet' : 'Par ciel clair', [...m].map(short), true, '#FFF1C4'); if (share) line('Avec les nuages habituels', [...m].map((v, q) => short(v * share[q]))); line('Du lever au coucher', MONTHS.map((_, q) => short(app.dayLength(q)))); y += 16;
    const list = r.obstacles.slice(0, 4), room = 792 - y - 9 - 18 - (list.length ? 16 + 13.5 * list.length : 0), sh = Math.min(IN * .4, room);
    T('Le ciel vu de cet endroit, de l’est à l’ouest', M, y, { font: 'gras', size: 11 }); y += 9; const c = document.createElement('canvas'); drawSky(app, c, r.sky, s, { width: 640, ratio: 2, today: false, tall: sh / IN }); p.picture(await jpeg(c, .92), M, y, IN, sh); y += sh + 18;
    if (list.length) { T('Ce qui cache le soleil', M, y, { font: 'gras', size: 11 }); y += 15; for (const o of list) { T(`${o.kind === KIND.relief ? `Relief ${o.side}` : `${WHAT[o.kind]} à ${o.far < 10 ? Math.max(1, Math.round(o.far)) : Math.round(o.far / 5) * 5} m ${o.side}`}, ${monthsText(o.when)}`, M, y, { size: 9.5 }); T(`${long(Math.round(o.hours))} h par an`, W - M, y, { size: 9.5, align: 1, font: 'gras' }); y += 13.5; } }
    tell(.25 + .35 * (i + 1) / spots.length);
  }

  // ——— shadows through the year ———
  const cam = (() => { const list = spots.length ? spots : [{ x: 0, y: 0 }], x = list.reduce((a, s) => a + s.x, 0) / list.length, w = list.reduce((a, s) => a + s.y, 0) / list.length, spread = Math.max(0, ...list.map(s => Math.max(Math.abs(s.x - x), Math.abs(s.y - w)))), half = Math.min(110, Math.max(34, spread + 22)), off = Math.hypot(x, w), pull = off + half * 1.1 > radius ? Math.max(0, radius - half * 1.1) / (off || 1) : 1; return { half, camera: { x: x * pull, y: w * pull, z: 0, turn: 180, tilt: 89.95, fov: 6, far: half / Math.tan(3 * Math.PI / 180) } }; })();
  const above = (d, t) => shot({ w: 420, h: 420, day: d, minutes: t, camera: cam.camera }), plate = (s, x, y, q) => { p.picture(s, x, y, q, q); s.marks.forEach(([u, v], i) => { if (u > .02 && u < .98 && v > .02 && v < .98) pin(x + u * q, y + v * q, i + 1, 5); }); }, TIMES = [[DECEMBER, '21 décembre', [600, 720, 840, 960]], [MARCH, '21 mars', [540, 720, 900, 1020]], [JUNE, '21 juin', [540, 720, 900, 1080]]];
  const show = app.panels.projet.show, gap = 8;
  if (project) {
    p.page(); y = H('Le projet étudié', 66); for (const [i, b] of project.blocks.entries()) y = P(`${project.blocks.length > 1 ? `Bâtiment ${i + 1}` : 'Bâtiment'} de ${long(b.wide)} m sur ${long(b.deep)} m, murs de ${long(b.high)} m${b.roof === 'pente' ? `, toit à deux pentes montant à ${long(Math.round((b.high + b.rise) * 10) / 10)} m` : ', toit plat'}, grand côté ${along(b)}.`, M, y + 4, IN); if (project.gone) y = P(`Arbres ou bâtiments enlevés, sur ${long(Math.round(project.gone / 4))} m² au sol.`, M, y + 4, IN); y += 12;
    const cols = [M + 300, M + 390, W - M]; ['Aujourd’hui', 'Avec le projet', 'Écart par jour'].forEach((t, i) => T(t, cols[i], y, { font: 'gras', size: 9, align: 1 })); T('Soleil par jour', M, y, { font: 'gras', size: 9 }); y += 7;
    for (const s of spots.filter(s => s.before)) for (const [q, n] of [[11, 'décembre'], [2, 'mars'], [5, 'juin']]) { const u = months(s.before)[q], v = months(s.result)[q], d = Math.round((v - u) / 5) * 5; p.line([[M, y], [W - M, y]], { colour: q === 11 ? INK.ink : RULE, width: q === 11 ? .9 : .6 }); y += 12.5; T(q === 11 ? s.name : '', M, y, { size: 9.5, font: 'gras' }); T(n, M + 160, y, { size: 9.5 }); T(day(u), cols[0], y, { size: 9.5, align: 1 }); T(day(v), cols[1], y, { size: 9.5, align: 1 }); T(Math.abs(d) < 5 ? 'pareil' : `${d < 0 ? '−' : '+'}\u00a0${hours(Math.abs(d))}`, cols[2], y, { size: 9.5, align: 1, font: 'gras' }); y += 5.5; }
    y += 14; const [u, v] = await app.panels.projet.both(), big = (IN - gap) / 2, reach = Math.min(72, Math.max(40, cam.half)), focus = project.blocks[0] ?? spots[0]; tell(.68);
    if (y + big + 40 > 800) { p.page(); y = 58; } T('Ce que le projet enlève', M, y + 8, { font: 'gras', size: 11 }); y += 16;
    const losses = await Promise.all([[11, 'décembre'], [2, 'mars']].map(async ([q, n]) => { const { rgba, most } = lossPixels(u, v, place.near.z, version.place.near.z, q); return { n, most, pic: await shot({ w: 620, h: 620, day: JUNE, minutes: 840, layer: rgba, camera: { x: focus.x, y: focus.y, z: 0, turn: 180, tilt: 89.95, fov: 6, far: reach / Math.tan(3 * Math.PI / 180) } }) }; }));
    for (const [i, { n, most, pic }] of losses.entries()) { const x = M + i * (big + gap); p.picture(pic, x, y, big, big); pic.marks.forEach(([a, b], j) => { if (a > .02 && a < .98 && b > .02 && b < .98) pin(x + a * big, y + b * big, j + 1, 6); }); T(`En ${n} : ${most * 60 < 5 ? 'rien' : `jusqu’à ${hours(most * 60)} par jour`}`, x, y + big + 14, { size: 9.5 }); } y += big + 24;
    y = P(`Vues du dessus, le nord en haut, ${Math.round(2 * reach)} m de côté. Violet : du soleil en moins, d’autant plus foncé que la perte est grande. Jaune : du soleil en plus.${project.blocks.length ? ' En corail, ce qui serait construit.' : ''}`, M, y + 6, IN, { size: 9, colour: SOFT }) + 14;
    const small = (IN - 5 * gap) / 6; if (y + small + 40 > 800) { p.page(); y = 58; }
    const thrice = [[DECEMBER, '21 décembre', 720], [MARCH, '21 mars', 840], [JUNE, '21 juin', 1020]]; for (const [j, [which, name]] of [['avant', 'Aujourd’hui'], ['apres', 'Avec le projet']].entries()) { show(which); const views = await Promise.all(thrice.map(([d, , t]) => above(d, t))); for (const [i, [, n, t]] of thrice.entries()) { const x = M + (2 * i + j) * (small + gap); if (!j) T(`${n}, ${time(t)}`, x, y + 8, { font: 'gras', size: 9.5 }); plate(views[i], x, y + 14, small); T(name, x, y + small + 25, { size: 8.5 }); } } show('apres'); tell(.75);
  }
  p.page(); y = H('Les ombres aux quatre saisons', 66) + 2; y = P(`Vues du dessus, le nord en haut, ${Math.round(2 * cam.half)} m de côté.${project ? ' Avec le projet.' : ''} Le 21 septembre, les ombres sont celles du 21 mars, trois quarts d’heure plus tard à la montre.`, M, y, IN, { size: 9.5, colour: SOFT }) + 10;
  const q = Math.min((IN - 2 * gap) / 3, (790 - y - 12) / 4 - 16), step = (IN - 3 * q) / 2 + q;
  for (const [n, [d, name, times]] of TIMES.entries()) { T(name, M + n * step, y + 6, { font: 'gras', size: 12 }); const views = await Promise.all(times.map(t => above(d, t))); for (const [i, t] of times.entries()) { const v = y + 13 + i * (q + 16); plate(views[i], M + n * step, v, q); T(time(t), M + n * step, v + q + 11, { size: 9 }); } tell(.78 + .06 * (n + 1)); }

  // ——— how ———
  p.page(); y = H('Comment c’est calculé', 66) + 4; const about = (h, t) => { T(h, M, y, { font: 'gras', size: 11.5 }); y = P(t, M, y + 15, IN, { size: 10 }) + 10; };
  about('Les hauteurs', `Les toits, les arbres et le terrain viennent du relevé LiDAR HD de l’IGN, un laser aéroporté qui mesure une hauteur tous les cinquante centimètres.${place.coarse ? ' Ce lieu n’est pas encore couvert : les hauteurs viennent ici de photographies aériennes, moins précises.' : app.flights?.laser ? ` Ici, l’avion est passé en ${app.flights.laser}${app.flights.leaves === null ? '' : app.flights.leaves ? ', arbres en feuilles' : ', arbres nus'}. Ce qui a été construit, planté ou coupé depuis n’y figure pas.` : ''} Au-delà de 600 mètres, le relief est pris dans le RGE ALTI de l’IGN jusqu’à 6 kilomètres, puis dans le relief mondial SRTM jusqu’à 60 kilomètres.`);
  about('Le soleil', 'La position du soleil est calculée toutes les cinq minutes de l’année avec les formules de Jean Meeus, réfraction de l’air comprise. À chaque instant, le soleil est compté s’il dépasse ce qui se trouve dans sa direction : arbre, bâtiment ou relief. Les heures sont celles de la montre, heure d’été comprise.');
  if (share) about('Les nuages', `Les heures « avec les nuages habituels » appliquent, mois par mois, la part de soleil mesurée par Météo-France de 1991 à 2020 dans les stations voisines (la plus proche : ${app.usual.nearest.name}, à ${Math.round(app.usual.nearest.km)} km). C’est une moyenne : une année donnée peut s’en écarter de 10 %.`);
  about('Les limites', 'Un arbre est compté comme un volume plein : le soleil qui filtre entre les branches n’est pas pris en compte. Les balcons, auvents, stores, clôtures fines et câbles échappent souvent au laser. Le bord d’un toit peut être décalé de cinquante centimètres, ce qui change l’heure d’une ombre de quelques minutes près d’un mur. Ce document est un calcul fait sur des données publiques ; il ne remplace pas le constat d’un géomètre-expert ou d’un architecte.');
  about('Les sources', `IGN : LiDAR HD, RGE ALTI, BD TOPO${place.photo ? `, BD ORTHO${app.flights?.photo ? ` (photographie de ${app.flights.photo})` : ''}` : ''}, Base Adresse Nationale. Météo-France : données climatologiques de base mensuelles, 1991 à 2020. Toutes sous Licence Ouverte 2.0. SRTM : NASA et USGS.`);
  const [lon, lat] = app.toDegrees(place.x, place.y); T(`Centre du calcul : ${lat.toFixed(5)}° N, ${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'O' : 'E'} (Lambert-93 : ${place.x}, ${place.y}).`, M, y + 4, { size: 9, colour: SOFT });

  if (order) {
    p.page(); y = H('Votre commande', 66) + 4; y = P(`Commandé le ${new Date(order.at).toLocaleDateString('fr-FR', { dateStyle: 'long' })} à ${time(new Date(order.at).getHours() * 60 + new Date(order.at).getMinutes())}. ${euros(order.prix)} payés chez Stripe, référence ${order.id.slice(-14)}. Cette page confirme la commande : gardez-la.`, M, y, IN, { size: 10 }) + 6;
    y = P('Vous avez demandé à recevoir le dossier tout de suite et reconnu perdre ainsi votre droit de rétractation de quatorze jours.', M, y, IN, { size: 10 }) + 8;
    p.link(fr('Refaire ce dossier plus tard, ou sur un autre appareil'), M, y, order.again, { size: 10, font: 'gras' }); y = P('Ce lien contient votre reçu et le lieu étudié : ne le donnez qu’à des personnes de confiance.', M, y + 15, IN, { size: 10 }) + 12; for (const [h, t] of terms(order)) about(h, t);
  }

  pdf.pages.forEach((page, i) => { pdf.out = page; if (i) { T('soleil.vantage-ledger.com', M, 812, { size: 8.5, colour: SOFT }); T(title.slice(0, 70), W / 2, 812, { size: 8.5, colour: SOFT, align: .5 }); T(`${i + 1} / ${pdf.pages.length}`, W - M, 812, { size: 8.5, colour: SOFT, align: 1 }); } });
  if (specimen) for (const page of pdf.pages) { pdf.out = page; for (const v of [250, 520, 760]) p.text('Spécimen', W / 2, v, { font: 'titre', size: 96, colour: '#F0452E', align: .5, pale: true }); }
  const blob = await pdf.blob({ title: `Ensoleillement : ${title}`, author: 'Combien de soleil' }); tell(1); return { blob, pages: pdf.pages.length };
}
void PALE;

// ——— what has been bought: kept on this device, and in the link written on the last page of a paid file ———
const KEY = 'combien-de-soleil:achats', RECEIPT = /^cs_(live|test)_\w{8,120}$/; let pocket = []; // some browsers refuse to store anything: held here too
const stored = () => { try { const list = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(list) ? list : []; } catch { return []; } };
const bought = () => { const list = stored(); return [...list, ...pocket.filter(b => !list.some(k => k.id === b.id))]; };
/** What was paid for is never dropped; of the rest, only the last ten. False when this browser stores nothing. */
const keep = list => { const waiting = list.filter(b => !b.done).slice(-10); pocket = list.filter(b => b.done || waiting.includes(b)); try { localStorage.setItem(KEY, JSON.stringify(pocket)); return true; } catch { return false; } };
const stores = () => { try { localStorage.setItem(KEY + ':essai', '1'); localStorage.removeItem(KEY + ':essai'); return true; } catch { return false; } };

export function dossierPanel(app) {
  const box = document.getElementById('p-dossier'); let title = null, reference = '', made = null, offer = { ouvert: false }, paid = null, order = null, note = '', agreed = false;
  const here = () => `${app.place?.x},${app.place?.y}`, mine = () => bought().filter(b => b.place === here());
  const known = fetch('/offre.json').then(a => a.json()).then(o => { offer = o; if (o.ouvert) document.getElementById('prix').replaceChildren(el('p', {}, `Tout ce qui s’affiche à l’écran est gratuit. Le dossier PDF coûte ${euros(o.prix)} par lieu, sans abonnement ; un spécimen gratuit montre tout son contenu avant l’achat.`), conditions()); if (app.mode === 'dossier') panel.enter(); }).catch(() => {});
  /** Has this place been paid for on this device? Stripe is asked again each time, through our server. */
  async function check() {
    if (!offer.ouvert || !app.place) return; const place = here(); let answered = true;
    for (const b of mine().reverse()) {
      const got = await fetch('/api/achat?recu=' + encodeURIComponent(b.id)).then(a => a.ok ? a.json() : Promise.reject(new Error('HTTP ' + a.status))).catch(e => { console.error(e); answered = false; return {}; }); if (here() !== place) return; if (!got.paye) continue;
      if (!b.done) { if (!b.elsewhere) app.count('achat'); keep(bought().map(q => q.id === b.id ? { ...q, done: true } : q)); }
      paid = place; order = { ...b, prix: got.prix ?? b.prix ?? offer.prix, at: got.le ?? b.at, vendeur: offer.vendeur }; note = ''; panel.draw(); return; // the price and the date are Stripe's
    }
    if (mine().length && !note) { note = answered ? 'Un paiement a été commencé pour ce lieu, et Stripe ne l’a pas encore confirmé. S’il vient d’être fait, revenez dans un instant.' : 'Stripe ne répond pas : impossible de vérifier votre paiement pour le moment. Il n’est pas perdu, revenez dans un instant.'; panel.draw(); }
  }
  /** Paid, but this browser had not kept for which place: the buyer says it. */
  function attach() { const kept = keep([...bought(), { id: app.receipt, at: Date.now(), place: here(), link: app.link(), title: title ?? app.label ?? '', reference }]); app.receipt = null; if (kept) history.replaceState(history.state, '', '/' + location.hash); note = ''; panel.draw(); check(); }
  app.bought = () => { if (app.returning) { app.returning = false; app.show('dossier'); } };
  const panel = {
    enter() { made = null; note = ''; panel.draw(); check(); }, fresh() { if (made) return; panel.draw(); }, chosen() {}, reset() { title = null; made = null; paid = null; note = ''; },
    draw() {
      const spots = app.spots, free = !offer.ouvert || paid === here(), kids = [el('h2', {}, 'Un dossier à garder'), el('p', {}, 'Un PDF à imprimer, à joindre à un courrier ou à montrer à un architecte. Il est écrit sur votre appareil : rien n’est envoyé.')];
      if (!spots.length) kids.push(el('p', {}, 'Choisissez d’abord les endroits à étudier, jusqu’à six.'), el('button', { class: 'plein', type: 'button', onclick: () => app.show('endroit') }, 'Choisir un endroit'));
      else {
        const list = ['La maquette et le résumé en chiffres', `Une page pour ${spots.length === 1 ? `« ${spots[0].name} »` : `chacun des ${spots.length} endroits`} : calendrier, mois, ciel, obstacles`, app.project && 'Le projet, avant et après', 'Les ombres le 21 mars, le 21 juin et le 21 décembre', 'La méthode, les limites et les sources'].filter(Boolean);
        kids.push(el('ul', { class: 'contenu' }, ...list.map(t => el('li', {}, t))), el('label', { class: 'champ-simple' }, 'Titre', el('input', { value: title ?? app.label ?? '', maxLength: 90, oninput: e => { title = e.target.value; } })), el('label', { class: 'champ-simple' }, 'Nom ou référence, facultatif', el('input', { value: reference, maxLength: 90, oninput: e => { reference = e.target.value; } })));
        kids.push(el('button', { class: 'plein', type: 'button', onclick: e => make(e, !free) }, free ? 'Créer le PDF' : 'Voir un spécimen gratuit'));
        if (!offer.ouvert) kids.push(el('p', { class: 'petit' }, 'Gratuit pour le moment.'));
        else if (!free && app.receipt) kids.push(el('h3', {}, 'Votre paiement est arrivé'), el('p', {}, 'Ce navigateur n’avait pas gardé le lieu étudié. Est-ce bien celui-ci ?'), el('button', { class: 'plein', type: 'button', onclick: attach }, 'Oui, faire le dossier de ce lieu'));
        else if (!free) kids.push(el('h3', {}, `Le dossier sans la mention « Spécimen » : ${euros(offer.prix)}`), el('p', { class: 'petit' }, 'Pour ce lieu, autant de fois que vous voulez. Le paiement se fait chez Stripe.' + (stores() ? '' : ' Ce navigateur n’enregistre rien : après le paiement, il faudra retaper l’adresse.')), el('label', { class: 'accord' }, el('input', { type: 'checkbox', checked: agreed, onchange: e => { agreed = e.target.checked; panel.draw(); } }), el('span', {}, 'Je veux le dossier tout de suite et je renonce à mon droit de rétractation de quatorze jours.')), el('button', { class: 'plein', type: 'button', disabled: !agreed, onclick: buy }, `Commander et payer ${euros(offer.prix)}`), conditions());
        if (offer.ouvert && free) kids.push(el('p', { class: 'petit' }, 'Payé. La dernière page du PDF contient un lien pour refaire le dossier plus tard ou sur un autre appareil.'));
        if (note) kids.push(el('p', { role: 'status' }, note));
        if (made) kids.push(el('p', { role: 'status' }, el('a', { href: made.url, download: made.name }, `Enregistrer ${made.name}`), `, ${made.pages} pages, ${(made.size / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo.`));
      }
      if (app.now) kids.push(el('h3', {}, 'Envoyer un lien'), el('p', {}, 'Le lien contient le lieu, vos endroits et votre projet. Il ne passe pas par notre serveur.'), el('button', { class: 'lien', type: 'button', onclick: share }, navigator.share ? 'Partager le lien' : 'Copier le lien'));
      const top = box.scrollTop; box.replaceChildren(...kids); box.scrollTop = top;
    },
  };
  const conditions = () => el('details', { class: 'conditions' }, el('summary', {}, 'Vendeur et conditions de vente'), ...terms(offer).flatMap(([h, t]) => [el('h4', {}, h), el('p', {}, t)]));
  async function share(e) {
    const button = e.target, url = app.link(); app.count('lien');
    try { if (navigator.share) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); button.textContent = 'Lien copié'; } } catch (err) { if (err.name !== 'AbortError') button.replaceWith(el('input', { class: 'champ-lien', readOnly: true, value: url, 'aria-label': 'Lien de cette étude' })); }
  }
  async function buy(e) {
    const button = e.target; button.disabled = true;
    try { const a = await fetch('/api/achat', { method: 'POST' }); if (!a.ok) throw new Error('HTTP ' + a.status); const { id, url } = await a.json(); keep([...bought(), { id, at: Date.now(), prix: offer.prix, place: here(), link: app.link(), title: title ?? app.label ?? '', reference }]); location.assign(url); }
    catch (err) { console.error(err); note = 'La page de paiement ne s’ouvre pas. Réessayez dans un instant.'; panel.draw(); }
  }
  async function make(e, specimen) {
    const button = e.target, place = app.place, say = el('p', { class: 'attente', role: 'status' }, 'Mise en page…'); button.disabled = true; button.after(say); app.stop();
    try { const name = (title ?? app.label) || 'Un endroit en France', { blob, pages } = await build(app, { title: name, reference: reference.trim(), specimen, order: specimen || !offer.ouvert || !order ? null : { ...order, again: `${location.origin}/?recu=${order.id}${new URL(app.link()).hash}` } }, s => { say.textContent = `Mise en page… ${Math.round(s * 100)} %`; }); if (made) URL.revokeObjectURL(made.url); const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48); made = { url: URL.createObjectURL(blob), name: `soleil-${slug || 'dossier'}${specimen ? '-specimen' : ''}.pdf`, size: blob.size, pages }; app.made = { blob, pages, order }; app.count('dossier'); const a = el('a', { href: made.url, download: made.name }); a.click(); panel.draw(); }
    catch (err) { if (app.place !== place) return; console.error(err); say.textContent = 'Le PDF n’a pas pu être créé. Rechargez la page et réessayez.'; button.disabled = false; }
  }
  void known; return panel;
}

/** Coming back from the payment page, or by the link of a paid file. True when the file is what the visitor comes for. */
export function comeBack(app) {
  const receipt = new URLSearchParams(location.search).get('recu'), given = receipt === 'non', list = bought(), study = unpack(location.hash); if (!given && !RECEIPT.test(receipt)) return false;
  const one = given ? list.at(-1) : list.find(b => b.id === receipt); let kept = true;
  if (given) { if (one && !one.done) keep(list.slice(0, -1)); }
  else if (!one && study) kept = keep([...list, { id: receipt, at: Date.now(), place: `${study.x},${study.y}`, link: location.origin + '/' + location.hash, title: '', reference: '', elsewhere: true }]); // the link of a file, on another device
  else if (!one) { app.receipt = receipt; return false; } // paid, and this browser has not kept the place: the web address keeps the receipt until it is known
  if (kept) history.replaceState(one ? { label: one.title } : null, '', '/' + (study || !one ? location.hash : new URL(one.link).hash)); return !!(one || study);
}
