export interface Rng { next(): number; range(a: number, b: number): number; normal(mean: number, sd: number): number; pick<T>(a: readonly T[]): T }
export function makeRng(seed: number): Rng {
  let s = (seed >>> 0) || 1
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    normal: (m, sd) => { const u = Math.max(next(), 1e-12), v = next(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) },
    pick: a => a[Math.floor(next() * a.length)],
  }
}
