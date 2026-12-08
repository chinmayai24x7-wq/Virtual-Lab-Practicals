# Physics engine report

Implemented in `src/sim/physics/` as pure TypeScript modules, with public exports from `index.ts`.

- Circuits: resistive DC modified nodal analysis with gmin, ideal voltage sources approximated by a tiny series resistance, and Newton linearization with bounded voltage steps for Shockley diode and zener branches.
- Parts cover cells, eliminators, resistors, resistance boxes, rheostats, keys, meters, diodes, zeners, metre wire with jockey tap/contact resistance, bulbs, AC sources, and electromagnets. Meter overrange, reverse current, open topology, and large short current are flagged.
- Optics: 2D bench ray propagation through spherical lens surfaces, spherical/plane mirrors, plane slabs and water layers. Refraction uses vector Snell law; dispersion uses the supplied Cauchy coefficient at the bench wavelength. Ray bundles estimate image position, magnification, screen blur, and pin parallax.
- Waves/instruments: fixed-end string fundamental, driven oscillator amplitude, doubled electromagnet force frequency, vernier, screw gauge, travelling microscope with zero error/backlash, needle settling, quantization, noise, and digital displays.
- Unknown values use a reproducible seeded PRNG and practical-scale ranges.
- Equations include Kirchhoff node-current balance, (I=I_s(e^{V/V_T}-1)), Snell's law, spherical reflection, (f=(2L)^{-1}\sqrt{T/\mu}), and a driven-oscillator response curve.

Tests: 12 Vitest cases passed with `npx vitest run tests/sim/physics --pool=threads`; `npx tsc --noEmit` passed. Vitest's default fork pool could not spawn in this environment (`spawn EPERM`), so the equivalent thread pool was used.

Known limits: AC is represented by a scalar supply value, not a transient/phasor network; electromagnet force frequency is a helper only. Bulb temperature is an input, not a coupled thermal state. Prism deviation uses Snell relations for two ideal faces and the requested incidence angle; it does not intersect rays with a finite triangular solid. Optics omit diffraction, polarization, coatings, and wave interference. Meter dynamics are a closed-form settling envelope, not a stateful mechanical simulation. Gmin can introduce tiny currents in nominally open paths. No claim is made that these models replace measured apparatus calibration.

## Fix
- Rays were assigned tiny slopes instead of sampling the lens pupil from the object point, corrupting image intersections and blur.
- Lens crossing used signed surface normals in a way that undercounted thin-lens power; `focalLength` was never read.
- The paraxial lens kick now uses the lensmaker equation, or the explicit focal length when provided.
- Image magnification and screen image height now derive from object/image coordinates; blur remains the ray spread at the screen.
- Bench optics exports now adapt calls to the physics engine.
