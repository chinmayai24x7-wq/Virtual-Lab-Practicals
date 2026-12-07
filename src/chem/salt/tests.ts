import type { Salt } from '../../data/salts'

export const TEST_IDS = [
  'prelim.solubility',
  'anion.dilH2SO4', 'anion.concH2SO4', 'anion.cu', 'anion.bacl2', 'anion.limewater', 'anion.agno3', 'anion.brownring',
  'cation.naoh.boil', 'cation.nessler', 'cation.os.water', 'cation.os.dilHCl',
  'cation.g1.hcl', 'cation.g2.h2s', 'cation.g3.nh4oh', 'cation.g4.h2s', 'cation.g5.carbonate',
  'cation.naoh.drops', 'cation.naoh.excess', 'cation.nh4cl.reppt', 'cation.chromate', 'cation.nh4so4', 'cation.oxalate', 'cation.flame', 'cation.g6.phosphate',
] as const
export type TestId = (typeof TEST_IDS)[number]
export type Cue = { colour?: string; gas?: string; ppt?: string; flame?: string }
export type Observation = { text: string; cue: Cue; positive: boolean }

const O = (text: string, positive: boolean, cue: Cue = {}): Observation => ({ text, positive, cue })
const none = (text = 'No characteristic change.') => O(text, false)

/** Observation for performing `id` on `salt`. Texts follow the manual's tables (Chem Lab pp.4-6). */
export function runTest(salt: Salt, id: TestId): Observation {
  const a = salt.anion, c = salt.cation
  switch (id) {
    case 'prelim.solubility': return salt.soluble ? O('The salt dissolves in water: soluble.', true) : O('The salt does not dissolve in water: insoluble.', false)
    // ---- anions
    case 'anion.dilH2SO4': return a === 'CO3' ? O('Brisk effervescence with evolution of a colourless gas.', true, { gas: 'colourless' }) : none('No effervescence.')
    case 'anion.limewater': return a === 'CO3' ? O('Lime water turns milky.', true, { ppt: 'milky' }) : none('Lime water stays clear.')
    case 'anion.concH2SO4':
      if (a === 'Cl') return O('A colourless gas is evolved, which gives white fumes with a glass rod dipped in ammonium hydroxide.', true, { gas: 'colourless' })
      if (a === 'Br') return O('Reddish-brown gas is evolved; the solution turns brown.', true, { gas: 'reddish-brown', colour: 'brown' })
      if (a === 'CO3') return O('Brisk effervescence with a colourless gas.', true, { gas: 'colourless' })
      return none('Characteristic gas is not evolved.')
    case 'anion.cu': return a === 'NO3' ? O('Reddish-brown gas is evolved.', true, { gas: 'reddish-brown' }) : none('Reddish-brown gas is not evolved.')
    case 'anion.bacl2': return a === 'SO4' ? O('White precipitate insoluble in dilute HCl.', true, { ppt: 'white' }) : none('No precipitate.')
    case 'anion.agno3':
      if (a === 'Cl') return O('Curdy white precipitate, soluble in excess ammonium hydroxide.', true, { ppt: 'curdy white' })
      if (a === 'Br') return O('Pale yellow precipitate, sparingly soluble in excess ammonium hydroxide.', true, { ppt: 'pale yellow' })
      return none('No precipitate.')
    case 'anion.brownring': return a === 'NO3' ? O('Brown ring at the junction of the two solutions.', true, { colour: 'brown ring' }) : none('No brown ring.')
    // ---- cations
    case 'cation.naoh.boil': return c === 'NH4' ? O('Pungent smell of ammonia gas, which gives white fumes with a glass rod dipped in concentrated HCl.', true, { gas: 'ammonia' }) : none('No pungent smell of ammonia.')
    case 'cation.nessler': return c === 'NH4' ? O('Reddish-brown precipitate.', true, { ppt: 'reddish-brown' }) : none('No reddish-brown precipitate.')
    case 'cation.os.water': return salt.soluble ? O('Soluble. The original solution is prepared in water.', true) : none('Insoluble in water.')
    case 'cation.os.dilHCl': return salt.soluble ? O('Soluble (already soluble in water).', true) : O('Soluble. The original solution is prepared in dilute HCl.', true, a === 'CO3' ? { gas: 'colourless' } : {})
    case 'cation.g1.hcl': return none('No precipitate.')
    case 'cation.g2.h2s': return none('No precipitate.')
    case 'cation.g3.nh4oh': return c === 'Al' ? O('Gelatinous white precipitate.', true, { ppt: 'gelatinous white' }) : none('No precipitate.')
    case 'cation.g4.h2s':
      if (c === 'Zn') return O('White precipitate.', true, { ppt: 'white' })
      if (c === 'Mn') return O('Flesh-coloured precipitate.', true, { ppt: 'flesh' })
      return none('No precipitate.')
    case 'cation.g5.carbonate': return ['Ba', 'Sr', 'Ca'].includes(c) ? O('White precipitate.', true, { ppt: 'white' }) : none('No precipitate.')
    case 'cation.naoh.drops':
      if (c === 'Al') return O('Gelatinous white precipitate soluble in excess sodium hydroxide solution to give a clear solution.', true, { ppt: 'gelatinous white' })
      if (c === 'Zn') return O('White precipitate soluble in excess sodium hydroxide solution.', true, { ppt: 'white' })
      if (c === 'Mn') return O('White precipitate turns brown when exposed to air.', true, { ppt: 'brown' })
      return none('No characteristic precipitate.')
    case 'cation.naoh.excess': return c === 'Al' || c === 'Zn' ? O('The precipitate dissolves in excess sodium hydroxide.', true) : none('The precipitate does not dissolve.')
    case 'cation.nh4cl.reppt': return c === 'Al' ? O('Gelatinous white precipitate reappears.', true, { ppt: 'gelatinous white' }) : none('No precipitate reappears.')
    case 'cation.chromate': return c === 'Ba' ? O('Yellow precipitate.', true, { ppt: 'yellow' }) : none('No yellow precipitate.')
    case 'cation.nh4so4': return c === 'Sr' || c === 'Ba' ? O('White precipitate.', true, { ppt: 'white' }) : none('No white precipitate.')
    case 'cation.oxalate': return c === 'Ca' || c === 'Sr' || c === 'Ba' ? O('White precipitate.', true, { ppt: 'white' }) : none('No white precipitate.')
    case 'cation.flame':
      if (c === 'Ba') return O('Apple green flame.', true, { flame: 'apple green' })
      if (c === 'Sr') return O('Crimson red flame.', true, { flame: 'crimson red' })
      if (c === 'Ca') return O('Brick red flame.', true, { flame: 'brick red' })
      return none('No characteristic flame colour.')
    case 'cation.g6.phosphate': return c === 'Mg' ? O('White precipitate.', true, { ppt: 'white' }) : none('No precipitate.')
  }
}
