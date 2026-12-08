/**
 * Species database for the aqueous chemistry engine.
 *
 * Every number here is data, not a per-experiment script. Conventions:
 *  - Components are the "master species" of the equilibrium solver (free ions / neutral molecules).
 *  - A species is formed from components: species = sum(nu_j * component_j), with log10 K at 25 C, I = 0.
 *    Hydrolysis is written with H+ released (component 'H' with negative coefficient).
 *  - dH is the formation enthalpy from components (kJ/mol), used for van't Hoff and reaction heat.
 *  - eps = molar absorptivity [red ~620 nm, green ~540 nm, blue ~450 nm] in L mol^-1 cm^-1, used with
 *    Beer-Lambert (A = eps * c * l) to make colour deepen with concentration and path length.
 */

export const COMP_IDS = [
  'H', 'Na', 'K', 'Li', 'NH3', 'Ag', 'Ba', 'Sr', 'Ca', 'Mg', 'Zn', 'Mn', 'Al', 'Cu', 'Fe2', 'Fe3', 'Pb', 'Hg',
  'Cl', 'Br', 'I', 'NO3', 'SO4', 'CO3', 'C2O4', 'Ac', 'PO4', 'CrO4', 'MnO4', 'S', 'SO3', 'SCN',
  'NO', 'NO2', 'Cl2', 'Br2', 'I2', 'PP', 'MO', 'Lit',
] as const
export type CompId = (typeof COMP_IDS)[number]
export const NC = COMP_IDS.length
export const CI = Object.fromEntries(COMP_IDS.map((c, i) => [c, i])) as Record<CompId, number>

const Z: Record<CompId, number> = {
  H: 1, Na: 1, K: 1, Li: 1, NH3: 0, Ag: 1, Ba: 2, Sr: 2, Ca: 2, Mg: 2, Zn: 2, Mn: 2, Al: 3, Cu: 2, Fe2: 2, Fe3: 3, Pb: 2, Hg: 2,
  Cl: -1, Br: -1, I: -1, NO3: -1, SO4: -2, CO3: -2, C2O4: -2, Ac: -1, PO4: -3, CrO4: -2, MnO4: -1, S: -2, SO3: -2, SCN: -1,
  NO: 0, NO2: 0, Cl2: 0, Br2: 0, I2: 0, PP: -1, MO: -1, Lit: -1,
}
export const COMP_Z = COMP_IDS.map(c => Z[c])

/** Human-readable names, used only by explain() for the post-lab debrief (never by observe()). */
export const COMP_NAME: Record<CompId, string> = {
  H: 'H+', Na: 'Na+', K: 'K+', Li: 'Li+', NH3: 'NH3', Ag: 'Ag+', Ba: 'Ba2+', Sr: 'Sr2+', Ca: 'Ca2+', Mg: 'Mg2+', Zn: 'Zn2+', Mn: 'Mn2+',
  Al: 'Al3+', Cu: 'Cu2+', Fe2: 'Fe2+', Fe3: 'Fe3+', Pb: 'Pb2+', Hg: 'Hg2+', Cl: 'Cl-', Br: 'Br-', I: 'I-', NO3: 'NO3-', SO4: 'SO4^2-',
  CO3: 'CO3^2-', C2O4: 'C2O4^2-', Ac: 'CH3COO-', PO4: 'PO4^3-', CrO4: 'CrO4^2-', MnO4: 'MnO4-', S: 'S^2-', SO3: 'SO3^2-', SCN: 'SCN-',
  NO: 'NO', NO2: 'NO2', Cl2: 'Cl2', Br2: 'Br2', I2: 'I2', PP: 'phenolphthalein (pink form)', MO: 'methyl orange (yellow form)', Lit: 'litmus (blue form)',
}

export type Eps = [number, number, number]
export interface SpeciesDef { id: string; name: string; nu: Float64Array; logK: number; dH: number; z: number; eps?: Eps }

function parseSpec(spec: string): Float64Array {
  const nu = new Float64Array(NC)
  for (const tok of spec.trim().split(/\s+/)) {
    const [c, n] = tok.split(':')
    const i = CI[c as CompId]
    if (i === undefined) throw new Error(`unknown component ${c}`)
    nu[i] += n === undefined ? 1 : Number(n)
  }
  return nu
}

type RawSp = [id: string, spec: string, logK: number, dH?: number, eps?: Eps, name?: string]

/*
 * Formation constants. Sources (25 C, I = 0 unless stated):
 *  - Acids, bases, complexes: Smith & Martell, NIST Critical Stability Constants (SRD 46); CRC Handbook 97th ed. (pKa table).
 *  - Hydrolysis of metal ions: Baes & Mesmer, The Hydrolysis of Cations (1976).
 *  - H2S pKa2 = 13.9 is the older value used by Lange's Handbook so that it stays consistent with the
 *    Lange sulfide Ksp values below.
 *  - Strong-acid pKa (HCl -6, HBr -9, HNO3 -1.4): CRC / Perrin; they only matter in concentrated acid.
 * Absorptivities: lambda_max and epsilon from CRC / Lever, Inorganic Electronic Spectroscopy, and indicator
 * data sheets; the 3-band split (R, G, B) is an estimate from published spectra.
 */
