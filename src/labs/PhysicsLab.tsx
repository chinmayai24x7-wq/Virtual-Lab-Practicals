import { useMemo, useRef, useState, type ReactNode } from 'react'
import { LabFrame } from '../ui/LabFrame'
import { Dial, Protractor, ResBox, Ruler, Vernier } from '../ui/Readouts'
import { MarksPanel, PhysBook, emptyPhys, usePersisted } from '../ui/RecordBook'
import { EventLog } from '../core/eventLog'
import { makeRng } from '../core/rng'
import { useLab } from '../core/store'
import { gradePhysics } from '../physics/grade'
import type { PhysExperiment, PhysRecord } from '../physics/types'
import { Block } from '../scene/models'
import { BENCH_Y } from '../scene/Room'
import { useBench } from '../ui/useBench'
import { useHands } from '../scene/handsStore'
import { useRig, Rig } from './rigs'

const NOTE = (t: string) => <div style={{ fontSize: 13, padding: '6px 2px' }}>{t}</div>

function readout(exp: PhysExperiment, key: string, label: string, v: Record<string, number>): ReactNode {
  const val = v[key]
  const id = exp.id
  if (id === 'P1' || id === 'P8') return key === 'I' ? <Dial value={val} max={1} minor={0.02} major={0.2} unit="Ammeter (A)" /> : id === 'P1' ? <Dial value={val} max={10} minor={0.2} major={2} unit="Voltmeter (V)" /> : <Dial value={val} max={5} minor={0.1} major={1} unit="Voltmeter (V)" />
  if (id === 'P6') return key === 'V' ? <Dial value={val} max={1} minor={0.01} major={0.1} unit="Voltmeter (V)" /> : <Dial value={val} auto unit="Milliammeter (mA)" />
  if (id === 'P2' || id === 'P5' || id === 'P12') return <Ruler value={val} unit="m" />
  if (id === 'P9' || id === 'P13') return key === 'w' ? NOTE(val === 0 ? 'Mirror without water' : 'Mirror with water') : <Ruler value={val} unit="cm" />
  if (id === 'P7') return key === 'k' ? NOTE(['', 'R1: ink mark, no slab', 'R2: image of ink mark, slab in place', 'R3: chalk powder on the top surface'][val]) : key === 'main' ? <Vernier main={v.main} vdiv={v.vdiv} /> : null
  if (id === 'P11') return <Protractor angle={val} label={key === 'i' ? 'Angle of incidence i (set)' : 'Angle of deviation d'} />
  if (id === 'P3') return key === 'R' ? <ResBox ohms={val} /> : key === 'th' ? <Dial value={val} max={40} minor={1} major={5} unit="Galvanometer (div)" /> : null
  if (id === 'P10') return key === 'R' ? <ResBox ohms={val} /> : <Dial value={val} max={50} minor={1} major={10} unit="Galvanometer (div), applied 3 V" />
  if (id === 'P4') return key === 'M' ? NOTE(`Load on the hanger: ${val} kg`) : <Ruler value={val} unit="m" windowCm={14} />
  return NOTE(`${label}: ${val}`)
}

