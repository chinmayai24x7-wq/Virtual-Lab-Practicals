/**
 * Slow (and fast-but-not-equilibrium) reactions: redox, metal dissolution, air oxidation.
 * Each reaction has a rate law with Arrhenius temperature dependence and a stoichiometry written in solver
 * components; the integrator clamps each step to the limiting reagent, so very fast reactions (MnO4-/Fe2+)
 * behave as instantaneous without stiffness problems.
 *
 * Rate constants: MnO4-/oxalate after Kovacs, Fisher & Kristof, J. Phys. Chem. A 108, 4096 (2004) and the
 * classic Launer & Yost autocatalysis (k ~ uncatalysed + Mn(II)-catalysed term; Ea ~ 100 kJ/mol, est. from the
 * observed 'slow cold, fast at 60 C' behaviour); Fe(II)/NO3-
 * and Fe(II)-NO from Kustin, Taub & Weinstock, Inorg. Chem. 5, 1079 (1966); Mn(OH)2 air oxidation from Morgan
 * (1967). Where literature gives only qualitative behaviour (Cu + conc. acids, HBr + conc. H2SO4) the constants
 * are estimates chosen to give the observed time scale in a test tube; they are marked "est." below.
 */
import { CI, SP, SOL, type CompId } from './species'
import type { Comp } from './reagents'

export interface KinCtx {
  c(sp: string): number           // species concentration, mol/L
  tot(comp: CompId): number        // total concentration of a component, mol/L
  aH: number                       // proton activity (with Hammett boost)
  TK: number
  V: number                        // L
  solid(id: string): number        // mol
  inert(id: string): number        // mol
  cuArea: number                   // cm^2 of copper metal
  top: boolean                     // layer touches air
}
export interface Reaction {
  id: string; equation: string; why: string
  delta: Comp; inert?: Record<string, number>; solid?: Record<string, number>
  rate(k: KinCtx): number          // extent per second, mol/s
}

const R = 8.314462618e-3
export const arr = (k25: number, Ea: number, TK: number) => k25 * Math.exp(-(Ea / R) * (1 / TK - 1 / 298.15))
const fAcid = (aH: number) => aH / (aH + 1e-3)
const h2so4Molecular = (k: KinCtx) => { const f = (k.aH * 1e-3) / (1 + k.aH * 1e-3); return k.tot('SO4') * f }

