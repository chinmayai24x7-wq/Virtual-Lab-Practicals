# Virtual Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline-capable 3D virtual lab where II PUC students do the KSEAB chemistry (titration, salt analysis) and 13 physics practicals with two on-screen hands, then get marked with the official schemes.

**Architecture:** Pure-TypeScript domain modules (`chem/`, `physics/`, `core/`) hold all chemistry, physics, state machines and graders and are fully unit-tested. A React + react-three-fiber layer (`scene/`, `ui/`) only renders state, plays scripted hand animations and forwards user actions as events. Every experiment implements one `Experiment` interface so the UI is generic.

**Tech Stack:** Vite, TypeScript (strict), React 18, three, @react-three/fiber, @react-three/drei, zustand, vitest, vite-plugin-pwa, @fontsource/instrument-sans, @fontsource/ibm-plex-mono.

**Spec:** `docs/specs/2026-12-07-virtual-lab-design.md` (sources in `docs/source/`)

## Global Constraints
- Project root: `D:\Claude master folder\Resume worth projects\Virtual-Lab`. It is outside Git coverage of the brain; run `git init` inside it (own repo), commit locally only, no remote.
- Chemistry scope: only C1 KMnO4 vs 0.1 M FAS (a1=5,a2=1), C2 KMnO4 vs 0.1 M oxalic acid (a1=5,a2=2, heat 50–60 °C), C3 salt analysis. No other chemistry experiments.
- Salts (13): NH4Br, NH4Cl, Al2(SO4)3, MnSO4, ZnSO4, ZnCO3, BaCl2, Ba(NO3)2, Sr(NO3)2, SrCl2, CaCO3, MgSO4, MgCO3.
- Physics scope: P1–P13 exactly as in design §2. Diode = forward bias only.
- Titration pipette 10 mL, 0.1 M standard, 1 M H2SO4; self-indicator, end point colourless → light permanent pink.
- Rubrics: Q-I 10 = prelim(any two) 1 + acid radical (group 1, radical 1, confirmatory 2) + basic radical (1,1,2) + absence-of-previous-groups 1. Q-II 10 = performing 3, table 1, accuracy (≤0.3→3, ≤0.4→2, ≤0.5→1, ≥0.6→0 cm³), formula 1, substitution 1, answer with unit 1. Physics 20 = 2,2,2,2,3,4,3,2.
- Readings never copied from the notebook; generated from physics + noise with seeded RNG (`makeRng(seed)`).
- Fonts: Instrument Sans (UI), IBM Plex Mono (numbers only), bundled offline. Palette tokens: oak `#B8905F`, plaster `#E3E8E2`, ink `#1F2A4D`, glove `#3F8FD2`, indicator `#E0568C`.
- Layout: left drawer = chemicals (chemistry) / consumables (physics); right drawer = apparatus (chemistry) / instruments (physics); drawers collapsible. Two hands enter from left and right screen edges.
- Copy: sentence case, plain verbs, action names stay consistent between button, log and toast. `prefers-reduced-motion` respected; keyboard focus visible.
- Node ≥ 20. Mobile: DPR cap 1.5, no postprocessing, ≥30 fps target.

## Review Focus
1. Student enters a reading with the wrong unit/format ("12,3", "12.3 mL", empty) → grader gives a reason, never NaN/crash (Tasks 2, 8).
2. Student tests in the wrong order or repeats a test → salt log still grades, "absence of previous groups" mark withheld with reason (Task 3).
3. Student titrates past the end point (deep pink) → titre error large, accuracy mark 0, no crash (Task 2).
4. Attempt reload/refresh mid-exam → timer and seed restored from localStorage, same salt/molarity (Tasks 1, 4).
5. Tiny/portrait screen or WebGL unavailable → drawers become bottom sheets; a readable fallback message shows (Tasks 4, 5).

---

