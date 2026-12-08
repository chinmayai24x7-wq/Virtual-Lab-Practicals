import { Canvas } from '@react-three/fiber'
import { useEffect, useState, type ReactNode } from 'react'
import { Room, CameraRig } from '../scene/Room'
import { Hands } from '../scene/Hands'
import { LITE, useClassic } from '../scene/look'
import { useDeclutter } from './declutter'
import { Drawer, type DrawerItem } from './Drawer'
import { formatClock, remainingMs } from '../core/clock'
import { useLab } from '../core/store'
import { useBench } from './useBench'
import { Coach } from './Coach'
import type { Step } from '../guide/coach'

const webglOk = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } })()

export type FrameProps = {
  title: string; subtitle: string; leftTitle: string; rightTitle: string; leftItems: DrawerItem[]; rightItems: DrawerItem[]
  placed: ReadonlySet<string>; onPick: (id: string, side: 'left' | 'right') => void
  scene: ReactNode; guide?: Step; view?: number; tilt?: number; lookY?: number; overlay?: ReactNode; toast?: string | null
  onRecord: () => void; onMarks: () => void; onExit: () => void
}
export function LabFrame(p: FrameProps) {
  const { mode, startedAt, experimentId, attemptSeed } = useLab()
  const [done, setDone] = useBench(`vlab.done.${experimentId}.${attemptSeed}`, false)
  const [asking, setAsking] = useState(false)
  const classic = useClassic()
  useDeclutter()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (mode !== 'exam') return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [mode])
  const rem = startedAt ? remainingMs(startedAt, now) : 0
  const exam = mode === 'exam', locked = exam && done
  const coaching = exam ? undefined : p.guide
  const submit = () => { setDone(true); setAsking(false); p.onMarks() }
  useEffect(() => { if (exam && !done && startedAt && rem === 0) submit() }, [exam, done, startedAt, rem])
  return (
    <div className="app">
      <header className="topbar">
        <button className="btn small" onClick={p.onExit}>Home</button>
        <h1>{p.title}<span className="sub">{p.subtitle}</span></h1>
        {mode === 'exam' ? <span className={`timer ${rem < 600000 ? 'low' : ''}`} role="timer">{formatClock(rem)}</span> : <span className="timer">Practice</span>}
        <button className="btn" onClick={p.onRecord} disabled={locked}>Record</button>
        {exam && !done ? <button className="btn primary" onClick={() => setAsking(true)}>Submit exam</button> : <button className="btn primary" onClick={p.onMarks}>Check marks</button>}
      </header>
      {coaching && experimentId && <Coach step={coaching} experimentId={experimentId} />}
      <main className="stage">
        {webglOk ? (
          <Canvas dpr={classic ? [1, 1.5] : LITE ? [1, 1.25] : [1, 2]} camera={{ fov: 42, position: [0, 1.5, 2.15] }} gl={{ antialias: true }}>
            <Room /><CameraRig halfWidth={p.view} tilt={p.tilt} lookY={p.lookY} />{p.scene}<Hands />
          </Canvas>
        ) : (<div className="nowebgl"><div><h2>3D view is not available</h2><p>This browser cannot start WebGL. Try Chrome, Edge or Safari with hardware acceleration turned on.</p></div></div>)}
        <Drawer side="left" title={p.leftTitle} items={p.leftItems} placed={p.placed} next={coaching?.item} guided={!!coaching} onPick={id => p.onPick(id, 'left')} />
        <Drawer side="right" title={p.rightTitle} items={p.rightItems} placed={p.placed} next={coaching?.item} guided={!!coaching} onPick={id => p.onPick(id, 'right')} />
        
        {p.overlay}
        {asking && <div className="cover" role="alertdialog" aria-label="Submit exam"><div className="panel card2"><p><b>Submit your exam?</b></p><p>You will see your marks. After that you cannot change the record or the bench.</p><button className="btn" onClick={() => setAsking(false)}>Keep working</button> <button className="btn primary" onClick={submit}>Submit</button></div></div>}
        {locked && <div className="cover"><div className="panel card2"><p><b>{rem === 0 ? 'Time is up' : 'Exam submitted'}</b></p><p>This attempt is closed.</p><button className="btn" onClick={p.onExit}>Home</button> <button className="btn primary" onClick={p.onMarks}>View marks</button></div></div>}
        {p.toast && <div className="toast" role="status">{p.toast}</div>}
      </main>
    </div>
  )
}
