/**
 * Aqueous equilibrium solver.
 * Unknowns: ln(free concentration) of every component present, plus the amount of every active solid.
 * Equations: mass balance for each component (the H component balance is the proton condition, which is
 * equivalent to charge balance for electroneutral inputs; tests check charge balance explicitly), and
 * saturation (log IAP = log Ksp) for each active solid. Newton-Raphson in log space with step limiting and a
 * backtracking line search; solids enter/leave by saturation index (active-set method), with a nucleation
 * barrier (siCrit) for phases that are not yet present. Activity coefficients: Davies (I capped at 0.5),
 * plus a Hammett-acidity boost on H+ for concentrated acid. Deterministic: no randomness, fixed iteration order.
 */
import { COMP_Z, NC, NSOL, NSP, SOLIDS, SPECIES } from './species'

const LN10 = Math.LN10
const RkJ = 8.314462618e-3

interface Sys {
  comps: Int32Array; nc: number; hLocal: number
  sp: Int32Array; ns: number; spNu: Float64Array; spZ: Float64Array; spCompOf: Int32Array
  sol: Int32Array; nq: number; solNu: Float64Array
}
const sysCache = new Map<string, Sys>()

function getSys(present: Uint8Array): Sys {
  let key = ''
  for (let j = 0; j < NC; j++) if (present[j]) key += j + ','
  const hit = sysCache.get(key); if (hit) return hit
  const comps: number[] = []
  for (let j = 0; j < NC; j++) if (present[j]) comps.push(j)
  const nc = comps.length
  const local = new Int32Array(NC).fill(-1); comps.forEach((g, l) => { local[g] = l })
  const sp: number[] = []
  for (let i = 0; i < NSP; i++) {
    const nu = SPECIES[i].nu; let ok = true
    for (let j = 0; j < NC; j++) if (nu[j] !== 0 && !present[j]) { ok = false; break }
    if (ok) sp.push(i)
  }
  const ns = sp.length
  const spNu = new Float64Array(ns * nc), spZ = new Float64Array(ns), spCompOf = new Int32Array(ns).fill(-1)
  sp.forEach((gi, a) => {
    const d = SPECIES[gi]; spZ[a] = d.z
    for (let j = 0; j < NC; j++) if (d.nu[j] !== 0) spNu[a * nc + local[j]] = d.nu[j]
    if (gi < NC) spCompOf[a] = local[gi]
  })
  const sol: number[] = []
  for (let p = 0; p < NSOL; p++) {
    const nu = SOLIDS[p].nu; let ok = true
    for (let j = 0; j < NC; j++) if (nu[j] !== 0 && !present[j]) { ok = false; break }
    if (ok) sol.push(p)
  }
  const nq = sol.length
  const solNu = new Float64Array(nq * nc)
  sol.forEach((gp, a) => { const nu = SOLIDS[gp].nu; for (let j = 0; j < NC; j++) if (nu[j] !== 0) solNu[a * nc + local[j]] = nu[j] })
  const s: Sys = { comps: Int32Array.from(comps), nc, hLocal: local[0], sp: Int32Array.from(sp), ns, spNu, spZ, spCompOf, sol: Int32Array.from(sol), nq, solNu }
  sysCache.set(key, s)
  return s
}

export interface SolveIn {
  tot: Float64Array        // total concentration of each component, mol/L (includes what is in solids)
  solid: Float64Array      // current amount of each solid, mol/L (warm start / seeds)
  seeded: Uint8Array       // 1 = this solid phase has crystals present recently (no nucleation barrier)
  TK: number
  boost: number            // extra log10 activity of H+ (concentrated acid)
  guess: Float64Array      // ln free concentrations (NaN = no guess)
  siShift: number          // lowers nucleation barriers (scratching, seeding surfaces)
  I0?: number
}
export interface SolveOut { ok: boolean; lnFree: Float64Array; spc: Float64Array; solid: Float64Array; I: number; logaH: number; iters: number }

/** Davies equation, I capped at 0.5 M (beyond that it is only a rough guide). */
function daviesLn(z: number, I: number, A: number): number {
  if (z === 0) return 0
  const s = Math.sqrt(I)
  return -LN10 * A * z * z * (s / (1 + s) - 0.3 * I)
}

