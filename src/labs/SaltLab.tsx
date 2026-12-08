import { useMemo, useRef, useState } from 'react'
import { LabFrame } from '../ui/LabFrame'
import { EMPTY_SALT, MarksPanel, SaltBook, usePersisted } from '../ui/RecordBook'
import { EventLog } from '../core/eventLog'
import { makeRng } from '../core/rng'
import { useLab } from '../core/store'
import { SALTS } from '../data/salts'
import { performTest } from '../chem/salt/flow'
import { gradeSalt, type SaltRecord } from '../chem/salt/grader'
import type { TestId, Cue } from '../chem/salt/tests'
import { Bottle, TestTube, Bunsen, Block } from '../scene/models'
import { BENCH_Y } from '../scene/Room'
import { useBench } from '../ui/useBench'
import { useClassic } from '../scene/look'
import { SaltScene, saltSlots } from '../scene/enhanced/salt'
import { useHands } from '../scene/handsStore'
import type { DrawerItem } from '../ui/Drawer'
import type { V3 } from '../scene/handsRig'

const CHEM: (DrawerItem & { short: string })[] = [
  { id: 'salt', label: 'Given salt (unknown)', short: 'Salt', color: '#F4F4F0' },
  { id: 'water', label: 'Distilled water', short: 'Water', color: '#9DC8E8' },
  { id: 'dilh2so4', label: 'Dilute H₂SO₄', short: 'dil H₂SO₄', color: '#E8D27A' }, { id: 'conch2so4', label: 'Conc. H₂SO₄', short: 'conc H₂SO₄', color: '#D9A441' },
  { id: 'dilhcl', label: 'Dilute HCl', short: 'dil HCl', color: '#D6E7A8' }, { id: 'conchcl', label: 'Conc. HCl', short: 'conc HCl', color: '#C9DE88' },
  { id: 'dilhno3', label: 'Dilute HNO₃', short: 'dil HNO₃', color: '#EBD9A0' }, { id: 'acetic', label: 'Dilute acetic acid', short: 'CH₃COOH', color: '#E5E0C8' },
  { id: 'bacl2', label: 'Barium chloride solution', short: 'BaCl₂', color: '#C8D6E5' }, { id: 'agno3', label: 'Silver nitrate solution', short: 'AgNO₃', color: '#D0D6DC' },
  { id: 'limewater', label: 'Lime water', short: 'Lime water', color: '#DDE9F0' }, { id: 'mohr', label: 'Mohr’s salt solution', short: 'Mohr’s salt', color: '#B6D7B0' },
  { id: 'naoh', label: 'Sodium hydroxide solution', short: 'NaOH', color: '#D8E4EC' }, { id: 'nh4oh', label: 'Ammonium hydroxide', short: 'NH₄OH', color: '#CFE0EA' },
  { id: 'nessler', label: 'Nessler’s reagent', short: 'Nessler’s', color: '#E6C779' }, { id: 'h2s', label: 'Hydrogen sulphide water', short: 'H₂S water', color: '#D9E4B5' },
  { id: 'nh4cl', label: 'Ammonium chloride', short: 'NH₄Cl', color: '#EEF0F2' }, { id: 'nh4co3', label: 'Ammonium carbonate solution', short: '(NH₄)₂CO₃', color: '#DCE6EE' },
  { id: 'k2cro4', label: 'Potassium chromate solution', short: 'K₂CrO₄', color: '#F2D542' }, { id: 'nh4so4', label: 'Ammonium sulphate solution', short: '(NH₄)₂SO₄', color: '#DCE6EE' },
  { id: 'nh4ox', label: 'Ammonium oxalate solution', short: '(NH₄)₂C₂O₄', color: '#DCE6EE' }, { id: 'na2hpo4', label: 'Disodium hydrogen phosphate', short: 'Na₂HPO₄', color: '#DCE6EE' },
]
const APP: DrawerItem[] = [
  { id: 'testtube', label: 'Test tube', color: '#EAF4F8' }, { id: 'rack', label: 'Test tube stand', color: '#B8905F' }, { id: 'bunsen', label: 'Bunsen burner', color: '#6CC7FF' },
  { id: 'glassrod', label: 'Glass rod', color: '#DDE5EA' }, { id: 'watchglass', label: 'Watch glass', color: '#DDE5EA' }, { id: 'copper', label: 'Copper turnings', color: '#C77B4A' },
]
type T = { id: TestId; label: string; needs: string[] }
const ANION: T[] = [
  { id: 'prelim.solubility', label: 'Solubility: salt + water', needs: ['salt', 'water', 'testtube'] },
  { id: 'anion.dilH2SO4', label: 'Salt + dilute H₂SO₄', needs: ['salt', 'dilh2so4', 'testtube'] },
  { id: 'anion.limewater', label: 'Pass the gas into lime water', needs: ['limewater', 'dilh2so4', 'salt', 'testtube'] },
  { id: 'anion.concH2SO4', label: 'Dry salt + conc. H₂SO₄ (heat)', needs: ['salt', 'conch2so4', 'testtube', 'glassrod', 'nh4oh', 'bunsen'] },
  { id: 'anion.cu', label: 'Above + copper turnings (heat)', needs: ['salt', 'conch2so4', 'copper', 'testtube', 'bunsen'] },
  { id: 'anion.bacl2', label: 'Salt solution + BaCl₂', needs: ['salt', 'water', 'bacl2', 'dilhcl', 'testtube'] },
  { id: 'anion.agno3', label: 'Salt + dil. HNO₃ + AgNO₃, then NH₄OH', needs: ['salt', 'dilhno3', 'agno3', 'nh4oh', 'testtube'] },
  { id: 'anion.brownring', label: 'Brown ring test (Mohr’s salt + conc. H₂SO₄)', needs: ['salt', 'water', 'mohr', 'conch2so4', 'testtube'] },
]
const CATION: T[] = [
  { id: 'cation.naoh.boil', label: 'Zero group: salt + NaOH, boil, rod with conc. HCl', needs: ['salt', 'naoh', 'testtube', 'bunsen', 'glassrod', 'conchcl'] },
  { id: 'cation.nessler', label: 'Nessler’s reagent test', needs: ['salt', 'water', 'nessler', 'testtube'] },
  { id: 'cation.os.water', label: 'Original solution: salt + water', needs: ['salt', 'water', 'testtube'] },
  { id: 'cation.os.dilHCl', label: 'Original solution: salt + dil. HCl', needs: ['salt', 'dilhcl', 'testtube'] },
  { id: 'cation.g1.hcl', label: 'Group I: O.S. + dil. HCl', needs: ['salt', 'dilhcl', 'testtube'] },
  { id: 'cation.g2.h2s', label: 'Group II: O.S. + dil. HCl + H₂S', needs: ['salt', 'dilhcl', 'h2s', 'testtube'] },
  { id: 'cation.g3.nh4oh', label: 'Group III: O.S. + NH₄Cl + excess NH₄OH', needs: ['salt', 'nh4cl', 'nh4oh', 'testtube'] },
  { id: 'cation.g4.h2s', label: 'Group IV: above + H₂S', needs: ['salt', 'nh4cl', 'nh4oh', 'h2s', 'testtube'] },
  { id: 'cation.g5.carbonate', label: 'Group V: O.S. + NH₄Cl + NH₄OH + (NH₄)₂CO₃', needs: ['salt', 'nh4cl', 'nh4oh', 'nh4co3', 'testtube'] },
  { id: 'cation.g6.phosphate', label: 'Group VI: + Na₂HPO₄, scratch the tube', needs: ['salt', 'nh4cl', 'nh4oh', 'na2hpo4', 'glassrod', 'testtube'] },
  { id: 'cation.naoh.drops', label: 'Confirm: O.S. + 3 drops NaOH', needs: ['salt', 'naoh', 'testtube'] },
  { id: 'cation.naoh.excess', label: 'Confirm: excess NaOH', needs: ['salt', 'naoh', 'testtube'] },
  { id: 'cation.nh4cl.reppt', label: 'Confirm: add solid NH₄Cl, boil, cool', needs: ['salt', 'naoh', 'nh4cl', 'bunsen', 'testtube'] },
  { id: 'cation.chromate', label: 'Confirm Ba: acetic acid + K₂CrO₄', needs: ['salt', 'acetic', 'k2cro4', 'testtube'] },
  { id: 'cation.nh4so4', label: 'Confirm Sr: (NH₄)₂SO₄', needs: ['salt', 'nh4so4', 'testtube'] },
  { id: 'cation.oxalate', label: 'Confirm Ca: (NH₄)₂C₂O₄', needs: ['salt', 'nh4ox', 'testtube'] },
  { id: 'cation.flame', label: 'Flame test (conc. HCl paste on watch glass)', needs: ['salt', 'conchcl', 'watchglass', 'glassrod', 'bunsen'] },
]
const ALL = [...CHEM, ...APP]
const SLOT: Record<string, V3> = {}
CHEM.forEach((c, i) => { SLOT[c.id] = [-0.78 + (i % 6) * 0.15, BENCH_Y, 0.42 - Math.floor(i / 6) * 0.2] })
SLOT.testtube = [0.35, BENCH_Y, 0.1]; SLOT.rack = [0.35, BENCH_Y, 0.1]; SLOT.bunsen = [0.62, BENCH_Y, 0.0]; SLOT.glassrod = [0.45, BENCH_Y + 0.01, 0.4]; SLOT.watchglass = [0.68, BENCH_Y, 0.3]; SLOT.copper = [0.2, BENCH_Y, 0.38]
const PPT: Record<string, string> = { white: '#F8F8F4', 'gelatinous white': '#F4F4EC', 'curdy white': '#FAFAF5', 'pale yellow': '#EBE59A', yellow: '#F2D030', 'reddish-brown': '#9A4A2A', flesh: '#E7B9A4', brown: '#8A5A33', milky: '#EDEDE6' }
const FLAME: Record<string, string> = { 'apple green': '#9BE35B', 'crimson red': '#D81F3A', 'brick red': '#E2562B' }

