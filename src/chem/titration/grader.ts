import { EventLog } from '../../core/eventLog'
import { makeSheet, row, type MarkSheet } from '../../core/scheme'
import { parseNumber } from '../../core/units'
import { normText } from '../../core/text'
import { accuracyMarks, molarityFromTitre, STD, type TitrationTruth } from './model'

export type TitrationRecord = {
  readings: { initial: string; final: string }[]
  concordant: string; formula: string; substitution: string; molarity: string; unit: string
}

const MOLARITY_UNITS = ['molar', 'mol/l', 'moll-1', 'mol/dm3', 'moldm-3', 'mol/litre', 'mollitre-1', 'mol/lit', 'mollit-1']
const isMolarity = (unit: string) => { const u = unit.normalize('NFKC').replace(/\u2212/g, '-').replace(/[\s^.]/g, ''); return u === 'M' || MOLARITY_UNITS.includes(u.toLowerCase()) }

export function gradeTitration(rec: TitrationRecord, truth: TitrationTruth, log: EventLog): MarkSheet {
  const rows = []
  // performing (3)
  const checks: [string, string][] = [['burette.rinse', 'rinse burette with KMnO4'], ['pipette.rinse', 'rinse pipette with the standard solution'], ['burette.airgap.removed', 'remove air gap from the nozzle'], ['flask.acid.added', 'add H2SO4 to the flask']]
  if (truth.kind === 'OXALIC') checks.push(['flask.heated', 'heat to 50-60 °C'])
  const done = checks.filter(([k]) => log.has(k, k === 'flask.heated' ? e => { const t = Number(e.data?.tempC); return t >= 50 && t <= 60 } : undefined))
  const missed = checks.filter(c => !done.includes(c)).map(c => c[1])
  const perf = Math.round((done.length / checks.length) * 3 * 1e6) / 1e6
  rows.push(row('performing', 'Performing the experiment', 3, Math.round(perf), missed.length ? `Missed: ${missed.join('; ')}` : 'All procedure steps done'))
  // table (1)
  const parsed = rec.readings.map(r => ({ i: parseNumber(r.initial), f: parseNumber(r.final) })).filter(r => r.i !== null && r.f !== null)
  const titrated = log.has('titrate.add')
  rows.push(row('table', 'Readings in tabular column', 1, titrated && parsed.length >= 2 ? 1 : 0, !titrated ? 'Titrate at the bench first' : parsed.length >= 2 ? `${parsed.length} complete readings` : 'Need at least 2 complete burette readings'))
  // accuracy (3)
  const conc = parseNumber(rec.concordant)
  if (conc === null) rows.push(row('accuracy', 'Accuracy of titre', 3, 0, 'Concordant titre missing or not a number'))
  else if (!titrated) rows.push(row('accuracy', 'Accuracy of titre', 3, 0, 'Titrate at the bench first'))
  else if (parsed.filter(r => Math.abs(r.f! - r.i! - conc) <= 0.1 + 1e-9).length < 2) rows.push(row('accuracy', 'Accuracy of titre', 3, 0, 'Two rows of your table must agree with the concordant volume (within 0.1 mL)'))
  else { const err = Math.abs(conc - truth.trueTitreMl); rows.push(row('accuracy', 'Accuracy of titre', 3, accuracyMarks(err), `Titre error ${err.toFixed(2)} cm³`)) }
  // formula (1)
  const f = normText(rec.formula)
  const fOk = (f.includes('a1m1v1') && f.includes('a2m2v2')) || /m1=\(?a2m2v2\)?\/\(?a1v1\)?/.test(f) || /m1=\(?a2m2v2\)?\/\(?a1\)?\(?v1\)?/.test(f)
  rows.push(row('formula', 'Formula', 1, fOk ? 1 : 0, fOk ? 'a1M1V1 = a2M2V2 written' : 'Write a1M1V1 = a2M2V2 or M1 = a2M2V2 / a1V1'))
  // substitution (1)
  const { a1, a2 } = STD[truth.kind]
  const nums = (rec.substitution.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) ?? []).map(Number)
  const subOk = conc !== null && nums.includes(a1) && nums.includes(a2) && nums.includes(10) && nums.includes(0.1) && nums.some(n => Math.abs(n - conc) < 1e-6)
  rows.push(row('substitution', 'Substitution', 1, subOk ? 1 : 0, subOk ? 'All values substituted' : `Substitute a1=${a1}, a2=${a2}, V2=10, M2=0.1 and your titre`))
  // answer (1)
  const ans = parseNumber(rec.molarity); const unitOk = isMolarity(rec.unit)
  const expected = conc !== null && conc > 0 ? molarityFromTitre(truth.kind, conc) : null
  const ansOk = ans !== null && expected !== null && Math.abs(ans - expected) / expected <= 0.05
  rows.push(row('answer', 'Final answer with unit', 1, ansOk && unitOk ? 1 : 0, !ansOk ? 'Molarity does not match your titre' : !unitOk ? 'Give the unit (M or mol L⁻¹)' : 'Correct with unit'))
  return makeSheet(rows)
}
