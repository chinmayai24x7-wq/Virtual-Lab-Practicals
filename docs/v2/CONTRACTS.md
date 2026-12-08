# Virtual Lab v2: architecture contracts

Owner of this file: the orchestrator. Agents may ADD to their own section and must log any interface change in "Change log" at the bottom. Never break an interface another agent already uses without logging it.

## Goal
A freestyle, physically and chemically real lab. The student can combine any reagents and apparatus on the shelf, wire any circuit, place any optics, and the result comes from simulation, not from scripted per-experiment outcomes. The UI shows ZERO clues: no hints, no labels that reveal identities of unknowns, no "correct!" toasts during work. Only what a real student would see, hear, smell (as a sensory description) and measure. Exam mode reuses the same engines with seeded unknowns and keeps the KSEAB marking (v1 graders in `src/chem`, `src/physics`).

## Ownership (one agent per area; do not edit other areas)
| Area | Path | Owner |
|---|---|---|
| Chemistry engine (pure TS, no React/three) | `src/sim/chem/**`, `tests/sim/chem/**` | agent `chem` (Claude Code, Opus) |
| Physics engines (pure TS) | `src/sim/physics/**`, `tests/sim/physics/**` | agent `phys` (Codex) |
| 3D world, apparatus models, interaction, bench state | `src/scene/**`, `src/labs/**`, `src/bench/**`, `public/assets/**` | agent `world` (Claude Code, Sonnet) |
| App shell, design system, HUD, notebook, progress, onboarding | `src/ui/**`, `src/App.tsx`, `src/main.tsx`, `index.html`, `src/progress/**`, `src/styles/**` | agent `shell` |
| Shared tiny types | `src/sim/types.ts` | orchestrator (below) |
| v1 graders and data | `src/chem/**`, `src/physics/**`, `src/core/**`, `src/data/**` | read-only until the integration phase |
| package.json / vite config | ask the orchestrator in your final reply; add deps only if needed and list them |

## Shared types (`src/sim/types.ts`)
```ts
export type RGBA = { r: number; g: number; b: number; a: number }   // 0..1 linear-ish sRGB
export type Vec3 = [number, number, number]
export type Seconds = number
```

## Chemistry engine API (`src/sim/chem/index.ts`)
Real model: species database with molar mass, charge, colour (absorbance -> Beer-Lambert -> RGB), acid/base constants, complex formation constants, solubility products, Henry constants, standard potentials and simple kinetics (Arrhenius) for slow redox (e.g. permanganate-oxalate, autocatalysed by Mn2+). Fast equilibria are solved each step (mass balance + charge balance + mass action, Newton in log-concentrations); precipitates appear/dissolve by Ksp; gases leave by Henry's law and bubble rate; heat via heat capacity and reaction enthalpy.
```ts
export type ReagentId = string            // e.g. 'reagent:AgNO3(aq,0.1M)', 'solid:CuSO4·5H2O', 'unknown:salt' (exam)
export type Amount = { mL: number } | { g: number } | { drops: number }
export interface Vessel { id: string; kind: 'test-tube'|'beaker'|'conical-flask'|'burette'|'boiling-tube'|'watch-glass'|'evaporating-dish'|'china-dish'; capacity_mL: number }
export interface ChemWorld {
  createVessel(kind: Vessel['kind']): Vessel
  add(vesselId: string, reagent: ReagentId, amount: Amount): void
  transfer(fromId: string, toId: string, amount: Amount): void      // pour / pipette / dropper
  setHeat(vesselId: string, watts: number): void                     // burner under vessel, 0 = off
  insert(vesselId: string, probe: 'glass-rod-HCl'|'glass-rod-NH3'|'lime-water'|'litmus-red'|'litmus-blue'|'pH-paper'|'lead-acetate-paper'|'moist-starch-iodide', ): ProbeResult
  step(dt: Seconds): void                                            // advance kinetics, heat, gas loss
  observe(vesselId: string): Observation                              // ONLY sensory data, never identities
  flameTest(reagentOrVessel: string): FlameObservation               // platinum wire / paste in flame
  shelf(): ShelfItem[]                                               // what the student may use, with honest bottle labels
  snapshot(): unknown; restore(s: unknown): void                     // save/resume
  setUnknown(seed: number, pool?: string[]): void                    // exam: pick hidden salt / molarity
}
export interface Observation {
  volume_mL: number; temperatureC: number
  solution: { color: RGBA; clarity: number }                         // clarity 0 opaque .. 1 clear
  precipitate?: { color: RGBA; amount: number; texture: 'curdy'|'gelatinous'|'crystalline'|'fine'|'flocculent' }
  gas?: { bubbleRate: number; color: RGBA; odour?: string; fumes?: boolean }   // odour is a sensory word ('pungent','rotten-egg','vinegar-like') never a formula
  surfaceRing?: { color: RGBA }                                       // e.g. brown ring at an interface
  boiling: boolean
}
export interface FlameObservation { color: RGBA; intensity: number; persists_s: number }
export interface ProbeResult { color?: RGBA; fumes?: boolean; milky?: boolean }
export interface ShelfItem { id: ReagentId; label: string; kind: 'solution'|'solid'|'indicator'|'unknown'; hazard?: string[] }
export function createChemWorld(seed?: number): ChemWorld
```
Scope minimum: everything needed for KSEAB salt analysis (all anions/cations in `src/data/salts.ts` plus common lab reagents), both titrations (KMnO4/FAS, KMnO4/oxalic acid with heat), acid-base titration with indicators, and free mixing of any two shelf reagents giving physically correct results (or "no visible change").