export const REACTIONS: Reaction[] = [
  {
    id: 'MnO4-Fe2-acid', equation: 'MnO4- + 5Fe2+ + 8H+ -> Mn2+ + 5Fe3+ + 4H2O',
    why: 'Permanganate oxidises iron(II) to iron(III) almost instantly in acid; its purple colour is used up until no Fe2+ is left.',
    delta: { MnO4: -1, Fe2: -5, Fe3: 5, Mn: 1, H: -8 },
    rate: k => 1e6 * k.tot('MnO4') * k.tot('Fe2') * fAcid(k.aH) * k.V,
  },
  {
    id: 'MnO4-Fe2-neutral', equation: 'MnO4- + 3Fe2+ + 4H+ -> MnO2 + 3Fe3+ + 2H2O',
    why: 'Without enough acid, permanganate is only reduced to brown manganese dioxide.',
    delta: { MnO4: -1, Fe2: -3, Fe3: 3, H: -4 }, inert: { MnO2: 1 },
    rate: k => 1e5 * k.tot('MnO4') * k.tot('Fe2') * (1 - fAcid(k.aH)) * k.V,
  },
  {
    id: 'MnO4-oxalate', equation: '2MnO4- + 5H2C2O4 + 6H+ -> 2Mn2+ + 10CO2 + 8H2O',
    why: 'Oxalic acid reduces permanganate slowly when cold; the Mn2+ formed catalyses the reaction (autocatalysis) and heating to 50-60 C makes it fast.',
    delta: { MnO4: -2, C2O4: -5, Mn: 2, CO3: 10, H: 4 },
    // uncatalysed k ~10 /M/s and Mn(II)-catalysed ~1e5 /M^2/s at 55 C, Ea ~100 kJ/mol (strong temperature dependence)
    rate: k => 0.5 * (arr(0.25, 100, k.TK) + arr(2.5e3, 100, k.TK) * k.tot('Mn')) * k.tot('MnO4') * k.tot('C2O4') * fAcid(k.aH) * k.V,
  },
  {
    id: 'MnO4-iodide', equation: '2MnO4- + 10I- + 16H+ -> 2Mn2+ + 5I2 + 8H2O',
    why: 'Acidified permanganate oxidises iodide to iodine (brown).',
    delta: { MnO4: -2, I: -10, Mn: 2, I2: 5, H: -16 },
    rate: k => 0.5 * 1e5 * k.tot('MnO4') * k.tot('I') * fAcid(k.aH) * k.V,
  },
  {
    id: 'MnO4-chloride', equation: '2MnO4- + 10Cl- + 16H+ -> 2Mn2+ + 5Cl2 + 8H2O',
    why: 'Permanganate oxidises chloride to chlorine only in strongly acidic (concentrated HCl) solution. (est.)',
    delta: { MnO4: -2, Cl: -10, Mn: 2, Cl2: 5, H: -16 },
    rate: k => 0.5 * Math.min(1e6, 1e-4 * k.aH * k.aH) * k.tot('MnO4') * k.tot('Cl') * k.V,
  },
  {
    id: 'MnO4-bromide', equation: '2MnO4- + 10Br- + 16H+ -> 2Mn2+ + 5Br2 + 8H2O',
    why: 'Acidified permanganate oxidises bromide to bromine. (est.)',
    delta: { MnO4: -2, Br: -10, Mn: 2, Br2: 5, H: -16 },
    rate: k => 0.5 * Math.min(1e6, 1e-1 * k.aH * k.aH) * k.tot('MnO4') * k.tot('Br') * k.V,
  },
  {
    id: 'Fe2-nitrate', equation: '3Fe2+ + NO3- + 4H+ -> 3Fe3+ + NO + 2H2O',
    why: 'In strongly acidic conditions (where concentrated H2SO4 meets the solution) iron(II) reduces nitrate to nitric oxide.',
    delta: { Fe2: -3, NO3: -1, Fe3: 3, NO: 1, H: -4 },
    rate: k => 1e-4 * k.tot('Fe2') * k.c('HNO3') * Math.min(k.aH, 1e6) * k.V,
  },
  {
    id: 'HBr-H2SO4', equation: '2HBr + H2SO4 -> Br2 + SO2 + 2H2O',
    why: 'Concentrated sulphuric acid is an oxidising agent: it turns hydrogen bromide into reddish-brown bromine and is itself reduced to SO2. (est.)',
    delta: { Br: -2, SO4: -1, SO3: 1, Br2: 1, H: -2 },
    rate: k => 0.5 * arr(0.5, 60, k.TK) * k.c('HBr') * h2so4Molecular(k) * k.V,
  },
  {
    id: 'Cu-HNO3-conc', equation: 'Cu + 4HNO3 -> Cu(NO3)2 + 2NO2 + 2H2O',
    why: 'Copper is oxidised by nitric acid in concentrated acid; nitrogen dioxide (reddish-brown) is given off. (est.)',
    delta: { Cu: 1, NO3: -2, NO2: 2, H: -4 }, inert: { Cu: -1 },
    rate: k => (Math.log10(k.aH) > 1.5 ? 1 : 0) * arr(2e-6, 40, k.TK) * k.cuArea * k.c('HNO3'),
  },
  {
    id: 'Cu-HNO3-dil', equation: '3Cu + 8HNO3 -> 3Cu(NO3)2 + 2NO + 4H2O',
    why: 'Dilute nitric acid gives colourless NO with copper; it turns brown (NO2) in air at the mouth of the tube. (est.)',
    delta: { Cu: 3, NO3: -2, NO: 2, H: -8 }, inert: { Cu: -3 },
    rate: k => (Math.log10(k.aH) > 1.5 ? 0 : 1) * arr(2e-6, 40, k.TK) * k.cuArea * k.c('HNO3') / 3,
  },
  {
    id: 'Cu-H2SO4-hot', equation: 'Cu + 2H2SO4 -> CuSO4 + SO2 + 2H2O',
    why: 'Hot concentrated sulphuric acid oxidises copper, giving SO2 (colourless, suffocating smell). (est.)',
    delta: { Cu: 1, SO4: -1, SO3: 1, H: -2 }, inert: { Cu: -1 },
    rate: k => arr(1e-11, 100, k.TK) * k.cuArea * h2so4Molecular(k),
  },
  {
    id: 'MnOH2-air', equation: '2Mn(OH)2 + O2 -> 2MnO(OH)2',
    why: 'White manganese(II) hydroxide is oxidised by air to brown hydrated manganese(IV) oxide.',
    delta: { Mn: -1, H: 2 }, solid: { 'Mn(OH)2': -1 }, inert: { MnO2: 1 },
    rate: k => 0.02 * (k.top ? 1 : 0.2) * k.solid('Mn(OH)2'),
  },
  {
    id: 'FeOH2-air', equation: '4Fe(OH)2 + O2 + 2H2O -> 4Fe(OH)3',
    why: 'Dirty-green iron(II) hydroxide is oxidised by air to reddish-brown iron(III) hydroxide.',
    delta: { Fe2: -1, Fe3: 1, H: -1 }, solid: { 'Fe(OH)2': -1 },
    rate: k => 0.01 * (k.top ? 1 : 0.2) * k.solid('Fe(OH)2'),
  },
  {
    id: 'Ag-Cu', equation: 'Cu + 2Ag+ -> Cu2+ + 2Ag',
    why: 'Copper displaces silver (more reactive metal displaces less reactive): grey silver forms and the solution turns blue.',
    delta: { Ag: -2, Cu: 1 }, inert: { Cu: -1, Ag: 2 },
    rate: k => 1e-4 * k.cuArea * k.tot('Ag'),
  },
  {
    id: 'Cl2-iodide', equation: 'Cl2 + 2I- -> 2Cl- + I2',
    why: 'Chlorine displaces iodine from iodide.',
    delta: { Cl2: -1, I: -2, Cl: 2, I2: 1 },
    rate: k => 1e6 * k.tot('Cl2') * k.tot('I') * k.V,
  },
  {
    id: 'Br2-iodide', equation: 'Br2 + 2I- -> 2Br- + I2',
    why: 'Bromine displaces iodine from iodide.',
    delta: { Br2: -1, I: -2, Br: 2, I2: 1 },
    rate: k => 1e6 * k.tot('Br2') * k.tot('I') * k.V,
  },
  {
    id: 'Fe3-iodide', equation: '2Fe3+ + 2I- -> 2Fe2+ + I2',
    why: 'Iron(III) oxidises iodide to iodine.',
    delta: { Fe3: -2, I: -2, Fe2: 2, I2: 1 },
    rate: k => 10 * k.tot('Fe3') * k.tot('I') * k.tot('I') * k.V,
  },
]

export const REACTION_BY_ID = Object.fromEntries(REACTIONS.map(r => [r.id, r]))
// validate ids at load time
for (const r of REACTIONS) {
  for (const k of Object.keys(r.delta)) if (CI[k as CompId] === undefined) throw new Error(`bad comp ${k} in ${r.id}`)
  for (const k of Object.keys(r.solid ?? {})) if (SOL[k] === undefined) throw new Error(`bad solid ${k} in ${r.id}`)
}
void SP
