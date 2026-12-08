import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBench, type BenchItem } from '../../bench/store'
import { entryOf } from '../../bench/catalog'
import { rt, BENCH_Y, wires as rtWires } from '../../bench/runtime'
import { ui, terminalWorld } from '../../bench/ui'
import { wirePoints } from '../../bench/vessels'
import type { Quality } from '../../bench/quality'
import { blobTexture } from './textures'
import { Tilt, VesselItem, BuretteItem, PipetteItem, Bunsen, TripodGauze, Rack, Tile, Holder as TubeHolder, Funnel } from './apparatus'
import { Meter, Cell, BatteryEliminator, Rheostat, ResistanceBox, KeyItem, DiodeBoard, Resistor, BulbItem, WireBoard, OpticalBench, OpticItem, TravellingMicroscope, Vernier, ScrewGauge, Sonometer, Probe } from './apparatus2'
import { M } from './mats'

function Body({ item, quality }: { item: BenchItem; quality: Quality }) {
  const c = entryOf(item.catalogId); const p = { item, quality }
  switch (c.role) {
    case 'vessel': case 'dropper': return <VesselItem {...p} />
    case 'burette': return <BuretteItem {...p} />
    case 'pipette': return <PipetteItem {...p} />
    case 'burner': return <Bunsen {...p} />
    case 'tripod': return <TripodGauze />
    case 'rack': return <Rack quality={quality} />
    case 'tile': return <Tile />
    case 'probe': case 'paper': return <Probe {...p} />
    case 'bench': return <OpticalBench />
    case 'optic': return <OpticItem {...p} />
    case 'microscope': return <TravellingMicroscope {...p} />
    case 'vernier': return <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}><Vernier {...p} /></group>
    case 'screw': return <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}><ScrewGauge {...p} /></group>
    case 'sonometer': return <Sonometer {...p} />
    case 'bridge': case 'pot': return <WireBoard {...p} />
    case 'prop': return c.id === 'funnel' ? <Funnel quality={quality} /> : c.id === 'test-tube-holder' ? <TubeHolder /> : null
    case 'part':
      switch (c.part) {
        case 'cell': return <Cell />
        case 'battery-eliminator': return <BatteryEliminator {...p} />
        case 'resistance-box': return <ResistanceBox {...p} />
        case 'rheostat': return <Rheostat {...p} />
        case 'key': return <KeyItem {...p} />
        case 'diode': return <DiodeBoard />
        case 'resistor': return <Resistor />
        case 'bulb': return <BulbItem {...p} />
        default: return <Meter {...p} />
      }
  }
  return null
}
export const ItemView = memo(function ItemView({ item, quality }: { item: BenchItem; quality: Quality }) {
  const g = useRef<THREE.Group>(null!), ring = useRef<THREE.Mesh>(null!), blob = useRef<THREE.Mesh>(null!)
  const cat = entryOf(item.catalogId); const blobTex = useMemo(() => blobTexture(), [])
  useEffect(() => { if (quality !== 'high') return; g.current.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const mat = m.material as THREE.Material; m.castShadow = !mat.transparent && m.raycast !== (() => null) } }) }, [quality])
  useFrame(() => {
    const xf = rt.xf.get(item.uid); if (!xf) return
    g.current.position.set(xf.pos[0], xf.pos[1], xf.pos[2]); g.current.rotation.y = xf.rotY
    const hv = ui.hover === item.uid || ui.held?.uid === item.uid
    if (ring.current) { ring.current.visible = hv; ring.current.position.y = BENCH_Y - xf.pos[1] + 0.0015; ring.current.position.x = 0 }
    if (blob.current) { blob.current.visible = quality !== 'high'; blob.current.position.y = BENCH_Y - xf.pos[1] + 0.0008; const h = Math.max(0, xf.pos[1] - BENCH_Y); const s = 1 + h * 4; blob.current.scale.setScalar(s); (blob.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.8 - h * 2.5) }
  })
  const r = Math.max(0.018, cat.r)
  return (
    <group ref={g} userData={{ uid: item.uid }}>
      {cat.role === 'probe' || cat.role === 'paper' ? <Tilt uid={item.uid}>{() => <Body item={item} quality={quality} />}</Tilt> : <Body item={item} quality={quality} />}
      {cat.role !== 'bench' && cat.role !== 'bridge' && cat.role !== 'pot' && cat.role !== 'sonometer' && <mesh ref={blob} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><planeGeometry args={[r * 3, r * 3]} /><meshBasicMaterial map={blobTex} transparent depthWrite={false} opacity={0.7} /></mesh>}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={() => null}><ringGeometry args={[r * 1.15, r * 1.3, 40]} /><meshBasicMaterial color="#2370D3" transparent opacity={0.55} depthWrite={false} /></mesh>
    </group>
  )
})
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0)
/** Pouring streams and falling drops, coloured by what is actually in the vessel. */
export function Streams() {
  const items = useBench(s => s.items)
  const N = 10; const streams = useRef<THREE.Mesh[]>([]), drops = useRef<THREE.Mesh[]>([])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.8, roughness: 0.05, envMapIntensity: 1.5 }), [])
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    let si = 0, di = 0
    for (const it of items) {
      const d = rt.dyn.get(it.uid); if (!d) continue
      const c = d.obs?.solution.color; if (d.stream && si < N) { const m = streams.current[si++]; const a = d.stream.from, b = d.stream.to; const len = Math.max(0.001, a[1] - b[1]); m.visible = len > 0.003
        m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const w = 0.0016 + Math.min(0.004, d.rate * 0.0007); m.scale.set(w, len, w); col.setRGB(c?.r ?? 0.85, c?.g ?? 0.93, c?.b ?? 0.96, THREE.SRGBColorSpace); (m.material as THREE.MeshStandardMaterial).color.copy(col) }
      for (const p of d.drops) if (di < N) { const m = drops.current[di++]; m.visible = true; const t = Math.min(1, p.t / 0.28); const y = p.from[1] + (p.to[1] - p.from[1]) * t * t; m.position.set(p.from[0], y, p.from[2]); col.setRGB(p.c.r, p.c.g, p.c.b, THREE.SRGBColorSpace); (m.material as THREE.MeshStandardMaterial).color.copy(col) }
    }
    for (let i = si; i < N; i++) streams.current[i].visible = false
    for (let i = di; i < N; i++) drops.current[i].visible = false
  })
  return (<group>{Array.from({ length: N }).map((_, i) => (<mesh key={'s' + i} ref={el => { streams.current[i] = el! }} material={mat.clone()} visible={false} raycast={() => null} renderOrder={4}><cylinderGeometry args={[1, 1, 1, 8, 1, true]} /></mesh>))}
    {Array.from({ length: N }).map((_, i) => (<mesh key={'d' + i} ref={el => { drops.current[i] = el! }} material={mat.clone()} visible={false} raycast={() => null} renderOrder={4}><sphereGeometry args={[0.0028, 8, 6]} /></mesh>))}</group>)
}
void _v; void _q; void _up
/** Connecting wires: sagging tubes; rebuilt only when an endpoint moves. */
function WireTube({ a, b, color, draft }: { a: THREE.Vector3; b: THREE.Vector3; color: string; draft?: boolean }) {
  const mesh = useRef<THREE.Mesh>(null!); const key = useRef('')
  useFrame(() => {
    const k = `${a.x.toFixed(4)},${a.y.toFixed(4)},${a.z.toFixed(4)}|${b.x.toFixed(4)},${b.y.toFixed(4)},${b.z.toFixed(4)}`; if (k === key.current) return; key.current = k
    const pts = wirePoints([a.x, a.y, a.z], [b.x, b.y, b.z], 18, BENCH_Y).map(p => new THREE.Vector3(...p)); const curve = new THREE.CatmullRomCurve3(pts)
    mesh.current.geometry.dispose(); mesh.current.geometry = new THREE.TubeGeometry(curve, 24, 0.0022, 6, false)
  })
  return <mesh ref={mesh} raycast={() => null}><bufferGeometry /><meshStandardMaterial color={color} roughness={0.55} metalness={0} transparent={!!draft} opacity={draft ? 0.7 : 1} /></mesh>
}
function WireLive({ w }: { w: { uid: string; a: { uid: string; i: number }; b: { uid: string; i: number }; color: string } }) {
  const items = useBench(s => s.items); const A = useMemo(() => new THREE.Vector3(), []), B = useMemo(() => new THREE.Vector3(), [])
  const ia = items.find(i => i.uid === w.a.uid), ib = items.find(i => i.uid === w.b.uid)
  useFrame(() => { if (ia) { const p = terminalWorld(ia, w.a.i); if (p) A.set(...p) } if (ib) { const p = terminalWorld(ib, w.b.i); if (p) B.set(...p) } })
  if (!ia || !ib) return null
  return <WireTube a={A} b={B} color={w.color} />
}
export function Wires() {
  const wires = useBench(s => s.wires); const items = useBench(s => s.items)
  const A = useMemo(() => new THREE.Vector3(), []), B = useMemo(() => new THREE.Vector3(), []); const draft = useRef<THREE.Group>(null!)
  useFrame(() => { const d = ui.draft; draft.current.visible = !!d; if (!d) return; const it = items.find(i => i.uid === d.from.uid); if (!it) return; const p = terminalWorld(it, d.from.i); if (p) A.set(...p); B.set(...d.to) })
  const hl = useRef<THREE.Mesh>(null!)
  useFrame(() => { const h = ui.hoverTerminal; hl.current.visible = !!h; if (!h) return; const it = items.find(i => i.uid === h.uid); const p = it && terminalWorld(it, h.i); if (p) hl.current.position.set(...p) })
  return (<group>{wires.map(w => <WireLive key={w.uid} w={w} />)}<group ref={draft} visible={false}><WireTube a={A} b={B} color="#2370D3" draft /></group>
    <mesh ref={hl} visible={false} raycast={() => null} renderOrder={9}><sphereGeometry args={[0.011, 14, 10]} /><meshBasicMaterial color="#2370D3" transparent opacity={0.45} depthTest={false} /></mesh></group>)
}
void M; void rtWires
