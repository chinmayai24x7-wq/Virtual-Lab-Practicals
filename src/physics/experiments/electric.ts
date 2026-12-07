import type { PhysExperiment } from '../types'
import { makeRng } from '../../core/rng'
import { linearFit } from '../graph/fit'
import { G, mean, read, round } from './util'

export const P3: PhysExperiment = {
  id: 'P3', title: 'Figure of merit of a galvanometer (half-deflection method)', aim: 'To determine the resistance of a galvanometer by the half-deflection method and to find its figure of merit.',
  principle: 'The deflection produced in a galvanometer is directly proportional to the current passing through it: I ∝ θ, so I = kθ, where k is the figure of merit.',
  principleKeywords: [['directly proportional', 'proportional'], ['deflection', 'θ'], ['current'], ['figure of merit']],
  formulas: [{ expr: 'k = E/((R + Rg)θ)', terms: 'E is the emf of the cell, R is the resistance in the circuit, Rg is the resistance of the galvanometer and θ is the deflection' }],
  formulaTokens: ['E/((R+Rg)θ)'],
  diagramParts: ['galvanometer', 'resistance box', 'key', 'cell', 'battery', 'G', 'R', 'S', 'K1', 'K2', 'E'],
  leftItems: [{ id: 'cell', label: 'Cell (2 V)' }, { id: 'leads', label: 'Connecting wires' }],
  rightItems: [{ id: 'galvanometer', label: 'Galvanometer' }, { id: 'resbox-r', label: 'Resistance box R' }, { id: 'resbox-s', label: 'Resistance box S' }, { id: 'key-k1', label: 'Key K1' }, { id: 'key-k2', label: 'Key K2' }],
  required: ['cell', 'leads', 'galvanometer', 'resbox-r', 'resbox-s', 'key-k1', 'key-k2'],
  setting: { label: 'Resistance R from box', unit: 'Ω', values: [4000, 5000, 6000, 7000], min: 3000, max: 9000, step: 100 },
  columns: [
    { key: 'R', label: 'Resistance R (Ω)', unit: 'Ω', decimals: 0, measured: false },
    { key: 'th', label: 'Deflection θ (div)', unit: 'div', decimals: 1, measured: true },
    { key: 'S', label: 'S at half deflection (Ω)', unit: 'Ω', decimals: 0, measured: true },
  ],
  minRows: 4,
  simulate: seed => { const r = makeRng(seed); return { E: 2, Rg: round(r.range(80, 120), 0), k: round(r.range(1.8, 2.2), 2) * 1e-5 } },
  measure: (t, R, rng) => ({ th: read(t.E / ((R + t.Rg) * t.k), 0.15, 1, rng), S: read((R * t.Rg) / (R + t.Rg), 1, 0, rng) }),
  reference: rows => mean(rows.map(r => { const Rg = (r.R * r.S) / (r.R - r.S); return 2 / ((r.R + Rg) * r.th) })),
  answer: t => t.k, answerLabel: 'Figure of merit k', answerUnit: 'A/div', answerTolerance: 0.08, readingTolerance: 0.05,
  given: t => [{ label: 'EMF of the cell E', value: `${t.E} V` }],
}

