// Thin adapters to the engines (chemistry: src/sim/chem, physics: src/sim/physics).
import { createChemWorld } from '../sim/chem'
import * as phys from '../sim/physics'
export type { ChemWorld, Observation, FlameObservation, ProbeResult, ShelfItem, Amount, VesselKind } from '../sim/chem'
import type { ChemWorld } from '../sim/chem'

export const chemEngineIsReal = true
export const makeChem = (seed: number): ChemWorld => createChemWorld(seed)
export { phys }
export const WATER_ID = 'reagent:H2O(l)'
/** First shelf item whose id or label matches (labels are honest bottle labels). */
export const shelfFind = (w: ChemWorld, re: RegExp) => w.shelf().find(s => re.test(s.label) || re.test(s.id))
