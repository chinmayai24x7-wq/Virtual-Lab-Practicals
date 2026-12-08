/** Chemistry engine public API (see docs/v2/CONTRACTS.md, "Chemistry engine API"). */
export type {
  ReagentId, Amount, Vessel, VesselKind, ChemWorld, Observation, FlameObservation, ProbeResult, ShelfItem, Probe, AddMode,
} from './types'
export { createChemWorld } from './world'

/** What the engine does NOT simulate, for an honest "limits" panel in the app. */
export const NOT_MODELLED: string[] = [
  'Activity coefficients beyond the Davies equation (very concentrated solutions are approximate; concentrated acids use a Hammett acidity correction).',
  'Dissolution rate of solids: soluble salts dissolve instantly once liquid is present; saturation of very soluble salts (e.g. a saturated NH4Cl solution) is not modelled.',
  'Thermal decomposition of dry solids heated on their own (e.g. carbonates, nitrates, ammonium salts subliming).',
  'Colloidal sulphur from H2S with oxidising agents, and most H2S redox chemistry.',
  'Iodide with concentrated H2SO4 (violet iodine vapour), CuI formation from Cu2+ and I-, and Guyard (MnO4- + Mn2+) reactions.',
  'Settling: a precipitate is treated as evenly suspended; there is no sediment layer or centrifuge.',
  'Flame tests use typical emission colours with estimated strengths; impurities (e.g. traces of sodium) are not added.',
  'Gas phase above the liquid is not stored: gas leaves through the mouth of the vessel, and probes read the current emission.',
  'Slow diffusion between layers (a layered liquid stays layered until shaken or heated).',
  'Ion-selective effects of hydrated salts: shelf salts are treated as their anhydrous formulas.',
  'Precise nucleation kinetics: supersaturation tolerance is a fixed per-solid threshold (scratching lowers it).',
]