export const P10: PhysExperiment = {
  id: 'P10', title: 'Conversion of a galvanometer into a voltmeter', aim: 'To convert the given galvanometer (of known resistance and figure of merit) into a voltmeter of desired range and verify the same.',
  principle: 'A galvanometer cannot be used directly as a voltmeter because its resistance is not very high. A very high resistance connected in series with it converts it into a voltmeter.',
  principleKeywords: [['high resistance', 'very high'], ['series'], ['galvanometer'], ['voltmeter']],
  formulas: [{ expr: 'Ig = Nk, R = V/Ig − Rg', terms: 'N is the number of divisions, k is the figure of merit, V is the range of the voltmeter, Rg is the galvanometer resistance and R is the series resistance' }],
  formulaTokens: ['Ig=Nk', 'R=V/Ig−Rg'],
  diagramParts: ['galvanometer', 'resistance box', 'rheostat', 'voltmeter', 'key', 'battery', 'G', 'R', 'Rh', 'Ba', 'K', 'V'],
  leftItems: [{ id: 'cell', label: 'Cell / battery' }, { id: 'leads', label: 'Connecting wires' }],
  rightItems: [{ id: 'galvanometer', label: 'Galvanometer' }, { id: 'resbox-r', label: 'Resistance box' }, { id: 'rheostat', label: 'Rheostat' }, { id: 'voltmeter', label: 'Voltmeter' }, { id: 'key', label: 'Key' }],
  required: ['cell', 'leads', 'galvanometer', 'resbox-r', 'rheostat', 'voltmeter', 'key'],
  setting: { label: 'Series resistance R from box', unit: 'Ω', values: [4000, 4500, 4900, 5000, 5500], min: 3000, max: 7000, step: 50 },
  columns: [
    { key: 'R', label: 'Series resistance R (Ω)', unit: 'Ω', decimals: 0, measured: false },
    { key: 'th', label: 'Deflection for 3 V (div)', unit: 'div', decimals: 1, measured: true },
  ],
  minRows: 4,
  simulate: seed => { const r = makeRng(seed); return { Rg: round(r.range(90, 110), 0), k: round(r.range(1.8, 2.2), 2) * 1e-5, N: 30, V: 3 } },
  measure: (t, R, rng) => ({ th: read(t.V / ((R + t.Rg) * t.k), 0.15, 1, rng) }),
  reference: (_rows, t) => t.V / (t.N * t.k) - t.Rg,
  answer: t => t.V / (t.N * t.k) - t.Rg, answerLabel: 'Series resistance R (theoretical)', answerUnit: 'Ω', answerTolerance: 0.03, readingTolerance: 0.05,
  given: t => [{ label: 'Galvanometer resistance Rg', value: `${t.Rg} Ω` }, { label: 'Figure of merit k', value: `${(t.k * 1e6).toFixed(0)} × 10⁻⁶ A/div` }, { label: 'Divisions on either side of zero N', value: '30' }, { label: 'Range of voltmeter V', value: '3 V' }],
}

export const P4: PhysExperiment = {
  id: 'P4', title: 'Frequency of AC using a sonometer', aim: 'To determine the frequency of alternating current using a sonometer and an electromagnet.',
  principle: 'At resonance the frequency of vibration of the sonometer wire is directly proportional to the square root of the tension, inversely proportional to the resonating length and inversely proportional to the square root of the mass per unit length of the wire.',
  principleKeywords: [['square root of tension', 'square root of the tension', 'tension'], ['resonating length', 'resonance', 'resonates'], ['mass per unit length'], ['inversely proportional']],
  formulas: [{ expr: 'f = 1/(4√(μ × slope))', terms: 'μ is the mass per unit length of the wire and the slope is that of the l²–T graph' }],
  formulaTokens: ['f=1/(4√(μ×slope))'],
  diagramParts: ['sonometer', 'electromagnet', 'wedge', 'pulley', 'load', 'wire', 'resonating length', 'E', 'A', 'B', 'P', 'L', 'l'],
  leftItems: [{ id: 'load-masses', label: 'Slotted load masses' }, { id: 'steel-wire', label: 'Steel wire' }, { id: 'paper-rider', label: 'Paper riders' }],
  rightItems: [{ id: 'sonometer', label: 'Sonometer' }, { id: 'electromagnet', label: 'Electromagnet' }, { id: 'ac-source', label: 'AC supply (step-down)' }, { id: 'pulley', label: 'Pulley and hanger' }],
  required: ['load-masses', 'steel-wire', 'paper-rider', 'sonometer', 'electromagnet', 'ac-source', 'pulley'],
  setting: { label: 'Load M on the hanger', unit: 'kg', values: [0.5, 1, 1.5, 2, 2.5, 3], min: 0.5, max: 3, step: 0.1 },
  columns: [
    { key: 'M', label: 'Load M (kg)', unit: 'kg', decimals: 1, measured: false },
    { key: 'l', label: 'Resonating length l (m)', unit: 'm', decimals: 3, measured: true },
  ],
  minRows: 5,
  simulate: seed => ({ f: round(makeRng(seed).range(49, 51), 2), mu: 0.9e-3 }),
  measure: (t, M, rng) => ({ l: read(Math.sqrt((M * G) / t.mu) / (4 * t.f), 0.003, 3, rng) }),
  reference: rows => { const fit = linearFit(rows.map(r => r.M * G), rows.map(r => r.l * r.l)); return 1 / (4 * Math.sqrt(0.9e-3 * fit.slope)) },
  answer: t => t.f, answerLabel: 'Frequency of AC', answerUnit: 'Hz', answerTolerance: 0.05, readingTolerance: 0.03,
  graph: { x: 'T', y: 'l2', title: 'l² versus T', xLabel: 'Tension T = Mg (N)', yLabel: 'l² (m²)', kind: 'line' },
  given: () => [{ label: 'Mass per unit length μ', value: '0.9 × 10⁻³ kg/m' }, { label: 'g', value: '9.8 m/s²' }],
}

