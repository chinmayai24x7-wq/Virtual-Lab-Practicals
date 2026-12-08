// Shared mutable interaction state (not React state: changes every frame).
import { entryOf, TERMINALS } from './catalog'
import { rt, BENCH_Y, type V3 } from './runtime'
import type { BenchItem } from './store'
import { SHAPES } from './vessels'

export const RAIL_TOP = 0.09
export const ui = {
  hover: undefined as string | undefined, hoverTerminal: undefined as { uid: string; i: number } | undefined,
  held: undefined as undefined | { uid: string; started: number; moved: number; grabOffset: [number, number] },
  draft: undefined as undefined | { from: { uid: string; i: number }; to: V3 },
  use: false, tiltKey: 0, ptrWorld: [0, BENCH_Y, 0] as V3, cameraEye: [0, 1.5, 1.2] as V3,
}
const RACK_SLOTS: [number, number][] = (() => { const o: [number, number][] = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) o.push([-0.0625 + c * 0.025, (r - 0.5) * 0.04]); return o })()
/** Where does an item rest if dropped at (x,z)? Returns snapped position. */
export function restPosition(items: BenchItem[], uid: string, x: number, z: number): V3 {
  const me = items.find(i => i.uid === uid); if (!me) return [x, BENCH_Y, z]
  const c = entryOf(me.catalogId); let y = BENCH_Y
  const xyz = (i: BenchItem) => rt.xf.get(i.uid)!.pos
  if (c.role === 'optic' || c.role === 'microscope') {
    const bench = items.find(i => i.catalogId === 'optical-bench'); if (bench && c.role === 'optic') { const b = xyz(bench); if (Math.abs(z - b[2]) < 0.1 && Math.abs(x - b[0]) < 0.52) return [Math.max(b[0] - 0.49, Math.min(b[0] + 0.49, x)), BENCH_Y + RAIL_TOP, b[2]] }
    return [x, BENCH_Y, z]
  }
  if (c.shape && (c.role === 'vessel')) {
    const tube = c.shape === 'test-tube' || c.shape === 'boiling-tube'
    for (const o of items) {
      if (o.uid === uid) continue; const oc = entryOf(o.catalogId); const p = xyz(o)
      if (oc.role === 'rack' && tube) { let best: [number, number] | null = null, bd = 0.022; for (const [sx, sz] of RACK_SLOTS) { const d = Math.hypot(x - (p[0] + sx), z - (p[2] + sz)); if (d < bd) { bd = d; best = [p[0] + sx, p[2] + sz] } } if (best) return [best[0], BENCH_Y + 0.016, best[1]] }
      if (oc.role === 'tripod' && !tube && Math.hypot(x - p[0], z - p[2]) < 0.05) return [p[0], BENCH_Y + 0.2, p[2]]
      if (oc.role === 'tile' && Math.abs(x - p[0]) < 0.075 && Math.abs(z - p[2]) < 0.075) y = BENCH_Y + 0.012
      if (oc.role === 'burner' && !tube && Math.hypot(x - p[0], z - p[2]) < 0.03) y = BENCH_Y // never rest on a burner: nudge aside
    }
  }
  return [x, y, z]
}
export function terminalWorld(it: BenchItem, i: number): V3 | null {
  const xf = rt.xf.get(it.uid); const def = (TERMINALS[it.catalogId] ?? TERMINALS[entryOf(it.catalogId).part ?? ''])?.[i]; if (!xf || !def) return null
  const s = Math.sin(xf.rotY), c = Math.cos(xf.rotY); const [lx, ly, lz] = def.at
  return [xf.pos[0] + lx * c + lz * s, xf.pos[1] + ly + 0.012, xf.pos[2] - lx * s + lz * c]
}
export const lipOffsetOut = (catalogId: string, tilt: number) => { const sh = SHAPES[entryOf(catalogId).shape ?? '']; return sh ? sh.mouthR * Math.cos(tilt) + sh.height * Math.sin(tilt) : 0 }
