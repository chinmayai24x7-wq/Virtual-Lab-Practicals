import type { Rng } from '../../core/rng'
export const round = (x: number, d: number) => { const m = 10 ** d; return Math.round(x * m) / m }
/** Add gaussian noise (absolute sd) when an rng is supplied, then round to the instrument resolution. */
export const read = (ideal: number, sd: number, dec: number, rng: Rng | null) => round(rng ? rng.normal(ideal, sd) : ideal, dec)
export const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
export const G = 9.8
