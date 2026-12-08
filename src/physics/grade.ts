import { EventLog } from '../core/eventLog'
import { makeSheet, row, type MarkSheet } from '../core/scheme'
import { parseNumber } from '../core/units'
import { normText } from '../core/text'
import type { PhysExperiment, PhysRecord, Truth } from './types'

const norm = normText

/** Accepted ways of writing each unit, after normText. */
const UNITS: Record<string, string[]> = {
  'Ω m': ['ωm', 'ω-m', 'ωmetre', 'ωmeter', 'ω-metre', 'ω-meter'],
  'Ω/m': ['ω/m', 'ωm-1', 'ω/metre', 'ω/meter', 'ωpermetre', 'ωpermeter'],
  'Ω': ['ω'], 'm': ['m', 'metre', 'metres', 'meter', 'meters'], 'V': ['v', 'volt', 'volts'], 'Hz': ['hz', 's-1', '/s'], '°': ['°', '°s'],
  'A/div': ['a/div', 'adiv-1', 'a/division', 'aperdiv', 'aperdivision'],
  '': ['', '-', 'nounit', 'none', 'nil', 'unitless'],
}

/** Fixed rubric: 2,2,2,2,3,4,3,2 (KSEAB physics practical scheme). */
export function gradePhysics(exp: PhysExperiment, rec: PhysRecord, truth: Truth, log: EventLog): MarkSheet {
  // 1 principle (2)
  const p = norm(rec.principle); const hit = exp.principleKeywords.filter(g => g.some(k => p.includes(norm(k)))).length
  const need = Math.max(1, Math.ceil(exp.principleKeywords.length / 2))
  const sentence = rec.principle.trim().split(/\s+/).length >= 10
  const pr = hit >= need && sentence ? 2 : hit >= 1 ? 1 : 0
  // 2 formula + terms (2)
  const f = norm(rec.formula); const fOk = exp.formulaTokens.every(t => f.includes(norm(t)))
  const termsOk = /where|here|is the|are the|denotes|represents|stands for/i.test(rec.formula) && rec.formula.length > exp.formulas[0].expr.length + 8
  // 3 diagram (2)
  const labelled = new Set(rec.diagramLabels.map(norm).filter(l => exp.diagramParts.some(d => { const nd = norm(d); return nd === l || (nd.length > 2 && (l.includes(nd) || (l.length > 2 && nd.includes(l)))) }))).size
  // 4 table (2)
  const hdr = rec.tableHeaders.map(norm); const cols = exp.columns.map(c => norm(c.label))
  const hdrHit = cols.filter(c => hdr.some(h => h.includes(c.slice(0, Math.max(3, Math.min(c.length, 6)))) || c.includes(h) && h.length > 2)).length
  const tbl = hdrHit >= cols.length ? 2 : hdrHit >= Math.ceil(cols.length / 2) ? 1 : 0
  // 5 set-up (3)
  const placed = exp.required.filter(id => log.has('item.placed', e => e.data?.id === id)).length
  const setup = Math.round((placed / exp.required.length) * 3)
  // 6 readings (4)
  const seen = new Set<string>()
  const parsed = rec.rows.map(r => { const o: Record<string, number> = {}; let ok = true; for (const c of exp.columns) { const v = parseNumber(r[c.key] ?? ''); if (v === null) ok = false; else o[c.key] = v } return ok ? o : null }).filter((x): x is Record<string, number> => { if (x === null) return false; if (new Set(exp.setting.values).size < exp.setting.values.length) return true; const k = JSON.stringify(x); if (seen.has(k)) return false; seen.add(k); return true })
  let good = 0
  for (const r of parsed) {
    const set = exp.columns.find(c => !c.measured); const ideal = exp.measure(truth, set ? r[set.key] : 0, null)
    const meas = exp.columns.filter(c => c.measured)
    if (exp.readingValue) { if (Math.abs(exp.readingValue(r) - exp.readingValue({ ...ideal, ...(set ? { [set.key]: r[set.key] } : {}) })) <= (exp.readingAbs ?? 0.01)) good++; continue }
    if (meas.every(c => ideal[c.key] === undefined || Math.abs(r[c.key] - ideal[c.key]) <= Math.max(Math.abs(ideal[c.key]) * exp.readingTolerance, 1e-9))) good++
  }
  const taken = new Set(log.all().filter(e => e.kind === 'reading.taken').map(e => e.data?.idx)).size
  good = Math.min(good, taken)
  const rd = Math.round(Math.min(1, good / exp.minRows) * 4 * 100) / 100
  // 7 calculation (3)
  const refVal = parsed.length >= 2 ? exp.reference(parsed, truth) : null
  const sv = parseNumber(rec.resultValue)
  const calcHas = rec.calculation.trim().length > 6 && /\d/.test(rec.calculation)
  const calcAgree = refVal !== null && sv !== null && Math.abs(sv - refVal) <= Math.abs(refVal) * (exp.calcTolerance ?? 0.03) + 1e-12
  const calc = (calcHas ? 1 : 0) + (calcAgree ? 2 : 0)
  // 8 result (2)
  const ans = exp.answer(truth); const accOk = taken > 0 && sv !== null && Math.abs(sv - ans) <= Math.abs(ans) * exp.answerTolerance
  const unitOk = (UNITS[exp.answerUnit] ?? [norm(exp.answerUnit)]).includes(norm(rec.resultUnit))
  return makeSheet([
    row('principle', 'Principle', 2, pr, pr === 2 ? 'Principle stated' : pr === 1 ? 'Principle partly stated' : 'Principle missing'),
    row('formula', 'Formula and terms', 2, (fOk ? 1 : 0) + (fOk && termsOk ? 1 : 0), fOk ? (termsOk ? 'Formula with terms' : 'Formula given; explain each term') : `Formula should contain: ${exp.formulas[0].expr}`),
    row('diagram', 'Diagram with labels', 2, Math.min(2, labelled), `${labelled} labelled part(s) matched; label at least 2 of: ${exp.diagramParts.slice(0, 4).join(', ')}`),
    row('table', 'Tabular column', 2, tbl, tbl === 2 ? 'Table headings complete' : `Headings expected: ${exp.columns.map(c => c.label).join(', ')}`),
    row('setup', 'Constructing the set-up', 3, setup, `${placed}/${exp.required.length} required items placed`),
    row('readings', 'Performing and entering readings', 4, rd, taken === 0 ? 'No reading was taken at the bench' : `${good} of ${exp.minRows} needed readings are valid (${parsed.length} complete rows, ${taken} taken at the bench)`),
    row('calc', 'Substitution and calculation / graph', 3, calc, refVal === null ? 'Enter at least 2 complete readings first' : calcAgree ? 'Calculation agrees with your readings' : `Your result differs from what your readings give (${refVal.toPrecision(3)})`),
    row('result', 'Result with unit and accuracy', 2, (accOk ? 1 : 0) + (unitOk ? 1 : 0), accOk ? (unitOk ? 'Within tolerance, with unit' : exp.answerUnit ? `Give unit ${exp.answerUnit}` : 'This quantity has no unit; leave the unit empty') : sv === null ? 'Result missing or not a number' : taken === 0 ? 'Take readings at the bench first' : `Outside ${Math.round(exp.answerTolerance * 100)}% of the expected value`),
  ])
}

/** Test/practice helper: what a perfect student would write. */
export function perfectPhysRecord(exp: PhysExperiment, truth: Truth, log: EventLog): PhysRecord {
  for (const id of exp.required) log.push('item.placed', { id })
  exp.setting.values.forEach((_, idx) => log.push('reading.taken', { idx }))
  const rows = exp.setting.values.map(sv => { const m = exp.measure(truth, sv, null); const r: Record<string, string> = {}; for (const c of exp.columns) r[c.key] = String(c.measured ? m[c.key] : sv); return r })
  const parsed = rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])))
  const val = exp.reference(parsed, truth) ?? exp.answer(truth)
  return {
    principle: exp.principle, formula: `${exp.formulas[0].expr}, where ${exp.formulas[0].terms}`,
    diagramLabels: exp.diagramParts.slice(0, 3), tableHeaders: exp.columns.map(c => c.label), rows,
    calculation: `Substituting the readings gives ${val}`, resultValue: String(val), resultUnit: exp.answerUnit,
  }
}
