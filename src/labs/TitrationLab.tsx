import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabFrame } from '../ui/LabFrame'
import { BuretteScale } from '../ui/Readouts'
import { EMPTY_TITRATION, MarksPanel, TitrationBook, usePersisted } from '../ui/RecordBook'
import { EventLog } from '../core/eventLog'
import { makeRng } from '../core/rng'
import { useLab } from '../core/store'
import { makeTitration, titrationEndState, type TitrationKind } from '../chem/titration/model'
import { gradeTitration, type TitrationRecord } from '../chem/titration/grader'
import { BuretteStand, Flask, Bottle, Pipette, Tile, Beaker, Bunsen, Thermometer, Funnel, Block } from '../scene/models'
import { BENCH_Y } from '../scene/Room'
import { useClassic } from '../scene/look'
import { useBench } from '../ui/useBench'
import { useHands } from '../scene/handsStore'
import type { DrawerItem } from '../ui/Drawer'
import type { V3 } from '../scene/handsRig'

const CHEM = (kind: TitrationKind): DrawerItem[] => [
  { id: 'kmno4', label: 'KMnO₄ solution', color: '#7A1E6B', hint: 'Solution whose molarity you must find' },
  { id: 'std', label: kind === 'FAS' ? '0.1 M ferrous ammonium sulphate (FAS)' : '0.1 M oxalic acid', color: kind === 'FAS' ? '#9CC7A0' : '#DDE7EE' },
  { id: 'h2so4', label: '1 M sulphuric acid', color: '#E8D27A' },
  { id: 'water', label: 'Distilled water', color: '#9DC8E8' },
]
const APP = (kind: TitrationKind): DrawerItem[] => [
  { id: 'burette-stand', label: 'Burette with stand', color: '#9AA4AE' }, { id: 'funnel', label: 'Funnel', color: '#C9D3DC' }, { id: 'pipette', label: '10 mL pipette', color: '#E0568C' },
  { id: 'flask', label: 'Conical flask', color: '#EAF4F8' }, { id: 'tile', label: 'White glazed tile', color: '#FAFAF7' },
  ...(kind === 'OXALIC' ? [{ id: 'bunsen', label: 'Bunsen burner and tripod', color: '#6CC7FF' }, { id: 'thermometer', label: 'Thermometer (0–110 °C)', color: '#D83A3A' }] : []),
]
const CLASSIC_SLOT: Record<string, V3> = {
  kmno4: [-0.74, BENCH_Y, 0.3], std: [-0.58, BENCH_Y, 0.3], h2so4: [-0.42, BENCH_Y, 0.3], water: [-0.26, BENCH_Y, 0.3],
  'burette-stand': [0.05, BENCH_Y, -0.12], flask: [0.05, BENCH_Y + 0.012, 0.03], tile: [0.05, BENCH_Y, 0.03], funnel: [0.36, BENCH_Y, 0.32], pipette: [0.52, BENCH_Y + 0.01, 0.3], bunsen: [0.62, BENCH_Y, 0.0], thermometer: [0.45, BENCH_Y, -0.05],
}
const NEW_SLOT: Record<string, V3> = {
  kmno4: [-0.52, BENCH_Y, 0.2], std: [-0.38, BENCH_Y, 0.2], h2so4: [-0.24, BENCH_Y, 0.2], water: [-0.45, BENCH_Y, 0.02],
  'burette-stand': [0.05, BENCH_Y, -0.05], flask: [0.05, BENCH_Y + 0.02, -0.05], tile: [0.05, BENCH_Y + 0.012, -0.05], funnel: [0.38, BENCH_Y, 0.04], pipette: [0.27, BENCH_Y + 0.016, 0.12], bunsen: [0.5, BENCH_Y, -0.05], thermometer: [0.36, BENCH_Y, -0.1],
}
const ML_PER_TICK = 0.15
const SHORT: Record<string, string> = { kmno4: 'KMnO₄', std: 'Standard', h2so4: 'H₂SO₄', water: 'Water' }

