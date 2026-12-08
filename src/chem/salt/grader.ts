import type { Salt, AnionId, CationId } from '../../data/salts'
import { ANION_NAMES, CATION_NAMES } from '../../data/salts'
import { EventLog } from '../../core/eventLog'
import { makeSheet, row, type MarkSheet } from '../../core/scheme'
import { ANION_CONFIRM, ANION_GROUP, ANION_GROUP_TESTS, CATION_CONFIRM, CATION_GROUP, CATION_GROUP_TESTS } from './flow'
import { runTest, type TestId } from './tests'

export type SaltRecord = { prelim: string[]; anion: string; cation: string; anionGroup: string; cationGroup: string; anionConfirm: string; cationConfirm: string }

const ROMAN: Record<string, number> = { '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, zero: 0, i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 }
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\u2212/g, '-').replace(/\bions?\b/g, '').replace(/[\s().^_]/g, '')
function groupNum(s: string): number | null { const k = s.toLowerCase().replace(/group|[\s().^+\-_]/g, ''); return k in ROMAN ? ROMAN[k] : null }

const ANION_ALIASES: Record<AnionId, string[]> = { CO3: ['co3', 'carbonate'], Cl: ['cl', 'chloride'], Br: ['br', 'bromide'], NO3: ['no3', 'nitrate'], SO4: ['so4', 'sulphate', 'sulfate'] }
const CATION_ALIASES: Record<CationId, string[]> = { NH4: ['nh4', 'ammonium'], Al: ['al', 'aluminium', 'aluminum'], Zn: ['zn', 'zinc'], Mn: ['mn', 'manganese'], Ba: ['ba', 'barium'], Sr: ['sr', 'strontium'], Ca: ['ca', 'calcium'], Mg: ['mg', 'magnesium'] }
type Charge = [number, '+' | '-']
const ANION_CHARGE: Record<AnionId, Charge> = { CO3: [2, '-'], Cl: [1, '-'], Br: [1, '-'], NO3: [1, '-'], SO4: [2, '-'] }
const CATION_CHARGE: Record<CationId, Charge> = { NH4: [1, '+'], Al: [3, '+'], Zn: [2, '+'], Mn: [2, '+'], Ba: [2, '+'], Sr: [2, '+'], Ca: [2, '+'], Mg: [2, '+'] }
/** The name or symbol, either bare or with the right charge written in any usual way (2-, -2, --). */
const matches = (s: string, aliases: string[], [n, sign]: Charge) => {
  const k = norm(s); const tails = ['', `${n}${sign}`, `${sign}${n}`, sign.repeat(n)]
  return aliases.some(a => tails.some(t => k === a + t))
}

function testedNegativeBefore(log: EventLog, groups: Record<number, TestId[]>, correct: number, order: number[]): { ok: boolean; missing: string } {
  const correctTests = groups[correct]
  const idxCorrect = Math.min(...correctTests.map(t => log.all().findIndex(e => e.kind === 'test' && e.data?.id === t)).filter(i => i >= 0), Infinity)
  const missing: number[] = []
  for (const g of order) {
    if (g >= correct) break
    const first = groups[g].some(t => log.all().some(e => e.kind === 'test' && e.data?.id === t && e.i < idxCorrect))
    if (!first) missing.push(g)
  }
  return { ok: missing.length === 0 && Number.isFinite(idxCorrect), missing: missing.join(', ') }
}

