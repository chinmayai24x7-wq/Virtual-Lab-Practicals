/** Guided mode: what to do next and why. Pure functions of the bench state, so they can be tested. */
import { EventLog } from '../core/eventLog'
import { parseNumber } from '../core/units'
import { identifyBySystematicPath } from '../chem/salt/flow'
import type { SaltRecord } from '../chem/salt/grader'
import type { TestId } from '../chem/salt/tests'
import type { TitrationRecord } from '../chem/titration/grader'
import { titrationEndState, type TitrationTruth } from '../chem/titration/model'
import type { Salt } from '../data/salts'
import type { PhysExperiment, PhysRecord, Truth } from '../physics/types'

export type Step = {
  text: string
  why: string
  item?: string          // drawer item to pick up next
  action?: string        // start of the label of the button to press
  warn?: boolean         // something has gone wrong
}

// ---------------- titration ----------------
export type TitrationState = { placed: string[]; rinsedB: boolean; filled: boolean; funnelOn: boolean; airGap: boolean; pipRinsed: boolean; fas: boolean; acid: boolean; temp: number; r0: number; r: number; trial: number; reading?: boolean }

const TITRATION_ITEMS: [string, string][] = [
  ['burette-stand', 'KMnO₄ goes in the burette: it is the solution you are measuring.'], ['funnel', 'Fill through a funnel so nothing spills down the outside.'],
  ['kmno4', 'This is the solution whose molarity you must find.'], ['flask', 'The conical shape lets you swirl without splashing.'], ['tile', 'A faint pink is much easier to see against white.'],
  ['pipette', 'A pipette delivers exactly 10 mL.'], ['std', 'You know this molarity (0.1 M), so it gives you the other one.'], ['h2so4', 'The reaction needs an acidic medium.'],
]

export function titrationStep(truth: TitrationTruth, st: TitrationState, rec: TitrationRecord): Step {
  const items: [string, string][] = truth.kind === 'OXALIC' ? [...TITRATION_ITEMS, ['bunsen', 'Oxalic acid reacts too slowly when cold.'], ['thermometer', 'Keep it between 50 and 60 °C.']] : TITRATION_ITEMS
  const missing = items.find(([id]) => !st.placed.includes(id))
  if (missing) return { text: 'Pick up the highlighted item from the drawer.', why: missing[1], item: missing[0] }
  if (!st.rinsedB) return { text: 'Rinse the burette with KMnO₄.', why: 'Any water left inside would dilute your solution.', action: 'Rinse burette' }
  if (!st.filled) return { text: 'Fill the burette above the zero mark.', why: 'You need enough for a whole titration.', action: 'Fill burette' }
  if (st.funnelOn) return { text: 'Take the funnel out.', why: 'A drop falling from it later would change your reading.', action: 'Remove funnel' }
  if (st.airGap) return { text: 'Remove the air gap in the nozzle.', why: 'Otherwise the bubble is counted as solution used.', action: 'Remove air gap' }
  if (!st.pipRinsed) return { text: 'Rinse the pipette with the standard solution.', why: 'Water in the pipette would reduce the moles you transfer.', action: 'Rinse pipette' }
  if (!st.fas) return { text: 'Pipette 10 mL of the standard into the flask.', why: 'This is V₂ in your formula.', action: 'Pipette 10 mL' }
  if (!st.acid) return { text: 'Add dilute H₂SO₄.', why: 'Without acid, brown MnO₂ forms instead of colourless Mn²⁺. HCl and HNO₃ are not used.', action: 'Add H₂SO₄' }
  const added = st.r - st.r0
  const end = titrationEndState(truth, added)
  const written = rec.readings.filter(x => parseNumber(x.initial) !== null && parseNumber(x.final) !== null).length
  if (end === 'deep' && written <= st.trial) return { text: 'Too far: the pink is deep, so you passed the end point. Start the next trial and slow down near the end.', why: 'The end point is the first pale pink that stays.', action: 'Next trial', warn: true }
  if (end === 'permanent' || end === 'deep') {
    if (written <= st.trial) return { text: 'End point. Read the burette and write the initial and final readings in your Record.', why: 'A pale pink that stays for about 30 seconds means the reaction is complete.', action: written || st.reading ? 'Record' : 'Read burette' }
    if (written < 2) return { text: 'Do another trial.', why: 'You need two readings within 0.1 mL of each other.', action: 'Next trial' }
    const done = rec.concordant && rec.formula && rec.substitution && rec.molarity && rec.unit
    return done ? { text: 'All written. Check your marks.', why: 'The marks sheet says what each point was for.', action: 'Check marks' }
      : { text: 'In your Record, write the concordant volume, formula, substitution and molarity with its unit.', why: 'Formula: a₁M₁V₁ = a₂M₂V₂.', action: 'Record' }
  }
  if (truth.kind === 'OXALIC' && st.temp < 50) return { text: 'Heat the flask to 50–60 °C.', why: 'The reaction is very slow when cold.', action: 'Hold to heat', warn: added > 0 }
  if (!added) return { text: 'Note the initial burette reading, then open the stopcock.', why: 'The titre is final minus initial.', action: 'Hold to open' }
  if (end === 'faint' || truth.trueTitreMl - added < 1) return { text: 'Slow down: add one drop at a time and swirl.', why: 'One drop can be the difference between the end point and overshooting.', action: 'Add 1 drop' }
  return { text: 'Keep running it in while swirling.', why: 'The pink fades while there is still standard solution left to react.', action: 'Hold to open' }
}

