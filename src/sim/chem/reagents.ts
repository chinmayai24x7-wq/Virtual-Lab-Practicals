/**
 * Reagent shelf: what each bottle physically contains, in terms of solver components.
 * Concentrations are the usual Indian school-lab bench strengths (Vogel, Qualitative Inorganic Analysis, Appendix:
 * dilute acids/alkalis ~2 M, BaCl2 5-10 %, AgNO3 0.1 M, K2CrO4 5 %, (NH4)2C2O4 ~4 %, Nessler's reagent, lime water).
 */
import { CI, type CompId } from './species'
import { molarMass } from './formula'

export type Comp = Partial<Record<CompId, number>>

export interface FormulaInfo { comp: Comp; /** insoluble solid phase it is (only for solids) */ phase?: string; M?: number; inert?: string }

/** Composition per formula unit. */
export const FORMULAS: Record<string, FormulaInfo> = {
  H2O: { comp: {} },
  HCl: { comp: { H: 1, Cl: 1 } },
  H2SO4: { comp: { H: 2, SO4: 1 } },
  HNO3: { comp: { H: 1, NO3: 1 } },
  CH3COOH: { comp: { H: 1, Ac: 1 } },
  CH3COONa: { comp: { Na: 1, Ac: 1 } },
  NaOH: { comp: { Na: 1, H: -1 } },
  KOH: { comp: { K: 1, H: -1 } },
  NH3: { comp: { NH3: 1 } },
  NH4Cl: { comp: { NH3: 1, H: 1, Cl: 1 } },
  NH4Br: { comp: { NH3: 1, H: 1, Br: 1 } },
  NH4NO3: { comp: { NH3: 1, H: 1, NO3: 1 } },
  '(NH4)2CO3': { comp: { NH3: 2, H: 2, CO3: 1 } },
  '(NH4)2SO4': { comp: { NH3: 2, H: 2, SO4: 1 } },
  '(NH4)2C2O4': { comp: { NH3: 2, H: 2, C2O4: 1 } },
  '(NH4)2Fe(SO4)2': { comp: { NH3: 2, H: 2, Fe2: 1, SO4: 2 } },
  Na2CO3: { comp: { Na: 2, CO3: 1 } },
  NaHCO3: { comp: { Na: 1, H: 1, CO3: 1 } },
  NaCl: { comp: { Na: 1, Cl: 1 } },
  NaBr: { comp: { Na: 1, Br: 1 } },
  KBr: { comp: { K: 1, Br: 1 } },
  NaNO3: { comp: { Na: 1, NO3: 1 } },
  KNO3: { comp: { K: 1, NO3: 1 } },
  LiCl: { comp: { Li: 1, Cl: 1 } },
  KCl: { comp: { K: 1, Cl: 1 } },
  BaCl2: { comp: { Ba: 1, Cl: 2 } },
  'Ba(NO3)2': { comp: { Ba: 1, NO3: 2 } },
  'Sr(NO3)2': { comp: { Sr: 1, NO3: 2 } },
  SrCl2: { comp: { Sr: 1, Cl: 2 } },
  CaCl2: { comp: { Ca: 1, Cl: 2 } },
  AgNO3: { comp: { Ag: 1, NO3: 1 } },
  K2CrO4: { comp: { K: 2, CrO4: 1 } },
  K2Cr2O7: { comp: { K: 2, CrO4: 2, H: 2 } },
  'Pb(CH3COO)2': { comp: { Pb: 1, Ac: 2 } },
  'Pb(NO3)2': { comp: { Pb: 1, NO3: 2 } },
  KI: { comp: { K: 1, I: 1 } },
  KSCN: { comp: { K: 1, SCN: 1 } },
  FeSO4: { comp: { Fe2: 1, SO4: 1 } },
  FeCl3: { comp: { Fe3: 1, Cl: 3 } },
  KMnO4: { comp: { K: 1, MnO4: 1 } },
  H2C2O4: { comp: { H: 2, C2O4: 1 } },
  Na2HPO4: { comp: { Na: 2, H: 1, PO4: 1 } },
  K2HgI4: { comp: { K: 2, Hg: 1, I: 4 } },
  'Ca(OH)2': { comp: { Ca: 1, H: -2 } },
  H2S: { comp: { H: 2, S: 1 } },
  CuSO4: { comp: { Cu: 1, SO4: 1 } },
  'CuSO4·5H2O': { comp: { Cu: 1, SO4: 1 } },
  'Al2(SO4)3': { comp: { Al: 2, SO4: 3 } },
  MnSO4: { comp: { Mn: 1, SO4: 1 } },
  ZnSO4: { comp: { Zn: 1, SO4: 1 } },
  MgSO4: { comp: { Mg: 1, SO4: 1 } },
  MgCl2: { comp: { Mg: 1, Cl: 2 } },
  ZnCO3: { comp: { Zn: 1, CO3: 1 }, phase: 'ZnCO3' },
  CaCO3: { comp: { Ca: 1, CO3: 1 }, phase: 'CaCO3' },
  MgCO3: { comp: { Mg: 1, CO3: 1 }, phase: 'MgCO3' },
  Cu: { comp: {}, inert: 'Cu', M: 63.546 },
  // indicators: modelled as weak acids; molar masses of the real dyes
  HPP: { comp: { H: 1, PP: 1 }, M: 318.3 },
  NaMO: { comp: { Na: 1, MO: 1 }, M: 327.3 },
  HLit: { comp: { H: 1, Lit: 1 }, M: 300 },
}
export const formulaMass = (f: string) => FORMULAS[f]?.M ?? molarMass(f)