export function PhysicsLab({ exp, onExit }: { exp: PhysExperiment; onExit: () => void }) {
  const { attemptSeed } = useLab()
  const truth = useMemo(() => exp.simulate(attemptSeed), [exp, attemptSeed])
  const logRef = useRef(EventLog.restore(`vlab.log.${exp.id}.${attemptSeed}`))
  const bk = `vlab.bench.${exp.id}.${attemptSeed}`
  const [placed, setPlaced] = useBench<string[]>(`${bk}.placed`, []); const [idx, setIdx] = useBench(`${bk}.idx`, 0); const [toast, setToast] = useState<string | null>(null)
  const [panel, setPanel] = useState(false); const [book, setBook] = useState(false); const [marks, setMarks] = useState(false); const [S, setS] = useBench(`${bk}.S`, 500)
  const [rec, setRec] = usePersisted<PhysRecord>(`vlab.rec.${exp.id}.${attemptSeed}`, emptyPhys(exp))
  const reach = useHands(s => s.reach)
  const rig = useRig(exp.id)
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(t => (t === m ? null : t)), 3000) }
  const setting = exp.setting.values[idx]
  const measured = useMemo(() => exp.measure(truth, setting, makeRng(attemptSeed * 977 + idx * 131 + 5)), [exp, truth, setting, attemptSeed, idx])
  const all = [...exp.leftItems, ...exp.rightItems]; const lbl = (id: string) => all.find(i => i.id === id)?.label ?? id
  const ready = exp.required.every(r => placed.includes(r)); const missing = exp.required.filter(r => !placed.includes(r))
  const pick = (id: string, side: 'left' | 'right') => { if (placed.includes(id)) return; setPlaced(p => [...p, id]); logRef.current.push('item.placed', { id }); reach(side, [side === 'left' ? -0.5 : 0.5, BENCH_Y + 0.2, 0.2], { grip: true }) }
  const step = (d: number) => { const n = Math.min(exp.setting.values.length - 1, Math.max(0, idx + d)); if (n === idx) return; setIdx(n); setPanel(false); logRef.current.push('setting.changed', { value: exp.setting.values[n] }); reach('right', [0.15, BENCH_Y + 0.2, 0.1], { grip: true, holdMs: 800 }) }
  const read = () => { if (!ready) return say(`Set-up is incomplete. Still needed: ${missing.map(lbl).join(', ')}`); logRef.current.push('reading.taken', { idx }); setPanel(p => !p) }
  const setCol = exp.columns.find(c => !c.measured)!
  const rowVals: Record<string, number> = { ...measured, [setCol.key]: setting }
  const sheet = useMemo(() => gradePhysics(exp, rec, truth, logRef.current), [exp, rec, truth, marks, placed.length])
  const label = exp.setting.valueLabels?.[idx]
  const given = exp.given ? exp.given(truth) : []
  // P3: S box and galvanometer under shunt
  const E = truth.E, Rg = truth.Rg, k = truth.k, R = setting
  const thS = exp.id === 'P3' ? (E * S) / ((R * (Rg + S) + Rg * S) * k) : 0

  const blocks = placed.filter(id => !rig.custom.includes(id))
  const hint = !placed.length ? 'Pick the items this experiment needs from the two drawers. Consumables are on the left, instruments on the right.' : !ready ? `Still to place: ${missing.map(lbl).join(', ')}.` : `Set the ${exp.setting.label} with the arrows, press Take reading, read the instruments and enter the values in your record table.`
  const scene = (
    <group>
      <Rig exp={exp} placed={new Set(placed)} setting={setting} truth={truth} measured={measured} idx={idx} extra={S} />
      {blocks.map((id, i) => <Block key={id} position={[-0.7 + (i % 5) * 0.2, BENCH_Y, 0.45 - Math.floor(i / 5) * 0.15]} label={lbl(id)} size={[0.12, 0.05, 0.08]} />)}
    </group>
  )
  const overlay = (
    <>
      <div className="panel actions" role="group" aria-label="Controls" style={{ alignItems: 'center' }}>
        <div className="knob"><button className="chip" onClick={() => step(-1)} disabled={idx === 0} aria-label="Previous setting">◀</button>
          <span style={{ minWidth: 150, textAlign: 'center' }}>{exp.setting.label}: <b className="mono">{label ?? `${setting} ${exp.setting.unit}`}</b></span>
          <button className="chip" onClick={() => step(1)} disabled={idx === exp.setting.values.length - 1} aria-label="Next setting">▶</button></div>
        <button className="chip" onClick={read}>{panel ? 'Hide readings' : 'Take reading'}</button>
      </div>
      {given.length > 0 && <div className="panel" style={{ left: 240, top: 100, padding: '8px 12px', fontSize: 13, width: 'min(300px, calc(50% - 250px))' }}><b>Given</b>{given.map(g => <div key={g.label}>{g.label}: <span className="mono">{g.value}</span></div>)}</div>}
      {panel && (
        <div className="panel readout" style={{ right: 240, top: 10, width: exp.id === 'P7' ? 560 : 320, maxHeight: 'calc(100% - 90px)', overflow: 'auto' }}>
          <h3>Instruments. Read the scales and write the values in your table.</h3>
          {exp.columns.map(c => (c.key === 'vdiv' ? null : (<div key={c.key} style={{ marginBottom: 8 }}><div style={{ fontSize: 12, fontWeight: 600 }}>{c.label}</div>{readout(exp, c.key, c.label, rowVals)}</div>)))}
          {exp.id === 'P3' && (<div style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 600 }}>Close K₂ and adjust S until the deflection is half of θ</div>
            <ResBox ohms={S} /><Dial value={thS} max={40} minor={1} major={5} unit="Deflection with S in parallel (div)" />
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>{[-100, -10, -1, 1, 10, 100].map(d => <button key={d} className="chip" onClick={() => setS(s => Math.max(1, s + d))}>{d > 0 ? '+' : ''}{d}</button>)}</div>
          </div>)}
        </div>
      )}
    </>
  )
  return (
    <>
      <LabFrame title={exp.title} subtitle={exp.id} leftTitle="Items" rightTitle="Instruments" leftItems={exp.leftItems} rightItems={exp.rightItems} placed={new Set(placed)} onPick={pick}
        view={rig.view} tilt={rig.tilt} lookY={rig.lookY} scene={scene} overlay={overlay} hint={hint} toast={toast} onRecord={() => setBook(true)} onMarks={() => { setBook(false); setMarks(true) }} onExit={onExit} />
      {book && <PhysBook exp={exp} rec={rec} setRec={setRec} truthGiven={given} onClose={() => setBook(false)} />}
      {marks && <MarksPanel bestId={exp.id} sheet={sheet} title={`Marks: ${exp.title} (20)`} onClose={() => setMarks(false)} />}
    </>
  )
}