### Task 0: Scaffold and tooling
**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `tests/smoke.test.ts`, `.gitignore`, `README.md`.
**Interfaces:** Produces npm scripts `dev`, `build`, `test` (vitest run), `typecheck` (tsc --noEmit).
- [ ] **Step 1:** `git init`; create Vite React-TS project files by hand (no interactive scaffolder); install deps listed in Tech Stack.
- [ ] **Step 2: Failing test** `tests/smoke.test.ts`: `expect(1+1).toBe(2)` plus import of `src/core/rng` (not yet existing) → FAIL. Run `npm test` → fails on missing module.
- [ ] **Step 3:** Config strict TS, vitest `environment: 'node'`, vite-plugin-pwa with manifest name "Virtual Lab", theme `#1F2A4D`.
- [ ] **Step 4:** After Task 1 adds rng, `npm test`, `npm run typecheck`, `npm run build` all pass.
- [ ] **Step 5:** Commit "chore: scaffold".

### Task 1: Core utilities and store
**Files:** Create `src/core/rng.ts`, `eventLog.ts`, `scheme.ts`, `units.ts`, `store.ts`; tests `tests/core/*.test.ts`.
**Interfaces:** Produces
- `makeRng(seed:number): Rng` with `next():number` in [0,1), `range(a,b)`, `normal(mean,sd)`, `pick<T>(a:T[]):T`; same seed → same sequence.
- `class EventLog { push(kind:string,data?:Record<string,unknown>):void; all():readonly LogEvent[]; has(kind:string,pred?:(e:LogEvent)=>boolean):boolean; firstIndex(kind:string):number /* -1 if none */ }`; `type LogEvent={i:number;kind:string;data?:Record<string,unknown>}`.
- `type RowResult={id:string;label:string;max:number;earned:number;reason:string}`; `type MarkSheet={rows:RowResult[];total:number;max:number}`; `makeSheet(rows:RowResult[]):MarkSheet`; `row(id,label,max,earned,reason):RowResult` clamps earned to [0,max].
- `parseNumber(s:string):number|null` accepts "12.3", "12,3" (comma decimal), trims, strips trailing unit `mL|cm|cm3|ohm|Ω|V|A|m|N|Hz|M`; returns null if not a finite number.
- `useLab` zustand store: `{ attemptSeed:number; mode:'practice'|'exam'; experimentId:string|null; startedAt:number|null; startAttempt(id,mode,seed?):void; restore():void }`, persisted to `localStorage` key `vlab.attempt`.
- [ ] Tests (write first): `rng same seed equal`, `rng normal mean≈ within 0.05 over 5000`, `makeSheet totals`, `row clamps`, `parseNumber('12,3')===12.3`, `parseNumber('12.3 mL')===12.3`, `parseNumber('')===null`, `parseNumber('abc')===null`, `store restore returns same seed after startAttempt` (mock localStorage).
- [ ] Implement, run `npm test` PASS, commit.