// ---------------- physics ----------------
/** First table row (1-based) whose reading is not what the instrument could have shown. */
export function wrongRow(exp: PhysExperiment, truth: Truth, rows: Record<string, string>[]): number | null {
  const setCol = exp.columns.find(c => !c.measured)!
  for (let i = 0; i < rows.length; i++) {
    const values = exp.columns.map(c => [c, parseNumber(rows[i]?.[c.key] ?? '')] as const)
    if (values.some(([, v]) => v === null)) continue
    const row = Object.fromEntries(values.map(([c, v]) => [c.key, v as number]))
    const ideal = exp.measure(truth, row[setCol.key], null)
    const bad = exp.readingValue
      ? Math.abs(exp.readingValue(row) - exp.readingValue({ ...ideal, [setCol.key]: row[setCol.key] })) > (exp.readingAbs ?? 0.01)
      : exp.columns.some(c => c.measured && ideal[c.key] !== undefined && Math.abs(row[c.key] - ideal[c.key]) > Math.max(Math.abs(ideal[c.key]) * exp.readingTolerance, 1e-9))
    if (bad) return i + 1
  }
  return null
}

export function physicsStep(exp: PhysExperiment, truth: Truth, s: { placed: string[]; idx: number; taken: ReadonlySet<number>; rec: PhysRecord }): Step {
  const label = (id: string) => [...exp.leftItems, ...exp.rightItems].find(i => i.id === id)?.label ?? id
  const missing = exp.required.find(id => !s.placed.includes(id))
  if (missing) return { text: `Pick up: ${label(missing)}.`, why: 'The set-up carries 3 marks, and no reading can be taken until it is complete.', item: missing }
  const bad = wrongRow(exp, truth, s.rec.rows)
  if (bad) return { text: `Row ${bad} does not match the instrument. Read that scale again.`, why: 'Check the units of the column and the value of one small division.', action: 'Record', warn: true }
  const full = s.rec.rows.filter(r => exp.columns.every(c => parseNumber(r?.[c.key] ?? '') !== null)).length
  const need = Math.min(exp.minRows, exp.setting.values.length)
  if (full < Math.min(s.taken.size, need)) return { text: 'Write the reading in your table.', why: 'Write it straight away, with the number of decimals the instrument gives.', action: 'Record' }
  if (s.taken.size < need) {
    if (!s.taken.has(s.idx)) return { text: `Take the reading at this setting (${s.taken.size + 1} of ${need}).`, why: 'Several readings reduce the error in your result.', action: 'Take reading' }
    const forward = exp.setting.values.some((_, i) => i > s.idx && !s.taken.has(i))
    return { text: `Change the ${exp.setting.label}.`, why: 'Spread the settings out so the result does not depend on one point.', action: forward ? '▶' : '◀' }
  }
  const r = s.rec
  const todo: [boolean, string, string][] = [
    [!r.principle.trim(), 'the principle', 'Write it as one or two full sentences, not a list of words.'],
    [!r.formula.trim(), 'the formula and what each term means', 'Start the explanation with “where”.'],
    [!r.diagramLabels.length, 'the labels of your diagram', 'Label at least two parts.'],
    [r.tableHeaders.some(h => !h.trim()) || !r.tableHeaders.length, 'the table headings with units', 'Each column needs a name and a unit.'],
    [!r.calculation.trim(), 'the calculation', exp.graph ? 'Use the graph on the same tab.' : 'Show the substitution with numbers.'],
    [!r.resultValue.trim(), 'the result and its unit', exp.answerUnit ? `The unit is part of the answer.` : 'This quantity has no unit.'],
  ]
  const next = todo.find(([open]) => open)
  return next ? { text: `In your Record, write ${next[1]}.`, why: next[2], action: 'Record' }
    : { text: 'All written. Check your marks.', why: 'The marks sheet says what each point was for.', action: 'Check marks' }
}

