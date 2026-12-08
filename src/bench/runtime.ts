// Mutable simulation runtime for the bench (60 Hz, outside React). Components read it in useFrame.
import { CATALOG, entryOf, TERMINALS, type CatalogEntry } from './catalog'
import { makeChem, phys, type ChemWorld, type Observation, WATER_ID } from './adapters'
import { SHAPES, pourRate, stopcockRate, levelForVolume, volumeUpTo, tiltedLevel, type VesselShape } from './vessels'
import { colourName } from './colour'
import { screenView, parallaxMm } from './optics'
import type { BenchItem } from './store'
import type { RGBA } from '../sim/types'

export type V3 = [number, number, number]
export const BENCH_Y = 0.93
export const SINK_POS: V3 = [1.52, BENCH_Y, 0.04]
export const SINK_R = 0.17
export interface Xf { pos: V3; rotY: number; held: boolean }
export interface Dyn {
  tilt: number; tiltTarget: number; tiltDir: number; swirl: number
  rate: number; stream?: { from: V3; to: V3 }; vol: number; obs?: Observation; obsT: number
  open: number; gas: number; air: number; lit: boolean
  slider: number; plugs: boolean[]; closed: boolean; ctl: number; volts: number
  wet?: string; paper?: RGBA; sample?: string; tint?: { c: RGBA; until: number }
  drops: { t: number; from: V3; to: V3; c: RGBA }[]
  heatW: number; needle: number; needleV: number; reading?: number; acc: number; lastPos: V3; speed: number
  rider: number; pipetteMode?: 'fill' | 'release'; settle: number; shakeT: number; alongSide: boolean
}
export interface Hooks { items(): BenchItem[]; log(t: string): void; phenomenon(key: string, text: string): void }
const mkDyn = (): Dyn => ({ tilt: 0, tiltTarget: 0, tiltDir: 0, swirl: 0, rate: 0, vol: 0, obsT: 0, open: 0, gas: 0, air: 0.5, lit: false, slider: 0.5, plugs: new Array(13).fill(true), closed: false, ctl: 0, volts: 6, drops: [], heatW: 0, needle: 0, needleV: 0, acc: 0, lastPos: [0, 0, 0], speed: 0, rider: 0, settle: 0, shakeT: 0, alongSide: false })

export const RBOX = [0.1, 0.2, 0.2, 0.5, 1, 2, 2, 5, 10, 20, 20, 50, 100] // ohm coils, plug out = coil in circuit
export const rt = {
  chem: makeChem(1) as ChemWorld, seed: 1, t: 0, sink: '', hooks: null as Hooks | null,
  dyn: new Map<string, Dyn>(), xf: new Map<string, Xf>(), seen: new Set<string>(),
  circuitDirty: true, elec: new Map<string, { ok: boolean; reason?: string }>(), opticsDirty: true,
  screenImg: null as null | { blur: number; size: number; brightness: number; real: boolean; erect: boolean },
  parallaxMm: 0, eyeShiftMm: 0, quality: 'low' as 'low' | 'medium' | 'high',
  reset(seed: number) {
    this.seed = seed; this.chem = makeChem(seed); this.dyn.clear(); this.xf.clear(); this.seen.clear(); this.t = 0
    this.sink = this.chem.createVessel('beaker').id; this.circuitDirty = true; this.opticsDirty = true; this.screenImg = null
  },
  d(uid: string): Dyn { let d = this.dyn.get(uid); if (!d) { d = mkDyn(); this.dyn.set(uid, d) } return d },
  /** Make engine objects for a new item. Returns ids to patch into the item. */
  register(it: BenchItem): Partial<BenchItem> {
    const cat = entryOf(it.catalogId); const patch: Partial<BenchItem> = {}
    this.xf.set(it.uid, { pos: [...it.pos] as V3, rotY: it.rotY, held: false }); const d = this.d(it.uid)
    if (['probe', 'paper', 'pipette'].includes(cat.role)) { d.tilt = d.tiltTarget = 1.5; d.tiltDir = 0; this.xf.get(it.uid)!.pos[1] += 0.004 }
    if (cat.fill && cat.chemKind) {
      const v = this.chem.createVessel(cat.chemKind); patch.vesselId = v.id
      const rid = it.params?.reagentId as string | undefined, mL = Number(it.params?.fillmL ?? 0)
      if (rid && mL > 0) { if (rid.startsWith('solid:') || rid.startsWith('unknown:salt')) this.chem.add(v.id, rid, { g: mL }); else this.chem.add(v.id, rid, { mL }); d.vol = mL }
      if (cat.id === 'burette-50') d.vol = 0
    }
    if (cat.part) patch.partId = it.uid
    if (cat.optic) patch.opticId = it.uid
    return patch
  },
  unregister(uid: string) { this.dyn.delete(uid); this.xf.delete(uid); this.circuitDirty = true; this.opticsDirty = true },
  vesselOf(uid: string) { return this.hooks?.items().find(i => i.uid === uid)?.vesselId },
  first(key: string, text: string) { if (!this.seen.has(key)) { this.seen.add(key); this.hooks?.phenomenon(key, text) } },
  addVol(uid: string, mL: number) { const d = this.d(uid); d.vol = Math.max(0, d.vol + mL) },
}
export const shapeFor = (it: BenchItem): VesselShape | undefined => { const c = entryOf(it.catalogId); return c.shape ? SHAPES[c.shape] : undefined }
const dist2 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2])
export const originY = (it: BenchItem, xf: Xf) => xf.pos[1] + (entryOf(it.catalogId).role === 'burette' ? 0.2 : 0)
export const mouthY = (it: BenchItem, xf: Xf) => xf.pos[1] + (shapeFor(it)?.height ?? 0.1)

