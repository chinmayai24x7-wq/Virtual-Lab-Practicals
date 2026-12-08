// Developer harness (not part of the app build): /src/bench/dev.html?demo=chem&q=low&fps
import '@fontsource/instrument-sans/400.css'; import '@fontsource/instrument-sans/600.css'; import '@fontsource/ibm-plex-mono/500.css'
import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import { Workbench } from '../labs/Workbench'
import { useBench } from './store'
import { rt, BENCH_Y } from './runtime'
import { ui } from './ui'

const P = new URLSearchParams(location.search)
const demo = P.get('demo') ?? 'chem'
function seedDemo() {
  const s = useBench.getState(); const sp = (id: string, x: number, z: number, params?: Record<string, string | number>, y = BENCH_Y) => s.spawn(id, { pos: [x, y, z], params })
  const shelf = rt.chem.shelf(); const id = (re: RegExp) => shelf.find(x => re.test(x.id) || re.test(x.label))?.id!
  if (demo === 'chem') {
    sp('test-tube-rack', -0.5, 0.18); const t1 = sp('test-tube', -0.5 - 0.0625 + 0.025, 0.18 - 0.02, { reagentId: id(/CuSO4/), fillmL: 16 }); void t1
    sp('test-tube', -0.5 - 0.0625 + 0.05, 0.18 - 0.02, { reagentId: id(/KMnO4/) ?? 'x', fillmL: 14 }); sp('test-tube', -0.5 - 0.0625 + 0.075, 0.18 - 0.02, { reagentId: id(/AgNO3/) ?? 'x', fillmL: 15 })
    sp('beaker-250', 0.05, 0.25, { reagentId: id(/Distilled/) , fillmL: 120 }); sp('conical-flask-250', 0.4, 0.2, { reagentId: id(/Mohr/) ?? 'x', fillmL: 25 })
    sp('burette-50', -0.95, -0.15, undefined); sp('bunsen', 0.8, 0.15); sp('tripod-gauze', 1.0, 0.0); sp('measuring-cylinder-100', 0.2, 0.0, { reagentId: id(/Distilled/) ?? 'x', fillmL: 60 })
    sp('dropper-bottle', -0.2, 0.35, { reagentId: id(/phenol/) ?? 'x', fillmL: 20, label: 'Phenolphthalein' }); sp('reagent-bottle', 0.7, -0.15, { reagentId: id(/Sodium hydroxide/), fillmL: 150, label: 'NaOH 0.1 M' }); sp('pipette-25', -0.1, 0.0)
  }
  if (demo === 'rxn') {
    sp('test-tube-rack', 0, 0.1); const slot = (i: number) => [-0.0625 + i * 0.025, 0.1 + (i % 2 ? 0.02 : -0.02)] as const; const mk = (i: number, a: RegExp, b: RegExp, mA = 6, mB = 4) => { const [x, z] = slot(i); const t = sp('test-tube', x, z, { reagentId: id(a), fillmL: mA }, BENCH_Y + 0.016); const v = useBench.getState().items.find(q => q.uid === t)!.vesselId!; rt.chem.add(v, id(b), { mL: mB }); rt.d(t).vol += mB; return t }
    mk(0, /Silver nitrate/, /Sodium chloride/); mk(1, /Copper sulphate/, /Sodium hydroxide/, 6, 3); mk(2, /Lead acetate/, /Potassium iodide/); mk(3, /Ferrous sulphate/, /Potassium permanganate/, 6, 1); mk(4, /Ammonium carbonate/, /^Dilute hydrochloric/, 6, 5); mk(5, /Barium chloride/, /^Dilute sulphuric/)
    const bu = sp('bunsen', 0.5, 0.1); const d = rt.d(bu); d.gas = 0.6; d.lit = true; d.air = 0.9
    const pt = sp('platinum-wire', 0.3, 0.3); void pt
  }
  if (demo === 'burner') { const b = sp('bunsen', 0, 0.1); const d = rt.d(b); d.gas = 0.7; d.lit = true; d.air = 0.9; sp('tripod-gauze', 0.4, 0.1); sp('beaker-100', 0.4, 0.1,  { reagentId: id(/Distilled/) ?? 'x', fillmL: 60 }, BENCH_Y + 0.2) }
  if (demo === 'yellow') { const b = sp('bunsen', 0, 0.1); const d = rt.d(b); d.gas = 0.7; d.lit = true; d.air = 0.05 }
  if (demo === 'elec') {
    const cell = sp('battery-eliminator', -0.55, 0.0); const rh = sp('rheostat', -0.1, 0.1); const am = sp('ammeter', 0.3, 0.2); const vm = sp('voltmeter', 0.55, 0.2); const k = sp('key', -0.3, 0.3); const rb = sp('resistance-box', 0.15, -0.1); void [cell, rh, am, vm, k, rb]
    const items = useBench.getState().items; const u = (n: string) => items.find(i => i.catalogId === n)!.uid
    s.addWire({ uid: u('battery-eliminator'), i: 0 }, { uid: u('key'), i: 0 }); s.addWire({ uid: u('key'), i: 1 }, { uid: u('ammeter'), i: 0 }); s.addWire({ uid: u('ammeter'), i: 1 }, { uid: u('resistance-box'), i: 0 }); s.addWire({ uid: u('resistance-box'), i: 1 }, { uid: u('battery-eliminator'), i: 1 })
    s.addWire({ uid: u('voltmeter'), i: 0 }, { uid: u('resistance-box'), i: 0 }); s.addWire({ uid: u('voltmeter'), i: 1 }, { uid: u('resistance-box'), i: 1 })
    rt.d(u('key')).closed = true; const pl = rt.d(u('resistance-box')).plugs; pl[8] = false
  }
  if (demo === 'optics') {
    s.spawn('optical-bench', { pos: [0, BENCH_Y, -0.1] }); const y = BENCH_Y + 0.09
    s.spawn('candle', { pos: [-0.38, y, -0.1] }); s.spawn('lens-convex', { pos: [-0.08, y, -0.1], params: { f: 0.1 } }); s.spawn('screen', { pos: [0.26, y, -0.1] }); s.spawn('pin-object', { pos: [-0.3, y, -0.1] })
    sp('mirror-concave', 0.0, 0.4)
  }
  if (demo === 'instr') { sp('vernier', -0.4, 0.2); sp('screw-gauge', 0.0, 0.2); sp('sonometer', 0.0, -0.1); sp('thermometer', 0.5, 0.2); sp('glass-rod', 0.6, 0.3) ; const v = s.items.find(i => i.catalogId === 'vernier'); if (v) rt.d(v.uid).ctl = 0.4177; const g = s.items.find(i => i.catalogId === 'screw-gauge'); if (g) rt.d(g.uid).ctl = 0.2 }
  if (demo === 'metre') { sp('metre-bridge', 0, 0.0); sp('galvanometer', -0.3, 0.3); sp('resistance-box', 0.3, 0.3) }
}
function Dev() {
  useEffect(() => { const t = setTimeout(() => { seedDemo(); (window as unknown as Record<string, unknown>).__bench = { useBench, rt, ui }; (window as unknown as Record<string, unknown>).__ready = true }, 400); return () => clearTimeout(t) }, [])
  return <Workbench mode={(P.get('mode') as 'free-chem') ?? 'free-chem'} seed={Number(P.get('seed') ?? 1)} quality={(P.get('q') as 'low') ?? 'high'} examId={P.get('exam') ?? undefined} />
}
createRoot(document.getElementById('root')!).render(<Dev />)