const RAW_SPECIES: RawSp[] = [
  // water and simple acids/bases
  ['OH', 'H:-1', -13.997, 55.84, undefined, 'OH-'],
  ['NH4', 'NH3 H', 9.244, -52.21, undefined, 'NH4+'],
  ['HCO3', 'CO3 H', 10.329, -14.7, undefined, 'HCO3-'],
  ['CO2', 'CO3 H:2', 16.681, -23.85, undefined, 'CO2(aq)'],
  ['HSO4', 'SO4 H', 1.99, 22.4, undefined, 'HSO4-'],
  ['HC2O4', 'C2O4 H', 4.266, -3.0, undefined, 'HC2O4-'],
  ['H2C2O4', 'C2O4 H:2', 5.516, -3.0, undefined, 'H2C2O4'],
  ['HAc', 'Ac H', 4.756, 0.4, undefined, 'CH3COOH'],
  ['HPO4', 'PO4 H', 12.35, -14.7, undefined, 'HPO4^2-'],
  ['H2PO4', 'PO4 H:2', 19.55, -18.9, undefined, 'H2PO4-'],
  ['H3PO4', 'PO4 H:3', 21.70, -11.0, undefined, 'H3PO4'],
  ['HCrO4', 'CrO4 H', 6.51, 2.0, [0, 10, 330], 'HCrO4-'],
  ['Cr2O7', 'CrO4:2 H:2', 14.56, -15, [0, 40, 700], 'Cr2O7^2-'],
  ['HS', 'S H', 13.9, -50, undefined, 'HS-'],
  ['H2S', 'S H:2', 20.92, -72, undefined, 'H2S(aq)'],
  ['HSO3', 'SO3 H', 7.2, 3.6, undefined, 'HSO3-'],
  ['SO2', 'SO3 H:2', 9.06, -13, undefined, 'SO2(aq)'],
  ['HNO3', 'NO3 H', -1.4, 0, undefined, 'HNO3 (molecular)'],
  ['HCl', 'Cl H', -6.0, 0, undefined, 'HCl (molecular)'],
  ['HBr', 'Br H', -9.0, 0, undefined, 'HBr (molecular)'],
  ['HSCN', 'SCN H', -1.0, 0, undefined, 'HSCN'],
  // indicators (single-step model): phenolphthalein pKa 9.4, methyl orange 3.46, litmus ~6.5
  ['HPP', 'PP H', 9.4, 0, undefined, 'phenolphthalein (colourless form)'],
  ['HMO', 'MO H', 3.46, 0, [1000, 35000, 20000], 'methyl orange (red form)'],
  ['HLit', 'Lit H', 6.5, 0, [300, 17000, 7000], 'litmus (red form)'],
  // polyhalides
  ['I3', 'I2 I', 2.85, -17, [5, 200, 1000], 'I3-'],
  ['Br3', 'Br2 Br', 1.2, -6, [0, 40, 450], 'Br3-'],
  // hydrolysis (*beta, Baes & Mesmer)
  ['AlOH', 'Al H:-1', -4.97, 49.8, undefined, 'AlOH2+'],
  ['AlOH2', 'Al H:-2', -9.3, 0, undefined, 'Al(OH)2+'],
  ['AlOH4', 'Al H:-4', -22.88, 180, undefined, 'Al(OH)4-'],
  ['ZnOH', 'Zn H:-1', -8.96, 55.8, undefined, 'ZnOH+'],
  ['ZnOH2', 'Zn H:-2', -16.9, 0, undefined, 'Zn(OH)2(aq)'],
  ['ZnOH3', 'Zn H:-3', -28.4, 0, undefined, 'Zn(OH)3-'],
  ['ZnOH4', 'Zn H:-4', -40.5, 0, undefined, 'Zn(OH)4^2-'],
  ['MnOH', 'Mn H:-1', -10.59, 60, undefined, 'MnOH+'],
  ['MnOH3', 'Mn H:-3', -34.8, 0, undefined, 'Mn(OH)3-'],
  ['MgOH', 'Mg H:-1', -11.44, 67.8, undefined, 'MgOH+'],
  ['CaOH', 'Ca H:-1', -12.85, 64.1, undefined, 'CaOH+'],
  ['SrOH', 'Sr H:-1', -13.29, 60, undefined, 'SrOH+'],
  ['BaOH', 'Ba H:-1', -13.47, 60, undefined, 'BaOH+'],
  ['CuOH', 'Cu H:-1', -7.97, 35, [14, 2, 0.2], 'CuOH+'],
  ['CuOH2', 'Cu H:-2', -16.2, 0, [20, 3, 0.5], 'Cu(OH)2(aq)'],
  ['CuOH3', 'Cu H:-3', -26.9, 0, [25, 5, 1], 'Cu(OH)3-'],
  ['CuOH4', 'Cu H:-4', -39.6, 0, [30, 6, 1], 'Cu(OH)4^2-'],
  ['FeOH', 'Fe2 H:-1', -9.5, 55, [1, 0.2, 0.1], 'FeOH+'],
  ['FeOH3', 'Fe2 H:-3', -31.0, 0, [2, 1, 2], 'Fe(OH)3-'],
  ['Fe3OH', 'Fe3 H:-1', -2.19, 43.5, [3, 4, 70], 'FeOH2+'],
  ['Fe3OH2', 'Fe3 H:-2', -5.67, 0, [3, 10, 150], 'Fe(OH)2+'],
  ['Fe3OH4', 'Fe3 H:-4', -21.6, 0, [3, 10, 120], 'Fe(OH)4-'],
  ['PbOH', 'Pb H:-1', -7.71, 54.8, undefined, 'PbOH+'],
  ['PbOH2', 'Pb H:-2', -17.12, 0, undefined, 'Pb(OH)2(aq)'],
  ['PbOH3', 'Pb H:-3', -28.06, 0, undefined, 'Pb(OH)3-'],
  ['AgOH', 'Ag H:-1', -12.0, 0, undefined, 'AgOH(aq)'],
  ['AgOH2', 'Ag H:-2', -24.0, 0, undefined, 'Ag(OH)2-'],
  ['HgOH', 'Hg H:-1', -3.4, 0, undefined, 'HgOH+'],
  ['HgOH2', 'Hg H:-2', -6.17, 0, undefined, 'Hg(OH)2(aq)'],
  // ammine complexes (Smith & Martell; Cu values Bjerrum via Lange's Handbook)
  ['AgNH3', 'Ag NH3', 3.31, -21, undefined, 'Ag(NH3)+'],
  ['AgNH32', 'Ag NH3:2', 7.23, -56.1, undefined, 'Ag(NH3)2+'],
  ['CuNH3', 'Cu NH3', 4.31, -23, [25, 3, 0.3], 'Cu(NH3)2+'],
  ['CuNH32', 'Cu NH3:2', 7.98, -46, [35, 6, 0.4], 'Cu(NH3)2^2+'],
  ['CuNH33', 'Cu NH3:3', 11.02, -69, [45, 10, 0.5], 'Cu(NH3)3^2+'],
  ['CuNH34', 'Cu NH3:4', 13.32, -92, [55, 15, 0.5], 'Cu(NH3)4^2+'],
  ['ZnNH3', 'Zn NH3', 2.37, -10, undefined, 'Zn(NH3)2+'],
  ['ZnNH32', 'Zn NH3:2', 4.81, -21, undefined, 'Zn(NH3)2^2+'],
  ['ZnNH33', 'Zn NH3:3', 7.31, -33, undefined, 'Zn(NH3)3^2+'],
  ['ZnNH34', 'Zn NH3:4', 9.46, -46, undefined, 'Zn(NH3)4^2+'],
  ['MnNH3', 'Mn NH3', 0.8, 0, undefined, 'Mn(NH3)2+'],
  ['MnNH32', 'Mn NH3:2', 1.3, 0, undefined, 'Mn(NH3)2^2+'],
  // halide complexes
  ['AgClaq', 'Ag Cl', 3.31, 0, undefined, 'AgCl(aq)'],
  ['AgCl2', 'Ag Cl:2', 5.25, 0, undefined, 'AgCl2-'],
  ['AgBraq', 'Ag Br', 4.68, 0, undefined, 'AgBr(aq)'],
  ['AgBr2', 'Ag Br:2', 7.1, 0, undefined, 'AgBr2-'],
  ['AgI2', 'Ag I:2', 11.0, 0, undefined, 'AgI2-'],
  ['Fe3Cl', 'Fe3 Cl', 1.48, 0, [1, 4, 150], 'FeCl2+'],
  ['ZnCl', 'Zn Cl', 0.43, 0, undefined, 'ZnCl+'],
  ['CuCl', 'Cu Cl', 0.4, 0, [15, 1, 4], 'CuCl+'],
  ['PbCl', 'Pb Cl', 1.6, 0, undefined, 'PbCl+'],
  ['PbCl2aq', 'Pb Cl:2', 1.8, 0, undefined, 'PbCl2(aq)'],
  ['HgCl', 'Hg Cl', 6.74, 0, undefined, 'HgCl+'],
  ['HgCl2', 'Hg Cl:2', 13.22, 0, undefined, 'HgCl2(aq)'],
  ['HgCl3', 'Hg Cl:3', 14.07, 0, undefined, 'HgCl3-'],
  ['HgCl4', 'Hg Cl:4', 15.07, 0, undefined, 'HgCl4^2-'],
  ['HgI', 'Hg I', 12.87, 0, undefined, 'HgI+'],
  ['HgI2aq', 'Hg I:2', 23.82, 0, undefined, 'HgI2(aq)'],
  ['HgI3', 'Hg I:3', 27.6, 0, [0, 0, 1], 'HgI3-'],
  ['HgI4', 'Hg I:4', 29.83, 0, [0, 0.2, 2], 'HgI4^2- (Nessler)'],
  // sulfate ion pairs
  ['NaSO4', 'Na SO4', 0.7, 0, undefined, 'NaSO4-'],
  ['KSO4', 'K SO4', 0.85, 0, undefined, 'KSO4-'],
  ['NH4SO4', 'NH3 H SO4', 10.35, -52, undefined, 'NH4SO4-'],
  ['MgSO4aq', 'Mg SO4', 2.23, 5.8, undefined, 'MgSO4(aq)'],
  ['CaSO4aq', 'Ca SO4', 2.31, 6.9, undefined, 'CaSO4(aq)'],
  ['SrSO4aq', 'Sr SO4', 2.29, 0, undefined, 'SrSO4(aq)'],
  ['BaSO4aq', 'Ba SO4', 2.7, 0, undefined, 'BaSO4(aq)'],
  ['MnSO4aq', 'Mn SO4', 2.25, 0, undefined, 'MnSO4(aq)'],
  ['ZnSO4aq', 'Zn SO4', 2.37, 0, undefined, 'ZnSO4(aq)'],
  ['CuSO4aq', 'Cu SO4', 2.36, 0, [12, 1, 0.1], 'CuSO4(aq)'],
  ['FeSO4aq', 'Fe2 SO4', 2.2, 0, [0.8, 0.1, 0.05], 'FeSO4(aq)'],
  ['Fe3SO4', 'Fe3 SO4', 4.04, 0, [0.2, 0.5, 4], 'FeSO4+'],
  ['AlSO4', 'Al SO4', 3.5, 0, undefined, 'AlSO4+'],
  ['AlSO42', 'Al SO4:2', 5.0, 0, undefined, 'Al(SO4)2-'],
  // carbonate ion pairs
  ['MgCO3aq', 'Mg CO3', 2.98, 0, undefined, 'MgCO3(aq)'],
  ['CaCO3aq', 'Ca CO3', 3.22, 0, undefined, 'CaCO3(aq)'],
  ['SrCO3aq', 'Sr CO3', 2.81, 0, undefined, 'SrCO3(aq)'],
  ['BaCO3aq', 'Ba CO3', 2.71, 0, undefined, 'BaCO3(aq)'],
  ['MnCO3aq', 'Mn CO3', 4.1, 0, undefined, 'MnCO3(aq)'],
  ['MgHCO3', 'Mg CO3 H', 11.40, 0, undefined, 'MgHCO3+'],
  ['CaHCO3', 'Ca CO3 H', 11.43, 0, undefined, 'CaHCO3+'],
  ['NaCO3', 'Na CO3', 1.27, 0, undefined, 'NaCO3-'],
  // oxalate complexes
  ['MgC2O4aq', 'Mg C2O4', 3.43, 0, undefined, 'MgC2O4(aq)'],
  ['CaC2O4aq', 'Ca C2O4', 3.0, 0, undefined, 'CaC2O4(aq)'],
  ['SrC2O4aq', 'Sr C2O4', 2.54, 0, undefined, 'SrC2O4(aq)'],
  ['BaC2O4aq', 'Ba C2O4', 2.31, 0, undefined, 'BaC2O4(aq)'],
  ['MnC2O4aq', 'Mn C2O4', 3.95, 0, undefined, 'MnC2O4(aq)'],
  ['ZnC2O4aq', 'Zn C2O4', 4.87, 0, undefined, 'ZnC2O4(aq)'],
  ['ZnC2O42', 'Zn C2O4:2', 7.65, 0, undefined, 'Zn(C2O4)2^2-'],
  ['CuC2O4aq', 'Cu C2O4', 6.23, 0, [15, 2, 0.5], 'CuC2O4(aq)'],
  ['CuC2O42', 'Cu C2O4:2', 10.27, 0, [20, 3, 1], 'Cu(C2O4)2^2-'],
  ['FeC2O4aq', 'Fe2 C2O4', 3.97, 0, [1, 1, 5], 'FeC2O4(aq)'],
  ['Fe3C2O4', 'Fe3 C2O4', 9.4, 0, [2, 4, 60], 'FeC2O4+'],
  ['Fe3C2O43', 'Fe3 C2O4:3', 20.2, 0, [3, 6, 50], 'Fe(C2O4)3^3-'],
  ['AlC2O4', 'Al C2O4', 7.26, 0, undefined, 'AlC2O4+'],
  // acetate complexes
  ['CaAc', 'Ca Ac', 1.18, 0, undefined, 'CaCH3COO+'],
  ['MgAc', 'Mg Ac', 1.27, 0, undefined, 'MgCH3COO+'],
  ['BaAc', 'Ba Ac', 1.07, 0, undefined, 'BaCH3COO+'],
  ['SrAc', 'Sr Ac', 1.14, 0, undefined, 'SrCH3COO+'],
  ['PbAc', 'Pb Ac', 2.52, 0, undefined, 'PbCH3COO+'],
  ['PbAc2', 'Pb Ac:2', 4.0, 0, undefined, 'Pb(CH3COO)2(aq)'],
  ['ZnAc', 'Zn Ac', 1.57, 0, undefined, 'ZnCH3COO+'],
  ['CuAc', 'Cu Ac', 2.22, 0, [14, 2, 0.3], 'CuCH3COO+'],
  ['AgAc', 'Ag Ac', 0.73, 0, undefined, 'AgCH3COO(aq)'],
  // phosphate complexes
  ['MgHPO4aq', 'Mg PO4 H', 15.22, 0, undefined, 'MgHPO4(aq)'],
  ['CaHPO4aq', 'Ca PO4 H', 15.08, 0, undefined, 'CaHPO4(aq)'],
  ['CaPO4', 'Ca PO4', 6.46, 0, undefined, 'CaPO4-'],
  // thiocyanate, nitrosyl
  ['FeSCN', 'Fe3 SCN', 3.03, -6, [40, 1500, 4500], 'FeSCN2+'],
  ['FeSCN2', 'Fe3 SCN:2', 4.6, 0, [60, 2500, 5000], 'Fe(SCN)2+'],
  ['FeNO', 'Fe2 NO', 2.85, -37, [110, 160, 390], '[Fe(H2O)5NO]2+ (brown ring complex)'],
]

