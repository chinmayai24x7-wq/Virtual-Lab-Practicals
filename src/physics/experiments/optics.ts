import type { PhysExperiment, ItemDef } from '../types'
import { makeRng } from '../../core/rng'
import { crossing } from '../graph/fit'
import { mean, read, round } from './util'

const pins: ItemDef[] = [{ id: 'object-pin', label: 'Object pin' }, { id: 'image-pin', label: 'Image pin' }]
const bench: ItemDef[] = [{ id: 'optical-bench', label: 'Optical bench' }, { id: 'metre-scale', label: 'Metre scale' }]
const uSetting = (values: number[]) => ({ label: 'Object distance u', unit: 'm', values, min: 0.1, max: 0.5, step: 0.01 })
const uvCols = [
  { key: 'u', label: 'Object distance u (m)', unit: 'm', decimals: 2, measured: false },
  { key: 'v', label: 'Image distance v (m)', unit: 'm', decimals: 3, measured: true },
]

export const P2: PhysExperiment = {
  id: 'P2', title: 'Focal length of a convex lens (u–v graph)', aim: 'To determine the focal length of a convex lens by drawing a u–v graph.',
  principle: 'When parallel rays of light are incident on a convex lens, after refraction they meet at a point on the principal axis called the principal focus. The distance between the optical centre and the principal focus is the focal length.',
  principleKeywords: [['parallel rays'], ['principal axis', 'principal focus'], ['optical centre'], ['focal length']],
  formulas: [{ expr: 'f = (OA + OB)/4', terms: 'OA and OB are the distances from the origin to the point where the u–v curve meets the line u = v, and OA = OB = 2f' }],
  formulaTokens: ['(OA+OB)/4'],
  diagramParts: ['convex lens', 'object pin', 'image pin', 'optical centre', 'principal axis', 'u', 'v', 'L', 'P1', 'P2', 'O'],
  leftItems: pins, rightItems: [{ id: 'convex-lens', label: 'Convex lens' }, ...bench],
  required: ['object-pin', 'image-pin', 'convex-lens', 'optical-bench', 'metre-scale'],
  setting: uSetting([0.16, 0.18, 0.2, 0.22, 0.24, 0.26]), columns: uvCols, minRows: 5,
  simulate: seed => ({ f: round(makeRng(seed).range(0.09, 0.12), 3) }),
  measure: (t, u, rng) => ({ v: read((u * t.f) / (u - t.f), 0.002, 3, rng) }),
  reference: rows => { const s = [...rows].sort((a, b) => a.u - b.u); const x = crossing(s.map(r => r.u), s.map(r => r.v)); return x === null ? null : x / 2 },
  answer: t => t.f, answerLabel: 'Focal length f', answerUnit: 'm', answerTolerance: 0.08, readingTolerance: 0.05,
  graph: { x: 'u', y: 'v', title: 'v versus u', xLabel: 'u (m)', yLabel: 'v (m)', kind: 'curve' },
}

export const P5: PhysExperiment = {
  id: 'P5', title: 'Focal length of a concave mirror', aim: 'To determine the focal length of a concave mirror by finding the image distance for different object distances.',
  principle: 'When parallel rays of light are incident on a concave mirror, after reflection they meet at a point on the principal axis called the principal focus. The distance between the pole and the principal focus is the focal length.',
  principleKeywords: [['parallel rays'], ['principal axis', 'principal focus'], ['pole'], ['focal length']],
  formulas: [{ expr: 'f = uv/(u + v)', terms: 'u is the object distance and v is the image distance' }], formulaTokens: ['uv/(u+v)'],
  diagramParts: ['concave mirror', 'object pin', 'image pin', 'pole', 'principal axis', 'u', 'v', 'M', 'P1', 'P2', 'P'],
  leftItems: pins, rightItems: [{ id: 'concave-mirror', label: 'Concave mirror' }, ...bench],
  required: ['object-pin', 'image-pin', 'concave-mirror', 'optical-bench', 'metre-scale'],
  setting: uSetting([0.16, 0.17, 0.18, 0.19, 0.2]), columns: uvCols, minRows: 4,
  simulate: seed => ({ f: round(makeRng(seed).range(0.1, 0.12), 3) }),
  measure: (t, u, rng) => ({ v: read((u * t.f) / (u - t.f), 0.003, 3, rng) }),
  reference: rows => mean(rows.map(r => (r.u * r.v) / (r.u + r.v))),
  answer: t => t.f, answerLabel: 'Focal length f', answerUnit: 'm', answerTolerance: 0.06, readingTolerance: 0.05,
}

