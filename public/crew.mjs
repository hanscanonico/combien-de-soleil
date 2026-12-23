// A few workers: the first answers for the spots, the others share the map.
export class Crew {
  constructor(size = Math.max(2, Math.min(4, (navigator.hardwareConcurrency ?? 4) - 1))) { this.size = size; this.calls = new Map(); this.next = 1; this.hands = []; this.known = []; }
  hand(i) {
    if (!this.hands[i]) {
      const w = this.hands[i] = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }); this.known[i] = new Set();
      w.onmessage = ({ data }) => { const call = this.calls.get(data.id); if (!call) return; if ('share' in data) return call.tell?.(data.share); this.calls.delete(data.id); if ('fault' in data) call.no(new Error(data.fault)); else call.yes(data.result); };
      w.onerror = e => { for (const [id, call] of this.calls) if (call.hand === i) { this.calls.delete(id); call.no(new Error(e.message || 'worker')); } };
    }
    return this.hands[i];
  }
  ask(i, what, args, tell) { return new Promise((yes, no) => { const id = this.next++; this.calls.set(id, { yes, no, tell, hand: i }); this.hand(i).postMessage({ id, what, args }); }); }
  /** The places are given to a worker the first time it needs them. */
  async know(i, version) { this.hand(i); if (this.known[i].has(version.name)) return; this.known[i].add(version.name); if (version.from) { await this.know(i, version.from); await this.ask(i, 'change', { name: version.name, from: version.from.name, near: version.near, bare: version.bare, kinds: version.kinds }); } else await this.ask(i, 'place', { name: version.name, place: version.place, year: version.year }); }
  async spot(version, spot) { await this.know(0, version); return this.ask(0, 'spot', { name: version.name, ...spot }); }
  async open(version) { await this.know(0, version); return this.ask(0, 'open', { name: version.name }); }
  async hills(version) { await this.know(0, version); return this.ask(0, 'hills', { name: version.name }); }
  /** Hours of sun a day for every half metre: n × n × 12. */
  async map(version, { sectors = 120, bareMonths = new Array(12).fill(0), tell } = {}) {
    const many = Math.max(1, this.size - 1), shares = new Float32Array(many), parts = await Promise.all(Array.from({ length: many }, async (_, p) => { const i = Math.min(p + 1, this.size - 1); await this.know(i, version); return this.ask(i, 'map', { name: version.name, part: [p, many], sectors, bareMonths }, s => { shares[p] = s; tell?.(shares.reduce((a, b) => a + b) / many); }); }));
    const sum = parts[0]; for (const part of parts.slice(1)) for (let k = 0; k < sum.length; k++) sum[k] += part[k];
    return sum;
  }
  /** A version nobody asks about any more. */
  forget(version) { this.hands.forEach((w, i) => { if (this.known[i].delete(version.name)) w.postMessage({ id: 0, what: 'forget', args: { name: version.name } }); }); }
  /** Another address: whoever worked for the old one stops there. What was still being asked is never answered. */
  clear() { for (const w of this.hands) w?.terminate(); this.hands = []; this.known = []; this.calls.clear(); }
}