/** Absorptivities of free components (same band convention). */
const COMP_EPS: Partial<Record<CompId, Eps>> = {
  MnO4: [60, 2400, 350],        // lambda max 525/545 nm, eps ~2400 (CRC)
  Cu: [12, 1, 0.1],             // Cu(H2O)6 2+, lambda max ~800 nm, eps ~12
  Fe2: [0.8, 0.1, 0.05],        // pale green
  Fe3: [0.05, 0.2, 0.5],        // nearly colourless hexaaqua ion
  CrO4: [0, 3, 400],            // lambda max 372 nm (eps 4800), tail into blue
  Mn: [0.02, 0.05, 0.01],       // very pale pink
  I2: [10, 350, 700],           // I2(aq), lambda max ~460 nm, eps ~750
  Br2: [0, 20, 120],            // Br2(aq), lambda max 390 nm
  Cl2: [0, 1, 6],
  PP: [300, 30000, 3000],       // phenolphthalein dianion, lambda max 553 nm, eps ~30000
  MO: [0, 5000, 25000],         // methyl orange base form, lambda max 464 nm
  Lit: [17000, 9000, 500],      // litmus base form (blue)
  NO2: [5, 60, 160],
}

export const SPECIES: SpeciesDef[] = []
export const SP: Record<string, number> = {}
for (let i = 0; i < NC; i++) {
  const nu = new Float64Array(NC); nu[i] = 1
  SP[COMP_IDS[i]] = SPECIES.length
  SPECIES.push({ id: COMP_IDS[i], name: COMP_NAME[COMP_IDS[i]], nu, logK: 0, dH: 0, z: COMP_Z[i], eps: COMP_EPS[COMP_IDS[i]] })
}
for (const [id, spec, logK, dH, eps, name] of RAW_SPECIES) {
  const nu = parseSpec(spec)
  let z = 0; for (let j = 0; j < NC; j++) z += nu[j] * COMP_Z[j]
  SP[id] = SPECIES.length
  // Hydrolysis species without a measured enthalpy: assume the OH- association itself is athermal, so the
  // enthalpy is that of releasing n protons from water (n x 55.84 kJ/mol). Keeps hydroxide chemistry
  // consistent with Kw(T) when solutions are hot.
  const dHv = dH ? dH : nu[0] < 0 ? -nu[0] * 55.84 : 0
  SPECIES.push({ id, name: name ?? id, nu, logK, dH: dHv, z, eps })
}
export const NSP = SPECIES.length