type St = { placed: string[]; rinsedB: boolean; filled: boolean; funnelOn: boolean; airGap: boolean; r0: number; r: number; pipRinsed: boolean; fas: boolean; acid: boolean; temp: number; trial: number; reading: boolean; tapOpen: boolean }

function FlaskLive({ pos, state, truth, flash, hot }: { pos: V3; state: St; truth: ReturnType<typeof makeTitration>; flash: React.MutableRefObject<number>; hot: boolean }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame((_, dt) => {
    flash.current = Math.max(0, flash.current - dt * (hot ? 1.1 : 0.12))
    const end = titrationEndState(truth, state.r - state.r0)
    const base = new THREE.Color(!state.fas ? '#FFFFFF' : state.acid ? '#EEF1D9' : '#DDE9D2')
    const target = base.clone()
    if (state.fas && state.acid) {
      if (end === 'deep') target.lerp(new THREE.Color('#B21E78'), 0.9)
      else if (end === 'permanent') target.lerp(new THREE.Color('#F2B7D6'), 0.85)
      else if (end === 'faint') target.lerp(new THREE.Color('#F7DDE9'), 0.6)
      target.lerp(new THREE.Color('#7A1E6B'), Math.min(0.9, flash.current))
    }
    mat.current?.color.lerp(target, 1 - Math.exp(-dt * 12))
  })
  const level = state.fas ? (state.acid ? 0.42 : 0.28) : 0
  return <Flask position={pos} color="#EEF3E8" level={level} liquidRef={mat} />
}