export const P12: PhysExperiment = {
  id: 'P12', title: 'Focal length of a convex mirror (using a convex lens)', aim: 'To find the focal length of a convex mirror using a convex lens.',
  principle: 'A ray of light incident normally on a convex mirror appears to come from its centre of curvature. When the image formed by the lens coincides with the object, the rays strike the mirror normally, so the distance MC gives the radius of curvature.',
  principleKeywords: [['normally', 'normal'], ['centre of curvature'], ['radius of curvature'], ['convex lens']],
  formulas: [{ expr: 'f = R/2', terms: 'R is the radius of curvature of the mirror (the distance MC) and f is its focal length' }], formulaTokens: ['f=R/2'],
  diagramParts: ['convex lens', 'convex mirror', 'object pin', 'image pin', 'optical centre', 'u', 'M', 'L', 'P1', 'P2', 'O', 'C'],
  leftItems: pins, rightItems: [{ id: 'convex-lens', label: 'Convex lens' }, { id: 'convex-mirror', label: 'Convex mirror' }, ...bench],
  required: ['object-pin', 'image-pin', 'convex-lens', 'convex-mirror', 'optical-bench', 'metre-scale'],
  setting: uSetting([0.25, 0.3, 0.35, 0.4]),
  columns: [
    { key: 'u', label: 'Object distance u (m)', unit: 'm', decimals: 2, measured: false },
    { key: 'R', label: 'Distance MC = R (m)', unit: 'm', decimals: 3, measured: true },
  ],
  minRows: 4,
  simulate: seed => { const r = makeRng(seed); return { lensF: round(r.range(0.18, 0.19), 3), R: round(r.range(0.24, 0.3), 3) } },
  measure: (t, _u, rng) => ({ R: read(t.R, 0.003, 3, rng) }),
  reference: rows => mean(rows.map(r => r.R)) / 2,
  answer: t => t.R / 2, answerLabel: 'Focal length f of the mirror', answerUnit: 'm', answerTolerance: 0.06, readingTolerance: 0.04,
}

const waterCols = [
  { key: 'w', label: 'Water (0 = without, 1 = with)', unit: '', decimals: 0, measured: false },
]
export const P9: PhysExperiment = {
  id: 'P9', title: 'Refractive index of water (concave mirror)', aim: 'To determine the refractive index of water using a concave mirror.',
  principle: 'When water is poured on a concave mirror of radius R, a plane convex water lens is formed. The mirror and the water lens together behave as a new concave mirror of radius R′. Finding R and R′ gives the refractive index of water.',
  principleKeywords: [['water lens', 'plano-convex', 'plane convex'], ['radius of curvature', 'radius'], ['concave mirror'], ['refractive index']],
  formulas: [{ expr: 'n = R/R′', terms: 'R is the radius of curvature of the concave mirror and R′ is the radius of curvature with water' }], formulaTokens: ['n=R/R′'],
  diagramParts: ['concave mirror', 'water', 'pin', 'principal axis', 'R', "R'", 'C', 'P'],
  leftItems: [{ id: 'water', label: 'Water' }, { id: 'pin', label: 'Pin' }],
  rightItems: [{ id: 'concave-mirror', label: 'Concave mirror' }, { id: 'metre-scale', label: 'Metre scale' }, { id: 'clamp-stand', label: 'Clamp stand' }],
  required: ['water', 'pin', 'concave-mirror', 'metre-scale', 'clamp-stand'],
  setting: { label: 'Concave mirror', unit: '', values: [0, 0, 1, 1], valueLabels: ['without water', 'without water', 'with water', 'with water'] },
  columns: [...waterCols, { key: 'R', label: 'Radius of curvature (cm)', unit: 'cm', decimals: 1, measured: true }], minRows: 4,
  simulate: seed => { const r = makeRng(seed); return { R: round(r.range(20, 30), 1), n: round(r.range(1.32, 1.34), 3) } },
  measure: (t, w, rng) => ({ R: read(w === 0 ? t.R : t.R / t.n, 0.15, 1, rng) }),
  reference: rows => { const a = rows.filter(r => r.w === 0).map(r => r.R), b = rows.filter(r => r.w === 1).map(r => r.R); return a.length && b.length ? mean(a) / mean(b) : null },
  answer: t => t.n, answerLabel: 'Refractive index of water', answerUnit: '', answerTolerance: 0.07, readingTolerance: 0.04,
}

