// A small PDF writer: text in embedded fonts, lines, areas and pictures. Points (1/72 inch), measured from the top left corner.
const A4 = [595.28, 841.89], text8 = s => new TextEncoder().encode(s), n2 = v => +v.toFixed(2);
async function squeeze(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); }

/** What the writer needs to know of a TrueType font: glyph of each letter, widths, height. */
function readFont(buffer) {
  const d = new DataView(buffer), tables = {}; for (let i = 0, n = d.getUint16(4); i < n; i++) { const o = 12 + i * 16; tables[String.fromCharCode(...new Uint8Array(buffer, o, 4))] = d.getUint32(o + 8); }
  const em = d.getUint16(tables.head + 18), many = d.getUint16(tables.hhea + 34), glyphs = d.getUint16(tables.maxp + 4), wide = g => d.getUint16(tables.hmtx + Math.min(g, many - 1) * 4) * 1000 / em, box = [36, 38, 40, 42].map(o => Math.round(d.getInt16(tables.head + o) * 1000 / em));
  let sub = 0; for (let i = 0, n = d.getUint16(tables.cmap + 2); i < n; i++) { const o = tables.cmap + 4 + i * 8; if (d.getUint16(o) === 3 && d.getUint16(o + 2) === 1) sub = tables.cmap + d.getUint32(o + 4); }
  const segments = d.getUint16(sub + 6) / 2, map = new Map(); for (let s = 0; s < segments; s++) { const end = d.getUint16(sub + 14 + s * 2), start = d.getUint16(sub + 16 + (segments + s) * 2), delta = d.getInt16(sub + 16 + (2 * segments + s) * 2), at = sub + 16 + (3 * segments + s) * 2, range = d.getUint16(at); for (let c = start; c <= end && c < 65535; c++) { let g = range ? d.getUint16(at + range + (c - start) * 2) : c; if (g || !range) g = (g + delta) & 65535; if (g) map.set(c, g); } }
  return { buffer, map, glyphs, widths: Array.from({ length: glyphs }, (_, g) => Math.round(wide(g))), box, up: Math.round(d.getInt16(tables.hhea + 4) * 1000 / em), down: Math.round(d.getInt16(tables.hhea + 6) * 1000 / em) };
}

