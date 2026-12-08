# Enhancements (branch saif/enhanced-lab)

Design agreed 8 Dec 2026: keep the original look switchable, fix marking, realistic 3D for all 16
experiments (built in code, offline), guided mode with viva questions, laptop first but phone too.
Push and pull request only when Saif says; never straight to main.

## Progress
- [x] 1 Original / Enhanced switch (src/scene/{classic,enhanced}, src/scene/look.ts)
- [x] 2 Marking fixes, exam submit and lock, bench survives reload (tests/fixes.test.ts)
- [x] 3 Enhanced apparatus for all 16 (src/scene/enhanced/{parts,rigs,salt,optics}), 60 fps on the Intel Mac
- [x] 4 Guided mode: src/guide/{coach,viva}.ts (pure) + src/ui/Coach.tsx, practice mode only
- [ ] 5 Check all 16 at laptop and phone sizes, both looks; build; then ask Saif about the PR

## Checking visually
Dev server: launch.json "virtual-lab-gfx" (port 5234). The app's browser pane throttles to 2 fps when
hidden, so use the headless Chrome scripts in the session scratchpad (shoot.cjs, sheet.cjs).
