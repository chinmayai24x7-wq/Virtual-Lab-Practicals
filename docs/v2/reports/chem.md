# chem report (Virtual Lab v2 chemistry engine)

## Built (`src/sim/chem/`, pure TS)
- `species.ts`: 40 components, ~170 aqueous species (acids, hydrolysis, ammine/halide/sulfate/carbonate/oxalate/acetate/phosphate/thiocyanate/nitrosyl complexes), 72 solids with Ksp, colour, texture and nucleation barrier, 13 Henry-law gases (with odour/colour), flame emission for Na/K/Li/Ca/Sr/Ba/Cu, Hammett acidity and boiling point of conc. H2SO4, H2SO4 dilution enthalpy, universal-indicator chart.
- `solver.ts`: mass balance (proton condition) + saturation, Newton in ln-concentration with PCF pre-conditioning, fixed-scale line search, active-set solids with metastable zone (siCrit; scratching lowers it), Davies activities, van't Hoff T-dependence.
- `kinetics.ts`: 17 rate laws (MnO4- with Fe2+/oxalate (autocatalytic, Arrhenius)/I-/Cl-/Br-; Fe2+ + NO3- (brown ring); HBr + conc H2SO4; Cu + conc/dil HNO3 and hot conc H2SO4; Mn(OH)2 and Fe(OH)2 air oxidation; Cu/Ag displacement; halogen/Fe3+ + I-). Clamped to the limiting reagent, so fast reactions are stable.
- `world.ts`: vessels with liquid layers (layering + interface zone for the brown ring), dry solids, heat balance (heat capacity, losses, boiling, heats of neutralisation/dilution/solution), gas loss (two-film surface transfer, bubbling when supersaturated, steam stripping), Beer-Lambert colour, turbidity, gas colour/odour/fumes, 8 probes, flame test, filter/shake/scratch/empty, snapshot/restore, seeded unknowns, `explain()` for the debrief.
- `reagents.ts`: 36 shelf solutions/indicators + Cu turnings, solid NH4Cl and the 13 salts; parameterised ids (`reagent:X(aq,cM)`, `solid:X`). `index.ts` exports the contract API and `NOT_MODELLED`. `debug.ts` (not in index) gives graders/tests internal state.

## Data sources
Smith & Martell / NIST SRD 46 (stability constants), Baes & Mesmer 1976 (hydrolysis, fresh hydroxides), CRC Handbook 97th ed. (pKa, Ksp, heats of solution), Lange's Handbook (sulfide Ksp with pKa2 13.9), Sander 2015 + Brimblecombe & Clegg 1989 (Henry), Jorgenson & Hartter 1963 (H0), NBS/Wagman 1982 (H2SO4 dilution), Wanat et al. 2002 (Fe-NO spectrum), Kustin et al. 1966, Morgan 1967, Vogel (colours, textures, reagent strengths), NIST ASD (flame lines). Estimated values are marked "est." in code (Nessler solid constant, some redox rate constants, 3-band absorptivity split, nucleation barriers).

## Tests (`tests/sim/chem`, vitest): 101 tests, all green; `npx tsc --noEmit` clean
- solver (pH: 0.1 M HCl 1.11, AcOH 2.88, buffer 4.65, NH3 11.12; AgCl/AgBr in NH3; Al/Zn amphoteric; Mg(OH)2 not; charge balance; no NaN).
- salts: all 13 salts x 25 v1 tests = 325 results agree with `runTest` (mapping to engine actions in `procedures.ts`), plus cue checks (colours, textures, odour, flame colours).
- titration: KMnO4 vs FAS end point within 0.1 mL at 3 molarities; oxalic acid slow cold / fast at 55 C, hot end point within 0.15 mL; HCl/NaOH with phenolphthalein; methyl orange.
- non-aqueous: solid + conc H2SO4, Cu + conc HNO3/H2SO4, Ag displacement, 7 flame colours, brown ring (layered vs poured), Nessler, heats, boiling, all gas probes.
- property: 200 random 2- and 3-reagent mixtures (with random heating): finite observations, charge conserved to 1e-8, non-redox elements conserved, solver failure rate < 1%; 29 known reactive pairs visible, 6 inert pairs "no visible change".
- performance on this i3-6100: 25-species tube with solids 0.35 ms cold / 0.22 ms warm solve; 6 active tubes stepped at 30 fps = 0.23 ms per frame.

## Decisions and known limits
- Group tests for v1 agreement follow the systematic separation (filter each group's precipitate; group V confirmations on the acetic-acid solution of the group V carbonates). Run on a raw O.S. instead, the engine shows the real interferences (e.g. Zn2+ + oxalate gives a white ppt), which v1's table hides.
- v1 "Cu test" read as "copper makes new brown gas": the student heats until the acid alone stops fuming, then adds Cu (bromine fumes otherwise persist, which is real).
- O.S. of carbonates: minimum dil. HCl, boil to expel CO2, cool (else CaCO3 reprecipitates with NH4OH, also real).
- Lab salts use hydrate heats of solution. Lead acetate is acidified with a little acetic acid (as Vogel advises) so it stays clear.
- Limits: see `NOT_MODELLED` (Davies only, instant dissolution, no dry-solid thermal decomposition, no colloidal S, no settling, fixed nucleation thresholds, gas phase not stored, layers stay until shaken/heated).
- No new dependencies. No commits.