### Task 2: Titration model and grader (pure)
**Files:** Create `src/chem/titration/model.ts`, `grader.ts`, `steps.ts`; test `tests/chem/titration.test.ts`.
**Interfaces:** Produces
- `type TitrationKind='FAS'|'OXALIC'`; `const STD={FAS:{a1:5,a2:1},OXALIC:{a1:5,a2:2}}`.
- `makeTitration(kind:TitrationKind, seed:number): TitrationTruth` → `{kind,M2:0.1,V2:10,molarityTrue:number /*0.018–0.022*/,trueTitreMl:number}`; `trueTitreMl = a2*M2*V2/(a1*molarityTrue)`.
- `titreFromBurette(truth, addedMl:number): {pink:'none'|'faint'|'permanent'|'deep'}` (faint at ≥ true−0.05, permanent for true ≤ added < true+0.3, deep above).
- `accuracyMarks(errorMl:number):0|1|2|3` (≤0.3→3, ≤0.4→2, ≤0.5→1, else 0, tolerance 1e-9).
- `molarityFromTitre(kind, v1Ml:number): number` = a2·0.1·10/(a1·v1).
- `type TitrationRecord={readings:{initial:string;final:string}[]; concordant:string; formula:string; substitution:string; molarity:string; unit:string}`.
- `gradeTitration(rec:TitrationRecord, truth:TitrationTruth, log:EventLog): MarkSheet` rows: `performing`(3: rinse burette, rinse pipette, air-gap removed, acid added to flask — 0.75 each rounded to nearest integer after sum; heating for OXALIC required), `table`(1: ≥2 readings parsed), `accuracy`(3 via concordant), `formula`(1: contains "a1M1V1" and "a2M2V2" case-insensitive or `M1=` form), `substitution`(1: contains numbers 10 and 0.1 and the concordant value), `answer`(1: molarity within 5 % of value implied by concordant AND unit includes "M" or "mol").
- [ ] Tests: `trueTitre FAS M=0.02 → 10 mL`; `accuracyMarks(0.3)=3,0.35=2,0.4=2,0.45=1,0.5=1,0.6=0`; `overshoot gives deep`; `grade perfect record full 10`; `bad number string gives reason not NaN` (Review Focus 1); `titrating past end point gives accuracy 0` (Focus 3); `OXALIC without heat loses performing mark`.
- [ ] Implement, PASS, commit.

### Task 3: Salt analysis engine and grader (pure)
**Files:** Create `src/data/salts.ts` (13 salts with `src` page citations), `src/chem/salt/tests.ts`, `engine.ts`, `flow.ts`, `grader.ts`; test `tests/chem/salt.test.ts`.
**Interfaces:** Produces
- `type AnionId='CO3'|'Cl'|'Br'|'NO3'|'SO4'`; `type CationId='NH4'|'Al'|'Zn'|'Mn'|'Ba'|'Sr'|'Ca'|'Mg'`; `type Salt={id:string;formula:string;name:string;anion:AnionId;cation:CationId;state:string;colour:string;soluble:boolean;src:string}`; `SALTS: Salt[]` (13).
- `type TestId` string union covering every test in the manual (see design §2 / Chem Lab pp.4–6): `prelim.state|colour|solubility`, `anion.dilH2SO4`, `anion.concH2SO4`, `anion.cu`, `anion.bacl2`, `anion.limewater`, `anion.agno3`, `anion.brownring`, `cation.naoh.boil`, `cation.nessler`, `cation.os.water|dilHCl`, `cation.g1.hcl`, `cation.g2.h2s`, `cation.g3.nh4oh`, `cation.g4.h2s`, `cation.g5.carbonate`, `cation.naoh.drops`, `cation.naoh.excess`, `cation.nh4cl.reppt`, `cation.chromate`, `cation.nh4so4`, `cation.oxalate`, `cation.flame`, `cation.g6.phosphate`.
- `runTest(salt:Salt, id:TestId): {text:string; cue:{colour?:string;gas?:string;ppt?:string;flame?:string}; positive:boolean}` — observations exactly as the manual's tables (e.g. Cl⁻ with conc H2SO4 → "colourless gas gives white fumes with NH4OH rod").
- `inferGroups(log:EventLog): {anionGroupsRuledOut:number[]; cationGroupsRuledOut:number[]}`.
- `type SaltRecord={prelim:string[];anion:string;cation:string;anionConfirm:string;cationConfirm:string;anionGroup:string;cationGroup:string}`.
- `gradeSalt(rec:SaltRecord, salt:Salt, log:EventLog): MarkSheet` rows per Global Constraints; `absence` mark requires every earlier group's test logged negative before the correct group's test (anion groups I→II→III, cation 0→I→…).
- [ ] Tests: for all 13 salts `identify(salt)` using the manual path returns the salt's anion & cation (parametrised); `NH4Cl dilH2SO4 negative then concH2SO4 white fumes`; `Mn flame/NaOH white turns brown`; `wrong order log withholds absence mark with reason` (Focus 2); `repeating a test is allowed`; `unknown record string gives 0 with reason`.
- [ ] Implement, PASS, commit.