// ---------------------------------------------------------------------------------------------
// Solid phases
// ---------------------------------------------------------------------------------------------
export type Texture = 'curdy' | 'gelatinous' | 'crystalline' | 'fine' | 'flocculent'
export interface SolidDef {
  id: string; formula: string; nu: Float64Array; logK: number
  /** dissolution enthalpy in component form (kJ/mol); for hydroxides n x (-55.84) (neutralisation of the OH-) */
  dH: number; colour: [number, number, number]; texture: Texture
  /** log10 supersaturation needed before a new crystal nucleates (metastable zone); 0 once seeded. */
  siCrit: number
}

type RawSolid = [formula: string, fromSpecies: string, logKsp: number, colour: [number, number, number], texture: Texture, siCrit?: number]
const W: [number, number, number] = [0.96, 0.96, 0.95]

/*
 * Solubility products, log10 Ksp at 25 C, written as dissolution into the listed species.
 * Sources: CRC Handbook 97th ed. "Solubility product constants"; Lange's Handbook 15th ed. (sulfides, consistent
 * with pKa2(H2S) = 13.9); Baes & Mesmer for metal hydroxides (fresh/amorphous solids, because a test-tube
 * precipitate is fresh); Vogel's Qualitative Inorganic Analysis for colours and textures.
 * siCrit (metastable supersaturation, log units) is estimated from crystallisation data and Vogel's notes:
 * gypsum, magnesium oxalate/carbonate and struvite are well known to stay supersaturated (struvite needs scratching).
 * The Nessler precipitate (Hg2NI.H2O, "iodide of Millon's base") has no tabulated Ksp; its constant is an
 * estimate chosen so that the reagent detects ammonium at the ~1e-4 M level, as Vogel describes.
 */