Additions by `chem` (additive; all of the above is implemented as written):
```ts
add(vesselId, reagent, amount, mode?: 'pour'|'along-side')     // 'along-side' layers a dense liquid underneath (brown ring)
transfer(fromId, toId, amount, mode?)
filter(fromId, toId): void       // filtrate to toId, precipitate stays in fromId
shake(vesselId): void            // mixes layers, air contact
scratch(vesselId): void          // nucleation sites (e.g. struvite)
empty(vesselId): void
vessels(): Vessel[]
explain(vesselId): string[]      // POST-LAB DEBRIEF ONLY: species, solids, equations, gases (names allowed here, never during work)
export const NOT_MODELLED: string[]   // honest limits list for the app
```
Notes: `setHeat` watts = power absorbed by the vessel (Bunsen ~40-60 W for a test tube). `Observation.precipitate.amount` = mg of solid; `gas.bubbleRate` = mL/s; `solution.color.a` = 1 - mean transmittance. Probes: litmus/pH paper are dipped in the liquid (held in the vapour if the vessel has no liquid); lead acetate / starch-iodide paper and glass rods are held at the mouth. Unknowns: `setUnknown(seed, pool?)` creates `unknown:salt-A` (label "Salt A") and `unknown:KMnO4` (molarity 0.018-0.022 M); `pool` takes v1 salt ids or `solid:` ids. Grading/tests may read internal state through `src/sim/chem/debug.ts` (`inspect(world)`), which is deliberately NOT exported from `index.ts`.

## Physics engine API (`src/sim/physics/index.ts`)
```ts
// circuits: Modified Nodal Analysis, Newton-Raphson for non-linear parts
export type Terminal = { part: string; pin: string }
export interface Part { id: string; type: 'cell'|'battery-eliminator'|'resistor'|'resistance-box'|'rheostat'|'key'|'ammeter'|'milliammeter'|'voltmeter'|'galvanometer'|'diode'|'zener'|'wire-on-scale'|'jockey'|'potentiometer'|'bulb'|'ac-source'|'electromagnet'; params: Record<string, number> }
export interface Circuit { parts: Part[]; wires: [Terminal, Terminal][] }
export interface CircuitSolution { ok: boolean; reason?: 'open'|'short'|'reversed-meter'|'overrange'; current(partId: string): number; voltage(partId: string): number; heat_W(partId: string): number }
export function solveCircuit(c: Circuit): CircuitSolution
export function meterDisplay(part: Part, trueValue: number, t: Seconds, rng?: () => number): { needleDeg?: number; digits?: string }   // includes resolution, zero error, needle inertia
// optics: exact ray tracing in the bench plane (spherical surfaces, Snell, reflection, Cauchy dispersion)
export interface OpticElement { id: string; type: 'convex-lens'|'concave-lens'|'concave-mirror'|'convex-mirror'|'plane-mirror'|'prism'|'glass-slab'|'water-layer'|'screen'|'object-pin'|'needle'|'candle'; x: number; y?: number; rotDeg?: number; params: Record<string, number> }
export interface Bench { elements: OpticElement[]; wavelength_nm?: number }
export function traceRays(b: Bench, fromId: string, count: number): { points: [number, number][] }[]
export function imageAt(b: Bench, objectId: string): { x: number; y: number; magnification: number; real: boolean; erect: boolean } | null
export function screenImage(b: Bench, objectId: string, screenId: string): { blurRadius_mm: number; size_mm: number; brightness: number }
export function parallax(b: Bench, objectId: string, pinX: number, eyeShift_mm: number): number   // apparent separation; 0 = no parallax
// waves and instruments
export function stringFundamental(L_m: number, T_N: number, mu_kg_per_m: number): number
export function resonanceAmplitude(fDrive: number, fNatural: number, Q: number): number
export function vernierReading(true_mm: number, lc_mm: number, zeroError_mm: number): { msr: number; vsd: number }
export function screwGaugeReading(true_mm: number, pitch_mm: number, divisions: number, zeroError_div: number): { psr: number; hsr: number }
```

