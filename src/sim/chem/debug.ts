/**
 * Grading / test access to the engine's internal state. Exposes identities (pH, solids, totals), so it must
 * never be used to drive what the student sees during work. Not exported from index.ts on purpose.
 */
import type { ChemWorld } from './types'
import { INTERNAL, type ChemInternal } from './world'

export function inspect(world: ChemWorld): ChemInternal {
  const w = world as ChemWorld & { [INTERNAL]?: ChemInternal }
  const i = w[INTERNAL]; if (!i) throw new Error('not an engine world')
  return i
}