const RAW_SOLIDS: RawSolid[] = [
  ['AgCl', 'Ag Cl', -9.75, [0.97, 0.97, 0.95], 'curdy'],
  ['AgBr', 'Ag Br', -12.27, [0.95, 0.92, 0.68], 'curdy'],
  ['AgI', 'Ag I', -16.07, [0.95, 0.88, 0.45], 'curdy'],
  ['Ag2CO3', 'Ag:2 CO3', -11.07, [0.95, 0.93, 0.78], 'fine'],
  ['Ag2SO4', 'Ag:2 SO4', -4.92, W, 'crystalline', 0.3],
  ['Ag2CrO4', 'Ag:2 CrO4', -11.95, [0.62, 0.16, 0.1], 'fine'],
  ['Ag3PO4', 'Ag:3 PO4', -16.05, [0.95, 0.85, 0.35], 'fine'],
  ['Ag2C2O4', 'Ag:2 C2O4', -11.27, W, 'fine'],
  ['Ag2O', 'Ag OH', -7.70, [0.33, 0.24, 0.17], 'fine'],
  ['Ag2S', 'Ag:2 S', -49.2, [0.08, 0.08, 0.08], 'fine'],
  ['AgSCN', 'Ag SCN', -11.99, W, 'curdy'],
  ['BaSO4', 'Ba SO4', -9.97, W, 'fine'],
  ['BaCO3', 'Ba CO3', -8.59, W, 'fine'],
  ['BaCrO4', 'Ba CrO4', -9.93, [0.98, 0.88, 0.2], 'fine'],
  ['BaC2O4', 'Ba C2O4', -6.79, W, 'crystalline'],
  ['Ba3(PO4)2', 'Ba:3 PO4:2', -22.47, W, 'fine'],
  ['Ba(OH)2', 'Ba OH:2', -3.59, W, 'crystalline', 0.3],
  ['SrSO4', 'Sr SO4', -6.46, W, 'fine', 0.3],
  ['SrCO3', 'Sr CO3', -9.25, W, 'fine'],
  ['SrCrO4', 'Sr CrO4', -4.65, [0.98, 0.9, 0.25], 'fine'],
  ['SrC2O4', 'Sr C2O4', -6.80, W, 'crystalline'],
  ['Sr3(PO4)2', 'Sr:3 PO4:2', -27.39, W, 'fine'],
  ['Sr(OH)2', 'Sr OH:2', -3.50, W, 'crystalline', 0.3],
  ['CaSO4', 'Ca SO4', -4.31, W, 'crystalline', 0.9],
  ['CaCO3', 'Ca CO3', -8.47, W, 'fine'],
  ['CaC2O4', 'Ca C2O4', -8.63, W, 'fine'],
  ['Ca(OH)2', 'Ca OH:2', -5.30, W, 'fine', 0.2],
  ['CaHPO4', 'Ca HPO4', -6.6, W, 'fine', 0.5],
  ['Ca3(PO4)2', 'Ca:3 PO4:2', -28.9, W, 'gelatinous', 1.0],
  ['MgCO3', 'Mg CO3', -5.17, W, 'fine', 2.0],
  ['Mg(OH)2', 'Mg OH:2', -11.25, W, 'gelatinous', 0.3],
  ['MgC2O4', 'Mg C2O4', -5.32, W, 'crystalline', 1.0],
  ['MgNH4PO4', 'Mg NH4 PO4', -12.6, W, 'crystalline', 0.6],
  ['Mg3(PO4)2', 'Mg:3 PO4:2', -23.98, W, 'fine', 3.0],
  ['ZnS', 'Zn S', -21.6, [0.97, 0.97, 0.94], 'flocculent'],
  ['ZnCO3', 'Zn CO3', -9.84, W, 'fine'],
  ['Zn(OH)2', 'Zn OH:2', -16.25, W, 'gelatinous'],
  ['ZnC2O4', 'Zn C2O4', -8.86, W, 'crystalline'],
  ['Zn3(PO4)2', 'Zn:3 PO4:2', -32.04, W, 'fine'],
  ['MnS', 'Mn S', -12.6, [0.94, 0.74, 0.66], 'flocculent'],
  ['MnCO3', 'Mn CO3', -10.65, [0.97, 0.91, 0.89], 'fine'],
  ['Mn(OH)2', 'Mn OH:2', -12.8, [0.96, 0.94, 0.92], 'gelatinous'],
  ['MnC2O4', 'Mn C2O4', -6.77, [0.97, 0.93, 0.92], 'crystalline'],
  ['Al(OH)3', 'Al OH:3', -32.34, [0.95, 0.96, 0.96], 'gelatinous'],
  ['AlPO4', 'Al PO4', -20.0, W, 'gelatinous'],
  ['Cu(OH)2', 'Cu OH:2', -19.66, [0.45, 0.68, 0.9], 'gelatinous'],
  ['CuS', 'Cu S', -35.2, [0.07, 0.07, 0.07], 'fine'],
  ['CuCO3', 'Cu CO3', -9.86, [0.4, 0.75, 0.72], 'fine'],
  ['CuC2O4', 'Cu C2O4', -9.35, [0.7, 0.85, 0.95], 'fine'],
  ['Cu3(PO4)2', 'Cu:3 PO4:2', -36.9, [0.5, 0.75, 0.9], 'fine'],
  ['Fe(OH)2', 'Fe2 OH:2', -16.31, [0.6, 0.7, 0.55], 'gelatinous'],
  ['Fe(OH)3', 'Fe3 OH:3', -38.55, [0.55, 0.26, 0.1], 'flocculent'],
  ['FeS', 'Fe2 S', -17.2, [0.07, 0.07, 0.07], 'fine'],
  ['FeCO3', 'Fe2 CO3', -10.5, [0.85, 0.86, 0.8], 'fine'],
  ['FePO4', 'Fe3 PO4', -15.0, [0.96, 0.94, 0.82], 'gelatinous'],
  ['FeC2O4', 'Fe2 C2O4', -6.5, [0.95, 0.85, 0.3], 'crystalline'],
  ['PbCl2', 'Pb Cl:2', -4.77, W, 'crystalline', 0.3],
  ['PbBr2', 'Pb Br:2', -5.18, W, 'crystalline', 0.3],
  ['PbI2', 'Pb I:2', -8.01, [0.98, 0.84, 0.18], 'crystalline'],
  ['PbSO4', 'Pb SO4', -7.60, W, 'fine'],
  ['PbCrO4', 'Pb CrO4', -12.55, [0.98, 0.8, 0.1], 'fine'],
  ['PbS', 'Pb S', -27.1, [0.06, 0.06, 0.06], 'fine'],
  ['PbCO3', 'Pb CO3', -13.13, W, 'fine'],
  ['Pb(OH)2', 'Pb OH:2', -19.84, W, 'gelatinous'],
  ['PbC2O4', 'Pb C2O4', -9.32, W, 'fine'],
  ['HgO', 'Hg OH:2', -25.44, [0.92, 0.6, 0.12], 'fine'],
  ['HgS', 'Hg S', -52.4, [0.06, 0.06, 0.06], 'fine'],
  ['HgI2', 'Hg I:2', -28.54, [0.9, 0.25, 0.15], 'crystalline'],
  ['Hg2NI·H2O', 'Hg:2 NH3 I H:-3', -30.0, [0.66, 0.3, 0.12], 'flocculent'],
]