export const P13: PhysExperiment = {
  id: 'P13', title: 'Refractive index of water (convex lens and plane mirror)', aim: 'To determine the refractive index of water using a convex lens and a plane mirror.',
  principle: 'A convex lens placed over a plane mirror forms an image on the object pin when the pin is at the focus. Water between the lens and the mirror forms a plano-concave water lens; the combination has a new focal length f′ from which the water lens focal length and the refractive index follow.',
  principleKeywords: [['convex lens'], ['plane mirror'], ['water lens', 'plano-concave', 'plane concave'], ['focal length']],
  formulas: [{ expr: 'fw = ff′/(f′ − f), n = 1 + R/fw', terms: 'f is the focal length of the lens, f′ is the focal length of the combination, fw is the focal length of the water lens (magnitude) and R is the radius of curvature of the lens' }],
  formulaTokens: ['n=1+R/fw'],
  diagramParts: ['convex lens', 'plane mirror', 'water', 'pin', 'f', "f'", 'L', 'MM', 'AB', 'O'],
  leftItems: [{ id: 'water', label: 'Water' }, { id: 'pin', label: 'Pin' }],
  rightItems: [{ id: 'convex-lens', label: 'Convex lens' }, { id: 'plane-mirror', label: 'Plane mirror' }, { id: 'metre-scale', label: 'Metre scale' }, { id: 'clamp-stand', label: 'Clamp stand' }],
  required: ['water', 'pin', 'convex-lens', 'plane-mirror', 'metre-scale', 'clamp-stand'],
  setting: { label: 'Lens on the plane mirror', unit: '', values: [0, 0, 1, 1], valueLabels: ['without water', 'without water', 'with water', 'with water'] },
  columns: [...waterCols, { key: 'F', label: 'Focal length (cm)', unit: 'cm', decimals: 1, measured: true }], minRows: 4,
  simulate: seed => {
    const r = makeRng(seed); const f = round(r.range(12, 18), 1); const n = round(r.range(1.32, 1.34), 3)
    const R = f /* equiconvex lens, glass n = 1.5 gives R = f */; const fw = R / (n - 1)
    return { f, n, R, fw, fc: 1 / (1 / f - 1 / fw) }
  },
  measure: (t, w, rng) => ({ F: read(w === 0 ? t.f : t.fc, 0.15, 1, rng) }),
  reference: (rows, t) => {
    const a = rows.filter(r => r.w === 0).map(r => r.F), b = rows.filter(r => r.w === 1).map(r => r.F)
    if (!a.length || !b.length) return null
    const f = mean(a), fc = mean(b); return 1 + t.R / ((f * fc) / (fc - f))
  },
  answer: t => t.n, answerLabel: 'Refractive index of water', answerUnit: '', answerTolerance: 0.07, readingTolerance: 0.04,
  given: t => [{ label: 'Radius of curvature of the lens R', value: `${t.R.toFixed(1)} cm` }],
}

const LC = 0.001, DIV = 0.05
const total = (main: number, v: number) => main + v * LC
export const P7: PhysExperiment = {
  id: 'P7', title: 'Refractive index of glass (shift method)', aim: 'To determine the refractive index of glass using the shift method with a travelling microscope.',
  principle: 'An object kept inside a denser medium appears shifted up when viewed normally from a rarer medium. The refractive index of glass with respect to air is the ratio of real thickness to apparent thickness of the slab.',
  principleKeywords: [['denser medium', 'glass slab', 'glass'], ['apparent'], ['real thickness', 'real depth'], ['normal shift', 'shift']],
  formulas: [{ expr: 'n = real thickness/apparent thickness = (R3 − R1)/(R3 − R2)', terms: 'R1 is the microscope reading on the ink mark without the slab, R2 on the shifted image with the slab, R3 on the top surface of the slab' }],
  formulaTokens: ['(R3−R1)/(R3−R2)'],
  diagramParts: ['glass slab', 'ink spot', 'travelling microscope', 'real depth', 'apparent depth', 'image', 'abcd', 'O', 'I', 'M', 'RD', 'AD'],
  leftItems: [{ id: 'glass-slab', label: 'Glass slab' }, { id: 'ink-paper', label: 'Paper with ink mark' }, { id: 'chalk', label: 'Chalk powder' }],
  rightItems: [{ id: 'travelling-microscope', label: 'Travelling microscope' }, { id: 'reading-lens', label: 'Reading lens' }],
  required: ['glass-slab', 'ink-paper', 'chalk', 'travelling-microscope', 'reading-lens'],
  setting: { label: 'Focus microscope on', unit: '', values: [1, 2, 3], valueLabels: ['R1: ink mark (no slab)', 'R2: image of ink mark (with slab)', 'R3: chalk powder on top surface'] },
  columns: [
    { key: 'k', label: 'Reading (1 = R1, 2 = R2, 3 = R3)', unit: '', decimals: 0, measured: false },
    { key: 'main', label: 'Main scale reading (cm)', unit: 'cm', decimals: 3, measured: true },
    { key: 'vdiv', label: 'Vernier division', unit: '', decimals: 0, measured: true },
  ],
  minRows: 3,
  readingValue: r => total(r.main, r.vdiv), readingAbs: 0.006,
  simulate: seed => {
    const r = makeRng(seed); const R1 = round(r.range(3.5, 4.5), 3), t = round(r.range(1.6, 2.0), 3), n = round(r.range(1.49, 1.53), 3)
    return { R1, t, n, R3: R1 + t, R2: R1 + t - t / n }
  },
  measure: (t, k, rng) => {
    const ideal = k === 1 ? t.R1 : k === 2 ? t.R2 : t.R3
    const v = rng ? rng.normal(ideal, 0.002) : ideal
    const main = Math.floor(v / DIV + 1e-9) * DIV; const vdiv = Math.min(49, Math.max(0, Math.round((v - main) / LC)))
    return { main: round(main, 3), vdiv }
  },
  reference: rows => {
    const g = (k: number) => { const r = rows.find(x => x.k === k); return r ? total(r.main, r.vdiv) : null }
    const [a, b, c] = [g(1), g(2), g(3)]; return a === null || b === null || c === null ? null : (c - a) / (c - b)
  },
  answer: t => t.n, answerLabel: 'Refractive index of glass', answerUnit: '', answerTolerance: 0.04, readingTolerance: 0.01,
  given: () => [{ label: 'Value of one main-scale division S', value: '1/20 cm = 0.05 cm' }, { label: 'Vernier divisions N', value: '50' }, { label: 'Least count LC = S/N', value: '0.001 cm' }],
}

