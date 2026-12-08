/** Public types of the chemistry engine (docs/v2/CONTRACTS.md "Chemistry engine API"). */
import type { RGBA, Seconds } from '../types'

export type ReagentId = string            // e.g. 'reagent:AgNO3(aq,0.1M)', 'solid:CuSO4·5H2O', 'unknown:salt-A' (exam)
export type Amount = { mL: number } | { g: number } | { drops: number }
export type VesselKind = 'test-tube' | 'beaker' | 'conical-flask' | 'burette' | 'boiling-tube' | 'watch-glass' | 'evaporating-dish' | 'china-dish'
export interface Vessel { id: string; kind: VesselKind; capacity_mL: number }
export type Probe = 'glass-rod-HCl' | 'glass-rod-NH3' | 'lime-water' | 'litmus-red' | 'litmus-blue' | 'pH-paper' | 'lead-acetate-paper' | 'moist-starch-iodide'
/** How a liquid is added. 'pour' (default) mixes; 'along-side' runs a dense liquid down the wall so it layers underneath. */
export type AddMode = 'pour' | 'along-side'

export interface Observation {
  volume_mL: number; temperatureC: number
  /** color: Beer-Lambert transmittance per channel (white light through the liquid); a = 1 - mean transmittance. clarity 0 opaque .. 1 clear */
  solution: { color: RGBA; clarity: number }
  /** amount = mg of solid in the vessel (precipitate, or undissolved / dry solid) */
  precipitate?: { color: RGBA; amount: number; texture: 'curdy' | 'gelatinous' | 'crystalline' | 'fine' | 'flocculent' }
  /** bubbleRate = mL of gas per second leaving as bubbles (effervescence, not steam); odour is a sensory word only */
  gas?: { bubbleRate: number; color: RGBA; odour?: string; fumes?: boolean }
  surfaceRing?: { color: RGBA }
  boiling: boolean
}
export interface FlameObservation { color: RGBA; intensity: number; persists_s: number }
export interface ProbeResult { color?: RGBA; fumes?: boolean; milky?: boolean }
export interface ShelfItem { id: ReagentId; label: string; kind: 'solution' | 'solid' | 'indicator' | 'unknown'; hazard?: string[] }

export interface ChemWorld {
  createVessel(kind: VesselKind): Vessel
  add(vesselId: string, reagent: ReagentId, amount: Amount, mode?: AddMode): void
  transfer(fromId: string, toId: string, amount: Amount, mode?: AddMode): void      // pour / pipette / dropper (takes suspended solid too)
  setHeat(vesselId: string, watts: number): void                                       // power delivered to the vessel, 0 = off (a Bunsen gives ~40-60 W to a test tube)
  insert(vesselId: string, probe: Probe): ProbeResult
  step(dt: Seconds): void
  observe(vesselId: string): Observation
  flameTest(reagentOrVessel: string): FlameObservation
  shelf(): ShelfItem[]
  snapshot(): unknown
  restore(s: unknown): void
  setUnknown(seed: number, pool?: string[]): void
  // ---- additions (logged in CONTRACTS.md change log) ----
  /** Filter: clear filtrate goes to `toId`; precipitate stays behind in `fromId`. */
  filter(fromId: string, toId: string): void
  /** Shake / swirl: mixes layers and brings the liquid into contact with air. */
  shake(vesselId: string): void
  /** Scratch the inner wall with a glass rod: gives nucleation sites to a supersaturated solution. */
  scratch(vesselId: string): void
  /** Throw away the contents and rinse. */
  empty(vesselId: string): void
  vessels(): Vessel[]
  /** Post-lab debrief ONLY: plain-language account of what formed and why (species, equations). Never show during work. */
  explain(vesselId: string): string[]
}
