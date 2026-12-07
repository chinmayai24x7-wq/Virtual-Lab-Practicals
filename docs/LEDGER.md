# Ledger — plan: docs/plans/2026-12-07-virtual-lab-plan.md
Executing inline. Ruling: no worktree/sdd scripts (fresh standalone repo) — simpler — none.
Task 0: complete. Task 1: complete (tests 15 pass). Ruling: clock helpers live in src/core/clock.ts (not ui) — pure, shared — none.
Task 2: complete. Task 3: complete (13 salts × path+grade tests). Ruling: absence mark requires earlier group tests logged before the correct group's first test — matches scheme intent.
Task 8-12 (pure physics): complete, 190 tests pass. Ruling: physics experiments share one data-driven PhysExperiment interface and generic bench UI (setting knob -> instrument reading -> student types table) instead of 13 bespoke scenes — scope/time; per-family 3D visuals added in scene layer. Ruling: P13 uses magnitude of water-lens focal length; P4 notebook formula f=1/(4√(μ·slope)) verified correct (electromagnet doubles frequency).
Tasks 4-13 built (shell, hands, scene, titration, salt, 13 physics rigs, record book, PWA). Screenshots verified at 1280x720; portrait chips layout fixed. 210 tests, build green.