export class Pdf {
  constructor() { this.parts = []; this.pages = []; this.fonts = {}; this.pictures = []; this.out = null; }
  async font(name, url) { const a = await fetch(url); if (!a.ok) throw new Error('HTTP ' + a.status); this.fonts[name] = { ...readFont(await a.arrayBuffer()), used: new Map(), key: 'F' + (Object.keys(this.fonts).length + 1) }; }
  page() { this.out = []; this.pages.push(this.out); return this; }
  colour(hex, fill = true) { const c = [1, 3, 5].map(i => n2(parseInt(hex.slice(i, i + 2), 16) / 255)); return `${c.join(' ')} ${fill ? 'rg' : 'RG'}`; }
  glyphs(font, s) { const f = this.fonts[font], out = []; for (const ch of s) { let c = ch.codePointAt(0), g = f.map.get(c); if (g === undefined) { c = { 0x202f: 0xa0, 0x2009: 0xa0 }[c] ?? 63; g = f.map.get(c) ?? 0; } f.used.set(g, ch); out.push(g); } return out; }
  width(s, font, size) { const f = this.fonts[font]; return this.glyphs(font, s).reduce((a, g) => a + f.widths[g], 0) * size / 1000; }
  /** One line; y is the baseline. align: 0 left, .5 centre, 1 right. pale: see-through. */
  text(s, x, y, { font = 'texte', size = 10, colour = '#241F55', align = 0, pale = false } = {}) { const g = this.glyphs(font, s), w = align ? this.width(s, font, size) : 0; this.out.push(`${pale ? 'q /Pale gs ' : ''}BT ${this.colour(colour)} /${this.fonts[font].key} ${size} Tf ${n2(x - w * align)} ${n2(A4[1] - y)} Td <${g.map(v => v.toString(16).padStart(4, '0')).join('')}> Tj ET${pale ? ' Q' : ''}`); return this; }
  lines(s, wide, font, size) { const out = []; let line = ''; for (const word of s.split(' ')) { const next = line ? line + ' ' + word : word; if (line && this.width(next, font, size) > wide) { out.push(line); line = word; } else line = next; } if (line) out.push(line); return out; }
  /** Several lines; returns the baseline of the line after the last. */
  paragraph(s, x, y, wide, { font = 'texte', size = 10, colour, lead = 1.42 } = {}) { for (const line of this.lines(s, wide, font, size)) { this.text(line, x, y, { font, size, colour }); y += size * lead; } return y; }
  rect(x, y, w, h, fill) { this.out.push(`${this.colour(fill)} ${n2(x)} ${n2(A4[1] - y - h)} ${n2(w)} ${n2(h)} re f`); return this; }
  line(points, { colour = '#241F55', width = .7, fill = null } = {}) { const path = points.map(([x, y], i) => `${n2(x)} ${n2(A4[1] - y)} ${i ? 'l' : 'm'}`).join(' '); this.out.push(fill ? `${this.colour(fill)} ${path} h f` : `${this.colour(colour, false)} ${n2(width)} w 1 J 1 j ${path} S`); return this; }
  disc(x, y, r, fill, stroke = null) { const k = r * .5523, Y = A4[1] - y, c = (a, b) => `${n2(x + a)} ${n2(Y + b)}`, path = `${c(r, 0)} m ${c(r, k)} ${c(k, r)} ${c(0, r)} c ${c(-k, r)} ${c(-r, k)} ${c(-r, 0)} c ${c(-r, -k)} ${c(-k, -r)} ${c(0, -r)} c ${c(k, -r)} ${c(r, -k)} ${c(r, 0)} c`; this.out.push(`${this.colour(fill)} ${stroke ? this.colour(stroke, false) + ' 1.2 w' : ''} ${path} ${stroke ? 'b' : 'f'}`); return this; }
  /** One line that opens a web address. */
  link(s, x, y, url, options = {}) { const { font = 'texte', size = 10 } = options, w = this.width(s, font, size); this.text(s, x, y, options); this.rect(x, y + size * .16, w, .7, options.colour ?? '#241F55'); (this.out.links ??= []).push({ box: [x, A4[1] - y - size * .3, x + w, A4[1] - y + size * .9], url }); return this; }
  /** A picture: { jpeg, w, h } or { rgb, w, h }, put down at x, y, wide × high. */
  picture(p, x, y, w, h) { if (!this.pictures.includes(p)) this.pictures.push(p); this.out.push(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(A4[1] - y - h)} cm /P${this.pictures.indexOf(p) + 1} Do Q`); return this; }

  async blob({ title = '', author = '' } = {}) {
    const chunks = [text8('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')], offsets = []; let size = chunks[0].length; const push = b => { chunks.push(b); size += b.length; };
    const add = (id, body, stream = null) => { offsets[id] = size; push(text8(`${id} 0 obj\n`)); if (stream) { push(text8(`<< ${body} /Length ${stream.length} >>\nstream\n`)); push(stream); push(text8('\nendstream')); } else push(text8(body)); push(text8('\nendobj\n')); };
    const hex16 = s => 'FEFF' + [...s].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join(''); let id = 3; const fonts = [], pictures = [];
    for (const [name, f] of Object.entries(this.fonts)) {
      const [type, cid, about, file, uni] = [id++, id++, id++, id++, id++], used = [...f.used].sort((a, b) => a[0] - b[0]), base = 'AAAAAA+' + name; fonts.push(`/${f.key} ${type} 0 R`);
      add(type, `<< /Type /Font /Subtype /Type0 /BaseFont /${base} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`);
      add(cid, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${base} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${about} 0 R /CIDToGIDMap /Identity /DW 500 /W [${used.map(([g]) => `${g} [${f.widths[g]}]`).join(' ')}] >>`);
      add(about, `<< /Type /FontDescriptor /FontName /${base} /Flags 32 /FontBBox [${f.box.join(' ')}] /ItalicAngle 0 /Ascent ${f.up} /Descent ${f.down} /CapHeight 700 /StemV 80 /FontFile2 ${file} 0 R >>`);
      const raw = new Uint8Array(f.buffer); add(file, `/Length1 ${raw.length} /Filter /FlateDecode`, await squeeze(raw));
      const rows = used.map(([g, ch]) => `<${g.toString(16).padStart(4, '0')}> <${[...Array(ch.length)].map((_, i) => ch.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`), groups = []; for (let i = 0; i < rows.length; i += 100) groups.push(`${Math.min(100, rows.length - i)} beginbfchar\n${rows.slice(i, i + 100).join('\n')}\nendbfchar`);
      add(uni, '/Filter /FlateDecode', await squeeze(text8(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n${groups.join('\n')}\nendcmap end end`)));
    }
    for (const [i, p] of this.pictures.entries()) { const o = id++; pictures.push(`/P${i + 1} ${o} 0 R`); const head = `/Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8`; if (p.jpeg) add(o, `${head} /Filter /DCTDecode`, p.jpeg); else add(o, `${head} /Filter /FlateDecode`, await squeeze(p.rgb)); }
    const kids = []; for (const page of this.pages) { const [o, c] = [id++, id++]; kids.push(`${o} 0 R`); add(c, '/Filter /FlateDecode', await squeeze(text8(page.join('\n')))); add(o, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.join(' ')}] /Resources << /Font << ${fonts.join(' ')} >> /XObject << ${pictures.join(' ')} >> /ExtGState << /Pale << /Type /ExtGState /ca .2 >> >> >> /Contents ${c} 0 R${page.links ? ` /Annots [${page.links.map(l => `<< /Type /Annot /Subtype /Link /Rect [${l.box.map(n2).join(' ')}] /Border [0 0 0] /A << /S /URI /URI (${l.url.replace(/[\\()]/g, '\\$&')}) >> >>`).join(' ')}]` : ''} >>`); }
    const info = id++; add(info, `<< /Title <${hex16(title)}> /Creator <${hex16(author)}> /Producer <${hex16(author)}> /CreationDate (D:${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z) >>`); add(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`); add(1, '<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) /ViewerPreferences << /DisplayDocTitle true >> >>');
    const table = size; push(text8(`xref\n0 ${id}\n0000000000 65535 f \n${Array.from({ length: id - 1 }, (_, i) => String(offsets[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${id} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${table}\n%%EOF\n`));
    return new Blob(chunks, { type: 'application/pdf' });
  }
}