export interface Target { it: BenchItem; kind: 'vessel' | 'sink' | 'floor'; surfaceY: number; id?: string }
/** What is under a point (the pouring lip, a pipette tip, a drop)? */
export function targetBelow(items: BenchItem[], from: V3, skip: string): Target {
  let best: Target | null = null, bd = 1e9
  for (const o of items) {
    if (o.uid === skip) continue; const c = entryOf(o.catalogId); if (!c.shape || !o.vesselId) continue
    const xf = rt.xf.get(o.uid); if (!xf || xf.held) continue; const sh = SHAPES[c.shape]
    const dd = dist2(from, xf.pos); const reach = Math.max(sh.mouthR, 0.006) + 0.012
    const oy = originY(o, xf); if (dd <= reach && from[1] > oy + 0.005 && dd < bd) { bd = dd; const d = rt.d(o.uid); best = { it: o, kind: 'vessel', surfaceY: oy + levelForVolume(sh, d.vol), id: o.vesselId } }
  }
  if (best) return best
  if (dist2(from, SINK_POS) < SINK_R) return { it: items[0], kind: 'sink', surfaceY: SINK_POS[1] - 0.12, id: rt.sink }
  return { it: items[0], kind: 'floor', surfaceY: BENCH_Y + 0.001 }
}
export function lipPoint(it: BenchItem, xf: Xf, d: Dyn): V3 {
  const sh = shapeFor(it)!; const s = Math.sin(d.tilt), c = Math.cos(d.tilt); const out = sh.mouthR * c + sh.height * s
  return [xf.pos[0] + Math.cos(d.tiltDir) * out, xf.pos[1] + sh.height * c - sh.mouthR * s, xf.pos[2] + Math.sin(d.tiltDir) * out]
}
function moveLiquid(items: BenchItem[], fromIt: BenchItem, tgt: Target, mL: number, amount: 'mL' | 'drops' = 'mL') {
  if (mL <= 0 || !fromIt.vesselId) return
  const fd = rt.d(fromIt.uid)
  if (tgt.kind === 'vessel' && tgt.id) {
    const td = rt.d(tgt.it.uid); const sh = shapeFor(tgt.it)!; const room = Math.max(0, sh.capacity_mL * 1.15 - td.vol)
    const m = Math.min(mL, room, fd.vol); if (m <= 0) return
    rt.chem.transfer(fromIt.vesselId, tgt.id, amount === 'mL' ? { mL: m } : { drops: m / 0.05 }, fd.alongSide ? 'along-side' : 'pour'); fd.vol -= m; td.vol += m
    if (m < mL) rt.hooks?.log(`Liquid ran over the rim of the ${entryOf(tgt.it.catalogId).name.toLowerCase()}`)
  } else if (tgt.kind === 'sink') { rt.chem.transfer(fromIt.vesselId, rt.sink, { mL: Math.min(mL, fd.vol) }); fd.vol = Math.max(0, fd.vol - mL) }
  else { fd.vol = Math.max(0, fd.vol - mL); rt.chem.transfer(fromIt.vesselId, rt.sink, { mL: mL }); rt.first('spill', 'Liquid spills across the bench') }
  void items
}
const power = (d: Dyn) => (d.lit ? d.gas : 0)
export const flameBlue = (d: Dyn) => d.air > 0.45
export const flameHeight = (d: Dyn) => (flameBlue(d) ? 0.028 + 0.085 * d.gas : 0.05 + 0.12 * d.gas) // metres above burner mouth
export const BURNER_TOP = 0.178

