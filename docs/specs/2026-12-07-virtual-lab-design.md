# Virtual Lab — Design (v1)

Approved scope (user, 2026-12-07): Chemistry = **titration + salt analysis only**. Physics = **all 13 experiments in the supplied observation PDF**. Student: II PUC KSEAB. Plan basis: `docs/BUILD-PLAN.md`. Sources: `docs/source/`.

## 1. Intent
Let a Class 12 student rehearse the *board practical exam* on a phone or PC: pick apparatus and chemicals, do the experiment with two on-screen hands in a 3D lab, write the record, and get marked with the official scheme. Success = a student can run the exact exam (Chem Q-I + Q-II, or one Physics experiment) in 2 h and see a mark out of 30-style rubric with reasons.
Anti-goals: a toy that looks fun but teaches nothing; marks that disagree with the KSEAB scheme; observations invented without a source.

## 2. Experiment catalogue
**Chemistry (exam mode = Q-I salt + Q-II titration, 20 marks simulated)**
- C1 KMnO4 vs 0.1 M FAS (exam Q-II). a1=5, a2=1.
- C2 KMnO4 vs 0.1 M oxalic acid (heat 50–60 °C). a1=5, a2=2.
- C3 Salt analysis, 13 salts: NH4Br, NH4Cl, Al2(SO4)3, MnSO4, ZnSO4, ZnCO3, BaCl2, Ba(NO3)2, Sr(NO3)2, SrCl2, CaCO3, MgSO4, MgCO3.

**Physics (20 marks each, scheme: principle 2, formula 2, diagram 2, table 2, set-up 3, readings 4, calculation/graph 3, result 2)**
| ID | Experiment | Core relation (from PDF) | Output |
|---|---|---|---|
| P1 | Resistivity of wire | R=V/I, ρ=πr²R/l | ρ |
| P2 | Convex lens f, u–v graph | f=(OA+OB)/4, OA=OB=2f from graph | f |
| P3 | Galvanometer figure of merit (half deflection) | k=E/((R+Rg)θ), Rg=S | Rg, k |
| P4 | AC frequency, sonometer | f=1/(4√(μ·slope)), l²–T graph | f |
| P5 | Concave mirror f | f=uv/(u+v) | f |
| P6 | Diode forward-bias I–V | cut-in voltage from graph | V_cut-in |
| P7 | Glass RI, travelling microscope | n=(R3−R1)/(R3−R2), LC 0.001 cm | n |
| P8 | Resistance per unit length | R=1/slope(I–V), R/l | Ω/m |
| P9 | Water RI, concave mirror | n=R/R′ | n |
| P10 | Galvanometer → voltmeter | Ig=Nk, R=V/Ig−Rg | series R |
| P11 | Prism minimum deviation, i–d graph | Dm at curve minimum | Dm |
| P12 | Convex mirror via convex lens | f=R/2 | f |
| P13 | Water RI, convex lens + plane mirror | fw=ff′/(f−f′), n=1+R/fw | n |

Source caveats (resolved): diode entry A mixes reverse-bias labels → use forward-bias only (entry B, matches title/aim). P9 and P13 are two different methods; both kept, P13 uses the `1+R/fw` form. Notebook arithmetic slips are not copied; every reading is generated from physics + noise with a seeded RNG, so each attempt differs.

## 3. Look and feel
Direction: **bright school lab in daylight**, not neon/dark. Tactile and calm so a student can concentrate for 2 hours.
- Palette: Bench oak `#B8905F`; Wall plaster `#E3E8E2`; Ink navy `#1F2A4D`; Glove blue `#3F8FD2`; Indicator pink `#E0568C` (reserved for titration end-point and marks feedback only); Glass `#F6FAFC` at 35 % opacity.
- Type: **Instrument Sans** (UI, 400/600) + **IBM Plex Mono** only where numbers must align (burette scale, tables, readings). Bundled via @fontsource for offline.
- Panels: paper-white drawers with 1 px ink hairline and a single soft shadow; the two menus slide like bench drawers with a visible pull-tab. Corner radius: 14 px panels, 8 px chips, 999 px only for the stopcock/knob controls.
- Memorable thing (spend boldness once): **the hands**. Blue nitrile-gloved hands with white lab-coat cuffs enter from the screen edges and visibly do each action (pour, pipette, turn stopcock, swirl, hold flame, drop a pin).
- Motion: only action feedback (liquid level moves, hand travels, drawer slides). No decorative entrances. Respects `prefers-reduced-motion` (hands snap).
- Copy: plain verbs, sentence case. Buttons name the action ("Add 2 drops", "Read meniscus", "Check marks").

