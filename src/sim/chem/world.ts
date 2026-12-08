/**
 * ChemWorld implementation: vessels made of liquid layers, each an equilibrium system, plus heat balance,
 * gas exchange (Henry's law, two-film surface transfer, bubbling when supersaturated, steam stripping),
 * kinetics, and sensory observation (Beer-Lambert colour, turbidity, gas colour/odour). No identities leak
 * from observe(); explain() is the only place that names species and is meant for the post-lab debrief.
 */
import type { RGBA, Seconds } from '../types'
import type { AddMode, Amount, ChemWorld, FlameObservation, Observation, Probe, ProbeResult, ShelfItem, Vessel, VesselKind } from './types'
import {
  CI, COMP_IDS, FLAME, GASES, GAS_SP, INERT, NC, NSOL, NSP, SOL, SOLIDS, SP, SPECIES, UNIVERSAL_PH,
  acidBoilingPoint, h2so4DilutionEnthalpy, hammettBoost, type CompId, type Texture,
} from './species'
import { solveEquilibrium } from './solver'
import { REACTIONS, REACTION_BY_ID, type KinCtx } from './kinetics'
import { DH_SOLN, FORMULAS, SALT_REAGENTS, SHELF_RECIPES, findRecipe, formulaMass, solutionContents, type Recipe } from './reagents'
import { molarMass } from './formula'

// ------------------------------------------------------------------------------------------------
interface Layer {
  vol: number; mass: number; water: number
  tot: Float64Array; solid: Float64Array; seeded: Uint8Array
  lnFree: Float64Array; spc: Float64Array; I: number; logaH: number
  dirty: boolean; solvedT: number
  /** accumulated relative change of totals since the last solve */
  drift: number
}
interface VState {
  id: string; kind: VesselKind; capacity: number
  layers: Layer[]; T: number; heatW: number
  dry: { rid: string; g: number }[]; inert: Record<string, number>
  scratch: number; agitate: number; steamRate: number; boilingFor: number
  log: Record<string, number>; gasOut: Record<string, number>; actions: string[]
}

/** Geometry: capacity mL, optical path cm, liquid surface m^2, outer heat-loss area m^2, glass heat capacity J/K. */
const VESSEL: Record<VesselKind, { cap: number; path: number; area: number; ext: number; glass: number }> = {
  'test-tube': { cap: 20, path: 1.5, area: 1.8e-4, ext: 3.0e-3, glass: 10 },
  'boiling-tube': { cap: 40, path: 2.4, area: 4.5e-4, ext: 5.0e-3, glass: 21 },
  beaker: { cap: 250, path: 6.5, area: 3.3e-3, ext: 2.2e-2, glass: 50 },
  'conical-flask': { cap: 250, path: 4.0, area: 2.5e-3, ext: 2.0e-2, glass: 67 },
  burette: { cap: 50, path: 1.1, area: 1.0e-4, ext: 1.0e-2, glass: 50 },
  'watch-glass': { cap: 10, path: 0.3, area: 2.0e-3, ext: 3.0e-3, glass: 8 },
  'evaporating-dish': { cap: 50, path: 1.5, area: 4.0e-3, ext: 6.0e-3, glass: 53 },
  'china-dish': { cap: 30, path: 1.2, area: 3.0e-3, ext: 5.0e-3, glass: 44 },
}
const ROOM = 25
const DROP_mL = 0.05
const KL = 2e-5, KG = 5e-3      // two-film mass-transfer coefficients, m/s (quiescent liquid / still air)
const R_ATM = 0.082057          // L atm / mol / K
const VISIBLE_TURBIDITY = 0.004 // (g/L) * cm, nephelometric visibility limit (~3e-5 M AgCl in a test tube)