### Task 4: UI shell, drawers, timer, home
**Files:** Create `src/ui/theme.css`, `Drawer.tsx`, `TopBar.tsx`, `Timer.tsx`, `Home.tsx`, `MarksPanel.tsx`, `ActionChips.tsx`; edit `src/App.tsx`; test `tests/ui/timer.test.ts` (pure helpers).
**Interfaces:** Produces `<Drawer side="left"|"right" title items onPick/>` (collapsible, 28 px tab when closed, bottom sheet under 700 px width); `formatClock(ms:number):string`; `remainingMs(startedAt:number,now:number,limitMs=7_200_000):number`; `<Home/>` lists experiments from `registry` and mode select. Consumes `useLab`.
- [ ] Tests: `remainingMs` and `formatClock(7200000)==='02:00:00'`, `formatClock` clamps negative to 00:00:00; timer survives restore (Focus 4).
- [ ] Implement per design §3 look; verify visually in browser (dev server) at 1280×720 and 390×844; commit.

### Task 5: 3D scene, items, hands
**Files:** Create `src/scene/Room.tsx`, `Bench.tsx`, `CameraRig.tsx`, `Hands.tsx`, `handsRig.ts` (pure 2-bone IK + easing, tested), `items/*.tsx` (Burette, Pipette, ConicalFlask, TestTube, Bottle, BunsenBurner, GlazedTile, Stand, Beaker…), `src/scene/registry.ts`; test `tests/scene/handsRig.test.ts`.
**Interfaces:** Produces `solveArm(shoulder:V3,target:V3,upper:number,fore:number):{elbow:V3;wrist:V3}`; `<Hands left={HandCommand|null} right={HandCommand|null}/>` where `HandCommand={target:[number,number,number];grab?:string;t:number}`; `<Bench slots items/>`; WebGL-unavailable fallback component (Focus 5).
- [ ] Tests: `solveArm` keeps bone lengths within 1e-6 and clamps unreachable targets; easing monotone.
- [ ] Build, check in browser that room, bench, two gloved hands visible entering from both edges; commit.

### Task 6: Titration playable (C1, C2)
**Files:** Create `src/experiments/titration/Titration.tsx`, `steps.ts` wiring, `src/ui/RecordBook/{RecordBook.tsx,TableTab.tsx,CalcTab.tsx}`; register in `registry`.
**Interfaces:** Consumes Tasks 1–5. Produces `Experiment` registry entries `C1`, `C2`.
- [ ] Test (pure): step machine from `steps.ts` — completing rinse→fill→remove air→read→pipette→add acid→titrate emits events graded by `gradeTitration` to ≥9/10 for a scripted run (integration test with the real log).
- [ ] Wire: burette stopcock chips ("Open stopcock", "Add 1 drop"), "Read meniscus" opens numeric input, pipette fill, swirl, heating for C2; Practice hints and Exam timer; "Check marks" shows MarksPanel.
- [ ] Manual run-through in browser; commit.

### Task 7: Salt analysis playable (C3)
**Files:** Create `src/experiments/salt/SaltAnalysis.tsx`, `ReagentShelf.ts`; record tabs for salt.
- [ ] Test (pure): scripted full run for each of 13 salts through the UI action layer (`performAction`) ends with grader ≥9/10.
- [ ] Wire: test tubes, reagent bottles from left drawer, Bunsen for flame test, observation text + colour cue appended to the Log; student writes inference in record.
- [ ] Manual check; commit.

