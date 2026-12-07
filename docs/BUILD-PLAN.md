# Virtual Lab — Build Plan (DRAFT, awaiting approval)

Date: 2026-12-07. Nothing is built yet. Goal: II PUC (Karnataka, KSEAB) students practise Chemistry and Physics practical exams on a phone or PC.

## 1. What I read (sources)
| File | Used for |
|---|---|
| Chemistry_Practical_Exam_Scheme_2025-26.pdf (3 pp) | Exam format, 13 suggested salts, mark scheme |
| Chemistry_Lab_Text_Edition.pdf (8 pp) | Titration procedures (Exp 14, 15), full salt-analysis flow, salt-to-ion index |
| Physics_Practical_Exam_Scheme_2025-26.pdf (1 p) | 20-mark breakdown only (no experiment list) |
| Physics_Lab_Observation_Visual.pdf (21 pp) | 14 notebook entries: principle, formula, diagram labels, sample data |
Tables were checked on rendered pages, not only extracted text. Original scans (`Chemistry lab.pdf`, `Scan 2026-12-07 19-22.pdf`) are NOT on this PC, so apparatus drawings are taken from the labels in the text editions. Computer Science scheme is out of scope.

## 2. Findings that shape the build
- **Chemistry exam = 2 questions.** Q-I salt analysis (10): one anion + one cation. Q-II titration (10): molarity of KMnO4 against 0.1 M FAS. Oxalic acid titration is in the syllabus but not the exam, so it ships second.
- **Salt set = 13** (union of scheme list and index): NH4Br, NH4Cl, Al2(SO4)3, MnSO4, ZnSO4, ZnCO3, BaCl2, Ba(NO3)2, Sr(NO3)2, SrCl2, CaCO3, MgSO4, MgCO3. ZnSO4 is only in the scheme; SrCl2 only in the index. Each salt = {anion, cation}; all observations are generated from the ions.
- **Salt analysis flow (verified on rendered pages):** preliminary (state, colour, solubility) → anion group I (dil H2SO4: CO3), II (conc H2SO4: Cl, Br; Cu turnings: NO3), III (BaCl2: SO4) → confirmatory (lime water, AgNO3, brown ring) → cation: zero group (NaOH, NH4+; Nessler) → original solution (water / dil HCl) → group I HCl, II HCl+H2S, III NH4Cl+NH4OH (Al), IV +H2S (Zn white, Mn flesh), V +(NH4)2CO3 (Ba/Sr/Ca), VI (Mg) → confirmatory (NaOH, K2CrO4, (NH4)2SO4, (NH4)2C2O4, flame, Na2HPO4).
- **Marks:** Salt: preliminary 1; acid radical group 1 + radical 1 + confirmatory 2; basic radical same 4; "procedure showing absence of previous groups" 1. Titration: performing 3, table 1, accuracy 3/2/1/0 for error ≤0.3 / 0.4 / 0.5 / ≥0.6 cm³, formula 1, substitution 1, answer with unit 1. Attendance 5 and record 5 are not simulated.
- **Physics:** 20 marks = principle 2, formula 2, diagram 2, table 2, set-up 3, readings 4, calculation/graph 3, result 2. **8 of 20 are written work**, so the app needs a record-book mode, not only a 3D bench.
- **Physics experiment list is a student notebook, not an official list.** Numbering is broken (two "Exp 6", no Exp 9), several entries are blank, the diode entry mixes forward and reverse bias, two conflicting water-RI methods, and some slips (R = 1/0.775 recorded as 1.2 Ω; "l" labelled cm but values in m). Treated as PROVISIONAL.

## 3. Calls I made (change any)
1. **Web app, offline-capable PWA.** Vite + TypeScript + Three.js (React Three Fiber for UI glue). Runs on phone, tablet, PC with no install. Low-poly procedural models (no downloaded assets), touch-first controls.
2. **Exam-first.** Chemistry MVP is the exact exam: KMnO4 vs FAS, then salt analysis.
3. **Data-driven.** Salts, experiments, mark schemes are JSON. Physics readings are computed from the physics equations plus noise, never copied from the notebook.
4. **Randomised each attempt:** unknown KMnO4 molarity and given salt. Grader compares against hidden truth.
5. **Two modes per experiment:** Practice (hints, step guide) and Exam (2-hour timer, no hints, marked with the official scheme).
6. **Log of actions** (order of tests, readings, burette technique) feeds grading, e.g. the "absence of previous groups" mark.

## 4. Screen layout
```
┌──────────────────────────────────────────────────────────────┐
│ ◀ CHEMICALS │            3D LAB BENCH             │ APPARATUS ▶│
│ (collapsible│                                      │(collapsible│
│  left)      │   [left hand]   🧪 burette 🧪   [right hand]     │
│  KMnO4      │        ╲   conical flask on tile  ╱  │ burette    │
│  FAS        │                                      │ pipette    │
│  H2SO4 …    │  ┌ step guide / timer ┐ ┌ Record ┐   │ flask, tile│
└──────────────────────────────────────────────────────────────┘
Physics: left menu = consumables (pins, water, glass slab, ink mark, chalk, load masses); right menu = instruments (meters, rheostat, key, lens, mirror, sonometer…)
```
Hands: two arms enter from the screen edges; drag an item from a menu onto the bench and the matching hand carries it. Taps trigger actions (pour, pipette, swirl, turn stopcock). Hand motion is scripted per action, not free physics.

## 5. Record-book mode
Fill-in sheets matching the schemes: principle, formula + terms, labelled diagram, table, calculation, result with unit. Auto-marked against the scheme.

## 6. Phases (each ends with a test)
| # | Deliverable | Exit test |
|---|---|---|
| 0 | Vite scaffold, bench scene, hands, two collapsible menus, PWA shell | Runs on phone; menus collapse; item drag works |
| 1 | KMnO4 vs FAS end to end: burette fill, air gap, meniscus reading, pipette, endpoint pink, table, calculation, 10-mark grader | Titre within 0.3 cm³ of hidden value scores 3; unit tests on grader |
| 2 | Salt analysis engine + all 13 salts, test tubes, reagents, observations, group-by-group flow, log, 10-mark grader | Every salt yields the correct anion/cation via the manual's path only; each salt unit-tested |
| 3 | Oxalic acid titration (heating 50–60 °C), practice-mode hints | Heat step gates endpoint |
| 4 | Physics core: record book + simulators for Ohm's-law set (resistivity, resistance/length), then lenses/mirrors (convex lens u-v, concave mirror, convex mirror) | Computed f within tolerance; graph plotting works |
| 5 | Remaining physics: galvanometer (figure of merit, to voltmeter), sonometer, diode, glass/water RI, prism | Each has a grader |
| 6 | Polish: progress tracking, exam timer, offline, performance on a low-end phone | Lighthouse PWA pass; ≥30 fps on a mid phone |

## 7. Open questions for you
1. **Official KSEAB physics experiment list?** Needed before phase 4 (not before phases 0–3). Until then I use the notebook list as provisional.
2. Chemistry organic, rate, enthalpy, chromatography, preparation experiments (scheme items 8–22): out of scope for v1. OK?
3. Project folder: `AI-Workspace/Passion-Projects/Software-Development/Virtual-Lab/`. This path is outside Git coverage. OK, or do you want it version-tracked?

## 8. Not doing
Real chemistry simulation (observations are table-driven), free-form physics engine, multiplayer, accounts or a backend, attendance/record-submission marks.
