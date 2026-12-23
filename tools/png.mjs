// Reads a PNG file into RGBA pixels without a browser (8 bits per channel, not interlaced: what IGN sends).
import zlib from 'node:zlib';

export function pixels(file) {
  let at = 8, width = 0, height = 0, type = 0, palette = null, alpha = null; const parts = [];
  while (at < file.length) {
    const size = file.readUInt32BE(at), name = file.toString('latin1', at + 4, at + 8), body = file.subarray(at + 8, at + 8 + size);
    if (name === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); type = body[9]; if (body[8] !== 8 || body[12]) throw new Error('this kind of PNG is not read here'); }
    else if (name === 'PLTE') palette = body; else if (name === 'tRNS') alpha = body; else if (name === 'IDAT') parts.push(body); else if (name === 'IEND') break;
    at += 12 + size;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], raw = zlib.inflateSync(Buffer.concat(parts)), row = width * channels, out = new Uint8ClampedArray(width * height * 4).fill(255);
  let before = new Uint8Array(row), p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++], line = new Uint8Array(raw.subarray(p, p + row)); p += row;
    for (let i = 0; i < row; i++) {
      const a = i >= channels ? line[i - channels] : 0, b = before[i], c = i >= channels ? before[i - channels] : 0;
      if (filter === 1) line[i] += a; else if (filter === 2) line[i] += b; else if (filter === 3) line[i] += (a + b) >> 1;
      else if (filter === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); line[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
    }
    for (let x = 0; x < width; x++) {
      const o = 4 * (y * width + x), i = x * channels;
      if (type === 3) { const q = line[i]; out[o] = palette[3 * q]; out[o + 1] = palette[3 * q + 1]; out[o + 2] = palette[3 * q + 2]; out[o + 3] = alpha && q < alpha.length ? alpha[q] : 255; }
      else if (type === 0 || type === 4) { out[o] = out[o + 1] = out[o + 2] = line[i]; if (type === 4) out[o + 3] = line[i + 1]; }
      else { out[o] = line[i]; out[o + 1] = line[i + 1]; out[o + 2] = line[i + 2]; if (type === 6) out[o + 3] = line[i + 3]; }
    }
    before = line;
  }
  return { width, height, data: out };
}
