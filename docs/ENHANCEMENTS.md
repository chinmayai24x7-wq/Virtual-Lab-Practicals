# What this branch changes

## Graphics
- New "Enhanced" look with apparatus for all 16 experiments, built in code so it still works offline.
- The original look is unchanged in spirit and one click away: "Original graphics" on the home screen.
  Switchers live in `src/scene/`, with `classic/` and `enhanced/` side by side.

## Marking and exam mode (both looks)
- Marks are only given for work actually done at the bench (tests run, readings taken, KMnO4 added).
- More units and number formats are accepted; ion charges are read properly.
- Exams now have "Submit exam"; the attempt locks afterwards and when time runs out.
- Reloading no longer resets the bench or the timer.
- Values changed: P12 focal length and radius ranges, P1 voltmeter range, P10 galvanometer range.

## Guided mode (practice only, both looks)
- Replaces the old hint card: next step, why, mistake warnings and viva questions.
- The viva answers in `src/guide/viva.ts` still need checking against the textbook.

## Phones
- Lighter graphics settings switch on for touch or low-memory devices (`LITE` in `src/scene/look.ts`).
- Name tags move apart instead of overlapping (`src/ui/declutter.ts`, both looks).

## Checked
- Type check, 304 tests, production build.
- All 16 experiments follow the guide up to the Record step in desktop Chrome and on a Galaxy A07 (Chrome).
- On the A07, graphics memory is about 300 MB (the original uses about 230 MB).
- Safari, Firefox and iPhone untested.
