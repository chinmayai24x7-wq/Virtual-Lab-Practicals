import { create } from 'zustand'
import type { Vec3 } from '../sim/types'
import { CATALOG as CAT, entryOf, type CatalogEntry } from './catalog'
import { rt, wires as rtWires, BENCH_Y, tick, type V3 } from './runtime'
import { detectQuality, minQuality, type Quality } from './quality'
import { examKit } from './exam'
import { chemEngineIsReal } from './adapters'

export interface BenchItem { uid: string; catalogId: string; pos: Vec3; rotY: number; vesselId?: string; partId?: string; opticId?: string; params?: Record<string, string | number> }
export interface Wire { uid: string; a: { uid: string; i: number }; b: { uid: string; i: number }; color: string }
export interface BenchState {
  mode: 'free-chem' | 'free-phys' | 'exam'; examId?: string; seed: number
  items: BenchItem[]; wires: Wire[]; selected?: string
  spawn(catalogId: string, opts?: { pos?: V3; params?: BenchItem['params'] }): string; remove(uid: string): void; reset(): void
  quality: Quality; setQuality(q: Quality): void
  journal: { t: number; text: string }[]
  phenomena: { key: string; t: number; text: string }[]
  examRecord?: unknown
  // internal, used by the interaction layer
  commit(uid: string, pos: V3, rotY: number): void; addWire(a: Wire['a'], b: Wire['b']): void; removeWire(uid: string): void
  log(text: string): void; phenomenon(key: string, text: string): void; setSelected(uid?: string): void
  boot(mode: BenchState['mode'], seed: number, examId?: string, quality?: Quality): void
}
export const CATALOG: CatalogEntry[] = CAT
let uidN = 0, wireN = 0, examTruth: unknown = null
const t0 = () => Math.round(rt.t * 10) / 10