/**
 * Integral heat of solution of solids, kJ/mol (positive = solution cools). CRC "Enthalpy of solution of electrolytes".
 * Shelf salts are lab-grade hydrates (MgSO4.7H2O, ZnSO4.7H2O, BaCl2.2H2O, SrCl2.6H2O), so the hydrate values are used;
 * MnSO4.H2O and Al2(SO4)3.18H2O have no reliable tabulated value here and are taken as 0.
 */
export const DH_SOLN: Record<string, number> = {
  NH4Cl: 14.78, NH4Br: 16.78, NH4NO3: 25.69, 'Ba(NO3)2': 40.38, 'Sr(NO3)2': 17.7, BaCl2: 20.6, SrCl2: 31.0,
  MgSO4: 16.1, ZnSO4: 17.8, KNO3: 34.89, NaCl: 3.88, KCl: 17.22, KI: 20.33, 'CuSO4·5H2O': 11.5,
}

export interface Recipe {
  id: string; label: string; kind: 'solution' | 'solid' | 'indicator'; hazard?: string[]
  solutes: { f: string; M: number }[]     // solutions: molarity of each formula
  density: number                         // g/mL (solutions)
  formula?: string                        // solids
  colour?: [number, number, number]; state?: 'crystalline' | 'amorphous'
}

const sol = (id: string, label: string, solutes: [string, number][], opts: Partial<Recipe> = {}): Recipe => ({
  id, label, kind: 'solution', solutes: solutes.map(([f, M]) => ({ f, M })),
  density: opts.density ?? 1 + solutes.reduce((s, [f, M]) => s + 0.04 * M * Math.min(3, formulaMass(f) / 60), 0), ...opts,
})
const solid = (formula: string, label: string, colour: [number, number, number] = [0.97, 0.97, 0.96], state: Recipe['state'] = 'crystalline', hazard?: string[]): Recipe => ({
  id: `solid:${formula}`, label, kind: 'solid', solutes: [], density: 2, formula, colour, state, hazard,
})

