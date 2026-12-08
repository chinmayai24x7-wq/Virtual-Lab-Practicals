import { Canvas } from '@react-three/fiber'
import { useEffect, useState, type ReactNode } from 'react'
import { Room, CameraRig } from '../scene/Room'
import { Hands } from '../scene/Hands'
import { useClassic } from '../scene/look'
import { Drawer, type DrawerItem } from './Drawer'
import { formatClock, remainingMs } from '../core/clock'
import { useLab } from '../core/store'

const webglOk = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } })()

export type FrameProps = {
  title: string; subtitle: string; leftTitle: string; rightTitle: string; leftItems: DrawerItem[]; rightItems: DrawerItem[]
  placed: ReadonlySet<string>; onPick: (id: string, side: 'left' | 'right') => void
  scene: ReactNode; view?: number; overlay?: ReactNode; hint?: string; toast?: string | null
  onRecord: () => void; onMarks: () => void; onExit: () => void
}
export function LabFrame(p: FrameProps) {
  const { mode, startedAt } = useLab()
  const classic = useClassic()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (mode !== 'exam') return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [mode])
  const rem = startedAt ? remainingMs(startedAt, now) : 0
  return (
    <div className="app">
      <header className="topbar">
        <button className="btn small" onClick={p.onExit}>Home</button>
        <h1>{p.title}<span className="sub">{p.subtitle}</span></h1>
        {mode === 'exam' ? <span className={`timer ${rem < 600000 ? 'low' : ''}`} role="timer">{formatClock(rem)}</span> : <span className="timer">Practice</span>}
        <button className="btn" onClick={p.onRecord}>Record</button>
        <button className="btn primary" onClick={p.onMarks}>Check marks</button>
      </header>
      <main className="stage">
        {webglOk ? (
          <Canvas dpr={classic ? [1, 1.5] : [1, 2]} camera={{ fov: 42, position: [0, 1.5, 2.15] }} gl={{ antialias: true }}>
            <Room /><CameraRig halfWidth={p.view} />{p.scene}<Hands />
          </Canvas>
        ) : (<div className="nowebgl"><div><h2>3D view is not available</h2><p>This browser cannot start WebGL. Try Chrome, Edge or Safari with hardware acceleration turned on.</p></div></div>)}
        <Drawer side="left" title={p.leftTitle} items={p.leftItems} placed={p.placed} onPick={id => p.onPick(id, 'left')} />
        <Drawer side="right" title={p.rightTitle} items={p.rightItems} placed={p.placed} onPick={id => p.onPick(id, 'right')} />
        {p.hint && mode === 'practice' && <div className="panel hint">{p.hint}</div>}
        {p.overlay}
        {p.toast && <div className="toast" role="status">{p.toast}</div>}
      </main>
    </div>
  )
}