export function tick(dt: number) {
  dt = Math.min(dt, 0.05); rt.t += dt
  const items = rt.hooks?.items() ?? []; const byId = new Map(items.map(i => [i.uid, i]))
  // 1. velocity / swirl from carrying
  for (const it of items) {
    const xf = rt.xf.get(it.uid); if (!xf) continue; const d = rt.d(it.uid)
    const v = Math.hypot(xf.pos[0] - d.lastPos[0], xf.pos[2] - d.lastPos[2]) / Math.max(dt, 1e-3); d.speed += (v - d.speed) * Math.min(1, dt * 8); d.lastPos = [...xf.pos] as V3
    d.swirl += ((xf.held ? Math.min(1, d.speed / 0.5) : 0) - d.swirl) * Math.min(1, dt * 4)
    d.tilt += (d.tiltTarget - d.tilt) * Math.min(1, dt * 9)
    if (d.tiltTarget === 0 && d.tilt < 0.01) d.tilt = 0
  }
  // 2. pouring, dispensing
  const heat = new Map<string, number>()
  for (const it of items) {
    const cat = entryOf(it.catalogId); const xf = rt.xf.get(it.uid)!; const d = rt.d(it.uid); const sh = shapeFor(it)
    d.rate = 0; d.stream = undefined
    if (sh && it.vesselId && cat.role === 'vessel' && d.tilt > 0.02 && d.vol > 0) {
      const rate = pourRate(sh, d.vol, d.tilt)
      if (rate > 0) {
        const lip = lipPoint(it, xf, d); const tg = targetBelow(items, lip, it.uid); const mL = rate * dt
        d.rate = rate; d.stream = { from: lip, to: [lip[0], Math.min(lip[1], tg.surfaceY), lip[2]] }
        d.acc += mL; if (d.acc >= 0.04) { moveLiquid(items, it, tg, d.acc); d.acc = 0 }
        if (d.stream.to[1] > BENCH_Y + 0.5) d.stream = undefined
      }
    }
    if (cat.role === 'burette' && it.vesselId) {
      const rate = stopcockRate(d.open, 0.15 + d.vol * 0.01) * (d.vol > 0 ? 1 : 0)
      if (rate > 0) {
        const tip: V3 = [xf.pos[0] + 0.0, xf.pos[1] + 0.2, xf.pos[2] + 0.0]; const tg = targetBelow(items, tip, it.uid)
        d.rate = rate; d.acc += rate * dt
        if (rate < 0.12) { // drip: discrete drops of 0.05 mL
          if (d.acc >= 0.05) { d.acc -= 0.05; d.drops.push({ t: 0, from: tip, to: [tip[0], tg.surfaceY, tip[2]], c: rt.chem.observe(it.vesselId).solution.color }); moveLiquid(items, it, tg, 0.05) }
        } else { d.stream = { from: tip, to: [tip[0], tg.surfaceY, tip[2]] }; if (d.acc >= 0.04) { moveLiquid(items, it, tg, d.acc); d.acc = 0 } }
      }
    }
    d.drops = d.drops.filter(p => (p.t += dt) < 0.28)
    // heat bookkeeping
    if (cat.role === 'burner') {
      const dd = rt.d(it.uid)
      if (dd.lit && dd.gas < 0.03) { dd.lit = false; rt.hooks?.log('The flame went out') }
      const top = xf.pos[1] + BURNER_TOP, fh = flameHeight(dd)
      for (const o of items) {
        if (!o.vesselId || o.uid === it.uid) continue; const oc = entryOf(o.catalogId); if (!oc.shape || oc.role !== 'vessel') continue
        const ox = rt.xf.get(o.uid)!; if (!['test-tube', 'boiling-tube', 'beaker-100', 'beaker-250', 'conical-flask-250', 'china-dish'].includes(oc.shape)) continue
        const dx = dist2(ox.pos, xf.pos); const base = ox.pos[1]; const cov = Math.max(0, 1 - dx / 0.035)
        const inFlame = base >= top - 0.01 && base <= top + fh + 0.04
        if (inFlame && cov > 0) heat.set(o.vesselId, (heat.get(o.vesselId) ?? 0) + power(dd) * (oc.shape === 'test-tube' || oc.shape === 'boiling-tube' ? 55 : 140) * cov * (flameBlue(dd) ? 1 : 0.55))
      }
    }
  }
  // 3. engine step
  for (const it of items) if (it.vesselId) { const w = heat.get(it.vesselId) ?? 0; const d = rt.d(it.uid); if (w !== d.heatW) { rt.chem.setHeat(it.vesselId, w); d.heatW = w; if (w > 0) rt.hooks?.log(`Heated the ${entryOf(it.catalogId).name.toLowerCase()}`) } }
  rt.chem.step(dt)
  // 4. observe at ~8 Hz
  for (const it of items) if (it.vesselId) {
    const d = rt.d(it.uid); d.obsT -= dt
    if (d.obsT <= 0) { d.obsT = 0.12; d.obs = rt.chem.observe(it.vesselId); const solid = entryOf(it.catalogId).id === 'solid-jar'; const target = solid ? (d.obs.precipitate?.amount ?? 0) / 1000 / 0.5 : d.obs.volume_mL; d.vol += (target - d.vol) * 0.5; notice(d.obs)
      if (d.obs.precipitate && !solid) { d.settle = Math.max(0, Math.min(1, d.settle + (d.swirl > 0.2 ? -0.4 : 0.12 * 0.12 * 8))) } else d.settle = 0
      if (d.swirl > 0.55 && d.shakeT <= 0 && !solid) { rt.chem.shake(it.vesselId); d.shakeT = 1.2 } }
    d.shakeT -= dt
  }
  // 5. flame test colour
  for (const it of items) { const d = rt.d(it.uid); if (d.tint && d.tint.until < rt.t) d.tint = undefined }
  void byId
  // 6. electrics, optics
  electrics(items, dt); optics(items)
}
export function stirIfDipped() { /* placeholder for stirring; swirl handled by speed */ }
function notice(o: Observation) {
  if (o.precipitate && o.precipitate.amount > 0.02) { const n = colourName(o.precipitate.color); rt.first(`ppt:${o.precipitate.texture}:${n}`, `A ${o.precipitate.texture} ${n} solid ${o.precipitate.texture === 'gelatinous' || o.precipitate.texture === 'flocculent' ? 'forms' : 'settles'}`) }
  if (o.gas && o.gas.bubbleRate > 0.05) { const n = colourName(o.gas.color); rt.first(`gas:${n}`, o.gas.color.a < 0.1 ? 'Colourless bubbles rise through the liquid' : `A ${n} gas is given off`); if (o.gas.odour) rt.first(`odour:${o.gas.odour}`, `There is a ${o.gas.odour} smell`); if (o.gas.fumes) rt.first('gas:fumes', 'Fumes drift out of the mouth of the vessel') }
  if (o.surfaceRing) rt.first(`ring:${colourName(o.surfaceRing.color)}`, `A ${colourName(o.surfaceRing.color)} ring appears where the liquids meet`)
  if (o.boiling) rt.first('boil', 'The liquid boils and steam rises')
  if (o.solution.clarity < 0.5 && !o.precipitate) rt.first(`turbid:${colourName(o.solution.color)}`, 'The liquid turns cloudy')
}
const PART_DEFAULTS: Record<string, Record<string, number>> = {
  cell: { emf: 1.5, internalResistance: 0.8 }, 'battery-eliminator': { emf: 6, internalResistance: 0.3 },
  ammeter: { range: 3, resistance: 0.15 }, milliammeter: { range: 0.1, resistance: 4 }, voltmeter: { range: 3, resistance: 3000 }, galvanometer: { range: 0.0006, resistance: 100 },
  rheostat: { minResistance: 0.3, maxResistance: 20 }, diode: { saturationCurrent: 1e-12, seriesResistance: 2 }, resistor: { resistance: 10 }, bulb: { resistance: 10 },
  key: {}, 'wire-on-scale': { resistancePerMeter: 5 }, potentiometer: { resistancePerMeter: 1 },
}
export const METERS = ['ammeter', 'milliammeter', 'voltmeter', 'galvanometer']
export const dialRange = (part: string) => PART_DEFAULTS[part]?.range ?? 1
function partsOf(items: BenchItem[]) {
  const parts: { id: string; type: string; params: Record<string, number> }[] = []; const extraWires: [{ part: string; pin: string }, { part: string; pin: string }][] = []
  for (const it of items) {
    const c = entryOf(it.catalogId); if (!c.part) continue; const d = rt.d(it.uid); const base = { ...(PART_DEFAULTS[c.part] ?? {}) }
    if (c.part === 'battery-eliminator') base.emf = d.volts
    if (c.part === 'rheostat') base.position = 1 - d.slider
    if (c.part === 'key') base.closed = d.closed ? 1 : 0
    if (c.part === 'resistance-box') base.resistance = RBOX.reduce((s, r, i) => s + (d.plugs[i] ? 0 : r), 0)
    if (c.part === 'wire-on-scale' || c.part === 'potentiometer') {
      const L = c.part === 'potentiometer' ? 10 : 1; const l1 = Math.max(0.001, d.ctl * L); const l2 = Math.max(0.001, L - l1)
      parts.push({ id: it.uid + '.1', type: c.part, params: { ...base, length: l1 } }); parts.push({ id: it.uid + '.2', type: c.part, params: { ...base, length: l2 } })
      extraWires.push([{ part: it.uid + '.1', pin: '-' }, { part: it.uid + '.2', pin: '+' }]); continue
    }
    if (c.id === 'bulb') base.temperatureC = 20
    parts.push({ id: it.uid, type: c.part, params: base })
  }
  return { parts, extraWires }
}
export const wires: { uid: string; a: { uid: string; i: number }; b: { uid: string; i: number } }[] = []
export function terminalDefs(catalogId: string) { const c = entryOf(catalogId); return TERMINALS[catalogId] ?? TERMINALS[c.part ?? ''] ?? [] }
export function terminalPart(it: BenchItem, i: number): { part: string; pin: string } | null {
  const defs = terminalDefs(it.catalogId); const def = defs[i]; if (!def) return null
  const c = entryOf(it.catalogId)
  if (def.net) return def.net === 'A' ? { part: it.uid + '.1', pin: '+' } : def.net === 'B' ? { part: it.uid + '.2', pin: '-' } : def.net === 'J' ? { part: it.uid + '.1', pin: '-' } : { part: it.uid + '.C', pin: '+' }
  return { part: it.uid, pin: def.pin }
}
let elecT = 0
function electrics(items: BenchItem[], dt: number) {
  elecT -= dt
  if (elecT <= 0) { elecT = 0.08; const { parts, extraWires } = partsOf(items); const wl: [{ part: string; pin: string }, { part: string; pin: string }][] = [...extraWires]
    const byU = new Map(items.map(i => [i.uid, i]))
    for (const w of wires) { const a = byU.get(w.a.uid), b = byU.get(w.b.uid); if (!a || !b) continue; const ta = terminalPart(a, w.a.i), tb = terminalPart(b, w.b.i); if (ta && tb) wl.push([ta, tb]) }
    let sol: ReturnType<typeof phys.solveCircuit> | null = null
    try { sol = parts.length ? phys.solveCircuit({ parts: parts as never, wires: wl as never }) : null } catch { sol = null }
    for (const it of items) { const c = entryOf(it.catalogId); if (!METERS.includes(c.part ?? '')) continue; const d = rt.d(it.uid)
      const raw = sol ? (c.part === 'voltmeter' ? sol.voltage(it.uid) : sol.current(it.uid)) : 0; const p = parts.find(x => x.id === it.uid)!
      d.reading = Number.isFinite(raw) ? raw : 0
      const disp = phys.meterDisplay(p as never, d.reading, 99, () => 0.5) as { needleDeg?: number }; d.volts = d.volts
      d.needleV = (disp.needleDeg ?? 0) / 90 // fraction of full scale
      if (d.needleV < -0.03) rt.first('meter:needle-reversed', 'The meter needle kicks backwards against the stop')
      if (d.needleV > 1.02) rt.first('meter:needle-pinned', 'The needle slams against the right-hand stop')
    }
    if (sol) for (const it of items) { const c = entryOf(it.catalogId); if (c.part && !METERS.includes(c.part)) rt.d(it.uid).reading = sol.current(it.uid); if (c.part === 'bulb' && Math.abs(sol.current(it.uid)) > 0.05) rt.first('bulb:glow', 'The bulb filament glows'); if (c.part === 'diode' && Math.abs(sol.current(it.uid)) > 0.001) rt.first('diode:conducts', 'The meter in series with the diode starts to move') }
  }
  for (const it of items) { const c = entryOf(it.catalogId); if (!METERS.includes(c.part ?? '')) continue; const d = rt.d(it.uid)
    // damped needle: second-order, slightly under-damped like a real moving coil
    const k = 90, cdamp = 13; const acc = k * (d.needleV - d.needle) - cdamp * (d.reading === undefined ? 0 : (d as unknown as { nv?: number }).nv ?? 0)
    const nv = ((d as unknown as { nv?: number }).nv ?? 0) + acc * dt; ;(d as unknown as { nv?: number }).nv = nv; d.needle += nv * dt }
}
export const OPT_BENCH_HALF = 0.5
function optics(items: BenchItem[]) {
  const bench = items.find(i => i.catalogId === 'optical-bench'); if (!bench) { rt.screenImg = null; return }
  const bx = rt.xf.get(bench.uid)!.pos; const X = (i: BenchItem) => rt.xf.get(i.uid)!.pos[0] - bx[0] + OPT_BENCH_HALF
  const obj = items.find(i => ['candle', 'object-pin'].includes(entryOf(i.catalogId).optic ?? '')), scr = items.find(i => entryOf(i.catalogId).optic === 'screen')
  if (!obj || !scr) { rt.screenImg = null; return }
  const o = X(obj), sx = X(scr)
  const elems = items.filter(i => ['convex-lens', 'concave-lens', 'concave-mirror', 'convex-mirror'].includes(entryOf(i.catalogId).optic ?? '')).map(i => { const t = entryOf(i.catalogId).optic!; const f = Number(i.params?.f ?? 0.15); return { t, x: X(i), f } })
  const lens = elems.find(e => e.t.endsWith('lens') && e.x > o && e.x < sx), mirror = elems.find(e => e.t.endsWith('mirror') && e.x > Math.max(o, sx))
  const el = lens ?? mirror; if (!el) { rt.screenImg = null; return }
  const fSigned = el.t === 'convex-lens' || el.t === 'concave-mirror' ? el.f : -el.f
  const r = screenView(o, entryOf(obj.catalogId).optic === 'candle' ? 0.04 : 0.03, el.x, fSigned, sx, 0.04, !!lens)
  rt.screenImg = r ? { blur: r.blur_mm, size: r.size_mm, brightness: r.brightness, real: r.real, erect: r.erect } : null
  const pin = items.find(i => entryOf(i.catalogId).optic === 'needle')
  if (pin && r) rt.parallaxMm = parallaxMm(rt.eyeShiftMm, X(pin), r.imageX)
}
export { CATALOG, WATER_ID, volumeUpTo, tiltedLevel }
export type { CatalogEntry }