export const SOLIDS: SolidDef[] = RAW_SOLIDS.map(([formula, from, logKsp, colour, texture, siCrit]) => {
  const nu = new Float64Array(NC)
  let logK = logKsp
  for (const tok of from.split(/\s+/)) {
    const [s, n] = tok.split(':'); const k = n === undefined ? 1 : Number(n)
    const si = SP[s]; if (si === undefined) throw new Error(`unknown species ${s}`)
    const d = SPECIES[si]
    for (let j = 0; j < NC; j++) nu[j] += k * d.nu[j]
    logK -= k * d.logK
  }
  return { id: formula, formula, nu, logK, dH: nu[0] < 0 ? nu[0] * 55.84 : 0, colour, texture, siCrit: siCrit ?? 0.15 }
})
export const NSOL = SOLIDS.length
export const SOL = Object.fromEntries(SOLIDS.map((s, i) => [s.id, i])) as Record<string, number>

/** Solids made only by kinetics (not in the equilibrium set): metals and oxides. Colour, texture, molar mass. */
export const INERT: Record<string, { colour: [number, number, number]; texture: Texture; M: number; name: string; visible: boolean }> = {
  Cu: { colour: [0.72, 0.42, 0.25], texture: 'crystalline', M: 63.546, name: 'copper metal', visible: false },
  Ag: { colour: [0.55, 0.55, 0.57], texture: 'crystalline', M: 107.868, name: 'silver metal', visible: true },
  MnO2: { colour: [0.33, 0.2, 0.1], texture: 'fine', M: 104.95, name: 'MnO(OH)2 / MnO2 (hydrated manganese(IV) oxide)', visible: true },
}

