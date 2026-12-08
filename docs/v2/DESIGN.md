# Virtual Lab v2 design language (shared by `world` and `shell`)

Decided by the orchestrator after council round 1 (opencode, cursor) and the ui-ux-pro-max + frontend-design skills. Chinmay likes clean, premium, macOS-like, no cheap add-ons.

## Concept: "Instrument grade"
The app should feel like a well-made scientific instrument sitting in a real Indian PU college lab at golden hour: precise, quiet, tactile. The 3D bench is the hero; UI is thin glass that gets out of the way. Spend boldness in ONE place: the realism of the bench (light through glass, colour blooming in solution). Everything else stays calm.

## Tokens
- Ink `#0E1726` (text, primary buttons) · Porcelain `#F4F6F5` (panels on low tier) · Slate `#5B6676` (secondary text) · Hairline `rgba(14,23,38,.10)`
- Accent "copper-sulphate blue" `#2370D3` (focus, selection, primary action) · Signal "permanganate" `#7A1E6B` (exam mode, record book ribbons only) · Success `#2E8B57` · Danger `#C0392B` (only real hazards: fire, broken glass, short circuit)
- Glass panels: `background: rgba(248,250,250,.72); backdrop-filter: blur(18px) saturate(1.4)` on medium/high tier; solid porcelain on low tier and when `prefers-reduced-transparency`.
- Type: Instrument Sans (UI, 13/15/20/28/40 scale, weights 450/600), IBM Plex Mono for every number a student reads (tabular figures). Already bundled via @fontsource; stay offline.
- Radius: 10 (controls), 16 (panels), 999 (pills). Shadows: one soft elevation `0 10px 30px rgba(14,23,38,.14)`.
- Motion: springs, 160-240 ms, ease-out for enter, ease-in for exit; nothing moves on its own except live chemistry/physics. Respect `prefers-reduced-motion`.
- Icons: inline SVG line icons (Lucide style, 1.5 px). No emoji as icons.
- Sound (optional, off by default on first run, one toggle): glass clink, pour, burner hiss, switch click. Tiny files or WebAudio synthesis; offline.

## Zero-clue rule (from Chinmay)
During work: no hints, no "correct/wrong" toasts, no labels naming unknowns or products, no step checklists. Bottles carry the honest label a real lab bottle would carry ("Dil. HCl", "AgNO3 0.1 M", "Salt A"). Explanations appear only AFTER the student submits (debrief), and in a separate, optional "Learn" area.

## Ethical stickiness (psychology, no dark patterns)
- Self-determination: autonomy (freestyle bench), competence (honest instruments, mastery stats), relatedness (shareable record PDF).
- Curiosity + variable reward: a "Discoveries" journal that fills when the student causes a real phenomenon for the first time (e.g. a new precipitate colour, a flame colour, a diode knee). Shows what they observed, never spoils what they have not found. 
- Zeigarnik + exact resume: the bench restores exactly where they left.
- Goal gradient + endowed progress: practice paths show progress toward exam readiness.
- Peak-end: a calm, beautiful debrief at the end of an exam attempt.
- No streak shaming, no fake urgency, no notifications spam, no ads, no tracking.

## Performance budget
Low tier (default on phones and when the GPU is weak or fps < 40 for 3 s): DPR 1, no transmission, no shadows except a baked contact blob, <= 150 k triangles, <= 1 dynamic light. Medium: DPR <= 1.5, contact shadows, env map reflections. High: transmission glass, soft shadows, bloom on flames. Initial JS < 900 KB gzip; lazy-load the 3D bench.
