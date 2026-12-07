import type { PhysExperiment, ItemDef } from '../types'
import { linearFit } from '../graph/fit'
import { makeRng } from '../../core/rng'
import { mean, read, round } from './util'

const wireItems: { left: ItemDef[]; right: ItemDef[] } = {
  left: [{ id: 'wire', label: 'Resistance wire' }, { id: 'cell', label: 'Battery / cell' }, { id: 'leads', label: 'Connecting wires' }],
  right: [{ id: 'ammeter', label: 'Ammeter' }, { id: 'voltmeter', label: 'Voltmeter' }, { id: 'rheostat', label: 'Rheostat' }, { id: 'key', label: 'Plug key' }],
}
const circuitParts = ['battery', 'key', 'rheostat', 'ammeter', 'voltmeter', 'wire', 'Ba', 'Rh', 'K', 'A', 'V']
const iSetting = { label: 'Current I (rheostat)', unit: 'A', values: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7], min: 0.1, max: 0.8, step: 0.05 }
const wireTruth = (seed: number) => {
  const r = makeRng(seed); const rad = round(r.range(0.14, 0.2), 2) * 1e-3; const rho = r.range(0.42, 0.49) * 1e-6
  return { r: rad, l: 1, rho, R: (rho * 1) / (Math.PI * rad * rad) }
}

export const P1: PhysExperiment = {
  id: 'P1', title: 'Resistivity of the material of a wire', aim: 'To determine the resistivity of the material of a given wire (of known radius and length) by finding its resistance using Ohm’s law.',
  principle: 'Current through a conductor is directly proportional to the potential difference across its ends when temperature and other physical conditions remain constant. V ∝ I, V = IR.',
  principleKeywords: [['directly proportional', 'proportional'], ['potential difference', 'voltage'], ['temperature', 'physical conditions'], ['ohm', 'v = ir', 'v=ir']],
  formulas: [{ expr: 'ρ = πr²R/l', terms: 'r is the radius of the wire, R is the resistance (V/I) and l is the length of the wire' }], formulaTokens: ['πr2R/l'],
  diagramParts: circuitParts, leftItems: wireItems.left, rightItems: wireItems.right, required: ['wire', 'cell', 'leads', 'ammeter', 'voltmeter', 'rheostat', 'key'],
  setting: iSetting,
  columns: [{ key: 'I', label: 'Current I (A)', unit: 'A', decimals: 2, measured: false }, { key: 'V', label: 'Potential difference V (V)', unit: 'V', decimals: 2, measured: true }],
  minRows: 4,
  simulate: seed => wireTruth(seed),
  measure: (t, I, rng) => ({ V: read(I * t.R, 0.005, 2, rng) }),
  reference: (rows, t) => (Math.PI * t.r * t.r * mean(rows.map(r => r.V / r.I))) / t.l,
  answer: t => t.rho, answerLabel: 'Resistivity ρ', answerUnit: 'Ω m', answerTolerance: 0.08, readingTolerance: 0.05,
  given: t => [{ label: 'Radius of wire r', value: `${(t.r * 1000).toFixed(2)} mm` }, { label: 'Length of wire l', value: '1.00 m' }],
}

export const P8: PhysExperiment = {
  id: 'P8', title: 'Resistance per unit length of a wire', aim: 'To determine the resistance per unit length of a given wire by plotting a graph of current versus potential difference.',
  principle: 'Current through a conductor is directly proportional to the potential difference between its ends when temperature and other physical conditions remain constant, so the I–V graph is a straight line through the origin.',
  principleKeywords: [['directly proportional', 'proportional'], ['potential difference', 'voltage'], ['temperature', 'physical conditions'], ['straight line']],
  formulas: [{ expr: 'R = 1/m, resistance per unit length = R/l', terms: 'm is the slope of the I–V graph, R is the resistance of the wire and l is its length' }], formulaTokens: ['R=1/m', 'R/l'],
  diagramParts: circuitParts, leftItems: wireItems.left, rightItems: wireItems.right, required: ['wire', 'cell', 'leads', 'ammeter', 'voltmeter', 'rheostat', 'key'],
  setting: iSetting,
  columns: [{ key: 'I', label: 'Current I (A)', unit: 'A', decimals: 2, measured: false }, { key: 'V', label: 'Voltage V (V)', unit: 'V', decimals: 2, measured: true }],
  minRows: 5,
  simulate: seed => { const r = makeRng(seed); return { R: round(r.range(2, 6), 2), l: 1 } },
  measure: (t, I, rng) => ({ V: read(I * t.R, 0.005, 2, rng) }),
  reference: (rows, t) => 1 / linearFit(rows.map(r => r.V), rows.map(r => r.I)).slope / t.l,
  answer: t => t.R / t.l, answerLabel: 'Resistance per unit length', answerUnit: 'Ω/m', answerTolerance: 0.06, readingTolerance: 0.05,
  graph: { x: 'V', y: 'I', title: 'I versus V', xLabel: 'Voltage V (V)', yLabel: 'Current I (A)', kind: 'line' },
  given: () => [{ label: 'Length of wire l', value: '1.00 m' }],
}