export const SHELF_RECIPES: Recipe[] = [
  sol('reagent:H2O(l)', 'Distilled water', [], { density: 0.997 }),
  sol('reagent:HCl(aq,2M)', 'Dilute hydrochloric acid', [['HCl', 2]], { hazard: ['corrosive'], density: 1.03 }),
  sol('reagent:HCl(aq,11.6M)', 'Concentrated hydrochloric acid', [['HCl', 11.6]], { hazard: ['corrosive', 'fuming'], density: 1.18 }),
  sol('reagent:H2SO4(aq,1M)', 'Dilute sulphuric acid', [['H2SO4', 1]], { hazard: ['corrosive'], density: 1.06 }),
  sol('reagent:H2SO4(aq,18.4M)', 'Concentrated sulphuric acid', [['H2SO4', 18.4]], { hazard: ['corrosive', 'dehydrating'], density: 1.84 }),
  sol('reagent:HNO3(aq,2M)', 'Dilute nitric acid', [['HNO3', 2]], { hazard: ['corrosive', 'oxidiser'], density: 1.07 }),
  sol('reagent:HNO3(aq,15.8M)', 'Concentrated nitric acid', [['HNO3', 15.8]], { hazard: ['corrosive', 'oxidiser', 'fuming'], density: 1.41 }),
  sol('reagent:CH3COOH(aq,2M)', 'Dilute acetic acid', [['CH3COOH', 2]], { hazard: ['irritant'], density: 1.01 }),
  sol('reagent:NaOH(aq,2M)', 'Sodium hydroxide solution', [['NaOH', 2]], { hazard: ['corrosive'], density: 1.08 }),
  sol('reagent:NH3(aq,2M)', 'Ammonium hydroxide (dilute)', [['NH3', 2]], { hazard: ['irritant'], density: 0.98 }),
  sol('reagent:NH3(aq,14.8M)', 'Ammonium hydroxide (concentrated, liquor ammonia)', [['NH3', 14.8]], { hazard: ['corrosive', 'irritant'], density: 0.9 }),
  sol('reagent:NH4Cl(aq,2M)', 'Ammonium chloride solution', [['NH4Cl', 2]]),
  sol('reagent:(NH4)2CO3(aq,1M)', 'Ammonium carbonate solution', [['(NH4)2CO3', 1]]),
  sol('reagent:(NH4)2SO4(aq,1M)', 'Ammonium sulphate solution', [['(NH4)2SO4', 1]]),
  sol('reagent:(NH4)2C2O4(aq,0.25M)', 'Ammonium oxalate solution', [['(NH4)2C2O4', 0.25]], { hazard: ['harmful'] }),
  sol('reagent:Na2CO3(aq,1M)', 'Sodium carbonate solution', [['Na2CO3', 1]], { hazard: ['irritant'] }),
  sol('reagent:BaCl2(aq,0.25M)', 'Barium chloride solution', [['BaCl2', 0.25]], { hazard: ['toxic'] }),
  sol('reagent:AgNO3(aq,0.1M)', 'Silver nitrate solution', [['AgNO3', 0.1]], { hazard: ['corrosive', 'stains skin'] }),
  sol('reagent:K2CrO4(aq,0.25M)', 'Potassium chromate solution', [['K2CrO4', 0.25]], { hazard: ['toxic', 'oxidiser'] }),
  sol('reagent:Pb(CH3COO)2(aq,0.25M)', 'Lead acetate solution', [['Pb(CH3COO)2', 0.25], ['CH3COOH', 0.1]], { hazard: ['toxic'] }),
  sol('reagent:KI(aq,0.5M)', 'Potassium iodide solution', [['KI', 0.5]]),
  sol('reagent:KSCN(aq,0.5M)', 'Potassium thiocyanate solution', [['KSCN', 0.5]], { hazard: ['harmful'] }),
  sol('reagent:NaCl(aq,1M)', 'Sodium chloride solution', [['NaCl', 1]]),
  sol('reagent:CuSO4(aq,0.5M)', 'Copper sulphate solution', [['CuSO4', 0.5]], { hazard: ['harmful'] }),
  sol('reagent:FeSO4(aq,0.5M)', "Ferrous sulphate solution (freshly prepared, acidified)", [['FeSO4', 0.5], ['H2SO4', 0.05]]),
  sol("reagent:(NH4)2Fe(SO4)2(aq,0.1M)", "Ferrous ammonium sulphate (Mohr's salt), 0.1 M standard", [['(NH4)2Fe(SO4)2', 0.1], ['H2SO4', 0.05]]),
  sol('reagent:KMnO4(aq,0.02M)', 'Potassium permanganate solution', [['KMnO4', 0.02]], { hazard: ['oxidiser'] }),
  sol('reagent:H2C2O4(aq,0.1M)', 'Oxalic acid, 0.1 M standard', [['H2C2O4', 0.1]], { hazard: ['harmful'] }),
  sol('reagent:Na2HPO4(aq,0.5M)', 'Disodium hydrogen phosphate solution', [['Na2HPO4', 0.5]]),
  sol('reagent:Nessler', "Nessler's reagent", [['K2HgI4', 0.09], ['KI', 0.6], ['KOH', 2.5]], { hazard: ['toxic', 'corrosive'], density: 1.15 }),
  sol('reagent:Ca(OH)2(aq,0.02M)', 'Lime water', [['Ca(OH)2', 0.02]]),
  sol('reagent:H2S(aq,0.1M)', 'Hydrogen sulphide water', [['H2S', 0.1]], { hazard: ['toxic gas'] }),
  sol('indicator:phenolphthalein', 'Phenolphthalein indicator', [['HPP', 0.0157]], { density: 0.8 }),
  sol('indicator:methyl-orange', 'Methyl orange indicator', [['NaMO', 0.003]]),
  sol('indicator:litmus', 'Litmus solution', [['HLit', 0.002]]),
  solid('Cu', 'Copper turnings', [0.72, 0.42, 0.25]),
  solid('NH4Cl', 'Ammonium chloride (solid)'),
  solid('NH4Br', 'Ammonium bromide', undefined, 'crystalline'),
  solid('Al2(SO4)3', 'Aluminium sulphate'),
  solid('MnSO4', 'Manganese sulphate', [0.96, 0.86, 0.86]),
  solid('ZnSO4', 'Zinc sulphate'),
  solid('ZnCO3', 'Zinc carbonate', undefined, 'amorphous'),
  solid('BaCl2', 'Barium chloride', undefined, 'crystalline', ['toxic']),
  solid('Ba(NO3)2', 'Barium nitrate', undefined, 'crystalline', ['toxic', 'oxidiser']),
  solid('Sr(NO3)2', 'Strontium nitrate', undefined, 'crystalline', ['oxidiser']),
  solid('SrCl2', 'Strontium chloride'),
  solid('CaCO3', 'Calcium carbonate', undefined, 'amorphous'),
  solid('MgSO4', 'Magnesium sulphate'),
  solid('MgCO3', 'Magnesium carbonate', undefined, 'amorphous'),
]
for (const r of SHELF_RECIPES) if (r.id.startsWith('indicator:')) r.kind = 'indicator'

