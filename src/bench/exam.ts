// Exam hook: seeded unknowns, a believable starting kit and the v1 truth, for examId C1/C2/C3/P1..P13.
// The wall shelf (and the shell's drawer) still offers every reagent; only the unknown and the main apparatus start on the bench.
import { makeTitration } from '../chem/titration/model'
import { SALTS } from '../data/salts'
import { makeRng } from '../core/rng'
import { physicsById } from '../physics/registry'
import { rt } from './runtime'
import { shelfFind } from './adapters'

export interface ExamKit { items: { catalogId: string; params?: Record<string, string | number> }[]; truth: unknown }
const bottle = (re: RegExp, mL = 150, catalogId = 'reagent-bottle') => { const s = shelfFind(rt.chem, re); return s ? [{ catalogId, params: { reagentId: s.id, label: s.label, fillmL: mL } }] : [] }
const PHYS_KIT: Record<string, string[]> = {
  P1: ['vernier', 'screw-gauge'], P2: ['metre-bridge', 'resistance-box', 'galvanometer', 'cell', 'key'],
  P3: ['battery-eliminator', 'voltmeter', 'milliammeter', 'diode-board', 'rheostat', 'key'], P4: ['battery-eliminator', 'voltmeter', 'milliammeter', 'diode-board', 'rheostat', 'key'],
  P5: ['optical-bench', 'lens-convex', 'candle', 'screen'], P6: ['optical-bench', 'mirror-concave', 'candle', 'screen'], P7: ['optical-bench', 'lens-convex', 'candle', 'screen'],
  P8: ['optical-bench', 'pin-object', 'pin-image', 'lens-convex'], P9: ['sonometer', 'tuning-fork'], P10: ['glass-slab', 'pin-object', 'pin-image', 'white-tile'], P11: ['prism', 'pin-object', 'pin-image', 'white-tile'],
  P12: ['battery-eliminator', 'resistance-box', 'galvanometer', 'key', 'voltmeter'], P13: ['potentiometer', 'cell', 'galvanometer', 'resistance-box', 'key'],
}
export function examKit(examId: string, seed: number): ExamKit {
  rt.chem.setUnknown(seed)
  if (examId === 'C1' || examId === 'C2') {
    const kind = examId === 'C1' ? 'FAS' : 'OXALIC'
    const kmno4 = rt.chem.shelf().find(s => s.id === 'unknown:KMnO4')
    return { truth: makeTitration(kind, seed), items: [
      { catalogId: 'burette-50' },
      ...(kmno4 ? [{ catalogId: 'reagent-bottle', params: { reagentId: kmno4.id, label: kmno4.label, fillmL: 200 } }] : []),
      ...bottle(kind === 'FAS' ? /Mohr/i : /Oxalic/i, 200), ...bottle(/^Dilute sulphuric/i, 150),
      { catalogId: 'conical-flask-250' }, { catalogId: 'pipette-25' }, { catalogId: 'beaker-250' }, { catalogId: 'funnel' }, { catalogId: 'white-tile' },
      ...(kind === 'OXALIC' ? [{ catalogId: 'tripod-gauze' }, { catalogId: 'bunsen' }, { catalogId: 'thermometer' }] : []),
    ] }
  }
  if (examId === 'C3') {
    const salt = makeRng(seed).pick(SALTS); const unk = rt.chem.shelf().find(s => s.id.startsWith('unknown:salt'))
    return { truth: salt, items: [
      ...(unk ? [{ catalogId: 'solid-jar', params: { reagentId: unk.id, label: unk.label, fillmL: 15 } }] : []),
      ...bottle(/^Distilled/i, 300), { catalogId: 'test-tube-rack' }, { catalogId: 'test-tube' }, { catalogId: 'test-tube' }, { catalogId: 'test-tube' }, { catalogId: 'boiling-tube' },
      { catalogId: 'bunsen' }, { catalogId: 'test-tube-holder' }, { catalogId: 'glass-rod' }, { catalogId: 'platinum-wire' }, { catalogId: 'litmus-red' }, { catalogId: 'litmus-blue' }, { catalogId: 'watch-glass' },
    ] }
  }
  const pe = physicsById(examId)
  return { truth: pe ? pe.simulate(seed) : null, items: (PHYS_KIT[examId] ?? []).map(catalogId => ({ catalogId })) }
}
