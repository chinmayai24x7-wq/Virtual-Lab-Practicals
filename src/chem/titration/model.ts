import { makeRng } from '../../core/rng'
import type { TitrationRecord } from './grader'

export type TitrationKind = 'FAS' | 'OXALIC'
export const STD = { FAS: { a1: 5, a2: 1 }, OXALIC: { a1: 5, a2: 2 } } as const
export type TitrationTruth = { kind: TitrationKind; M2: number; V2: number; molarityTrue: number; trueTitreMl: number }

export function makeTitration(kind: TitrationKind, seed: number): TitrationTruth {
  const molarityTrue = Math.round(makeRng(seed).range(0.018, 0.022) * 1e5) / 1e5
  const { a1, a2 } = STD[kind]
  return { kind, M2: 0.1, V2: 10, molarityTrue, trueTitreMl: (a2 * 0.1 * 10) / (a1 * molarityTrue) }
}
export function molarityFromTitre(kind: TitrationKind, v1Ml: number): number {
  const { a1, a2 } = STD[kind]; return (a2 * 0.1 * 10) / (a1 * v1Ml)
}
/** KSEAB accuracy marks from |error| in cm3 */
export function accuracyMarks(errorMl: number): 0 | 1 | 2 | 3 {
  const e = Math.abs(errorMl) - 1e-9
  return e <= 0.3 ? 3 : e <= 0.4 ? 2 : e <= 0.5 ? 1 : 0
}
export type EndState = 'none' | 'faint' | 'permanent' | 'deep'
export function titrationEndState(t: TitrationTruth, addedMl: number): EndState {
  if (addedMl < t.trueTitreMl - 0.05) return 'none'
  if (addedMl < t.trueTitreMl) return 'faint'
  if (addedMl < t.trueTitreMl + 0.3) return 'permanent'
  return 'deep'
}
/** Test helper: a record a perfect student would write. */
export function perfectRecord(t: TitrationTruth): TitrationRecord {
  const v = (Math.round(t.trueTitreMl * 20) / 20).toFixed(2)
  const m = molarityFromTitre(t.kind, Number(v))
  const { a1, a2 } = STD[t.kind]
  return {
    readings: [{ initial: '0.00', final: v }, { initial: '0.00', final: v }, { initial: '0.00', final: v }],
    concordant: v, formula: 'a1M1V1 = a2M2V2, M1 = a2M2V2/(a1V1)',
    substitution: `M1 = (${a2} x 0.1 x 10)/(${a1} x ${v})`, molarity: m.toFixed(4), unit: 'M',
  }
}