// ---------------- salt analysis ----------------
export type SaltTest = { id: TestId; label: string; needs: string[] }
const WHY: [string, string][] = [
  ['prelim.', 'Whether the salt dissolves decides how you prepare its solution.'],
  ['anion.dilH2SO4', 'Group I first: only weak-acid radicals such as carbonate react with dilute acid.'],
  ['anion.concH2SO4', 'Group II: concentrated acid releases a gas from chloride, bromide or nitrate.'],
  ['anion.cu', 'Copper turnings make nitrate give off brown NO₂.'],
  ['anion.bacl2', 'Group III: a white precipitate that stays in dilute HCl.'],
  ['anion.', 'A confirmatory test proves the radical you suspect.'],
  ['cation.naoh.boil', 'Zero group is tested first, on the salt itself.'],
  ['cation.os.', 'The group tests are done on this original solution.'],
  ['cation.g', 'Groups are tested strictly in order, because a later reagent would also precipitate an earlier group.'],
  ['cation.', 'A confirmatory test proves the radical you suspect.'],
]

export function saltStep(salt: Salt, tests: SaltTest[], placed: string[], log: EventLog, rec: SaltRecord): Step {
  if (!log.has('prelim.look')) return { text: 'Look at the salt first.', why: 'State and colour are your first clues.', action: 'Look at the salt' }
  const done = (id: TestId) => log.has('test', e => e.data?.id === id)
  const path = identifyBySystematicPath(salt).log.all().map(e => e.data?.id as TestId)
  const id = (['prelim.solubility', ...path] as TestId[]).find(t => !done(t))
  if (id) {
    const test = tests.find(t => t.id === id)!
    const why = WHY.find(([prefix]) => id.startsWith(prefix))![1]
    const missing = test.needs.find(n => !placed.includes(n))
    if (missing) return { text: `For “${test.label}”, pick up the highlighted item.`, why, item: missing }
    return { text: `Run: ${test.label}.${id.startsWith('cation.') ? ' (Basic radical tests tab)' : ''}`, why, action: test.label }
  }
  const written = rec.anion && rec.cation && rec.anionGroup && rec.cationGroup && rec.anionConfirm && rec.cationConfirm && rec.prelim.filter(Boolean).length >= 2
  return written ? { text: 'All written. Check your marks.', why: 'The marks sheet says what each point was for.', action: 'Check marks' }
    : { text: 'You have run every test you need. Name both radicals, their groups and the confirmatory observations in your Record.', why: 'Read “Tests done so far” in the Record if you forget what you saw.', action: 'Record' }
}
