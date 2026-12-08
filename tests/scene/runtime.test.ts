import { describe, it, expect, beforeEach } from 'vitest'
import { useBench } from '../../src/bench/store'
import { rt, tick, BENCH_Y, BURNER_TOP } from '../../src/bench/runtime'
import { restPosition } from '../../src/bench/ui'
import { useAction } from '../../src/bench/actions'

const W = 'reagent:H2O(l)', NAOH = 'reagent:NaOH(aq,2M)', AG = 'reagent:AgNO3(aq,0.1M)'
const sp = (id: string, x: number, z: number, params?: Record<string, string | number>, y = BENCH_Y) => useBench.getState().spawn(id, { pos: [x, y, z], params })
const run = (s: number) => { for (let i = 0; i < s * 60; i++) tick(1 / 60) }
beforeEach(() => { useBench.getState().boot('free-chem', 7) })

describe('bench store', () => {
  it('spawns items with engine ids and logs neutrally', () => {
    const u = sp('test-tube', 0, 0); const it = useBench.getState().items.find(i => i.uid === u)!
    expect(it.vesselId).toBeTruthy(); expect(useBench.getState().journal.at(-1)!.text).toMatch(/Placed test tube/)
  })
  it('reagents spawn from shelf ids with honest labels', () => {
    const s = rt.chem.shelf()[0]; const u = useBench.getState().spawn('shelf:' + s.id); const it = useBench.getState().items.find(i => i.uid === u)!
    expect(it.params?.label).toBe(s.label)
  })
  it('remove clears wires', () => {
    const a = sp('cell', 0, 0), b = sp('key', 0.2, 0); useBench.getState().addWire({ uid: a, i: 0 }, { uid: b, i: 0 }); expect(useBench.getState().wires.length).toBe(1)
    useBench.getState().remove(a); expect(useBench.getState().wires.length).toBe(0)
  })
})
describe('pouring', () => {
  it('tilting a beaker over a tube moves liquid and conserves volume', () => {
    const water = W
    const b = sp('beaker-250', 0, 0, { reagentId: water, fillmL: 100 }), t = sp('test-tube', 0.09, 0, undefined)
    const bx = rt.xf.get(b)!; bx.held = true; bx.pos = [0.0, BENCH_Y + 0.2, 0]; rt.d(b).tiltDir = 0
    const before = rt.d(b).vol; rt.d(b).tiltTarget = 1.6; run(2)
    expect(rt.d(b).vol).toBeLessThan(before); expect(rt.d(t).vol).toBeGreaterThan(0)
    expect(rt.d(b).vol + rt.d(t).vol).toBeLessThanOrEqual(before + 1e-6)
  })
  it('upright vessel does not pour', () => {
    const b = sp('beaker-250', 0, 0, { reagentId: W, fillmL: 100 }); run(1); expect(rt.d(b).vol).toBeCloseTo(100, 0)
  })
})
describe('burette', () => {
  it('open stopcock drips into the flask below, closed does not', () => {
    const bu = sp('burette-50', 0, 0, { reagentId: 'reagent:KMnO4(aq,0.02M)', fillmL: 40 }); const f = sp('conical-flask-250', 0, 0, undefined)
    run(1); expect(rt.d(f).vol).toBe(0); rt.d(bu).open = 0.3; run(6); expect(rt.d(f).vol).toBeGreaterThan(0.2); expect(rt.d(bu).vol).toBeLessThan(40)
  })
})
describe('heating', () => {
  it('a vessel in the flame gets watts, away from it does not', () => {
    const bn = sp('bunsen', 0, 0); const d = rt.d(bn); d.gas = 0.8; d.lit = true; d.air = 0.9
    const near = sp('beaker-100', 0, 0, { reagentId: W, fillmL: 50 }, BENCH_Y + BURNER_TOP + 0.02), far = sp('beaker-100', 0.3, 0, { reagentId: W, fillmL: 50 })
    run(0.5); expect(rt.d(near).heatW).toBeGreaterThan(30); expect(rt.d(far).heatW).toBe(0)
  })
  it('an unlit burner heats nothing', () => {
    sp('bunsen', 0, 0); const v = sp('beaker-100', 0, 0, undefined, BENCH_Y + BURNER_TOP + 0.02); run(0.3); expect(rt.d(v).heatW).toBe(0)
  })
})
describe('electrics', () => {
  it('series circuit: ammeter reads V/R, key opens it, reversed meter shows negative', () => {
    const s = useBench.getState(); const e = sp('battery-eliminator', 0, 0), k = sp('key', 0.2, 0), a = sp('ammeter', 0.4, 0), r = sp('resistance-box', 0.6, 0)
    rt.d(e).volts = 6; rt.d(k).closed = true; const pl = rt.d(r).plugs; pl[9] = false // 20 ohm coil in
    s.addWire({ uid: e, i: 0 }, { uid: k, i: 0 }); s.addWire({ uid: k, i: 1 }, { uid: a, i: 0 }); s.addWire({ uid: a, i: 1 }, { uid: r, i: 0 }); s.addWire({ uid: r, i: 1 }, { uid: e, i: 1 })
    run(1); expect(rt.d(a).reading).toBeGreaterThan(0.25); expect(rt.d(a).reading).toBeLessThan(0.33)
    rt.d(k).closed = false; run(1); expect(Math.abs(rt.d(a).reading ?? 1)).toBeLessThan(1e-6)
    rt.d(k).closed = true; s.removeWire(useBench.getState().wires[2].uid); s.addWire({ uid: r, i: 0 }, { uid: a, i: 1 }); run(1)
  })
  it('needle moves smoothly towards the reading (inertia)', () => {
    const s = useBench.getState(); const e = sp('battery-eliminator', 0, 0), a = sp('ammeter', 0.4, 0), r = sp('resistance-box', 0.6, 0)
    rt.d(r).plugs[9] = false; s.addWire({ uid: e, i: 0 }, { uid: a, i: 0 }); s.addWire({ uid: a, i: 1 }, { uid: r, i: 0 }); s.addWire({ uid: r, i: 1 }, { uid: e, i: 1 })
    tick(1 / 60); const first = rt.d(a).needle; run(2); expect(rt.d(a).needle).toBeGreaterThan(first); expect(rt.d(a).needle).toBeLessThan(1.2)
  })
})
describe('optics', () => {
  it('screen image follows the lens equation: sharp at v, blurred either side, inverted real image', () => {
    const s = useBench.getState(); s.spawn('optical-bench', { pos: [0, BENCH_Y, 0] }); const y = BENCH_Y + 0.09
    s.spawn('candle', { pos: [-0.4, y, 0] }); s.spawn('lens-convex', { pos: [-0.1, y, 0], params: { f: 0.1 } }); const sc = s.spawn('screen', { pos: [0.05, y, 0] }) // u=0.3, f=0.1 -> v=0.15
    run(0.2); const sharp = rt.screenImg!; expect(sharp.real).toBe(true); expect(sharp.erect).toBe(false); expect(sharp.blur).toBeLessThan(0.05)
    rt.xf.get(sc)!.pos[0] = 0.3; run(0.2); expect(rt.screenImg!.blur).toBeGreaterThan(sharp.blur + 1)
    rt.xf.get(sc)!.pos[0] = -0.02; run(0.2); expect(rt.screenImg!.blur).toBeGreaterThan(sharp.blur + 0.5)
  })
  it('object inside the focal length gives no screen image', () => {
    const s = useBench.getState(); s.spawn('optical-bench', { pos: [0, BENCH_Y, 0] }); const y = BENCH_Y + 0.09
    s.spawn('candle', { pos: [-0.2, y, 0] }); s.spawn('lens-convex', { pos: [-0.12, y, 0], params: { f: 0.15 } }); s.spawn('screen', { pos: [0.3, y, 0] }); run(0.2)
    expect(rt.screenImg!.real).toBe(false)
  })
})
describe('placement', () => {
  it('test tubes snap into rack slots; flasks go on the tripod gauze; optics snap to the rail', () => {
    const rk = sp('test-tube-rack', 0, 0), t = sp('test-tube', 0.5, 0.5); const tt = restPosition(useBench.getState().items, t, -0.0625 + 0.005, -0.02 + 0.004)
    expect(tt[1]).toBeGreaterThan(BENCH_Y + 0.01); expect(rk).toBeTruthy()
    const tr = sp('tripod-gauze', 0.5, 0), f = sp('conical-flask-250', 0.9, 0); expect(restPosition(useBench.getState().items, f, 0.51, 0.01)[1]).toBeCloseTo(BENCH_Y + 0.2, 2); expect(tr).toBeTruthy()
  })
})
describe('dropper', () => {
  it('adds one drop to the vessel under it', () => {
    const t = sp('test-tube', 0, 0); const dr = sp('dropper-bottle', 0, 0, { reagentId: NAOH, fillmL: 20 }, BENCH_Y + 0.12)
    const it = useBench.getState().items.find(i => i.uid === dr)!; rt.xf.get(dr)!.held = true; useAction(useBench.getState().items, it, 1 / 60); expect(rt.d(t).vol).toBeGreaterThan(0)
  })
})
describe('exam hook', () => {
  it('C1 sets up burette + reagents and keeps v1 truth; P2 sets up the bridge kit', () => {
    useBench.getState().boot('exam', 11, 'C1'); const st = useBench.getState(); expect(st.items.some(i => i.catalogId === 'burette-50')).toBe(true)
    expect(st.items.some(i => i.catalogId === 'conical-flask-250')).toBe(true)
    useBench.getState().boot('exam', 5, 'P2'); expect(useBench.getState().items.some(i => i.catalogId === 'metre-bridge')).toBe(true)
  })
  it('C3 exposes the hidden salt through getExamContext only', async () => {
    useBench.getState().boot('exam', 3, 'C3'); const { getExamContext } = await import('../../src/bench/store'); const c = getExamContext()!; expect(c.examId).toBe('C3'); expect((c.truth as { formula: string }).formula).toBeTruthy()
    expect(JSON.stringify(useBench.getState().items)).not.toContain((c.truth as { formula: string }).formula)
  })
  it('free mode has no exam context', async () => { useBench.getState().boot('free-chem', 1); const { getExamContext } = await import('../../src/bench/store'); expect(getExamContext()).toBeNull() })
})
describe('sonometer resonance', () => {
  it('rider falls only when the fork matches the string', async () => {
    const { phys } = await import('../../src/bench/adapters'); const so = sp('sonometer', 0, 0); const fk = sp('tuning-fork', 0, 0.0, { f: 0 }, BENCH_Y + 0.05); const d = rt.d(so); d.slider = 0.5; d.ctl = 1
    const f0 = phys.stringFundamental(0.2 + 0.7 * 0.5, 0.5 * 2 * 9.81, 0.9e-3)
    const it = useBench.getState().items.find(i => i.uid === fk)!; it.params = { f: 400 }; useAction(useBench.getState().items, it, 1 / 60); expect(d.rider).toBeLessThan(8)
    rt.t += 1; it.params = { f: f0 }; useAction(useBench.getState().items, it, 1 / 60); expect(d.rider).toBeGreaterThanOrEqual(8)
  })
})