const newLayer = (): Layer => ({
  vol: 0, mass: 0, water: 0, tot: new Float64Array(NC), solid: new Float64Array(NSOL), seeded: new Uint8Array(NSOL),
  lnFree: new Float64Array(NC).fill(NaN), spc: new Float64Array(NSP), I: 0, logaH: -7, dirty: true, solvedT: NaN, drift: 0,
})
const SOLID_M = SOLIDS.map(s => molarMass(s.formula))
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function acidity(l: Layer): { w: number; nAcid: number } {
  const prot = Math.max(0, l.tot[CI.H] - Math.max(0, l.tot[CI.NH3]))
  const acidMass = (prot / 2) * 98.08
  const w = acidMass / (acidMass + l.water * 18.015 + 1e-12)
  return { w, nAcid: Math.min(l.tot[CI.SO4], prot / 2) }
}
function layerEnthalpy(l: Layer): number {
  let H = 0; const V = l.vol / 1000
  for (let i = 0; i < NSP; i++) if (l.spc[i] !== 0 && SPECIES[i].dH !== 0) H += l.spc[i] * V * SPECIES[i].dH
  const { nAcid } = acidity(l)
  if (nAcid > 1e-9) H += nAcid * h2so4DilutionEnthalpy(l.water / nAcid)
  return H
}
function solveLayer(l: Layer, TK: number, siShift: number, stats: { fail: number; solves: number }) {
  if (l.vol < 1e-6) { l.dirty = false; return }
  const V = l.vol / 1000
  const tot = new Float64Array(NC), solid = new Float64Array(NSOL)
  for (let j = 0; j < NC; j++) { if (j > 0 && l.tot[j] < 0) l.tot[j] = 0; tot[j] = l.tot[j] / V }
  for (let p = 0; p < NSOL; p++) solid[p] = l.solid[p] / V
  const out = solveEquilibrium({ tot, solid, seeded: l.seeded, TK, boost: hammettBoost(acidity(l).w), guess: l.lnFree, siShift, I0: l.I || undefined })
  stats.solves++
  if (!out.ok) {
    stats.fail++
    // retry cold
    const cold = solveEquilibrium({ tot, solid, seeded: l.seeded, TK, boost: hammettBoost(acidity(l).w), guess: new Float64Array(NC).fill(NaN), siShift })
    if (!cold.ok) { l.dirty = false; return }
    Object.assign(out, cold)
  }
  l.lnFree = out.lnFree; l.spc = out.spc; l.I = out.I; l.logaH = out.logaH
  for (let p = 0; p < NSOL; p++) { l.solid[p] = out.solid[p] * V; if (l.solid[p] > 0) l.seeded[p] = 1 }
  l.dirty = false; l.solvedT = TK; l.drift = 0
}
function split(l: Layer, f: number): Layer {
  const p = newLayer()
  p.vol = l.vol * f; p.mass = l.mass * f; p.water = l.water * f
  for (let j = 0; j < NC; j++) { p.tot[j] = l.tot[j] * f; l.tot[j] -= p.tot[j] }
  for (let q = 0; q < NSOL; q++) { p.solid[q] = l.solid[q] * f; l.solid[q] -= p.solid[q] }
  p.seeded.set(l.seeded); p.lnFree.set(l.lnFree); p.spc.set(l.spc); p.I = l.I; p.logaH = l.logaH
  l.vol -= p.vol; l.mass -= p.mass; l.water -= p.water; l.dirty = true; p.dirty = true
  return p
}
function mergeInto(a: Layer, b: Layer) {
  if (b.vol > a.vol) { a.lnFree.set(b.lnFree); a.I = b.I }
  a.vol += b.vol; a.mass += b.mass; a.water += b.water
  for (let j = 0; j < NC; j++) a.tot[j] += b.tot[j]
  for (let q = 0; q < NSOL; q++) { a.solid[q] += b.solid[q]; if (b.seeded[q]) a.seeded[q] = 1 }
  a.dirty = true
}
function absorb(l: Layer, path: number): [number, number, number] {
  const A: [number, number, number] = [0, 0, 0]
  for (let i = 0; i < NSP; i++) { const e = SPECIES[i].eps; const c = l.spc[i]; if (e && c > 0) { A[0] += e[0] * c * path; A[1] += e[1] * c * path; A[2] += e[2] * c * path } }
  return A
}
const toRGBA = (A: number[]): RGBA => { const r = 10 ** -A[0], g = 10 ** -A[1], b = 10 ** -A[2]; return { r, g, b, a: clamp01(1 - (r + g + b) / 3) } }
function mixColours(items: { col: [number, number, number]; w: number }[]): RGBA {
  let r = 0, g = 0, b = 0, W = 0
  for (const { col, w } of items) { const dark = 1 - (col[0] + col[1] + col[2]) / 3; const ww = w * (1 + 4 * dark); r += col[0] * ww; g += col[1] * ww; b += col[2] * ww; W += ww }
  return W > 0 ? { r: r / W, g: g / W, b: b / W, a: 1 } : { r: 1, g: 1, b: 1, a: 0 }
}
function makeRng(seed: number) {
  let s = (seed >>> 0) || 1
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** Internal access for tests and grading (never for the UI). */
export const INTERNAL = Symbol('chem-internal')

export interface ChemInternal {
  vessel(id: string): VState
  stats: { fail: number; solves: number }
  pH(id: string): number
  solidsMol(id: string): Record<string, number>
  totals(id: string): Record<string, number>
  dissolved(id: string, sp: string): number
}

export function createChemWorld(seed = 1): ChemWorld & { [INTERNAL]: ChemInternal } {
  const vessels = new Map<string, VState>()
  let counter = 0
  let unknown: Record<string, string> = {}
  let unknownSeed = seed
  const stats = { fail: 0, solves: 0 }

  const get = (id: string) => { const v = vessels.get(id); if (!v) throw new Error(`no vessel ${id}`); return v }
  const TK = (v: VState) => v.T + 273.15
  const shift = (v: VState) => (v.scratch > 0 ? 1.0 : 0)
  const liquidVol = (v: VState) => v.layers.reduce((s, l) => s + l.vol, 0)
  const top = (v: VState) => v.layers[v.layers.length - 1]
  const heatCap = (v: VState) => {
    let C = VESSEL[v.kind].glass
    for (const l of v.layers) { const { w } = acidity(l); C += l.mass * (4.18 * (1 - w) + 1.42 * w) }
    for (const d of v.dry) C += d.g * 0.8
    return C
  }
  const resolve = (rid: string): Recipe => {
    const real = unknown[rid] ?? rid
    const r = findRecipe(real); if (!r) throw new Error(`unknown reagent ${rid}`)
    return r
  }
  const solveAll = (v: VState) => { for (const l of v.layers) if (l.dirty || !(Math.abs(l.solvedT - TK(v)) <= 1)) solveLayer(l, TK(v), shift(v), stats) }
  const mergeAll = (v: VState) => {
    if (v.layers.length <= 1) return
    const m = v.layers[0]
    for (let i = 1; i < v.layers.length; i++) mergeInto(m, v.layers[i])
    v.layers = [m]
  }

  /** Release dry solids into the bottom liquid layer. */
  const releaseDry = (v: VState) => {
    if (!v.dry.length || !v.layers.length || v.layers[0].vol <= 0) return
    const l = v.layers[0]; let q = 0
    for (const d of v.dry) {
      const r = resolve(d.rid); const f = r.formula!; const info = FORMULAS[f]
      const mol = d.g / formulaMass(f)
      for (const [k, n] of Object.entries(info.comp)) l.tot[CI[k as CompId]] += (n as number) * mol
      if (info.phase) { l.solid[SOL[info.phase]] += mol; l.seeded[SOL[info.phase]] = 1 }
      l.mass += d.g
      q -= (DH_SOLN[f] ?? 0) * mol
    }
    v.dry = []; l.dirty = true
    const C = heatCap(v); v.T += (q * 1000) / C
  }

  /** Mix a liquid piece into the vessel (pour) or layer it underneath (along-side). Handles heat of mixing. */
  const mixIn = (v: VState, piece: Layer, Tpiece: number, mode: AddMode) => {
    if (piece.vol <= 0 && !piece.solid.some(x => x > 0)) return
    const Cv = heatCap(v)
    if (!v.layers.length) {
      v.layers.push(piece); v.T = v.dry.length ? (v.T * Cv + Tpiece * piece.mass * 4.18) / (Cv + piece.mass * 4.18) : Tpiece
      releaseDry(v); solveAll(v); return
    }
    const t = top(v)
    const dPiece = piece.mass / Math.max(piece.vol, 1e-9), dTop = t.vol > 0 ? t.mass / t.vol : 0
    if (mode === 'along-side' && t.vol > 0.2 && dPiece > dTop + 0.25) {
      // dense liquid runs down the wall and forms a layer below; a thin mixed zone forms at the interface
      const bottom = v.layers[0]
      const z = Math.min(0.4 * piece.vol, 0.5 * bottom.vol, 0.3)
      const zone = split(piece, z / piece.vol)
      mergeInto(zone, split(bottom, z / bottom.vol))
      v.layers = [piece, zone, ...v.layers]
      v.T = (v.T * Cv + Tpiece * piece.mass * 4.18) / (Cv + (piece.mass + zone.mass) * 4.18) // no bulk mixing heat
      solveAll(v); return
    }
    // pour: everything mixes. Enthalpy before = sum of separately equilibrated parts.
    solveLayer(piece, Tpiece + 273.15, 0, stats)
    let Hbefore = layerEnthalpy(piece)
    for (const l of v.layers) Hbefore += layerEnthalpy(l)
    const Cp = piece.mass * 4.18
    v.T = (v.T * Cv + Tpiece * Cp) / (Cv + Cp)
    mergeAll(v)
    mergeInto(v.layers[0], piece)
    releaseDry(v)
    solveAll(v)
    const Q = Hbefore - layerEnthalpy(v.layers[0])         // kJ released
    if (Math.abs(Q) > 1e-6) { v.T += (Q * 1000) / heatCap(v); v.layers[0].dirty = true; solveAll(v) }
    const vol = liquidVol(v)
    if (vol > v.capacity) { const f = (vol - v.capacity) / vol; for (const l of v.layers) split(l, f); solveAll(v) }
  }

  const amountToMl = (r: Recipe, a: Amount) => ('mL' in a ? a.mL : 'drops' in a ? a.drops * DROP_mL : a.g / r.density)

  // ---------------------------------------------------------------------------------------------- gases
  interface Flux { gas: Float64Array; bubble: Float64Array }
  const fluxes = (v: VState): Flux => {
    const gas = new Float64Array(GASES.length), bubble = new Float64Array(GASES.length)
    const T = TK(v), geo = VESSEL[v.kind]
    const boiling = v.steamRate > 0
    const f = 1 + v.heatW / 5 + (v.agitate > 0 ? 3 : 0) + (boiling ? 5 : 0)
    const nucleate = v.inert.Cu > 0 || v.layers.some(l => l.solid.some(x => x > 0)) || v.dry.length > 0
    v.layers.forEach((l, li) => {
      if (l.vol <= 0) return
      const isTop = li === v.layers.length - 1
      const V = l.vol / 1000
      const p = GASES.map((g, gi) => l.spc[GAS_SP[gi]] / (g.kH * Math.exp(g.dHR * (1 / T - 1 / 298.15))))
      const Pg = p.reduce((s, x) => s + x, 0)
      GASES.forEach((g, gi) => {
        const caq = l.spc[GAS_SP[gi]]; if (!(caq > 0)) return
        let fl = 0
        if (Pg > 1) { const b = (nucleate ? 1 : 0.5) * caq * V * (Pg - 1) / Pg; bubble[gi] += b; fl += b }
        if (isTop) {
          const kH = g.kH * Math.exp(g.dHR * (1 / T - 1 / 298.15)), Hcc = kH * R_ATM * T
          const K = 1 / (1 / (KL * f) + Hcc / (KG * f))
          fl += geo.area * K * caq * 1000
          if (boiling) fl += v.steamRate * p[gi]
        }
        gas[gi] += fl
      })
    })
    return { gas, bubble }
  }
  const gasIdx = (s: string) => GASES.findIndex(g => g.species === s)

  // ---------------------------------------------------------------------------------------------- step
  const stepVessel = (v: VState, h: number) => {
    if (!v.layers.length && !v.dry.length) { v.T += (ROOM - v.T) * Math.min(1, h / 60); return }
    if (v.heatW > 0) mergeAll(v)
    const geo = VESSEL[v.kind]
    const C = heatCap(v)
    const P = v.heatW - 10 * geo.ext * (v.T - ROOM)
    let Tn = v.T + (P * h) / C
    v.steamRate = 0
    const liquid = liquidVol(v)
    if (liquid > 0.01) {
      const t = top(v)
      const Tb = acidBoilingPoint(acidity(t).w)
      if (Tn > Tb) {
        const steam = Math.min(((Tn - Tb) * C) / 40700, t.water * 0.999)
        Tn = Tb; v.steamRate = steam / h
        t.water -= steam; t.mass -= steam * 18.015; t.vol = Math.max(0, t.vol - steam * 18.07); t.dirty = true
        v.boilingFor = 0.5
      }
    }
    v.boilingFor = Math.max(0, v.boilingFor - h)
    v.T = Tn
    // kinetics
    v.layers.forEach((l, li) => {
      if (l.vol <= 0) return
      const V = l.vol / 1000
      const ctx: KinCtx = {
        c: sp => l.spc[SP[sp]], tot: comp => Math.max(0, l.tot[CI[comp]]) / V, aH: 10 ** l.logaH, TK: TK(v), V,
        solid: id => l.solid[SOL[id]], inert: id => v.inert[id] ?? 0,
        cuArea: li === 0 ? (v.inert.Cu ?? 0) * 63.546 * 10 : 0, top: li === v.layers.length - 1,
      }
      for (const r of REACTIONS) {
        let ext = r.rate(ctx) * h
        if (!(ext > 1e-16)) continue
        let lim = Infinity
        for (const [k, d] of Object.entries(r.delta)) if ((d as number) < 0 && k !== 'H') lim = Math.min(lim, Math.max(0, l.tot[CI[k as CompId]]) / -(d as number))
        for (const [k, d] of Object.entries(r.inert ?? {})) if (d < 0) lim = Math.min(lim, (v.inert[k] ?? 0) / -d)
        for (const [k, d] of Object.entries(r.solid ?? {})) if (d < 0) lim = Math.min(lim, l.solid[SOL[k]] / -d)
        ext = Math.min(ext, 0.999 * lim)
        if (!(ext > 1e-16)) continue
        for (const [k, d] of Object.entries(r.delta)) { const j = CI[k as CompId]; const before = Math.abs(l.tot[j]); l.tot[j] += (d as number) * ext; if (k !== 'H') l.drift += Math.abs((d as number) * ext) / (before + 1e-15) }
        for (const [k, d] of Object.entries(r.inert ?? {})) v.inert[k] = Math.max(0, (v.inert[k] ?? 0) + d * ext)
        for (const [k, d] of Object.entries(r.solid ?? {})) l.solid[SOL[k]] = Math.max(0, l.solid[SOL[k]] + d * ext)
        v.log[r.id] = (v.log[r.id] ?? 0) + ext
        if (r.solid || r.inert) l.drift += 1
      }
    })
    // gas loss
    if (v.layers.length) {
      const T = TK(v), geo2 = VESSEL[v.kind]
      const f = 1 + v.heatW / 5 + (v.agitate > 0 ? 3 : 0) + (v.steamRate > 0 ? 5 : 0)
      const nucleate = (v.inert.Cu ?? 0) > 0 || v.layers.some(l => l.solid.some(x => x > 0))
      v.layers.forEach((l, li) => {
        if (l.vol <= 0) return
        const isTop = li === v.layers.length - 1, V = l.vol / 1000
        const p = GASES.map((g, gi) => l.spc[GAS_SP[gi]] / (g.kH * Math.exp(g.dHR * (1 / T - 1 / 298.15))))
        const Pg = p.reduce((s, x) => s + x, 0)
        GASES.forEach((g, gi) => {
          const caq = l.spc[GAS_SP[gi]]; if (!(caq > 1e-14)) return
          let fl = 0
          if (Pg > 1) fl += (nucleate ? 1 : 0.5) * caq * V * (Pg - 1) / Pg
          if (isTop) {
            const kH = g.kH * Math.exp(g.dHR * (1 / T - 1 / 298.15)), Hcc = kH * R_ATM * T
            fl += geo2.area * (1 / (1 / (KL * f) + Hcc / (KG * f))) * caq * 1000
            if (v.steamRate > 0) fl += v.steamRate * p[gi]
          }
          const sp = SPECIES[GAS_SP[gi]]
          // never remove more of a component than is there
          const lim = 0.9 * Math.max(0, minTotalFor(l, sp.nu))
          const n = Math.min(fl * h, lim)
          if (!(n > 0)) return
          for (let j = 0; j < NC; j++) if (sp.nu[j] !== 0) { if (j !== 0) l.drift += Math.abs(sp.nu[j] * n) / (Math.abs(l.tot[j]) + 1e-15); l.tot[j] -= sp.nu[j] * n }
          v.gasOut[g.species] = (v.gasOut[g.species] ?? 0) + n
        })
      })
    }
    v.scratch = Math.max(0, v.scratch - h); v.agitate = Math.max(0, v.agitate - h)
    for (const l of v.layers) if (l.drift > 1e-3) l.dirty = true
    solveAll(v)
  }
  /** Largest amount of a neutral species that the totals could supply (ignoring H). */
  const minTotalFor = (l: Layer, nu: Float64Array) => {
    let m = Infinity
    for (let j = 1; j < NC; j++) if (nu[j] > 0) m = Math.min(m, Math.max(0, l.tot[j]) / nu[j])
    return Number.isFinite(m) ? m : 0
  }

  // ---------------------------------------------------------------------------------------------- observe
  const observe = (id: string): Observation => {
    const v = get(id), geo = VESSEL[v.kind]
    const vol = liquidVol(v)
    const t = v.layers.length ? top(v) : undefined
    const solution = t && t.vol > 0 ? { color: toRGBA(absorb(t, geo.path)), clarity: 1 } : { color: { r: 1, g: 1, b: 1, a: 0 }, clarity: 1 }
    // solids
    const items: { col: [number, number, number]; w: number; tex: Texture }[] = []
    let mass = 0
    for (const l of v.layers) for (let q = 0; q < NSOL; q++) if (l.solid[q] > 0) { const g = l.solid[q] * SOLID_M[q]; mass += g; items.push({ col: SOLIDS[q].colour, w: g, tex: SOLIDS[q].texture }) }
    for (const [k, n] of Object.entries(v.inert)) if (n > 0 && INERT[k]?.visible) { const g = n * INERT[k].M; mass += g; items.push({ col: INERT[k].colour, w: g, tex: INERT[k].texture }) }
    for (const d of v.dry) { const r = resolve(d.rid); mass += d.g; items.push({ col: r.colour ?? [0.96, 0.96, 0.95], w: d.g, tex: r.state === 'amorphous' ? 'fine' : 'crystalline' }) }
    let precipitate: Observation['precipitate']
    if (mass > 0) {
      const tau = vol > 0 ? 0.8 * (mass / (vol / 1000)) * geo.path : Infinity
      if (vol > 0) solution.clarity = Math.exp(-tau)
      if (tau > VISIBLE_TURBIDITY) {
        const tex = items.reduce((a, b) => (b.w > a.w ? b : a)).tex
        precipitate = { color: mixColours(items), amount: mass * 1000, texture: tex }
      }
    }
    // gas
    let gas: Observation['gas']
    const { gas: fl, bubble } = fluxes(v)
    const T = TK(v)
    const bubbleMol = bubble.reduce((s, x) => s + x, 0)
    const bubbleRate = bubbleMol * R_ATM * T * 1000
    const Q = 2e-3 + bubbleRate / 1000             // L/s of air carrying the gas past the tube mouth
    const A = [0, 0, 0]; let odour: string | undefined; let best = 1
    GASES.forEach((g, gi) => {
      const cHs = fl[gi] / Q
      for (let k = 0; k < 3; k++) A[k] += g.eps[k] * cHs * 2
      if (g.odour && fl[gi] / g.odourThr > best) { best = fl[gi] / g.odourThr; odour = g.odour }
    })
    const acidFume = GASES.reduce((s, g, gi) => s + (g.fuming ? fl[gi] : 0), 0)
    const fumes = acidFume > 3e-6 || (fl[gasIdx('NH3')] > 1e-6 && acidFume > 1e-6)
    const gcol = toRGBA(A)
    if (bubbleRate > 0.05 || odour || fumes || gcol.a > 0.03) gas = { bubbleRate, color: gcol, odour, fumes }
    // brown ring / interface
    let surfaceRing: Observation['surfaceRing']
    if (v.layers.length >= 3) {
      // the interface zone is a concentration gradient, not a uniform slab: ~1/4 of the tube width is at full colour
      const zA = absorb(v.layers[1], geo.path * 0.25), tA = t ? absorb(t, geo.path) : [0, 0, 0]
      if (Math.max(zA[0] - tA[0], zA[1] - tA[1], zA[2] - tA[2]) > 0.3) surfaceRing = { color: toRGBA(zA) }
    }
    return { volume_mL: vol, temperatureC: v.T, solution, precipitate, gas, surfaceRing, boiling: v.boilingFor > 0 }
  }

  // ---------------------------------------------------------------------------------------------- probes
  const PAPER = { white: { r: 0.95, g: 0.95, b: 0.93, a: 1 }, litRed: { r: 0.85, g: 0.3, b: 0.35, a: 1 }, litBlue: { r: 0.3, g: 0.4, b: 0.8, a: 1 }, purple: { r: 0.55, g: 0.35, b: 0.6, a: 1 } }
  const insert = (id: string, probe: Probe): ProbeResult => {
    const v = get(id)
    const { gas: fl } = fluxes(v)
    const sum = (pred: (g: (typeof GASES)[number]) => boolean | undefined) => GASES.reduce((s, g, gi) => s + (pred(g) ? fl[gi] : 0), 0)
    const t = v.layers.length ? top(v) : undefined
    const dipped = !!t && t.vol > 0.05
    const pH = t ? -t.logaH : 7
    switch (probe) {
      case 'glass-rod-HCl': return { fumes: fl[gasIdx('NH3')] > 1e-7 }
      case 'glass-rod-NH3': return { fumes: fl[gasIdx('HCl')] + fl[gasIdx('HBr')] + fl[gasIdx('HNO3')] > 1e-7 }
      case 'lead-acetate-paper': return { color: fl[gasIdx('H2S')] > 1e-10 ? { r: 0.12, g: 0.11, b: 0.1, a: 1 } : PAPER.white }
      case 'moist-starch-iodide': return { color: sum(g => g.oxidising) > 1e-8 ? { r: 0.12, g: 0.1, b: 0.3, a: 1 } : PAPER.white }
      case 'litmus-red': case 'litmus-blue': {
        let state: 'acid' | 'base' | 'mid'
        if (dipped) state = pH < 4.5 ? 'acid' : pH > 8.3 ? 'base' : 'mid'
        else state = sum(g => g.basic) > 1e-7 ? 'base' : sum(g => g.acidic) > 1e-7 ? 'acid' : 'mid'
        if (probe === 'litmus-red') return { color: state === 'base' ? PAPER.litBlue : PAPER.litRed }
        return { color: state === 'acid' ? PAPER.litRed : PAPER.litBlue }
      }
      case 'pH-paper': {
        let p = pH
        if (!dipped) p = sum(g => g.basic) > 1e-7 ? 10 : sum(g => g.acidic) > 1e-7 ? 3 : 6
        if (!t && dipped) p = 7
        const tab = UNIVERSAL_PH
        let col = tab[tab.length - 1][1]
        for (let i = 1; i < tab.length; i++) if (p <= tab[i][0]) { const [x0, c0] = tab[i - 1], [x1, c1] = tab[i]; const u = clamp01((p - x0) / (x1 - x0)); col = [c0[0] + u * (c1[0] - c0[0]), c0[1] + u * (c1[1] - c0[1]), c0[2] + u * (c1[2] - c0[2])]; break }
        return { color: { r: col[0], g: col[1], b: col[2], a: 1 } }
      }
      case 'lime-water': {
        // bubble the evolved gas through 2 mL of lime water for ~3 s (about half the CO2 is absorbed)
        const co2 = fl[gasIdx('CO2')]
        const lr = resolve('reagent:Ca(OH)2(aq,0.02M)')
        const c = solutionContents(lr, 2)
        const l = newLayer(); l.vol = 2; l.mass = c.mass; l.water = c.water; l.tot = c.tot
        let milky = false
        for (let k = 0; k < 6; k++) {
          const n = co2 * 0.5 * 0.5
          l.tot[CI.CO3] += n; l.tot[CI.H] += 2 * n; l.dirty = true
          solveLayer(l, 298.15, 0, stats)
          const g = l.solid[SOL.CaCO3] * SOLID_M[SOL.CaCO3]
          if (0.8 * (g / 0.002) * 1.5 > VISIBLE_TURBIDITY * 3) milky = true
        }
        return { milky, color: milky ? { r: 0.93, g: 0.93, b: 0.92, a: 0.8 } : { r: 1, g: 1, b: 1, a: 0 } }
      }
    }
  }

  // ---------------------------------------------------------------------------------------------- flame
  const flameTest = (ref: string): FlameObservation => {
    const el: Partial<Record<CompId, number>> = {}
    let cl = 0, cationEq = 0
    const addComp = (j: number, n: number) => { const k = COMP_IDS[j]; if (FLAME[k]) el[k] = (el[k] ?? 0) + n; if (k === 'Cl') cl += n; if (n > 0 && SPECIES[j].z > 0 && k !== 'H') cationEq += n * SPECIES[j].z }
    const addRecipe = (r: Recipe, gOrMl: number) => {
      if (r.kind === 'solid' && r.formula) { const info = FORMULAS[r.formula]; const mol = gOrMl / formulaMass(r.formula); for (const [k, n] of Object.entries(info.comp)) addComp(CI[k as CompId], (n as number) * mol) }
      else { const c = solutionContents(r, gOrMl); c.tot.forEach((n, j) => { if (n) addComp(j, n) }) }
    }
    const v = vessels.get(ref)
    if (v) {
      const vol = liquidVol(v)
      const frac = vol > 0 ? Math.min(1, 0.02 / vol) : 1
      for (const l of v.layers) l.tot.forEach((n, j) => { if (n) addComp(j, n * (l.vol > 0 ? frac : Math.min(1, 0.0005 / Math.max(l.mass, 1e-9)))) })
      const dryG = v.dry.reduce((s, d) => s + d.g, 0)
      for (const d of v.dry) addRecipe(resolve(d.rid), d.g * Math.min(1, 0.0005 / dryG))
    } else {
      const r = resolve(ref)
      addRecipe(r, r.kind === 'solid' ? 0.0005 : 0.02)
    }
    const clRatio = cationEq > 0 ? Math.min(1, cl / cationEq) : 0
    const vf = 0.35 + 0.65 * clRatio
    let S = 0, r = 0, g = 0, b = 0, persist = 0
    for (const [k, n] of Object.entries(el)) {
      const d = FLAME[k as CompId]!; const w = Math.max(0, n!) * d.strength * vf
      S += w; r += d.colour[0] * w; g += d.colour[1] * w; b += d.colour[2] * w; persist += d.persist * w
    }
    const intensity = 1 - Math.exp(-S / 2e-6)
    const base = [0.35, 0.45, 1.0]
    const em = S > 0 ? [r / S, g / S, b / S] : base
    const mix = (k: number) => base[k] * (1 - intensity) + em[k] * intensity
    return { color: { r: mix(0), g: mix(1), b: mix(2), a: 0.08 + 0.92 * intensity }, intensity, persists_s: S > 0 ? (persist / S) * (0.6 + 0.6 * clRatio) * intensity : 0 }
  }

  // ---------------------------------------------------------------------------------------------- explain
  const explain = (id: string): string[] => {
    const v = get(id); const out: string[] = []
    const vol = liquidVol(v)
    out.push(`Vessel: ${v.kind}, ${vol.toFixed(2)} mL of liquid at ${v.T.toFixed(1)} C.`)
    if (v.actions.length) out.push(`What was done: ${v.actions.join('; ')}.`)
    v.layers.forEach((l, li) => {
      if (l.vol <= 0) return
      const tag = v.layers.length > 1 ? (li === 0 ? 'Bottom layer' : li === v.layers.length - 1 ? 'Top layer' : 'Interface zone') : 'Solution'
      const V = l.vol / 1000
      const main = [...l.spc].map((c, i) => ({ c, i })).filter(x => x.c > 1e-4 && SPECIES[x.i].id !== 'H').sort((a, b) => b.c - a.c).slice(0, 8)
      out.push(`${tag}: pH ${(-l.logaH).toFixed(2)}; main dissolved species: ${main.map(x => `${SPECIES[x.i].name} ${x.c.toPrecision(2)} M`).join(', ') || 'none above 1e-4 M'}.`)
      for (let q = 0; q < NSOL; q++) if (l.solid[q] > 0) {
        const mg = l.solid[q] * SOLID_M[q] * 1000
        out.push(`${tag}: solid ${SOLIDS[q].formula} (${mg.toPrecision(2)} mg) is present because its ion product reached its solubility product (log Ksp from data; texture ${SOLIDS[q].texture}).`)
      }
      if (l.spc[SP.FeNO] * V > 1e-7) out.push(`${tag}: brown [Fe(H2O)5NO]2+ formed: Fe2+ reduced nitrate to NO in the strongly acidic zone, and NO bound to the remaining Fe2+.`)
      if (l.spc[SP.PP] > 1e-6) out.push(`${tag}: phenolphthalein is in its pink (basic) form.`)
    })
    for (const [k, n] of Object.entries(v.inert)) if (n > 1e-9 && INERT[k]) out.push(`Solid ${INERT[k].name}: ${(n * INERT[k].M * 1000).toPrecision(2)} mg.`)
    for (const [rid, ext] of Object.entries(v.log)) if (ext > 1e-9) { const r = REACTION_BY_ID[rid]; out.push(`Reaction: ${r.equation} (${ext.toPrecision(2)} mol). ${r.why}`) }
    for (const [gsp, n] of Object.entries(v.gasOut)) if (n > 1e-7) { const g = GASES.find(x => x.species === gsp)!; out.push(`Gas given off: ${g.name} (${gsp}), ${(n * 1000).toPrecision(2)} mmol.`) }
    return out
  }

  // ---------------------------------------------------------------------------------------------- api
  const world: ChemWorld & { [INTERNAL]: ChemInternal } = {
    createVessel(kind) {
      const id = `v${++counter}`
      vessels.set(id, { id, kind, capacity: VESSEL[kind].cap, layers: [], T: ROOM, heatW: 0, dry: [], inert: {}, scratch: 0, agitate: 0, steamRate: 0, boilingFor: 0, log: {}, gasOut: {}, actions: [] })
      return { id, kind, capacity_mL: VESSEL[kind].cap }
    },
    vessels: () => [...vessels.values()].map(v => ({ id: v.id, kind: v.kind, capacity_mL: v.capacity })),
    add(vid, rid, amount, mode = 'pour') {
      const v = get(vid); const r = resolve(rid)
      const shown = rid.startsWith('unknown:') ? rid : r.label
      if (r.kind === 'solid' && r.formula) {
        const g = 'g' in amount ? amount.g : 'mL' in amount ? amount.mL * 1.5 : amount.drops * 0.02
        v.actions.push(`added ${g} g ${shown}`)
        const info = FORMULAS[r.formula]
        if (info.inert) { v.inert[info.inert] = (v.inert[info.inert] ?? 0) + g / (info.M ?? 63.546); return }
        v.dry.push({ rid, g })
        if (liquidVol(v) > 0) { releaseDry(v); solveAll(v) }
        return
      }
      const mL = amountToMl(r, amount)
      v.actions.push(`added ${mL.toFixed(2)} mL ${shown}${mode === 'along-side' ? ' along the side' : ''}`)
      const c = solutionContents(r, mL)
      const piece = newLayer(); piece.vol = mL; piece.mass = c.mass; piece.water = c.water; piece.tot = c.tot
      mixIn(v, piece, ROOM, mode)
    },
    transfer(fromId, toId, amount, mode = 'pour') {
      const a = get(fromId), b = get(toId)
      mergeAll(a)
      const l = a.layers[0]; if (!l || l.vol <= 0) return
      const mL = 'mL' in amount ? amount.mL : 'drops' in amount ? amount.drops * DROP_mL : amount.g / (l.mass / l.vol)
      const f = Math.min(1, mL / l.vol)
      const piece = split(l, f)
      a.actions.push(`poured out ${piece.vol.toFixed(2)} mL`); b.actions.push(`received ${piece.vol.toFixed(2)} mL from another vessel`)
      for (const [k, n] of Object.entries(a.log)) b.log[k] = (b.log[k] ?? 0) + n * f
      solveAll(a)
      mixIn(b, piece, a.T, mode)
    },
    filter(fromId, toId) {
      const a = get(fromId), b = get(toId)
      mergeAll(a)
      const l = a.layers[0]; if (!l || l.vol <= 0) return
      const piece = newLayer()
      piece.vol = l.vol; piece.water = l.water; piece.lnFree.set(l.lnFree); piece.I = l.I
      let solidMass = 0
      for (let j = 0; j < NC; j++) piece.tot[j] = l.tot[j]
      for (let q = 0; q < NSOL; q++) if (l.solid[q] > 0) { solidMass += l.solid[q] * SOLID_M[q]; for (let j = 0; j < NC; j++) piece.tot[j] -= SOLIDS[q].nu[j] * l.solid[q] }
      piece.mass = Math.max(0, l.mass - solidMass)
      l.tot.fill(0); for (let q = 0; q < NSOL; q++) if (l.solid[q] > 0) for (let j = 0; j < NC; j++) l.tot[j] += SOLIDS[q].nu[j] * l.solid[q]
      l.vol = 0; l.water = 0; l.mass = solidMass
      a.actions.push('filtered'); b.actions.push('received a filtrate')
      mixIn(b, piece, a.T, 'pour')
    },
    shake(vid) { const v = get(vid); mergeAll(v); v.agitate = 2; v.actions.push('shook'); solveAll(v) },
    scratch(vid) { const v = get(vid); v.scratch = 5; v.actions.push('scratched the inner wall'); for (const l of v.layers) l.dirty = true; solveAll(v) },
    empty(vid) { const v = get(vid); Object.assign(v, { layers: [], dry: [], inert: {}, T: ROOM, heatW: 0, log: {}, gasOut: {}, actions: [], steamRate: 0, boilingFor: 0 }) },
    setHeat(vid, watts) { const v = get(vid); v.heatW = Math.max(0, watts); if (watts > 0) v.actions.push(`heated (${watts} W)`) },
    insert,
    step(dt: Seconds) {
      if (!(dt > 0)) return
      const n = Math.max(1, Math.ceil(dt / 0.25)), h = dt / n
      for (let k = 0; k < n; k++) for (const v of vessels.values()) stepVessel(v, h)
    },
    observe,
    flameTest,
    shelf(): ShelfItem[] {
      const items: ShelfItem[] = SHELF_RECIPES.map(r => ({ id: r.id, label: r.label, kind: r.kind, hazard: r.hazard }))
      for (const id of Object.keys(unknown)) items.push({ id, label: id === 'unknown:KMnO4' ? 'Potassium permanganate solution (to be standardised)' : `Salt ${id.slice(-1)}`, kind: 'unknown' })
      return items
    },
    snapshot() {
      const enc = (a: ArrayLike<number>) => Array.from(a, x => (Number.isFinite(x) ? x : null))
      return {
        v: 1, counter, unknown: { ...unknown }, unknownSeed,
        vessels: [...vessels.values()].map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, tot: enc(l.tot), solid: enc(l.solid), seeded: enc(l.seeded), lnFree: enc(l.lnFree), spc: enc(l.spc) })) })),
      }
    },
    restore(s: unknown) {
      const o = s as { counter: number; unknown: Record<string, string>; unknownSeed: number; vessels: any[] }
      const dec = (a: (number | null)[]) => Float64Array.from(a, x => (x === null ? NaN : x))
      counter = o.counter; unknown = { ...o.unknown }; unknownSeed = o.unknownSeed
      vessels.clear()
      for (const v of o.vessels) vessels.set(v.id, {
        ...v, inert: { ...v.inert }, log: { ...v.log }, gasOut: { ...v.gasOut }, actions: [...v.actions], dry: v.dry.map((d: any) => ({ ...d })),
        layers: v.layers.map((l: any) => ({ ...l, tot: dec(l.tot), solid: dec(l.solid), seeded: Uint8Array.from(l.seeded), lnFree: dec(l.lnFree), spc: dec(l.spc) })),
      })
    },
    setUnknown(s, pool) {
      const rng = makeRng(s); unknownSeed = s
      const salts = (pool && pool.length ? pool : Object.keys(SALT_REAGENTS)).map(p => SALT_REAGENTS[p] ?? p)
      const salt = salts[Math.floor(rng() * salts.length)]
      const M = Math.round((0.018 + rng() * 0.004) * 1e5) / 1e5
      unknown = { 'unknown:salt-A': salt, 'unknown:KMnO4': `reagent:KMnO4(aq,${M}M)` }
    },
    explain,
    [INTERNAL]: {
      vessel: get, stats,
      pH: id => { const v = get(id); return v.layers.length ? -top(v).logaH : NaN },
      solidsMol: id => { const v = get(id); const o: Record<string, number> = {}; for (const l of v.layers) l.solid.forEach((n, q) => { if (n > 0) o[SOLIDS[q].id] = (o[SOLIDS[q].id] ?? 0) + n }); return o },
      totals: id => {
        const v = get(id); const o: Record<string, number> = {}
        for (const l of v.layers) l.tot.forEach((n, j) => { if (n) o[COMP_IDS[j]] = (o[COMP_IDS[j]] ?? 0) + n })
        for (const d of v.dry) { const f = resolve(d.rid).formula!; const mol = d.g / formulaMass(f); for (const [k, n] of Object.entries(FORMULAS[f].comp)) o[k] = (o[k] ?? 0) + (n as number) * mol }
        return o
      },
      dissolved: (id, sp) => { const v = get(id); return v.layers.reduce((s, l) => s + l.spc[SP[sp]] * l.vol / 1000, 0) },
    },
  }
  void unknownSeed; void seed
  return world
}
