// Catalog of everything the student can put on the bench. Dimensions are real (metres).
export type Group = 'glassware' | 'heating' | 'reagents' | 'electrical' | 'optical' | 'measuring' | 'misc'
export type Role =
  | 'vessel' | 'rack' | 'tripod' | 'burner' | 'probe' | 'paper' | 'dropper' | 'pipette' | 'burette' | 'tile' | 'prop'
  | 'part' | 'optic' | 'bench' | 'vernier' | 'screw' | 'sonometer' | 'microscope' | 'bridge' | 'pot'
export interface CatalogEntry {
  id: string; name: string; group: Group
  role: Role; r: number            // footprint radius (m), used for placement and picking
  shape?: string                   // VesselShape key
  chemKind?: 'test-tube' | 'beaker' | 'conical-flask' | 'burette' | 'boiling-tube' | 'watch-glass' | 'evaporating-dish' | 'china-dish'
  fill?: boolean                   // spawns with its own engine vessel
  part?: string                    // physics part type
  optic?: string                   // optics element type
  probe?: string                   // chemistry probe kind
  fixed?: boolean                  // cannot be picked up (clamped / heavy)
}
const e = (id: string, name: string, group: Group, role: Role, r: number, x: Partial<CatalogEntry> = {}): CatalogEntry => ({ id, name, group, role, r, ...x })
export const CATALOG: CatalogEntry[] = [
  e('test-tube', 'Test tube', 'glassware', 'vessel', 0.012, { shape: 'test-tube', chemKind: 'test-tube', fill: true }),
  e('boiling-tube', 'Boiling tube', 'glassware', 'vessel', 0.016, { shape: 'boiling-tube', chemKind: 'boiling-tube', fill: true }),
  e('test-tube-rack', 'Test-tube rack', 'glassware', 'rack', 0.09),
  e('beaker-100', 'Beaker 100 mL', 'glassware', 'vessel', 0.03, { shape: 'beaker-100', chemKind: 'beaker', fill: true }),
  e('beaker-250', 'Beaker 250 mL', 'glassware', 'vessel', 0.04, { shape: 'beaker-250', chemKind: 'beaker', fill: true }),
  e('conical-flask-250', 'Conical flask 250 mL', 'glassware', 'vessel', 0.044, { shape: 'conical-flask-250', chemKind: 'conical-flask', fill: true }),
  e('burette-50', 'Burette 50 mL with stand', 'glassware', 'burette', 0.1, { shape: 'burette-50', chemKind: 'burette', fill: true, fixed: true }),
  e('pipette-25', 'Pipette 25 mL with bulb', 'glassware', 'pipette', 0.012, { shape: 'pipette-25', chemKind: 'test-tube', fill: true }),
  e('dropper-bottle', 'Empty dropper bottle', 'glassware', 'dropper', 0.025, { shape: 'dropper-bottle', chemKind: 'beaker', fill: true }),
  e('reagent-bottle', 'Empty reagent bottle', 'glassware', 'vessel', 0.032, { shape: 'reagent-bottle', chemKind: 'beaker', fill: true }),
  e('measuring-cylinder-100', 'Measuring cylinder 100 mL', 'glassware', 'vessel', 0.036, { shape: 'measuring-cylinder-100', chemKind: 'beaker', fill: true }),
  e('funnel', 'Funnel', 'glassware', 'prop', 0.04),
  e('glass-rod', 'Glass rod', 'glassware', 'probe', 0.006, { probe: 'rod' }),
  e('watch-glass', 'Watch glass', 'glassware', 'vessel', 0.036, { shape: 'watch-glass', chemKind: 'watch-glass', fill: true }),
  e('china-dish', 'China dish', 'glassware', 'vessel', 0.048, { shape: 'china-dish', chemKind: 'china-dish', fill: true }),
  e('solid-jar', 'Solid reagent jar', 'reagents', 'dropper', 0.03, { shape: 'solid-jar', chemKind: 'beaker', fill: true }),
  e('tripod-gauze', 'Tripod with wire gauze', 'heating', 'tripod', 0.07),
  e('bunsen', 'Bunsen burner', 'heating', 'burner', 0.05),
  e('test-tube-holder', 'Test-tube holder', 'heating', 'prop', 0.015),
  e('platinum-wire', 'Platinum wire', 'heating', 'probe', 0.006, { probe: 'wire' }),
  e('thermometer', 'Thermometer', 'measuring', 'probe', 0.006, { probe: 'thermo' }),
  e('white-tile', 'White tile', 'misc', 'tile', 0.1),
  e('wash-bottle', 'Wash bottle', 'glassware', 'dropper', 0.04, { shape: 'wash-bottle', chemKind: 'beaker', fill: true }),
  e('litmus-red', 'Red litmus paper', 'reagents', 'paper', 0.008, { probe: 'litmus-red' }),
  e('litmus-blue', 'Blue litmus paper', 'reagents', 'paper', 0.008, { probe: 'litmus-blue' }),
  e('ph-paper', 'pH paper', 'reagents', 'paper', 0.008, { probe: 'pH-paper' }),
  e('lead-acetate-paper', 'Lead acetate paper', 'reagents', 'paper', 0.008, { probe: 'lead-acetate-paper' }),
  e('starch-iodide-paper', 'Starch iodide paper', 'reagents', 'paper', 0.008, { probe: 'moist-starch-iodide' }),
  // electrical
  e('cell', 'Cell (1.5 V)', 'electrical', 'part', 0.04, { part: 'cell' }),
  e('battery-eliminator', 'Battery eliminator', 'electrical', 'part', 0.1, { part: 'battery-eliminator' }),
  e('resistance-box', 'Resistance box', 'electrical', 'part', 0.12, { part: 'resistance-box' }),
  e('rheostat', 'Rheostat', 'electrical', 'part', 0.14, { part: 'rheostat' }),
  e('key', 'Plug key', 'electrical', 'part', 0.05, { part: 'key' }),
  e('ammeter', 'Ammeter', 'electrical', 'part', 0.07, { part: 'ammeter' }),
  e('milliammeter', 'Milliammeter', 'electrical', 'part', 0.07, { part: 'milliammeter' }),
  e('voltmeter', 'Voltmeter', 'electrical', 'part', 0.07, { part: 'voltmeter' }),
  e('galvanometer', 'Galvanometer', 'electrical', 'part', 0.07, { part: 'galvanometer' }),
  e('metre-bridge', 'Metre bridge', 'electrical', 'bridge', 0.55, { part: 'wire-on-scale' }),
  e('potentiometer', 'Potentiometer', 'electrical', 'pot', 0.55, { part: 'potentiometer' }),
  e('diode-board', 'Diode on board', 'electrical', 'part', 0.06, { part: 'diode' }),
  e('resistor-10', 'Resistor 10 ohm', 'electrical', 'part', 0.04, { part: 'resistor' }),
  e('bulb', 'Bulb on holder', 'electrical', 'part', 0.04, { part: 'bulb' }),
  // optics
  e('optical-bench', 'Optical bench (1 m)', 'optical', 'bench', 0.52, { fixed: true }),
  e('lens-convex', 'Convex lens', 'optical', 'optic', 0.04, { optic: 'convex-lens' }),
  e('lens-concave', 'Concave lens', 'optical', 'optic', 0.04, { optic: 'concave-lens' }),
  e('mirror-concave', 'Concave mirror', 'optical', 'optic', 0.04, { optic: 'concave-mirror' }),
  e('mirror-convex', 'Convex mirror', 'optical', 'optic', 0.04, { optic: 'convex-mirror' }),
  e('prism', 'Prism', 'optical', 'optic', 0.04, { optic: 'prism' }),
  e('glass-slab', 'Glass slab', 'optical', 'optic', 0.05, { optic: 'glass-slab' }),
  e('pin-object', 'Object pin', 'optical', 'optic', 0.015, { optic: 'object-pin' }),
  e('pin-image', 'Image pin', 'optical', 'optic', 0.015, { optic: 'needle' }),
  e('screen', 'White screen', 'optical', 'optic', 0.05, { optic: 'screen' }),
  e('candle', 'Candle', 'optical', 'optic', 0.02, { optic: 'candle' }),
  e('travelling-microscope', 'Travelling microscope', 'optical', 'microscope', 0.12, { fixed: false }),
  // measuring
  e('vernier', 'Vernier callipers', 'measuring', 'vernier', 0.1),
  e('screw-gauge', 'Screw gauge', 'measuring', 'screw', 0.08),
  e('sonometer', 'Sonometer', 'measuring', 'sonometer', 0.5),
  e('tuning-fork', 'Tuning fork', 'measuring', 'probe', 0.02, { probe: 'fork' }),
]
export type Subject = 'chem' | 'phys'
const PHYS_MEASURING = new Set(['vernier', 'screw-gauge', 'sonometer', 'tuning-fork'])
/** Which practical an entry belongs to. Physics: circuits, optics and physics measuring tools. Chemistry: everything else. */
export const subjectOf = (c: CatalogEntry): Subject => (c.group === 'electrical' || c.group === 'optical' || PHYS_MEASURING.has(c.id) ? 'phys' : 'chem')
export const entryOf = (id: string): CatalogEntry => {
  if (id.startsWith('shelf:')) return CATALOG.find(c => c.id === 'reagent-bottle')!
  return CATALOG.find(c => c.id === id) ?? CATALOG[0]
}
/** Terminals (physics pins '+' and '-') in item-local metres, per part type. */
export const TERMINALS: Record<string, { pin: '+' | '-'; at: [number, number, number]; label: string; net?: 'A' | 'B' | 'J' | 'C' }[]> = {
  'cell': [{ pin: '+', at: [0, 0.062, 0], label: '+' }, { pin: '-', at: [0, 0.0, 0], label: '-' }],
  'battery-eliminator': [{ pin: '+', at: [0.07, 0.06, 0.07], label: '+' }, { pin: '-', at: [0.03, 0.06, 0.07], label: '-' }],
  'resistance-box': [{ pin: '+', at: [-0.1, 0.07, 0.06], label: 'A' }, { pin: '-', at: [0.1, 0.07, 0.06], label: 'B' }],
  'rheostat': [{ pin: '+', at: [-0.13, 0.095, 0.04], label: 'A' }, { pin: '-', at: [0.13, 0.095, 0.04], label: 'B' }],
  'key': [{ pin: '+', at: [-0.035, 0.03, 0], label: '' }, { pin: '-', at: [0.035, 0.03, 0], label: '' }],
  'ammeter': [{ pin: '+', at: [-0.03, 0.02, 0.06], label: '+' }, { pin: '-', at: [0.03, 0.02, 0.06], label: '-' }],
  'milliammeter': [{ pin: '+', at: [-0.03, 0.02, 0.06], label: '+' }, { pin: '-', at: [0.03, 0.02, 0.06], label: '-' }],
  'voltmeter': [{ pin: '+', at: [-0.03, 0.02, 0.06], label: '+' }, { pin: '-', at: [0.03, 0.02, 0.06], label: '-' }],
  'galvanometer': [{ pin: '+', at: [-0.03, 0.02, 0.06], label: '+' }, { pin: '-', at: [0.03, 0.02, 0.06], label: '-' }],
  'metre-bridge': [
    { pin: '+', net: 'A', at: [-0.5, 0.03, 0.09], label: 'A' }, { pin: '+', net: 'B', at: [0.5, 0.03, 0.09], label: 'B' }, { pin: '+', net: 'J', at: [0, 0.05, 0.1], label: 'J' },
    { pin: '+', net: 'C', at: [-0.25, 0.03, 0.09], label: '' }, { pin: '+', net: 'C', at: [-0.19, 0.03, 0.09], label: '' }, { pin: '+', net: 'A', at: [-0.43, 0.03, 0.09], label: '' }, { pin: '+', net: 'B', at: [0.43, 0.03, 0.09], label: '' },
    { pin: '+', net: 'C', at: [0.19, 0.03, 0.09], label: '' }, { pin: '+', net: 'C', at: [0.25, 0.03, 0.09], label: '' }],
  'potentiometer': [
    { pin: '+', net: 'A', at: [-0.5, 0.03, 0.09], label: 'A' }, { pin: '+', net: 'B', at: [0.5, 0.03, 0.09], label: 'B' }, { pin: '+', net: 'J', at: [0, 0.05, 0.1], label: 'J' },
    { pin: '+', net: 'A', at: [-0.44, 0.03, 0.09], label: '' }, { pin: '+', net: 'B', at: [0.44, 0.03, 0.09], label: '' }],
  'wire-on-scale': [{ pin: '+', at: [-0.5, 0.03, 0.05], label: 'A' }, { pin: '-', at: [0.5, 0.03, 0.05], label: 'B' }],
  'diode': [{ pin: '+', at: [-0.045, 0.025, 0], label: 'A' }, { pin: '-', at: [0.045, 0.025, 0], label: 'K' }],
  'resistor': [{ pin: '+', at: [-0.04, 0.012, 0], label: '' }, { pin: '-', at: [0.04, 0.012, 0], label: '' }],
  'bulb': [{ pin: '+', at: [-0.03, 0.012, 0.03], label: '' }, { pin: '-', at: [0.03, 0.012, 0.03], label: '' }],
}
export const WIRE_COLOURS = ['#C0392B', '#1b1b1b', '#2E8B57', '#2370D3', '#D4A017']