### Task 8: Physics framework
**Files:** Create `src/physics/types.ts`, `graph/plot.ts`, `graph/fit.ts`, `recordTemplate.ts`, `grade.ts`, `src/ui/RecordBook/GraphTab.tsx`; tests `tests/physics/framework.test.ts`.
**Interfaces:** Produces `interface Experiment { id:string; title:string; aim:string; principle:string; formulas:{expr:string;terms:string}[]; diagramParts:string[]; items:{left:ItemDef[];right:ItemDef[]}; simulate(seed:number):Truth; steps:Step[]; grade(rec:PhysRecord,truth:Truth,log:EventLog):MarkSheet }`; `gradePhysicsRows(inputs:{principle:boolean;formula:boolean;diagramParts:number;table:boolean;setup:number;readings:number;calc:number;result:number}):MarkSheet` with maxima 2,2,2,2,3,4,3,2; `linearFit(xs,ys):{slope:number;intercept:number;r2:number}`; `slopeTriangle(points):{AB:number;BC:number;slope:number}`.
- [ ] Tests: `gradePhysicsRows maxima sum 20`; `linearFit exact line`; empty table → 0 with reason (Focus 1); `diagram labelling ≥2 parts earns 2`.
- [ ] Implement, PASS, commit.

### Task 9: P1 resistivity and P8 resistance per unit length
**Files:** `src/physics/experiments/P1.ts`, `P8.ts`, scene `OhmCircuit.tsx`; tests `tests/physics/P1_P8.test.ts`.
- [ ] Tests: `P1 simulate` gives ρ near true within noise; `grade full-marks record scores ≥18`; R=V/I average; ρ=πr²R/l. P8: slope of I–V ≈ 1/R, resistance per unit length = R/l; the 1/m inversion is graded correct (not the notebook's slip).
- [ ] Implement physics + circuit-building interaction (wires from drawer to rheostat/key/ammeter/voltmeter terminals; closing key with incorrect polarity shows reversed needle); commit.

### Task 10: P5 concave mirror, P2 convex lens, P12 convex mirror
- [ ] Tests: f=uv/(u+v) within noise; P2 u–v graph and `f=(OA+OB)/4`; P12 `f=R/2` where R from lens-mirror auto-collimation method; optical bench model with pins and parallax-free check.
- [ ] Implement on a shared `OpticalBench.tsx`; commit.

### Task 11: P9, P13 (water RI), P7 (glass RI), P11 (prism)
- [ ] Tests: P9 `n=R/R′` within 3 %; P13 `fw=ff′/(f−f′)`, `n=1+R/fw`; P7 vernier LC 0.001 cm, `n=(R3−R1)/(R3−R2)`; P11 minimum of simulated i–d curve equals Dm within 0.5°.
- [ ] Implement `TravellingMicroscope.tsx` (vernier reading), prism table; commit.

### Task 12: P3, P10, P4, P6
- [ ] Tests: P3 `k=E/((R+Rg)θ)` with half-deflection Rg=S; P10 `Ig=Nk`, `R=V/Ig−Rg`, verification within 5 %; P4 `l²–T` slope and `f=1/(4√(μ·slope))` ≈ 50 Hz within 3 %; P6 cut-in voltage from forward I–V curve (Shockley) within 0.05 V.
- [ ] Implement `Sonometer.tsx`, `Galvanometer.tsx`, diode circuit; commit.

### Task 13: Polish, PWA, verification
- [ ] Persist progress; home screen shows best marks per experiment; `prefers-reduced-motion`; focus rings; copy review.
- [ ] `npm run typecheck && npm test && npm run build` all green; `npm run preview` offline test (service worker serves after network off); Lighthouse PWA check; manual run of C1, C3, one physics experiment on 390×844 viewport; write README with how to run and the experiment list.
- [ ] Final commit and whole-branch review.

---
## Self-review notes
Spec coverage: §2 catalogue → Tasks 2,3,9–12; §3 look → Tasks 4,5,13; §4 interaction → Tasks 5–7; §5 architecture → Tasks 1–3,8; §6 marks → Tasks 2,3,8; §7 phases → Task ordering; §8 risks → Tasks 5,13.