export function solveEquilibrium(inp: SolveIn): SolveOut {
  const present = new Uint8Array(NC); present[0] = 1
  for (let j = 1; j < NC; j++) if (Math.abs(inp.tot[j]) > 1e-16) present[j] = 1
  const S = getSys(present)
  const { nc, ns, nq, spNu, solNu } = S
  const T = new Float64Array(nc)
  for (let l = 0; l < nc; l++) T[l] = inp.tot[S.comps[l]]
  const TK = inp.TK, tC = TK - 273.15
  const A = 0.4918 + 6.6098e-4 * tC + 5.0231e-6 * tC * tC
  const invT = 1 / TK - 1 / 298.15
  const lnK = new Float64Array(ns)
  for (let a = 0; a < ns; a++) { const d = SPECIES[S.sp[a]]; lnK[a] = LN10 * d.logK - (d.dH / RkJ) * invT }
  const lnKs = new Float64Array(nq)
  for (let a = 0; a < nq; a++) { const d = SOLIDS[S.sol[a]]; lnKs[a] = LN10 * d.logK - (d.dH / RkJ) * invT }

  // initial guess
  const x = new Float64Array(nc)
  for (let l = 0; l < nc; l++) {
    const g = inp.guess[S.comps[l]]
    if (Number.isFinite(g)) { x[l] = g; continue }
    if (l === S.hLocal) { const th = T[l]; x[l] = th > 1e-3 ? Math.log(th) : th < -1e-3 ? Math.log(1e-14 / -th) : Math.log(1e-7) }
    else x[l] = Math.log(Math.max(Math.abs(T[l]) * 0.5, 1e-20))
  }
  const n = new Float64Array(nq), active = new Uint8Array(nq), seeded = new Uint8Array(nq), banned = new Uint8Array(nq)
  for (let a = 0; a < nq; a++) {
    const gp = S.sol[a]
    n[a] = inp.solid[gp] > 0 ? inp.solid[gp] : 0
    active[a] = n[a] > 0 ? 1 : 0
    seeded[a] = inp.seeded[gp] || n[a] > 0 ? 1 : 0
  }

  const lnGc = new Float64Array(nc), lnGs = new Float64Array(ns)
  const c = new Float64Array(ns), Rm = new Float64Array(nc), scale = new Float64Array(nc)
  let I = inp.I0 ?? 0
  if (inp.I0 === undefined) { for (let l = 0; l < nc; l++) I += 0.5 * Math.abs(T[l]) * COMP_Z[S.comps[l]] ** 2; }
  const boostLn = inp.boost * LN10
  const setGamma = () => {
    const Ic = Math.min(Math.max(I, 0), 0.5)
    for (let l = 0; l < nc; l++) lnGc[l] = daviesLn(COMP_Z[S.comps[l]], Ic, A)
    lnGc[S.hLocal] += boostLn
    for (let a = 0; a < ns; a++) lnGs[a] = S.spCompOf[a] >= 0 ? lnGc[S.spCompOf[a]] : daviesLn(S.spZ[a], Ic, A)
  }
  const species = (xv: Float64Array) => {
    for (let a = 0; a < ns; a++) {
      let e = lnK[a] - lnGs[a]; const o = a * nc
      for (let l = 0; l < nc; l++) { const v = spNu[o + l]; if (v !== 0) e += v * (xv[l] + lnGc[l]) }
      c[a] = Math.exp(e > 300 ? 300 : e)
    }
  }
  const merit = (xv: Float64Array, nv: Float64Array, fixed?: Float64Array): number => {
    species(xv)
    let m = 0
    for (let l = 0; l < nc; l++) { Rm[l] = -T[l]; scale[l] = Math.abs(T[l]) }
    for (let a = 0; a < ns; a++) { const o = a * nc, ca = c[a]; for (let l = 0; l < nc; l++) { const v = spNu[o + l]; if (v !== 0) { Rm[l] += v * ca; scale[l] += Math.abs(v) * ca } } }
    for (let q = 0; q < nq; q++) if (active[q]) { const o = q * nc; for (let l = 0; l < nc; l++) { const v = solNu[o + l]; if (v !== 0) { Rm[l] += v * nv[q]; scale[l] += Math.abs(v * nv[q]) } } }
    const sc = fixed ?? scale
    for (let l = 0; l < nc; l++) { const r = Rm[l] / (sc[l] + 1e-300); m += r * r }
    for (let q = 0; q < nq; q++) if (active[q]) { const r = satRes(xv, q); m += r * r }
    return m
  }
  const satRes = (xv: Float64Array, q: number) => {
    let s = -lnKs[q]; const o = q * nc
    for (let l = 0; l < nc; l++) { const v = solNu[o + l]; if (v !== 0) s += v * (xv[l] + lnGc[l]) }
    return s
  }
  /** Positive continued fraction sweeps (MINEQL-style) to bring a bad guess near the solution before Newton. */
  const pcf = (sweeps: number) => {
    for (let sw = 0; sw < sweeps; sw++) {
      let worst = 0
      for (let l = 0; l < nc; l++) {
        species(x)
        let P = 0, N = 0, vP = 1, vN = 1
        for (let a = 0; a < ns; a++) {
          const v = spNu[a * nc + l]; if (v === 0) continue
          if (v > 0) { P += v * c[a]; if (v * c[a] > 1e-3 * P) vP = Math.max(vP, v) } else { N -= v * c[a]; if (-v * c[a] > 1e-3 * N) vN = Math.max(vN, -v) }
        }
        let r: number
        if (T[l] >= 0) { r = (T[l] + N) / (P + 1e-300); if (!(r > 0)) continue; x[l] += Math.log(r) / vP }
        else { r = N / (P - T[l] + 1e-300); if (!(r > 0)) continue; x[l] += Math.log(r) / vN }
        if (x[l] > 10) x[l] = 10
        worst = Math.max(worst, Math.abs(Math.log(r)))
      }
      if (worst < 0.05) break
    }
  }
  let iters = 0
  const newton = (maxStep: number): boolean => {
    const xt = new Float64Array(nc), nt = new Float64Array(nq)
    for (let it = 0; it < 200; it++) {
      iters++
      const m0 = merit(x, n)
      let conv = true
      for (let l = 0; l < nc; l++) if (Math.abs(Rm[l]) > 1e-10 * (scale[l] + 1e-300) && Math.abs(Rm[l]) > 1e-22) { conv = false; break }
      if (conv) for (let q = 0; q < nq; q++) if (active[q] && Math.abs(satRes(x, q)) > 1e-8) { conv = false; break }
      if (conv) return true
      const sc0 = scale.slice()
      const act: number[] = []; for (let q = 0; q < nq; q++) if (active[q]) act.push(q)
      const m = nc + act.length
      const J = new Float64Array(m * m), rhs = new Float64Array(m)
      for (let a = 0; a < ns; a++) {
        const o = a * nc, ca = c[a]
        for (let j = 0; j < nc; j++) { const vj = spNu[o + j]; if (vj === 0) continue; for (let k = 0; k < nc; k++) { const vk = spNu[o + k]; if (vk !== 0) J[j * m + k] += vj * vk * ca } }
      }
      for (let j = 0; j < nc; j++) {
        const sc = 1 / (scale[j] + 1e-300)
        act.forEach((q, ai) => { J[j * m + nc + ai] = solNu[q * nc + j] })
        for (let k = 0; k < m; k++) J[j * m + k] *= sc
        rhs[j] = -Rm[j] * sc
      }
      act.forEach((q, ai) => { const r = nc + ai; for (let k = 0; k < nc; k++) J[r * m + k] = solNu[q * nc + k]; rhs[r] = -satRes(x, q) })
      const d = luSolve(J, rhs, m); if (!d) return false
      let big = 0; for (let l = 0; l < nc; l++) big = Math.max(big, Math.abs(d[l]))
      let lam = big > maxStep ? maxStep / big : 1
      let accepted = false
      for (let ls = 0; ls < 12; ls++) {
        for (let l = 0; l < nc; l++) xt[l] = x[l] + lam * d[l]
        nt.set(n); act.forEach((q, ai) => { nt[q] = n[q] + lam * d[nc + ai] })
        const m1 = merit(xt, nt, sc0)
        if (Number.isFinite(m1) && (m1 < m0 * (1 - 1e-4 * lam) || ls === 11)) { x.set(xt); n.set(nt); accepted = true; break }
        lam *= 0.5
      }
      if (!accepted) return false
    }
    return false
  }

  let ok = true
  setGamma()
  { let warm = true; for (let l = 0; l < nc; l++) if (!Number.isFinite(inp.guess[S.comps[l]])) warm = false; pcf(warm ? 5 : 200) }
  for (let outer = 0; outer < 6; outer++) {
    setGamma()
    const addCount = new Uint8Array(nq)
    for (let pass = 0; pass < 60; pass++) {
      let conv = newton(4)
      if (!conv) {
        // fallback: fresh guess, small steps
        for (let l = 0; l < nc; l++) x[l] = l === S.hLocal ? (T[l] > 1e-3 ? Math.log(T[l]) : T[l] < -1e-3 ? Math.log(1e-14 / -T[l]) : Math.log(1e-7)) : Math.log(Math.max(Math.abs(T[l]) * 0.1, 1e-20))
        pcf(300)
        conv = newton(1)
      }
      if (!conv) { ok = false; break }
      let worst = -1, wv = -1e-15
      for (let q = 0; q < nq; q++) if (active[q] && n[q] < wv) { wv = n[q]; worst = q }
      if (worst >= 0) { active[worst] = 0; n[worst] = 0; if (addCount[worst] >= 2) banned[worst] = 1; continue }
      let best = -1, bv = 1e-7
      for (let q = 0; q < nq; q++) {
        if (active[q] || banned[q]) continue
        const thr = seeded[q] ? 0 : Math.max(0, SOLIDS[S.sol[q]].siCrit - inp.siShift)
        const si = satRes(x, q) / LN10 - thr
        if (si > bv) { bv = si; best = q }
      }
      if (best >= 0) { active[best] = 1; seeded[best] = 1; n[best] = 0; addCount[best]++; if (addCount[best] > 3) banned[best] = 1; continue }
      break
    }
    if (!ok) break
    species(x)
    let In = 0; for (let a = 0; a < ns; a++) In += 0.5 * c[a] * S.spZ[a] * S.spZ[a]
    const done = Math.abs(Math.min(In, 0.5) - Math.min(I, 0.5)) < 1e-3 * Math.max(Math.min(I, 0.5), 1e-4)
    I = In
    if (done) break
  }
  species(x)
  const lnFree = new Float64Array(NC).fill(NaN), spc = new Float64Array(NSP), solid = new Float64Array(NSOL)
  let finite = true
  for (let l = 0; l < nc; l++) { lnFree[S.comps[l]] = x[l]; if (!Number.isFinite(x[l])) finite = false }
  for (let a = 0; a < ns; a++) { spc[S.sp[a]] = c[a]; if (!Number.isFinite(c[a])) finite = false }
  for (let q = 0; q < nq; q++) if (active[q] && n[q] > 0) solid[S.sol[q]] = n[q]
  const logaH = (x[S.hLocal] + lnGc[S.hLocal]) / LN10
  return { ok: ok && finite, lnFree, spc, solid, I, logaH, iters }
}

