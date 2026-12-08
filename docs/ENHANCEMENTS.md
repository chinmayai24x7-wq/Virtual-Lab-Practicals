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

## Checked
- Type check, 302 tests, production build.
- All 16 experiments follow the guide up to the Record step in desktop Chrome (1280x800).
- Phone size was checked in desktop Chrome at 390x844, not on a real phone. Safari and Firefox untested.
