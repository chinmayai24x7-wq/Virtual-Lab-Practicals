export type AnionId = 'CO3' | 'Cl' | 'Br' | 'NO3' | 'SO4'
export type CationId = 'NH4' | 'Al' | 'Zn' | 'Mn' | 'Ba' | 'Sr' | 'Ca' | 'Mg'
export type Salt = { id: string; formula: string; name: string; anion: AnionId; cation: CationId; state: 'Crystalline' | 'Amorphous'; colour: 'White' | 'Light pink'; soluble: boolean; src: string }
const S = 'Chem Lab Text Edition pp.4-7; Practical Scheme p.2'
export const SALTS: Salt[] = [
  { id: 'NH4Br', formula: 'NH4Br', name: 'Ammonium bromide', anion: 'Br', cation: 'NH4', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'NH4Cl', formula: 'NH4Cl', name: 'Ammonium chloride', anion: 'Cl', cation: 'NH4', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'Al2SO43', formula: 'Al2(SO4)3', name: 'Aluminium sulphate', anion: 'SO4', cation: 'Al', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'MnSO4', formula: 'MnSO4', name: 'Manganese sulphate', anion: 'SO4', cation: 'Mn', state: 'Crystalline', colour: 'Light pink', soluble: true, src: S },
  { id: 'ZnSO4', formula: 'ZnSO4', name: 'Zinc sulphate', anion: 'SO4', cation: 'Zn', state: 'Crystalline', colour: 'White', soluble: true, src: 'Practical Scheme p.2' },
  { id: 'ZnCO3', formula: 'ZnCO3', name: 'Zinc carbonate', anion: 'CO3', cation: 'Zn', state: 'Amorphous', colour: 'White', soluble: false, src: S },
  { id: 'BaCl2', formula: 'BaCl2', name: 'Barium chloride', anion: 'Cl', cation: 'Ba', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'BaNO32', formula: 'Ba(NO3)2', name: 'Barium nitrate', anion: 'NO3', cation: 'Ba', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'SrNO32', formula: 'Sr(NO3)2', name: 'Strontium nitrate', anion: 'NO3', cation: 'Sr', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'SrCl2', formula: 'SrCl2', name: 'Strontium chloride', anion: 'Cl', cation: 'Sr', state: 'Crystalline', colour: 'White', soluble: true, src: 'Chem Lab Text Edition p.7' },
  { id: 'CaCO3', formula: 'CaCO3', name: 'Calcium carbonate', anion: 'CO3', cation: 'Ca', state: 'Amorphous', colour: 'White', soluble: false, src: S },
  { id: 'MgSO4', formula: 'MgSO4', name: 'Magnesium sulphate', anion: 'SO4', cation: 'Mg', state: 'Crystalline', colour: 'White', soluble: true, src: S },
  { id: 'MgCO3', formula: 'MgCO3', name: 'Magnesium carbonate', anion: 'CO3', cation: 'Mg', state: 'Amorphous', colour: 'White', soluble: false, src: S },
]
export const ANION_NAMES: Record<AnionId, string> = { CO3: 'Carbonate', Cl: 'Chloride', Br: 'Bromide', NO3: 'Nitrate', SO4: 'Sulphate' }
export const CATION_NAMES: Record<CationId, string> = { NH4: 'Ammonium', Al: 'Aluminium', Zn: 'Zinc', Mn: 'Manganese', Ba: 'Barium', Sr: 'Strontium', Ca: 'Calcium', Mg: 'Magnesium' }