/** Find a free spot on the bench near the front for a new item. */
export function freeSpot(items: BenchItem[], r: number, pref?: V3): V3 {
  const ok = (x: number, z: number) => items.every(i => { const ri = entryOf(i.catalogId).r; return Math.hypot(i.pos[0] - x, i.pos[2] - z) > ri + r + 0.01 || ['optical-bench'].includes(i.catalogId) })
  if (pref && ok(pref[0], pref[2])) return pref
  for (let row = 0; row < 4; row++) for (let k = 0; k < 40; k++) { const x = -1.1 + ((k * 0.19 + row * 0.09) % 2.5), z = 0.28 - row * 0.2; if (ok(x, z)) return [x, BENCH_Y, z] }
  return [0, BENCH_Y, 0.3]
}
const COLS = ['#C0392B', '#1b1b1b', '#2E8B57', '#2370D3', '#D4A017']
export const useBench = create<BenchState>((set, get) => ({
  mode: 'free-chem', seed: 1, items: [], wires: [], quality: detectQuality(), journal: [], phenomena: [],
  boot(mode, seed, examId, quality) {
    rt.reset(seed); rtWires.length = 0; uidN = 0; examTruth = null
    set({ mode, seed, examId, items: [], wires: [], selected: undefined, journal: [], phenomena: [], examRecord: undefined, quality: quality ? minQuality(quality, detectQuality()) : detectQuality() })
    rt.hooks = { items: () => get().items, log: t => get().log(t), phenomenon: (k, t) => get().phenomenon(k, t) }
    if (mode === 'exam' && examId) {
      const kit = examKit(examId, seed); examTruth = kit.truth; const tr = (kit.truth ?? {}) as Record<string, number>; const lensF = tr.f ?? tr.lensF
      const bench = examId.startsWith('P') ? ['P5', 'P6', 'P7', 'P8'].includes(examId) : false
      let x = -1.05, row = 0
      if (bench) get().spawn('optical-bench', { pos: [0, BENCH_Y, -0.12] })
      for (const k of kit.items) { if (k.catalogId === 'optical-bench') continue; const c = entryOf(k.catalogId); const pos: V3 | undefined = c.role === 'optic' && bench ? [-0.35 + row * 0.2, BENCH_Y + 0.09, -0.12] : undefined; if (pos) row++; else { x += c.role === 'burette' ? 0 : 0.17; if (x > 1.2) { x = -1.0 } }
        const params = { ...(k.params ?? {}) }; if (k.catalogId === 'tuning-fork' && typeof tr.f === 'number') params.f = tr.f; if (c.optic && typeof lensF === 'number') params.f = c.optic.endsWith('mirror') && typeof tr.R === 'number' ? tr.R / 2 * (tr.R > 1 ? 0.01 : 1) : lensF; get().spawn(k.catalogId, { pos, params }) }
    }
  },
  spawn(catalogId, opts) {
    const c = entryOf(catalogId); const uid = `i${++uidN}`
    const params: BenchItem['params'] = { ...(opts?.params ?? {}) }
    let pos = opts?.pos ?? freeSpot(get().items, c.r)
    if (c.role === 'burette') pos = opts?.pos ?? [-0.55, BENCH_Y, -0.2]
    if (catalogId.startsWith('shelf:')) { const s = rt.chem.shelf().find(x => x.id === catalogId.slice(6)); params.reagentId = catalogId.slice(6); params.label = s?.label ?? catalogId.slice(6); params.fillmL = s?.kind === 'solid' || catalogId.startsWith('shelf:unknown:salt') ? 15 : s?.kind === 'indicator' ? 25 : 150; params.kind = s?.kind === 'unknown' && !catalogId.startsWith('shelf:unknown:salt') ? 'solution' : (s?.kind ?? 'solution') }
    const base: BenchItem = { uid, catalogId: catalogId.startsWith('shelf:') ? ((params.kind === 'indicator') ? 'dropper-bottle' : (params.kind === 'solid' || params.kind === 'unknown') ? 'solid-jar' : 'reagent-bottle') : catalogId, pos: [...pos] as Vec3, rotY: 0, params }
    if (c.role === 'rack') base.rotY = 0
    const patch = rt.register(base); const item = { ...base, ...patch }
    set(s => ({ items: [...s.items, item] })); get().log(`Placed ${c.name.toLowerCase()} on the bench`); rt.circuitDirty = true; return uid
  },
  remove(uid) {
    rt.unregister(uid); for (let i = rtWires.length - 1; i >= 0; i--) if (rtWires[i].a.uid === uid || rtWires[i].b.uid === uid) rtWires.splice(i, 1)
    set(s => ({ items: s.items.filter(i => i.uid !== uid), wires: s.wires.filter(w => w.a.uid !== uid && w.b.uid !== uid), selected: s.selected === uid ? undefined : s.selected }))
  },
  reset() { const s = get(); s.boot(s.mode, s.seed, s.examId, s.quality) },
  setQuality: quality => set({ quality }),
  commit(uid, pos, rotY) { set(s => ({ items: s.items.map(i => (i.uid === uid ? { ...i, pos: [...pos] as Vec3, rotY } : i)) })) },
  addWire(a, b) {
    if (a.uid === b.uid && a.i === b.i) return
    const dup = get().wires.some(w => (w.a.uid === a.uid && w.a.i === a.i && w.b.uid === b.uid && w.b.i === b.i) || (w.b.uid === a.uid && w.b.i === a.i && w.a.uid === b.uid && w.a.i === b.i)); if (dup) return
    const w: Wire = { uid: `w${++wireN}`, a, b, color: COLS[wireN % COLS.length] }; rtWires.push({ uid: w.uid, a, b }); set(s => ({ wires: [...s.wires, w] })); rt.circuitDirty = true
    get().log('Connected a wire between two terminals')
  },
  removeWire(uid) { const k = rtWires.findIndex(w => w.uid === uid); if (k >= 0) rtWires.splice(k, 1); set(s => ({ wires: s.wires.filter(w => w.uid !== uid) })); rt.circuitDirty = true; get().log('Removed a wire') },
  log(text) { set(s => ({ journal: [...s.journal.slice(-400), { t: t0(), text }] })) },
  phenomenon(key, text) { set(s => (s.phenomena.some(p => p.key === key) ? s : { phenomena: [...s.phenomena, { key, t: t0(), text }] })) },
  setSelected: uid => set({ selected: uid }),
}))
export function getExamContext(): { examId: string; seed: number; truth: unknown; log: unknown } | null {
  const s = useBench.getState(); if (s.mode !== 'exam' || !s.examId) return null
  return { examId: s.examId, seed: s.seed, truth: examTruth, log: s.journal.map((j, i) => ({ i, kind: 'journal', data: { t: j.t, text: j.text } })) }
}
export { tick, chemEngineIsReal }