const NVT = 2 * 0.02585
export const P6: PhysExperiment = {
  id: 'P6', title: 'I–V characteristic of a p-n junction diode (forward bias)', aim: 'To draw the I–V characteristic curve of a p-n junction diode in forward bias and hence find the cut-in voltage.',
  principle: 'When the p-side of the diode is connected to the positive terminal of the battery and the n-side to the negative terminal, the diode is forward biased. The cut-in voltage is the forward voltage after which the current increases sharply.',
  principleKeywords: [['p-side', 'p side', 'positive terminal'], ['forward bias', 'forward biased'], ['cut-in', 'cut in', 'knee'], ['increases sharply', 'sharply']],
  formulas: [{ expr: 'Cut-in voltage = OP (from the I–V graph)', terms: 'OP is the forward voltage at which the current starts to rise sharply' }],
  formulaTokens: ['OP'],
  diagramParts: ['diode', 'milliammeter', 'voltmeter', 'rheostat', 'battery', 'key', 'D', 'mA', 'V', 'Rh', 'Ba', 'K'],
  leftItems: [{ id: 'cell', label: 'Battery' }, { id: 'leads', label: 'Connecting wires' }],
  rightItems: [{ id: 'diode', label: 'p-n junction diode' }, { id: 'milliammeter', label: 'Milliammeter' }, { id: 'voltmeter', label: 'Voltmeter' }, { id: 'rheostat', label: 'Rheostat' }, { id: 'key', label: 'Key' }],
  required: ['cell', 'leads', 'diode', 'milliammeter', 'voltmeter', 'rheostat', 'key'],
  setting: { label: 'Forward voltage V (rheostat)', unit: 'V', values: [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7], min: 0.3, max: 0.8, step: 0.01 },
  columns: [
    { key: 'V', label: 'Forward voltage V (V)', unit: 'V', decimals: 2, measured: false },
    { key: 'I', label: 'Forward current I (mA)', unit: 'mA', decimals: 3, measured: true },
  ],
  minRows: 6,
  simulate: seed => ({ Is: round(makeRng(seed).range(1.0, 1.6), 2) * 1e-8 }),
  measure: (t, V, rng) => { const i = t.Is * (Math.exp(V / NVT) - 1) * 1000; return { I: round(rng ? rng.normal(i, i * 0.015) : i, 3) } },
  reference: rows => {
    const s = [...rows].sort((a, b) => a.V - b.V)
    for (let k = 0; k < s.length - 1; k++) {
      if (s[k].I < 1 && s[k + 1].I >= 1) { const a = Math.log(s[k].I), b = Math.log(s[k + 1].I); return s[k].V + ((s[k + 1].V - s[k].V) * (0 - a)) / (b - a) }
    }
    return null
  },
  answer: t => NVT * Math.log(1e-3 / t.Is + 1), answerLabel: 'Cut-in voltage (where the current reaches 1 mA)', answerUnit: 'V', answerTolerance: 0.1, readingTolerance: 0.06,
  graph: { x: 'V', y: 'I', title: 'I versus V (forward bias)', xLabel: 'Forward voltage V (V)', yLabel: 'Forward current I (mA)', kind: 'curve' },
}