/** Gaussian elimination with partial pivoting; tiny Tikhonov fallback when singular. Returns null if hopeless. */
function luSolve(A0: Float64Array, b0: Float64Array, n: number): Float64Array | null {
  for (let attempt = 0; attempt < 2; attempt++) {
    const A = A0.slice(), b = b0.slice()
    if (attempt === 1) for (let i = 0; i < n; i++) A[i * n + i] += 1e-10 * (Math.abs(A[i * n + i]) + 1)
    let singular = false
    for (let k = 0; k < n; k++) {
      let p = k, mx = Math.abs(A[k * n + k])
      for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > mx) { mx = v; p = i } }
      if (mx < 1e-280) { singular = true; break }
      if (p !== k) { for (let j = 0; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t } const t = b[k]; b[k] = b[p]; b[p] = t }
      const piv = A[k * n + k]
      for (let i = k + 1; i < n; i++) {
        const f = A[i * n + k] / piv; if (f === 0) continue
        for (let j = k; j < n; j++) A[i * n + j] -= f * A[k * n + j]
        b[i] -= f * b[k]
      }
    }
    if (singular) continue
    const xs = new Float64Array(n)
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i * n + j] * xs[j]; xs[i] = s / A[i * n + i] }
    let fin = true; for (let i = 0; i < n; i++) if (!Number.isFinite(xs[i])) fin = false
    if (fin) return xs
  }
  return null
}
