import { useState } from 'react'
import { PHYSICS } from '../physics/registry'
import { useLab, type Mode } from '../core/store'
import { useLook } from '../scene/look'

export const CHEM_LIST = [
  { id: 'C1', title: 'Titration: KMnO₄ against FAS', note: 'Exam Q-II. Find the molarity using 0.1 M ferrous ammonium sulphate.' },
  { id: 'C3', title: 'Salt analysis', note: 'Exam Q-I. Find one acid radical and one basic radical in a given salt.' },
  { id: 'C2', title: 'Titration: KMnO₄ against oxalic acid', note: 'Needs heating to 50–60 °C. Not asked in the exam, good practice.' },
]
export const best = (id: string): number | null => { try { const v = localStorage.getItem('vlab.best.' + id); return v ? Number(v) : null } catch { return null } }
export function Home() {
  const { startAttempt } = useLab(); const [mode, setMode] = useState<Mode>('practice')
  const { look, setLook } = useLook()
  const go = (id: string) => startAttempt(id, mode)
  const card = (id: string, title: string, note: string) => (<button key={id} className="card" onClick={() => go(id)}><b>{title}</b><span>{note}</span>{best(id) !== null && <span className="best">Best: {best(id)}</span>}</button>)
  return (
    <div className="home"><div className="wrap">
      <h1>Virtual Lab</h1>
      <p className="lead">Practise the II PUC chemistry and physics practicals on any device. Pick apparatus and chemicals from the drawers, work with both hands at the bench, write your record, then see your marks under the KSEAB scheme.</p>
      <div className="seg" role="group" aria-label="Mode">
        <button className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>Practice (hints on)</button>
        <button className={mode === 'exam' ? 'on' : ''} onClick={() => setMode('exam')}>Exam (2-hour timer, no hints)</button>
      </div>
      <div className="seg" role="group" aria-label="Graphics">
        <button className={look === 'enhanced' ? 'on' : ''} onClick={() => setLook('enhanced')}>Enhanced graphics</button>
        <button className={look === 'classic' ? 'on' : ''} onClick={() => setLook('classic')}>Original graphics</button>
      </div>
      <div className="sect">Chemistry</div>
      <div className="grid">{CHEM_LIST.map(c => card(c.id, c.title, c.note))}</div>
      <div className="sect">Physics</div>
      <div className="grid">{PHYSICS.map(e => card(e.id, e.title, e.aim))}</div>
    </div></div>
  )
}
