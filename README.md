# Virtual Lab

3D virtual practical lab for Karnataka II PUC (KSEAB) students. Two gloved hands work at the bench; chemicals/consumables are in the left drawer, apparatus/instruments in the right drawer. Marks follow the official practical schemes.

## Experiments
- **Chemistry (exam Q-I, Q-II):** C1 titration KMnO₄ vs 0.1 M FAS, C3 salt analysis (13 salts), C2 KMnO₄ vs oxalic acid (heating).
- **Physics (P1–P13):** resistivity, convex-lens u–v, galvanometer figure of merit, AC frequency (sonometer), concave mirror, diode forward bias, glass RI (travelling microscope), resistance per unit length, water RI (mirror), galvanometer → voltmeter, prism minimum deviation, convex mirror, water RI (lens + plane mirror).

Modes: **Practice** (hints) and **Exam** (2-hour timer, no hints). Every attempt randomises the unknown (salt, molarity, instrument values) and is seeded, so a refresh keeps the same attempt. Readings are never printed: read them off the burette scale, ruler, dials, vernier and protractor.

## Run
```
npm install
npm run dev        # http://localhost:5173
npm test           # 200+ unit tests (graders, engines, physics, hands IK)
npm run build      # production + PWA (offline)
```
Deep links: `/#/C1`, `/#/C3`, `/#/P7/exam`, `/#/P2/practice/42` (last number = seed).

## Layout
`src/chem` and `src/physics` are pure TypeScript (no 3D) and fully tested. `src/scene` renders the room, hands and models. `src/labs` wires each experiment. `docs/` has the spec and plan.

## Source of truth
KSEAB practical schemes and lab manuals were used as the source. The source PDFs are not included in this repository (third-party material). Physics observation notebook was used for the experiment list only; all readings are generated from the physics.