// ---------------------------------------------------------------------------------------------
// Gases (Henry's law). kH in mol L^-1 atm^-1 at 25 C, dHR = -d ln kH / d(1/T) in K.
// Source: Sander, Atmos. Chem. Phys. 15, 4399 (2015) compilation; HCl/HBr intrinsic constants from
// Brimblecombe & Clegg (1989). Gas-phase absorptivities from JPL/NASA cross sections (sigma -> eps).
// Odour thresholds are expressed as an emission rate from a test tube mouth (mol/s), estimated from
// air odour thresholds (NH3 ~5 ppm, H2S ~0.01 ppm, SO2 ~1 ppm, Cl2 ~0.3 ppm) and a ~2 mL/s air exchange.
// ---------------------------------------------------------------------------------------------
export interface GasDef {
  species: string; kH: number; dHR: number; eps: Eps; odour?: string; odourThr: number
  acidic?: boolean; basic?: boolean; fuming?: boolean; oxidising?: boolean; name: string
}
export const GASES: GasDef[] = [
  { species: 'CO2', kH: 0.034, dHR: 2400, eps: [0, 0, 0], odourThr: Infinity, acidic: true, name: 'carbon dioxide' },
  { species: 'NH3', kH: 59, dHR: 4100, eps: [0, 0, 0], odour: 'pungent', odourThr: 5e-8, basic: true, name: 'ammonia' },
  { species: 'H2S', kH: 0.10, dHR: 2100, eps: [0, 0, 0], odour: 'rotten-egg', odourThr: 1e-10, acidic: true, name: 'hydrogen sulphide' },
  { species: 'SO2', kH: 1.2, dHR: 2900, eps: [0, 0, 0], odour: 'suffocating, like a struck match', odourThr: 5e-8, acidic: true, name: 'sulphur dioxide' },
  { species: 'HCl', kH: 1.2, dHR: 2000, eps: [0, 0, 0], odour: 'sharp, choking', odourThr: 1e-7, acidic: true, fuming: true, name: 'hydrogen chloride' },
  { species: 'HBr', kH: 1.3, dHR: 2000, eps: [0, 0, 0], odour: 'sharp, choking', odourThr: 1e-7, acidic: true, fuming: true, name: 'hydrogen bromide' },
  { species: 'HNO3', kH: 2.1e5, dHR: 8700, eps: [0, 0, 0], odour: 'sharp, acrid', odourThr: 1e-6, acidic: true, fuming: true, name: 'nitric acid vapour' },
  { species: 'HAc', kH: 4.1e3, dHR: 6300, eps: [0, 0, 0], odour: 'vinegar-like', odourThr: 1e-7, acidic: true, name: 'acetic acid vapour' },
  { species: 'Cl2', kH: 0.092, dHR: 2000, eps: [0, 3, 20], odour: 'irritating, like bleach', odourThr: 5e-8, oxidising: true, acidic: true, name: 'chlorine' },
  { species: 'Br2', kH: 0.73, dHR: 4100, eps: [2, 40, 160], odour: 'sharp, irritating', odourThr: 5e-8, oxidising: true, name: 'bromine vapour' },
  { species: 'I2', kH: 3.0, dHR: 4400, eps: [50, 800, 150], odour: 'faintly sharp', odourThr: 1e-7, oxidising: true, name: 'iodine vapour' },
  // NO is colourless but turns to brown NO2 in the air at the tube mouth: half the NO2 colour is used.
  { species: 'NO', kH: 0.0019, dHR: 1600, eps: [2, 30, 80], odour: 'sharp, acrid', odourThr: 2e-7, name: 'nitric oxide' },
  { species: 'NO2', kH: 0.012, dHR: 2500, eps: [5, 60, 160], odour: 'sharp, acrid', odourThr: 1e-7, oxidising: true, acidic: true, name: 'nitrogen dioxide' },
]
export const GAS_SP = GASES.map(g => SP[g.species])