export function gradeSalt(rec: SaltRecord, salt: Salt, log: EventLog): MarkSheet {
  const rows = []
  // preliminary: any two correct
  const truth = [salt.state, salt.colour, salt.soluble ? 'Soluble' : 'Insoluble'].map(s => s.toLowerCase())
  const got = rec.prelim.map(s => s.trim().toLowerCase())
  const hits = new Set(got.filter(g => truth.includes(g))).size
  const looked = log.has('prelim.look') || log.has('test')
  rows.push(row('prelim', 'Preliminary tests (any two correct)', 1, looked && hits >= 2 ? 1 : 0, !looked ? 'Look at the salt or test it first' : hits >= 2 ? `${hits} correct entries` : `Only ${hits} correct preliminary entries; give two of state, colour, solubility`))
  // acid radical
  const ag = ANION_GROUP[salt.anion], cg = CATION_GROUP[salt.cation]
  const ran = (ids: TestId[]) => ids.some(t => log.has('test', e => e.data?.id === t))
  const aGroupRan = ran(ANION_GROUP_TESTS[ag]), cGroupRan = ran(CATION_GROUP_TESTS[cg])
  const aSeen = aGroupRan || ran(ANION_CONFIRM[salt.anion]), cSeen = cGroupRan || ran(CATION_CONFIRM[salt.cation])
  const agOk = aGroupRan && groupNum(rec.anionGroup) === ag, anOk = aSeen && matches(rec.anion, ANION_ALIASES[salt.anion], ANION_CHARGE[salt.anion])
  const performedA = ANION_CONFIRM[salt.anion].filter(t => log.has('test', e => e.data?.id === t)).length
  const wrote = (txt: string, obs: string[]) => { const k = norm(txt); return obs.some(o => k.includes(norm(o))) }
  const aKeys = ANION_CONFIRM[salt.anion].flatMap(t => { const c = runTest(salt, t).cue; return [c.ppt, c.colour, c.gas] }).filter(Boolean) as string[]
  const aConfirm = (performedA > 0 ? 1 : 0) + (wrote(rec.anionConfirm, aKeys) ? 1 : 0)
  rows.push(row('anion.group', 'Acid radical: group', 1, agOk ? 1 : 0, agOk ? `Group ${ag} correct` : !aGroupRan ? 'Run the test for this group before naming it' : `Expected group ${ag}`))
  rows.push(row('anion.radical', 'Acid radical: identification', 1, anOk ? 1 : 0, anOk ? `${ANION_NAMES[salt.anion]} correct` : !aSeen ? 'No test has shown this radical yet' : 'Radical identified incorrectly'))
  rows.push(row('anion.confirm', 'Acid radical: confirmatory test', 2, aConfirm, performedA ? (aConfirm === 2 ? 'Confirmatory test done and observation recorded' : 'Confirmatory test done; record its observation') : 'Confirmatory test not performed'))
  // basic radical
  const cgOk = cGroupRan && groupNum(rec.cationGroup) === cg, cnOk = cSeen && matches(rec.cation, CATION_ALIASES[salt.cation], CATION_CHARGE[salt.cation])
  const performedC = CATION_CONFIRM[salt.cation].filter(t => log.has('test', e => e.data?.id === t)).length
  const cKeys = CATION_CONFIRM[salt.cation].flatMap(t => { const c = runTest(salt, t).cue; return [c.ppt, c.flame, c.gas, c.colour] }).filter(Boolean) as string[]
  const cConfirm = (performedC > 0 ? 1 : 0) + (wrote(rec.cationConfirm, cKeys) ? 1 : 0)
  rows.push(row('cation.group', 'Basic radical: group', 1, cgOk ? 1 : 0, cgOk ? `Group ${cg} correct` : !cGroupRan ? 'Run the test for this group before naming it' : `Expected group ${cg}`))
  rows.push(row('cation.radical', 'Basic radical: identification', 1, cnOk ? 1 : 0, cnOk ? `${CATION_NAMES[salt.cation]} correct` : !cSeen ? 'No test has shown this radical yet' : 'Radical identified incorrectly'))
  rows.push(row('cation.confirm', 'Basic radical: confirmatory test', 2, cConfirm, performedC ? (cConfirm === 2 ? 'Confirmatory test done and observation recorded' : 'Confirmatory test done; record its observation') : 'Confirmatory test not performed'))
  // absence of previous groups
  const A = testedNegativeBefore(log, ANION_GROUP_TESTS, ag, [1, 2, 3])
  const C = testedNegativeBefore(log, CATION_GROUP_TESTS, cg, [0, 1, 2, 3, 4, 5, 6])
  const abs = A.ok && C.ok
  rows.push(row('absence', 'Procedure showing absence of previous groups', 1, abs ? 1 : 0, abs ? 'Earlier groups tested before the correct group' : `Test earlier groups first${A.missing ? ` (anion groups ${A.missing})` : ''}${C.missing ? ` (cation groups ${C.missing})` : ''}`))
  return makeSheet(rows)
}
