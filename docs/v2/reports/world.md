# world report (3D bench, apparatus, interaction)

**Built** (all under `src/scene/lab/**`, `src/bench/**`, `src/labs/Workbench.tsx`; v1 files untouched)
- `Workbench` + `useBench` + `CATALOG` + `getExamContext()` exactly per contract, plus `phenomena`, `examRecord`, journal. No app chrome is drawn.
- Room: procedural, offline. Black epoxy bench with a sink hole, tiled wall, window with daylight, 3-tier reagent shelf (every shelf bottle is clickable and spawns), steel sink, fume cupboard. `RoomEnvironment` via PMREM, ACES tone mapping, sRGB.
- Apparatus (real sizes, `LatheGeometry`): test/boiling tube, rack, beakers, conical flask, burette on stand (graduations placed by true volume, meniscus, parallax from real 3D), pipette with mark, dropper/reagent/solid bottles with honest labels, cylinder, funnel, rod, watch glass, dish, tripod, Bunsen (gas knob, air collar), holder, Pt wire, thermometer, tile, wash bottle, papers. Electrical: cell, eliminator, resistance box (plugs), rheostat (slider), key, 4 meter types with dial faces and damped needles, metre bridge and potentiometer (jockey), diode board, bulb, sagging tube wires. Optics: bench with scale, lenses, mirrors, prism, slab, pins, screen, candle, travelling microscope. Instruments: vernier and screw gauge (scales drawn from the true opening), sonometer (bridges, hanger, rider).
- Everything shown comes from engine output: `observe()` (colour, clarity, precipitate, bubbles, steam, fumes, ring), `flameTest()`, `meterDisplay()`, `solveCircuit()`. Liquid level stays horizontal when tilted (world clipping plane; tilted-volume solver). Pour rate = weir flow over the lip.
- Quality tier is picked before the first frame (`detectQuality`: deviceMemory, cores, renderer string, touch) and only ever downgraded (fps < 40 for 3 s). `?q=low|medium|high` forces; `?fps` shows fps, draw calls, tris.

**Controls**: click or drag an item to pick up, click again to put down. Wheel or Q/E tilts (pour; T toggles; long-press on touch). Space or right click = use (dropper drop, shake solid, pipette draw/release, dip paper/rod/wire, fork). Shift while pouring = run liquid down the wall. R rotates, Delete removes the selected item, L lights the burner. Drag knobs, collar, stopcock, slider, jockey, thimble, bridges. Click plugs, key, eliminator dial, hanger. Drag from a terminal to another to wire (right click or Esc cancels). Drag empty space orbits, right drag or two fingers pan, pinch zoom. Drop over the sink rinses.

**Tiers**: low = DPR 1, no transmission, blob shadows, no point light, shelf 24 bottles. Medium = DPR 1.5, contact shadows, env reflections, flame glow and light. High = transmission glass, soft shadow map. Measured scene size: 45k tris and about 225 draw calls (chem demo, low and medium).

**Checks**: `npx tsc --noEmit` clean. `npx vitest run` 271 tests pass (46 mine in `tests/scene`: lathe volumes, tilted level, pour rate, wires, thin-lens, quality heuristic, pouring, burette drip, heating, circuit and needle, rack/tripod snapping, exam hook, sonometer). Browser smoke (`src/bench/tools/smoke.mjs`): pick, carry, drop, stopcock click all work. Shots in `docs/v2/shots/world-*.png` (1280x720 and 390x844, low and medium).

**fps (honest)**: this machine has no GPU path for Chrome; only SwiftShader (CPU) runs, giving 1 to 4 fps, so the 30 fps target on the i3 could NOT be measured. Scene cost is small (45k tris, about 225 calls) but unverified on real hardware. Requested high tier auto-downgraded to low within seconds on SwiftShader (the guard works; shot `world-chem-high-640.png` shows the result).

**Known limits**
- phys `imageAt`/`screenImage`/`parallax` gave focal lengths that disagree with the lens equation (R=0.1 m biconvex gave f of about 0.22 m; f=0.15 gave v=2.97 m). The bench screen therefore uses exact thin-lens maths in `src/bench/optics.ts`; phys optics is not used for the image. Please review phys `traceRays/imageAt`.
- Chem: no filtering, delivery-tube/lime-water gas test or `explain()` UI yet (engine supports them). Precipitate settling is a visual layer over the engine's suspended model.
- Vernier, screw gauge and sonometer models are simple; scales are readable only when zoomed. Metre bridge/potentiometer are modelled as two wire segments joined at the jockey.
- Parallax of the image pin uses the camera's lateral offset (simple model). No sound. No save/restore of bench state yet (the engine has `snapshot`).
- Exam kits: C1/C2/C3/P1..P13 spawn a plausible starting shelf; lens/mirror `f` and fork frequency come from the v1 truth.

**New deps**: none.