// ---------------------------------------------------------------------------------------------
// Flame emission. Colours are sRGB renderings of the dominant emission (NIST ASD lines and molecular bands):
// Na 589 nm doublet; K 766/770 + 404 nm (lilac); Li 671 nm; Ca CaOH/CaO bands 554/622 nm (brick red);
// Sr SrOH/SrCl 606-682 nm (crimson); Ba BaOH/BaCl 487-524 nm (apple green); Cu CuCl 428-452 nm + 510-530 (blue-green).
// Relative strengths are estimates (Na dominates everything, as in a real flame).
// ---------------------------------------------------------------------------------------------
export const FLAME: Partial<Record<CompId, { colour: [number, number, number]; strength: number; persist: number }>> = {
  Na: { colour: [1.0, 0.74, 0.1], strength: 30, persist: 8 },
  K: { colour: [0.78, 0.55, 0.95], strength: 3, persist: 2 },
  Li: { colour: [0.92, 0.06, 0.28], strength: 10, persist: 3 },
  Ca: { colour: [1.0, 0.36, 0.12], strength: 1.5, persist: 3 },
  Sr: { colour: [0.95, 0.07, 0.14], strength: 2, persist: 3 },
  Ba: { colour: [0.55, 0.92, 0.25], strength: 1, persist: 3 },
  Cu: { colour: [0.2, 0.78, 0.65], strength: 1.5, persist: 3 },
}

// ---------------------------------------------------------------------------------------------
// Concentrated sulfuric acid: Hammett acidity function and boiling point vs. mass fraction.
// H0: Jorgenson & Hartter, JACS 85, 878 (1963); bp: Perry's Chemical Engineers' Handbook.
// HAMMETT_BOOST is -H0 - log10(gamma * [H+]nominal): the extra log10 proton activity that concentrated acid
// has over what Davies activity coefficients give. It lets molecular HCl/HBr/HNO3 form and leave, as they do.
// ---------------------------------------------------------------------------------------------
const W_TAB = [0, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.98, 1]
const BOOST_TAB = [0, 0, 0.5, 1.29, 1.82, 2.66, 3.63, 4.87, 6.33, 7.84, 9.27, 9.5]
const BP_TAB = [100, 101.5, 102.5, 108, 114, 124, 141, 165, 203, 262, 337, 337]
function interp(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0]
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + t * (ys[i] - ys[i - 1]) }
  return ys[ys.length - 1]
}
export const hammettBoost = (w: number) => interp(W_TAB, BOOST_TAB, w)
export const acidBoilingPoint = (w: number) => interp(W_TAB, BP_TAB, w)

/** Integral enthalpy of dilution of H2SO4 (kJ per mol acid) vs. mol water per mol acid. NBS tables (Wagman 1982). */
const DIL_N = [0, 1, 2, 3, 5, 10, 20, 50, 100, 1000, 1e6]
const DIL_H = [0, -28.1, -41.9, -48.9, -58.0, -67.0, -71.5, -73.4, -73.9, -78.6, -96.2]
export const h2so4DilutionEnthalpy = (n: number) => interp(DIL_N, DIL_H, Math.max(0, n))

/** Universal indicator paper colours vs pH (typical commercial chart). */
export const UNIVERSAL_PH: [number, [number, number, number]][] = [
  [0, [0.75, 0.05, 0.1]], [2, [0.9, 0.15, 0.1]], [3, [0.95, 0.4, 0.1]], [4, [0.98, 0.6, 0.1]], [5, [0.98, 0.8, 0.15]],
  [6, [0.85, 0.85, 0.15]], [7, [0.35, 0.7, 0.2]], [8, [0.15, 0.6, 0.45]], [9, [0.1, 0.45, 0.6]], [10, [0.15, 0.3, 0.7]],
  [11, [0.25, 0.2, 0.6]], [12, [0.35, 0.15, 0.5]], [14, [0.35, 0.1, 0.4]],
]