export function SaltLab({ onExit }: { onExit: () => void }) {
  const { attemptSeed } = useLab()
  const classic = useClassic(); const slots = classic ? SLOT : saltSlots(CHEM.map(c => c.id))
  const salt = useMemo(() => makeRng(attemptSeed).pick(SALTS), [attemptSeed])
  const logRef = useRef(EventLog.restore(`vlab.log.C3.${attemptSeed}`))
  const [placed, setPlaced] = useBench<string[]>(`vlab.bench.C3.${attemptSeed}.placed`, []); const [toast, setToast] = useState<string | null>(null)
  const [obs, setObs] = useBench<{ text: string; cue: Cue }[]>(`vlab.bench.C3.${attemptSeed}.obs`, []); const [book, setBook] = useState(false); const [marks, setMarks] = useState(false)
  const [rec, setRec] = usePersisted<SaltRecord>(`vlab.rec.salt.${attemptSeed}`, EMPTY_SALT)
  const [open, setOpen] = useState<'anion' | 'cation'>('anion'); const [mark, setMark] = useState(0)
  const reach = useHands(s => s.reach)
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(t => (t === m ? null : t)), 3200) }
  const lbl = (id: string) => ALL.find(x => x.id === id)?.label ?? id
  const pick = (id: string) => { if (placed.includes(id)) return; setPlaced(p => [...p, id]); logRef.current.push('item.placed', { id }); const p = slots[id]; if (p) reach(p[0] < 0 ? 'left' : 'right', [p[0], p[1] + 0.2, p[2]], { grip: true }) }
  const run = (t: T) => {
    const miss = t.needs.filter(n => !placed.includes(n)); if (miss.length) return say(`Place on the bench first: ${miss.map(lbl).join(', ')}`)
    const o = performTest(salt, t.id, logRef.current); setObs(l => [{ text: `${t.label}: ${o.text}`, cue: o.cue }, ...l].slice(0, 40)); setMark(m => m + 1)
    const from = slots[t.needs[1] ?? 'salt']
    reach('left', [from[0], from[1] + 0.2, from[2]], { grip: true, holdMs: 900 }); reach('right', [slots.testtube[0], BENCH_Y + 0.25, slots.testtube[2]], { grip: true, holdMs: 900 })
  }
  const look = () => { const o = `State: ${salt.state.toLowerCase()} solid. Colour: ${salt.colour.toLowerCase()}.`; logRef.current.push('prelim.look'); setObs(l => [{ text: `Look at the salt: ${o}`, cue: {} }, ...l]) }
  const last = obs[0]?.cue ?? {}
  const sheet = useMemo(() => gradeSalt(rec, salt, logRef.current), [rec, salt, marks, mark])
  const logLines = [...obs].reverse().map(o => ({ text: o.text }))

  const scene = !classic ? <SaltScene placed={placed} chemicals={CHEM} cue={last} run={mark || obs.length} /> : (
    <group>
      {CHEM.filter(c => placed.includes(c.id)).map(c => <Bottle key={c.id} position={SLOT[c.id]} color={c.color ?? '#aaa'} label={c.short} />)}
      {placed.includes('rack') && <mesh position={[0.35, BENCH_Y + 0.03, 0.1]}><boxGeometry args={[0.3, 0.06, 0.08]} /><meshStandardMaterial color="#B8905F" /></mesh>}
      {placed.includes('testtube') && <TestTube position={[0.35, BENCH_Y + 0.05, 0.1]} level={obs.length ? 0.55 : 0.1} color={last.colour === 'brown' ? '#B07A3A' : '#EAF4F8'} ppt={last.ppt ? PPT[last.ppt] ?? '#F4F4F0' : undefined} />}
      {last.gas && placed.includes('testtube') && <mesh position={[0.35, BENCH_Y + 0.22, 0.1]}><sphereGeometry args={[0.035, 12, 12]} /><meshStandardMaterial color={last.gas === 'reddish-brown' ? '#B5522B' : '#F2F2F2'} transparent opacity={0.45} /></mesh>}
      {placed.includes('bunsen') && <Bunsen position={SLOT.bunsen} lit={!!last.flame} />}
      {last.flame && placed.includes('bunsen') && <mesh position={[SLOT.bunsen[0], BENCH_Y + 0.27, SLOT.bunsen[2]]}><sphereGeometry args={[0.03, 12, 12]} /><meshBasicMaterial color={FLAME[last.flame]} transparent opacity={0.8} /></mesh>}
      {placed.includes('glassrod') && <mesh position={SLOT.glassrod} rotation={[0, 0.6, Math.PI / 2]}><cylinderGeometry args={[0.004, 0.004, 0.22, 8]} /><meshStandardMaterial color="#DDE5EA" transparent opacity={0.6} /></mesh>}
      {placed.includes('watchglass') && <Block position={SLOT.watchglass} label="Watch glass" size={[0.08, 0.012, 0.08]} />}
      {placed.includes('copper') && <Block position={SLOT.copper} label="Copper" size={[0.05, 0.03, 0.05]} color="#C77B4A" />}
    </group>
  )
  const lists = open === 'anion' ? ANION : CATION
  const overlay = (
    <>
      <div className="panel" style={{ left: 240, right: 240, bottom: 10, padding: 10, maxHeight: '38%', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div className="seg" style={{ margin: 0 }}><button className={open === 'anion' ? 'on' : ''} onClick={() => setOpen('anion')}>Acid radical tests</button><button className={open === 'cation' ? 'on' : ''} onClick={() => setOpen('cation')}>Basic radical tests</button></div>
          <button className="chip" onClick={look}>Look at the salt</button>
        </div>
        <div style={{ overflow: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>{lists.map(t => <button key={t.id} className="chip" onClick={() => run(t)}>{t.label}</button>)}</div>
      </div>
      <div className="panel" style={{ right: 240, top: 10, padding: '8px 12px', width: 'min(340px, calc(50% - 250px))', maxHeight: '34%', overflow: 'auto', fontSize: 13 }} aria-live="polite">
        <b>Observations</b>{obs.length === 0 ? <div style={{ opacity: 0.7 }}>Run a test to see what happens.</div> : obs.slice(0, 5).map((o, i) => <div key={i} style={{ opacity: i ? 0.6 : 1, marginTop: 4 }}>{o.text}</div>)}
      </div>
    </>
  )
  const hint = 'Place the salt, a test tube and the reagents a test needs. Test acid radical groups I → II → III, then basic radical groups 0 → VI, and write each observation in your record.'
  return (
    <>
      <LabFrame title="Salt analysis" subtitle="Find one acid radical and one basic radical" leftTitle="Chemicals" rightTitle="Apparatus" leftItems={CHEM} rightItems={APP} placed={new Set(placed)} onPick={pick}
        view={0.8} tilt={0.5} scene={scene} overlay={overlay} hint={hint} toast={toast} onRecord={() => setBook(true)} onMarks={() => { setBook(false); setMarks(true) }} onExit={onExit} />
      {book && <SaltBook rec={rec} setRec={setRec} log={logLines} onClose={() => setBook(false)} />}
      {marks && <MarksPanel bestId="C3" sheet={sheet} title="Marks: salt analysis (10)" onClose={() => setMarks(false)} />}
    </>
  )
}