export function TitrationLab({ kind, onExit }: { kind: TitrationKind; onExit: () => void }) {
  const { attemptSeed } = useLab()
  const classic = useClassic(); const SLOT = classic ? CLASSIC_SLOT : NEW_SLOT
  const truth = useMemo(() => makeTitration(kind, attemptSeed), [kind, attemptSeed])
  const logRef = useRef(EventLog.restore(`vlab.log.${kind}.${attemptSeed}`)); const flash = useRef(0)
  const [st, setSt] = useBench<St>(`vlab.bench.${kind}.${attemptSeed}`, { placed: [], rinsedB: false, filled: false, funnelOn: false, airGap: true, r0: 0, r: 0, pipRinsed: false, fas: false, acid: false, temp: 26, trial: 0, reading: false, tapOpen: false })
  const [toast, setToast] = useState<string | null>(null); const [book, setBook] = useState(false); const [marks, setMarks] = useState(false)
  const [rec, setRec] = usePersisted<TitrationRecord>(`vlab.rec.${kind}.${attemptSeed}`, EMPTY_TITRATION)
  const reach = useHands(s => s.reach)
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(t => (t === m ? null : t)), 2600) }
  const has = (id: string) => st.placed.includes(id)
  const log = (k: string, d?: Record<string, unknown>) => logRef.current.push(k, d)
  const upd = (p: Partial<St>) => setSt(s => ({ ...s, ...p }))
  const pt = (id: string, dy = 0.15): V3 => { const p = SLOT[id] ?? [0, BENCH_Y, 0]; return [p[0], p[1] + dy, p[2]] }

  // a reload cannot leave the tap open
  useEffect(() => { setSt(s => (s.tapOpen ? { ...s, tapOpen: false } : s)) }, [setSt])
  // heat loss and hold-to-run timers
  const heatRef = useRef<ReturnType<typeof setInterval> | null>(null); const flowRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => { const t = setInterval(() => setSt(s => (s.temp > 26 && !heatRef.current ? { ...s, temp: Math.max(26, s.temp - 0.4) } : s)), 1000); return () => { clearInterval(t); if (heatRef.current) clearInterval(heatRef.current); if (flowRef.current) clearInterval(flowRef.current) } }, [])

  const pick = (id: string) => {
    if (st.placed.includes(id)) return
    setSt(s => ({ ...s, placed: [...s.placed, id] })); log('item.placed', { id })
    const p = SLOT[id]; if (p) reach(p[0] < -0.4 ? 'left' : 'right', [p[0], p[1] + 0.2, p[2]], { grip: true })
  }
  const need = (...ids: string[]) => { const miss = ids.filter(i => !has(i)); if (miss.length) { say(`Place on the bench first: ${miss.map(i => [...CHEM(kind), ...APP(kind)].find(x => x.id === i)?.label ?? i).join(', ')}`); return false } return true }

  const act = {
    rinseBurette: () => { if (!need('burette-stand', 'kmno4')) return; reach('right', pt('burette-stand', 0.7), { grip: true }); log('burette.rinse'); upd({ rinsedB: true }); say('Burette rinsed with KMnO₄') },
    fill: () => {
      if (!need('burette-stand', 'kmno4', 'funnel')) return; if (!st.rinsedB) say('Tip: rinse the burette with KMnO₄ first')
      const r0 = Math.round(makeRng(attemptSeed * 31 + st.trial + 7).range(0, 1.2) * 20) / 20
      reach('left', pt('kmno4', 0.25), { grip: true }); reach('right', pt('burette-stand', 0.85), { grip: true }); log('burette.fill'); upd({ filled: true, funnelOn: true, r0, r: r0, airGap: true }); say('Burette filled above the zero mark')
    },
    removeFunnel: () => { if (!st.funnelOn) return; reach('right', pt('burette-stand', 0.85), { grip: true }); upd({ funnelOn: false }); log('funnel.removed'); say('Funnel removed') },
    airGap: () => { if (!st.filled) return say('Fill the burette first'); if (st.funnelOn) return say('Remove the funnel first'); reach('right', pt('burette-stand', 0.2)); log('burette.airgap.removed'); upd({ airGap: false, r0: st.r0 + 0.1, r: st.r + 0.1 }); say('Air gap removed from the nozzle') },
    rinsePipette: () => { if (!need('pipette', 'std')) return; reach('right', pt('pipette', 0.2), { grip: true }); reach('left', pt('std', 0.2), { grip: true }); log('pipette.rinse'); upd({ pipRinsed: true }); say('Pipette rinsed with the standard solution') },
    pipette: () => { if (!need('pipette', 'std', 'flask')) return; if (st.fas) return say('The flask already has the standard solution'); if (!st.pipRinsed) say('Tip: rinse the pipette with the standard solution first'); reach('right', pt('flask', 0.3), { grip: true }); reach('left', pt('std', 0.2), { grip: true }); log('pipette.transfer', { ml: 10 }); upd({ fas: true }); say('10 mL of 0.1 M standard solution pipetted into the flask') },
    acid: () => { if (!need('h2so4', 'flask')) return; if (!st.fas) return say('Pipette the standard solution into the flask first'); if (st.acid) return say('Acid is already added'); reach('left', pt('flask', 0.3), { grip: true }); log('flask.acid.added'); upd({ acid: true }); say('Half a test tube of 1 M H₂SO₄ added') },
    swirl: () => { if (!has('flask')) return say('Place the conical flask first'); reach('right', pt('flask', 0.12), { grip: true, holdMs: 1400 }); flash.current *= 0.4; log('flask.swirl') },
    readBurette: () => { if (!st.filled) return say('Fill the burette first'); if (st.funnelOn) return say('Remove the funnel before reading'); log('burette.read'); upd({ reading: !st.reading }) },
    nextTrial: () => { if (st.trial >= 3) return say('Three trials are enough. Enter your readings in the record.'); const r0 = Math.round(makeRng(attemptSeed * 31 + st.trial + 8).range(0, 1.2) * 20) / 20; log('trial.next'); flash.current = 0; upd({ fas: false, acid: false, trial: st.trial + 1, r0, r: r0, temp: 26 }); say('Flask emptied and washed. Burette topped up. Start the next trial.') },
  }
  const ready = st.filled && !st.funnelOn && st.fas && st.acid && has('flask')
  const drop = (ml: number) => {
    if (!ready) return say(!has('flask') ? 'Place the conical flask under the burette' : !st.filled ? 'Fill the burette first' : st.funnelOn ? 'Remove the funnel first' : !st.fas ? 'Pipette the standard solution into the flask' : 'Add H₂SO₄ to the flask first')
    if (!has('tile')) say('Tip: place the flask on the white tile to see the end point')
    setSt(s => ({ ...s, r: Math.min(50, s.r + ml) })); flash.current = Math.min(1.1, flash.current + Math.min(1, ml * 6)); log('titrate.add', { ml, cold: kind === 'OXALIC' && st.temp < 50 })
    reach('right', pt('burette-stand', 0.12), { grip: true, holdMs: 700 }); reach('left', pt('flask', 0.2), { holdMs: 700 })
  }
  const flowStart = () => { if (flowRef.current) return; if (!(st.placed.includes('burette-stand') && st.filled && !st.funnelOn && !st.airGap && st.fas && st.acid)) { drop(ML_PER_TICK); return } drop(ML_PER_TICK); upd({ tapOpen: true }); flowRef.current = setInterval(() => setSt(s => { if (s.r >= 50) return s; flash.current = Math.min(1.1, flash.current + 0.5); return { ...s, r: Math.min(50, s.r + ML_PER_TICK) } }), 90) }
  const flowStop = () => { if (flowRef.current) { clearInterval(flowRef.current); flowRef.current = null; upd({ tapOpen: false }) } }
  const heatStart = () => { if (!need('bunsen', 'thermometer', 'flask')) return; if (!st.fas || !st.acid) return say('Pipette the solution and add H₂SO₄ before heating'); if (heatRef.current) return; reach('right', pt('flask', 0.2), { grip: true, holdMs: 800 }); heatRef.current = setInterval(() => setSt(s => ({ ...s, temp: Math.min(95, s.temp + 1.6) })), 200) }
  const heatStop = () => { if (heatRef.current) { clearInterval(heatRef.current); heatRef.current = null; log('flask.heated', { tempC: Math.round(st.temp) }) } }

  const sheet = useMemo(() => gradeTitration(rec, truth, logRef.current), [rec, truth, marks])
  const hint = !st.placed.length ? 'Choose the burette, funnel, pipette, flask and tile, and the solutions, from the two drawers.' : !st.rinsedB ? 'Rinse the burette with KMnO₄, then fill it above the zero mark.' : !st.filled ? 'Fill the burette through the funnel.' : st.funnelOn ? 'Remove the funnel, then run solution through the nozzle to remove the air gap.' : st.airGap ? 'Remove the air gap from the burette nozzle.' : !st.pipRinsed ? 'Rinse the pipette with the standard solution.' : !st.fas ? 'Pipette exactly 10 mL of the standard solution into the flask.' : !st.acid ? 'Add half a test tube of 1 M H₂SO₄.' : kind === 'OXALIC' && st.temp < 50 ? 'Heat the flask to 50–60 °C, then titrate while hot.' : 'Titrate until one drop gives a light permanent pink. Read the burette before and after.'
  const hotOk = kind !== 'OXALIC' || (st.temp >= 50 && st.temp <= 62)
  const [wx, , wz] = SLOT['burette-stand']

  const scene = (
    <group>
      {[...CHEM(kind)].filter(c => has(c.id)).map(c => <Bottle key={c.id} position={SLOT[c.id]} color={c.color ?? '#999'} label={SHORT[c.id]} />)}
      {has('tile') && <Tile position={SLOT.tile} />}
      {has('burette-stand') && <BuretteStand position={[wx, BENCH_Y, wz]} scale={0.62} fill={st.filled ? 1 - (st.r / 50) : 0} color="#B2398E" dropping={ready && st.tapOpen}>
        {st.funnelOn && (classic ? <mesh position={[0, 0.84, 0]}><coneGeometry args={[0.035, 0.05, 14, 1, true]} /><meshStandardMaterial color="#DDE5EA" side={2} /></mesh> : <Funnel position={[0, 1.1, 0]} />)}
      </BuretteStand>}
      {has('flask') && <FlaskLive pos={SLOT.flask} state={st} truth={truth} flash={flash} hot={hotOk && st.temp >= 50} />}
      {has('funnel') && !st.funnelOn && (classic ? <Block position={SLOT.funnel} label="Funnel" size={[0.07, 0.06, 0.07]} /> : <Funnel position={SLOT.funnel} />)}
      {has('pipette') && <Pipette position={SLOT.pipette} rotation={[Math.PI / 2.4, 0, 0.2]} color={st.fas ? '#DDE7EE' : '#9CC7A0'} />}
      {has('bunsen') && <Bunsen position={SLOT.bunsen} lit={st.temp > 30 && !!heatRef.current} />}
      {has('thermometer') && <Thermometer position={SLOT.thermometer} tempC={st.temp} />}
      {has('water') && null}
      {has('bunsen') && null}
    </group>
  )

  const overlay = (
    <>
      <div className="panel actions" role="group" aria-label="Actions">
        <button className="chip" onClick={act.rinseBurette}>Rinse burette with KMnO₄</button>
        <button className="chip" onClick={act.fill}>Fill burette</button>
        <button className="chip" onClick={act.removeFunnel} disabled={!st.funnelOn}>Remove funnel</button>
        <button className="chip" onClick={act.airGap} disabled={!st.filled || !st.airGap}>Remove air gap</button>
        <button className="chip" onClick={act.rinsePipette}>Rinse pipette</button>
        <button className="chip" onClick={act.pipette}>Pipette 10 mL into flask</button>
        <button className="chip" onClick={act.acid}>Add H₂SO₄</button>
        {kind === 'OXALIC' && <button className="chip" onPointerDown={heatStart} onPointerUp={heatStop} onPointerLeave={heatStop} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') heatStart() }} onKeyUp={heatStop}>Hold to heat ({Math.round(st.temp)} °C)</button>}
        <button className="chip" onPointerDown={flowStart} onPointerUp={flowStop} onPointerLeave={flowStop} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flowStart() } }} onKeyUp={flowStop}>Hold to open stopcock</button>
        <button className="chip" onClick={() => drop(0.05)}>Add 1 drop</button>
        <button className="chip" onClick={act.swirl}>Swirl flask</button>
        <button className="chip" onClick={act.readBurette}>{st.reading ? 'Hide burette scale' : 'Read burette'}</button>
        <button className="chip" onClick={act.nextTrial}>Next trial</button>
      </div>
      {st.reading && <div className="panel readout" style={{ right: 240, top: 10, width: 250 }}><h3>Burette scale, zoomed (mL). Read at the bottom of the meniscus.</h3><BuretteScale reading={st.r} /></div>}
    </>
  )
  return (
    <>
      <LabFrame title={kind === 'FAS' ? 'Titration: KMnO₄ against FAS' : 'Titration: KMnO₄ against oxalic acid'} subtitle="Estimate the molarity of KMnO₄" leftTitle="Chemicals" rightTitle="Apparatus"
        leftItems={CHEM(kind)} rightItems={APP(kind)} placed={new Set(st.placed)} onPick={pick} scene={scene} overlay={overlay} hint={hint} toast={toast}
        view={0.76} lookY={1.08} onRecord={() => setBook(true)} onMarks={() => { setBook(false); setMarks(true) }} onExit={onExit} />
      {book && <TitrationBook rec={rec} setRec={setRec} kind={kind} onClose={() => setBook(false)} />}
      {marks && <MarksPanel bestId={kind === 'FAS' ? 'C1' : 'C2'} sheet={sheet} title="Marks: titration (10)" onClose={() => setMarks(false)} />}
    </>
  )
}