### Screen (landscape; portrait stacks menus as bottom sheets)
```
┌────────────────────────────────────────────────────────────────────┐
│ Titration · KMnO4 vs FAS     Exam mode  01:47:12   [Record] [Marks] │
├──┬──────────────────────────────────────────────────────────┬──────┤
│◀ │                                                          │ ▶    │
│C │                    3D BENCH (Three.js)                    │ A    │
│H │       burette (clamped)                                   │ P    │
│E │            │                                              │ P    │
│M │   ╭──╮     ▼  (action chips float above target:          │ A    │
│I │  left      ⚗ flask on white tile   "Open stopcock",       │ R    │
│C │  hand      ▲                        "Swirl")       right  │ A    │
│A │ ──╯                                                  ╰── │ T    │
│L │                                                    hand   │ U    │
│S │  step hint (practice only): "Rinse burette with KMnO4"    │ S    │
├──┴──────────────────────────────────────────────────────────┴──────┤
│ Log: 10 mL FAS pipetted · H2SO4 added · titre 1 …                   │
└────────────────────────────────────────────────────────────────────┘
Drawer closed = 28 px tab with icon. Left drawer = chemicals (bottles, labelled).
Right drawer = apparatus (chemistry) / instruments (physics).
Physics left drawer = consumables & loose items (pins, water, glass slab, ink mark, chalk powder, load masses, wires).
```
Record sheet (overlay, tabs by marking row): Principle · Formula & terms · Diagram (pick/label parts) · Table · Calculation · Result.

## 4. Interaction model
1. **Pick**: tap/drag item from a drawer → it appears at the next free bench *slot* (each experiment declares slots and which items belong; wrong items are accepted but logged as errors).
2. **Act**: tap an object on the bench → floating action chips (contextual). Each chip runs a scripted hand animation then updates the experiment state machine and the event log.
3. **Read**: instruments expose readable values (burette meniscus, voltmeter needle, vernier, galvanometer deflection). The student must *type* readings into the table; the app never auto-fills.
4. **Grade**: grader consumes (event log, record sheet, hidden ground truth, scheme) → marks per scheme row with a reason string.
Modes: **Practice** (step hints, can undo, lenient) and **Exam** (timer, no hints, no undo, final marks).

## 5. Architecture
Stack (my call): Vite + TypeScript + React + @react-three/fiber (drei for helpers) + zustand + vitest + vite-plugin-pwa. Procedural low-poly geometry (no external assets). No backend; progress in `localStorage`.
```
src/
  core/        rng.ts (seeded), eventLog.ts, scheme.ts (rubric types), store.ts, units.ts
  data/        salts.json, chem-reagents.json, schemes/*.json (official rubrics)
  chem/
    titration/ model.ts (burette/pipette/endpoint physics), grader.ts, steps.ts
    salt/      engine.ts (test → observation from ions), flow.ts (group order), grader.ts
  physics/
    experiments/P1..P13.ts   each: {meta, items, slots, simulate(params,seed), steps, recordTemplate, grader}
    graph/     plot.ts (axes, points, slope triangle), fit.ts
  scene/       Bench.tsx, Room.tsx, Hands.tsx, items/*.tsx (procedural models), cameraRig.ts
  ui/          Drawer.tsx, ActionChips.tsx, RecordBook/*, Timer.tsx, MarksPanel.tsx, Home.tsx
  app/         router, mode select, persistence
tests/         unit tests per grader/engine/simulate
```
Unit boundary rule: `chem/*` and `physics/*` are pure TypeScript with no Three.js imports — fully unit-tested. `scene/*` only renders state and plays animations.

### Key engines
- **Titration model**: hidden M_true ∈ [0.018, 0.022] M (randomised); titre V1 = a2·M2·V2/(a1·M_true) with burette-reading resolution 0.05 mL, endpoint overshoot proportional to drop size, air-gap error if not removed, meniscus-reading error if eye not level (Practice teaches; Exam penalises through the "performing" mark). Concordant = two readings within 0.1 mL.
- **Salt engine**: salt ⇒ {anion, cation}. `test(reagentSequence, apparatus)` returns observation text + visuals from a table keyed by ion, taken from the lab manual (Chem Lab Text Edition pp. 4–6, verified on rendered pages). Group-order enforced for the "absence of previous groups" mark (anion: I→II→III; cation: 0→I→II→III→IV→V→VI).
- **Physics `simulate`**: ideal law + Gaussian noise + instrument least count rounding; seed per attempt.

## 6. Marking (exact schemes)
- Chem Q-I (10): preliminary any-two 1; acid radical: group 1 + radical 1 + confirmatory 2; basic radical: same 4; procedure showing absence of previous groups 1.
- Chem Q-II (10): performing 3; table 1; accuracy ≤0.3 → 3, ≤0.4 → 2, ≤0.5 → 1, ≥0.6 → 0; formula 1, substitution 1, answer with unit 1.
- Physics (20): rows 2,2,2,2,3,4,3,2 as in section 2. Attendance/record marks are not simulated.
- Output shows each row with earned/max and one-line reason ("Titre off by 0.45 cm³ → 1/3").

## 7. Phases (as in plan) and exit tests
0 shell + scene + hands + drawers; 1 titration C1 (+ C2); 2 salt analysis; 3 physics shared framework + P1,P8,P5,P2; 4 P12,P9,P13,P7,P11; 5 P3,P10,P4,P6; 6 PWA polish and device check. Every phase: unit tests green + `vite build` clean + manual check list.

## 8. Risks and answers
- Phone performance → low-poly, one directional light + baked-look materials, no postprocessing, dpr capped at 1.5.
- Hand IK complexity → fixed arm rigs that lerp the wrist target; elbow by 2-bone analytic IK.
- Scope size (15 experiments) → common `Experiment` interface + shared instrument components; phases ship usable slices.
- Content correctness → every observation/formula cites a source page in the data file (`src` field).

## 9. Non-goals
Free-form physics/chemistry engine, accounts/backend, other chemistry experiments, attendance/record-submission marks, multiplayer.