export const P11: PhysExperiment = {
  id: 'P11', title: 'Angle of minimum deviation of a prism', aim: 'To determine the angle of minimum deviation for a prism by plotting a graph of angle of incidence versus angle of deviation.',
  principle: 'The angle between the incident ray direction and the emergent ray is the angle of deviation. In the minimum-deviation position the ray passes through the prism parallel to its base, and the deviation is least.',
  principleKeywords: [['angle of deviation', 'deviation'], ['minimum'], ['parallel to the base', 'parallel to base', 'symmetrical']],
  formulas: [{ expr: 'D = i + e − A', terms: 'i is the angle of incidence, e is the angle of emergence and A is the angle of the prism; Dm is the lowest point of the i–d graph' }],
  formulaTokens: ['D=i+e−A'],
  diagramParts: ['prism', 'incident ray', 'emergent ray', 'angle of incidence', 'angle of deviation', 'refracted ray', 'ABC', 'PO', 'RS', 'd', 'N'],
  leftItems: [{ id: 'white-paper', label: 'White sheet of paper' }, { id: 'drawing-pins', label: 'Drawing pins' }, { id: 'pencil', label: 'Pencil' }, { id: 'pins', label: 'Pins' }],
  rightItems: [{ id: 'prism', label: 'Glass prism' }, { id: 'drawing-board', label: 'Drawing board' }, { id: 'protractor', label: 'Protractor' }],
  required: ['white-paper', 'drawing-pins', 'pencil', 'pins', 'prism', 'drawing-board', 'protractor'],
  setting: { label: 'Angle of incidence i', unit: '°', values: [35, 40, 45, 50, 55, 60, 65], min: 30, max: 70, step: 1 },
  columns: [
    { key: 'i', label: 'Angle of incidence i (°)', unit: '°', decimals: 0, measured: false },
    { key: 'd', label: 'Angle of deviation d (°)', unit: '°', decimals: 1, measured: true },
  ],
  minRows: 6,
  simulate: seed => {
    const mu = round(makeRng(seed).range(1.5, 1.54), 3); const A = 60
    return { mu, A, Dm: (2 * Math.asin(mu * Math.sin((A / 2) * Math.PI / 180)) * 180) / Math.PI - A }
  },
  measure: (t, i, rng) => {
    const rad = Math.PI / 180, r1 = Math.asin(Math.sin(i * rad) / t.mu), r2 = t.A * rad - r1, e = Math.asin(t.mu * Math.sin(r2)) / rad
    return { d: round(rng ? Math.round(rng.normal(i + e - t.A, 0.3) * 2) / 2 : i + e - t.A, 1) }
  },
  reference: rows => Math.min(...rows.map(r => r.d)),
  answer: t => t.Dm, answerLabel: 'Angle of minimum deviation Dm', answerUnit: '°', answerTolerance: 0.04, readingTolerance: 0.03,
  graph: { x: 'i', y: 'd', title: 'd versus i', xLabel: 'Angle of incidence i (°)', yLabel: 'Angle of deviation d (°)', kind: 'min' },
  given: t => [{ label: 'Angle of the prism A', value: `${t.A}°` }],
}