## World / bench API (`src/bench/store.ts`, zustand) used by `shell`
```ts
export interface BenchItem { uid: string; catalogId: string; pos: Vec3; rotY: number; vesselId?: string; partId?: string; opticId?: string }
export interface BenchState {
  mode: 'free-chem'|'free-phys'|'exam'; examId?: string; seed: number
  items: BenchItem[]; selected?: string
  spawn(catalogId: string): string; remove(uid: string): void; reset(): void
  quality: 'low'|'medium'|'high'; setQuality(q: BenchState['quality']): void
  journal: { t: number; text: string }[]                     // neutral log of what the student DID (not what it means)
  phenomena: { key: string; t: number; text: string }[]      // world pushes each sensory phenomenon the first time it happens in this bench,
                                                             // stable key e.g. 'ppt:curdy:white', 'flame:crimson', 'gas:brown', 'meter:needle-reversed';
                                                             // text is sensory only ("A curdy white solid settles"). shell builds the Discoveries journal from it.
  examRecord?: unknown                                       // shell owns the record book UI; world exposes the exam's v1 truth/log via getExamContext()
}
export function getExamContext(): { examId: string; seed: number; truth: unknown; log: unknown } | null
export const CATALOG: { id: string; name: string; group: 'glassware'|'heating'|'reagents'|'electrical'|'optical'|'measuring'|'misc' }[]
// React entry the shell mounts full-screen:
export function Workbench(props: { mode: BenchState['mode']; examId?: string; seed: number; quality: BenchState['quality'] }): JSX.Element
```

## Change log
- 2026-12-08 orchestrator: first version.
- 2026-12-08 orchestrator: added `phenomena`, `examRecord`, `getExamContext()` to the bench API (needed by shell for Discoveries and the exam debrief).
- 2026-12-08 phys: replaced physics stubs with modular circuit, optics, waves, meter, instrument, and seeded-unknown models; added physics tests and model-limit report.
- 2026-12-08 world: `BenchItem` gains optional `params` (reagentId, label, fillmL, f); `BenchState` gains `wires`, `commit/addWire/removeWire/log/phenomenon/setSelected/boot` (internal helpers, additive). `CATALOG` entries carry extra fields (role, r, shape...). `Workbench` never raises `quality` above the device heuristic (`detectQuality()`, override with `?q=`). Reagents spawn as `shelf:<ShelfItem.id>` (e.g. `shelf:reagent:AgNO3(aq,0.1M)`); the wall shelf bottles are clickable and spawn the same way. Dev harness: `/src/bench/dev.html?demo=chem|burner|elec|optics|instr|metre&q=low&fps`.
- 2026-12-08 shell: mounted the v2 app shell, hash routes, progress/discovery storage, and report paths.
- 2026-12-08 chem: implemented the chemistry engine; additive API: `add/transfer` optional `mode`, `filter`, `shake`, `scratch`, `empty`, `vessels`, `explain` (debrief only), `NOT_MODELLED`; `debug.ts` inspect for grading. See chem section notes for units.
