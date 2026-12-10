import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useBench, type BenchState } from '../bench/store'
import { minQuality, detectQuality, qualityForced, type Quality } from '../bench/quality'
import { rt } from '../bench/runtime'
import { LabRoom } from '../scene/lab/LabRoom'
import { ItemView, Streams, Wires } from '../scene/lab/Items'
import { Interaction } from '../scene/lab/Interaction'
import { PerfGuard } from '../scene/lab/PerfGuard'

const webglOk = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } })()
const DPR: Record<Quality, [number, number]> = { low: [1, 1], medium: [1, 1.5], high: [1, 2] }

function Scene() {
  const items = useBench(s => s.items); const quality = useBench(s => s.quality)
  const chem = useBench(s => s.mode === 'free-chem' || (s.mode === 'exam' && !String(s.examId ?? '').startsWith('P')))
  rt.quality = quality
  return (<>
    <LabRoom quality={quality} chem={chem} />
    {items.map(it => <ItemView key={it.uid} item={it} quality={quality} />)}
    <Streams /><Wires /><Interaction />
  </>)
}
/** Full-screen 3D bench. Renders no app chrome: only the lab and (with ?fps) a tiny frame-rate meter. */
export function Workbench(props: { mode: BenchState['mode']; examId?: string; seed: number; quality: BenchState['quality'] }) {
  const { mode, examId, seed, quality } = props
  const boot = useBench(s => s.boot); const q = useBench(s => s.quality)
  const [ready, setReady] = useState(false); const bootKey = useRef('')
  useEffect(() => { const k = `${mode}|${examId}|${seed}`; if (bootKey.current !== k) { bootKey.current = k; setReady(false); boot(mode, seed, examId, quality) } setReady(true) }, [mode, examId, seed, quality, boot])
  // caller may lower the tier; it can never raise it above what this device can bear (unless ?q= forces it)
  useEffect(() => { const cap = qualityForced() ? quality : minQuality(quality, detectQuality()); const cur = useBench.getState().quality; if (cap !== cur && minQuality(cap, cur) === cap) useBench.getState().setQuality(cap) }, [quality])
  const showFps = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps')
  if (!webglOk) return <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: '#222a31', color: '#e8ecef', fontFamily: 'Instrument Sans, sans-serif', textAlign: 'center', padding: 24 }}><div><h2>3D bench unavailable</h2><p>This browser cannot start WebGL. Try Chrome, Edge or Safari with hardware acceleration turned on.</p></div></div>
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#222a31', touchAction: 'none' }} data-quality={q}>
      {ready && (
        <Canvas key={q === 'low' ? 'lo' : 'hi'} dpr={DPR[q]} shadows={q === 'high'} camera={{ fov: 38, near: 0.05, far: 40, position: [0, 1.6, 1.2] }} gl={{ antialias: q !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: true }} flat={false}>
          <Suspense fallback={null}><Scene /></Suspense><PerfGuard showFps={showFps} />
        </Canvas>)}
    </div>)
}
export default Workbench