/** The 13 KSEAB salts (v1 `src/data/salts.ts` ids -> engine solid reagent ids). */
export const SALT_REAGENTS: Record<string, string> = {
  NH4Br: 'solid:NH4Br', NH4Cl: 'solid:NH4Cl', Al2SO43: 'solid:Al2(SO4)3', MnSO4: 'solid:MnSO4', ZnSO4: 'solid:ZnSO4', ZnCO3: 'solid:ZnCO3',
  BaCl2: 'solid:BaCl2', BaNO32: 'solid:Ba(NO3)2', SrNO32: 'solid:Sr(NO3)2', SrCl2: 'solid:SrCl2', CaCO3: 'solid:CaCO3', MgSO4: 'solid:MgSO4', MgCO3: 'solid:MgCO3',
}

const BY_ID = new Map(SHELF_RECIPES.map(r => [r.id, r]))

/** Resolve an id, including parameterised ones like 'reagent:KMnO4(aq,0.0198M)' or 'solid:CuSO4·5H2O'. */
export function findRecipe(id: string): Recipe | undefined {
  const hit = BY_ID.get(id); if (hit) return hit
  const m = /^reagent:(.+)\(aq,([0-9.eE+-]+)M\)$/.exec(id)
  if (m && FORMULAS[m[1]]) { const r = sol(id, `${m[1]} solution`, [[m[1], Number(m[2])]]); BY_ID.set(id, r); return r }
  const s = /^solid:(.+)$/.exec(id)
  if (s && FORMULAS[s[1]]) { const r = solid(s[1], s[1]); BY_ID.set(id, r); return r }
  return undefined
}

/** Moles of each component in `mL` of a solution recipe, and water moles and mass. */
export function solutionContents(r: Recipe, mL: number): { tot: Float64Array; water: number; mass: number } {
  const tot = new Float64Array(Object.keys(CI).length)
  const L = mL / 1000
  let soluteMass = 0
  for (const { f, M } of r.solutes) {
    const info = FORMULAS[f]; const mol = M * L
    soluteMass += mol * formulaMass(f)
    for (const [k, v] of Object.entries(info.comp)) tot[CI[k as CompId]] += (v as number) * mol
  }
  const mass = r.density * mL
  return { tot, water: Math.max(0, mass - soluteMass) / 18.015, mass }
}
