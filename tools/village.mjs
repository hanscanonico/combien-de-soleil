// Packs a place into one small file for the front page: heights to 4 cm, classes, soft light.
// node tools/village.mjs 627960,6238675 public/bram.bin
import fs from 'node:fs'; import zlib from 'node:zlib';
import { loadPlace, pictures } from '../public/data.mjs'; import { openness } from '../public/sweep.mjs'; import { pixels } from './png.mjs';
pictures.pixels = async blob => pixels(Buffer.from(await blob.arrayBuffer())).data;

const [x, y] = process.argv[2].split(',').map(Number), place = await loadPlace(x, y), { near, bare, kinds, ground } = place, n = near.n, low = Math.floor(Math.min(...ground.z.filter((_, i) => i % 7 === 0)) - 3);
const open = openness(place, 48), planes = [];
const predict = values => { // what is stored is the surprise: the difference with the neighbours already known
  const out = new Int16Array(values.length);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = i ? values[k - 1] : 0, b = j ? values[k - n] : 0, c = i && j ? values[k - n - 1] : 0; out[k] = values[k] - (i && j ? Math.max(Math.min(a, b), Math.min(Math.max(a, b), a + b - c)) : i ? a : b); }
  const bytes = new Uint8Array(out.length * 2); for (let k = 0; k < out.length; k++) { bytes[k] = out[k] & 255; bytes[k + out.length] = (out[k] >> 8) & 255; } return bytes;
};
const whole = Int32Array.from(near.z, v => Math.round((v - low) * 25));
planes.push(predict(whole), kinds); // 2n² + n²
const soft = new Uint8Array(n * n / 4); for (let j = 0; j < n / 2; j++) for (let i = 0; i < n / 2; i++) { const k = 2 * j * n + 2 * i; soft[j * n / 2 + i] = (open[k] + open[k + 1] + open[k + n] + open[k + n + 1]) >> 4; } // 6 bits are enough
planes.push(soft);
const head = Buffer.alloc(24); head.writeDoubleLE(place.x, 0); head.writeDoubleLE(place.y, 8); head.writeInt32LE(low, 16); head.writeInt32LE(n, 20);
const file = Buffer.concat([head, zlib.deflateRawSync(Buffer.concat(planes.map(p => Buffer.from(p.buffer, p.byteOffset, p.byteLength))), { level: 9 })]);
fs.writeFileSync(process.argv[3], file); console.log(process.argv[3], (file.length / 1024).toFixed(0), 'kB, at', place.lat.toFixed(4), place.lon.toFixed(4), 'lowest', low); void bare;
