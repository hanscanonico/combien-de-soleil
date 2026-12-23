// Unpacks the model of the front page (written by tools/village.mjs).
import { fromLambert, convergence } from './sun.mjs';

export async function village(url) {
  const answer = await fetch(url); if (!answer.ok) throw new Error('HTTP ' + answer.status);
  const file = await answer.arrayBuffer(), head = new DataView(file), x = head.getFloat64(0, true), y = head.getFloat64(8, true), low = head.getInt32(16, true), n = head.getInt32(20, true);
  const all = new Uint8Array(await new Response(new Blob([file.slice(24)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), size = n * n;
  const whole = new Int32Array(size), z = new Float32Array(size);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const a = i ? whole[k - 1] : 0, b = j ? whole[k - n] : 0, c = i && j ? whole[k - n - 1] : 0, surprise = (all[k] | all[k + size] << 8) << 16 >> 16;
    whole[k] = surprise + (i && j ? Math.max(Math.min(a, b), Math.min(Math.max(a, b), a + b - c)) : i ? a : b); z[k] = whole[k] / 25 + low;
  }
  const kinds = all.slice(2 * size, 3 * size), soft = all.subarray(3 * size), open = new Uint8Array(size), half = n / 2;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) open[k] = soft[(j >> 1) * half + (i >> 1)] * 4 + 2;
  const [lon, lat] = fromLambert(x, y);
  return { x, y, lon, lat, lean: convergence(lon), near: { z, n, step: 150 * 2 / n, x0: x - 150, y0: y + 150, empty: 0 }, bare: z, kinds, open };
}
