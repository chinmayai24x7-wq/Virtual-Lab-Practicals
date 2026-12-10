import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { BENCH_Y, SINK_POS } from '../../bench/runtime'
import { makeChem } from '../../bench/adapters'
import { SHAPES } from '../../bench/vessels'
import { useBench } from '../../bench/store'
import type { Quality } from '../../bench/quality'
import { floorTexture, tileTexture, woodTexture } from './textures'
import { glassGeometry, glassMaterial } from './glass'
import { M } from './mats'

/** Procedural lab: epoxy bench, tiled wall, window daylight, reagent shelf, steel sink, fume cupboard. */
export function LabRoom({ quality, chem = true }: { quality: Quality; chem?: boolean }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.outputColorSpace = THREE.SRGBColorSpace; gl.localClippingEnabled = true
    gl.shadowMap.enabled = quality === 'high'; gl.shadowMap.type = THREE.PCFSoftShadowMap
    const pm = new THREE.PMREMGenerator(gl); const rm = new RoomEnvironment(); const tex = pm.fromScene(rm, 0.04).texture
    scene.environment = tex; scene.environmentIntensity = 0.95; scene.background = new THREE.Color('#222a31')
    return () => { scene.environment = null; tex.dispose(); pm.dispose(); rm.dispose() }
  }, [gl, scene, quality])
  const tiles = useMemo(() => tileTexture(), []), floor = useMemo(() => floorTexture(), []), wood = useMemo(() => woodTexture(), [])
  const sky = useMemo(() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#9ccbf3'); gr.addColorStop(0.7, '#e9f4ff'); gr.addColorStop(1, '#fff8e6'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  const H = quality === 'high'
  return (
    <group>
      <directionalLight position={[1.6, 3.2, 1.8]} intensity={1.6} color="#fff4e2" castShadow={H} shadow-mapSize={[2048, 2048]} shadow-camera-left={-1.5} shadow-camera-right={1.5} shadow-camera-top={1} shadow-camera-bottom={-1} shadow-camera-near={1} shadow-camera-far={7} shadow-bias={-0.0004} shadow-radius={5} />
      <hemisphereLight args={['#dfe9f2', '#3a3430', 0.35]} />
      {/* floor, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.3]} receiveShadow><planeGeometry args={[7, 5]} /><meshStandardMaterial map={floor} roughness={0.55} metalness={0.05} /></mesh>
      <mesh position={[0, 1.6, -0.52]} receiveShadow><planeGeometry args={[7, 3.2]} /><meshStandardMaterial color="#e4e8e3" roughness={0.9} /></mesh>
      <mesh position={[0, 0.95, -0.515]}><planeGeometry args={[7, 1.9]} /><meshStandardMaterial map={tiles} roughness={0.22} metalness={0} envMapIntensity={0.7} /></mesh>
      {[-3.2, 3.2].map(x => (<mesh key={x} position={[x, 1.6, 0.3]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}><planeGeometry args={[5, 3.2]} /><meshStandardMaterial color="#dfe3dd" roughness={0.95} /></mesh>))}
      <mesh position={[0, 3.2, 0.3]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[7, 5]} /><meshStandardMaterial color="#e9ece8" roughness={1} /></mesh>
      {/* window with daylight */}
      <group position={[0.95, 2.15, -0.5]}>
        <mesh><planeGeometry args={[1.2, 1.0]} /><meshBasicMaterial map={sky} toneMapped={false} /></mesh>
        {[[0, 0.52, 1.28, 0.05], [0, -0.52, 1.28, 0.05]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0.02]} material={M.alu}><boxGeometry args={[w, h, 0.05]} /></mesh>)}
        {[-0.62, 0.62, 0].map((x, i) => <mesh key={i} position={[x, 0, 0.02]} material={M.alu}><boxGeometry args={[0.04, 1.04, 0.05]} /></mesh>)}
        <mesh position={[0, 0, 0.02]} material={M.alu}><boxGeometry args={[1.2, 0.03, 0.04]} /></mesh>
        <mesh position={[0, -0.54, 0.1]} material={M.white}><boxGeometry args={[1.4, 0.04, 0.16]} /></mesh>
      </group>
      {/* bench: black epoxy-resin top with a hole for the sink */}
      <BenchTop />
      <Sink />
      <mesh position={[0, BENCH_Y / 2 - 0.03, 0.05]}><boxGeometry args={[3.56, BENCH_Y - 0.06, 0.96]} /><meshStandardMaterial color="#e8e5da" roughness={0.6} /></mesh>
      {[-1.3, -0.45, 0.45, 1.3].map(x => (<mesh key={x} position={[x, 0.46, 0.535]}><boxGeometry args={[0.8, 0.82, 0.01]} /><meshStandardMaterial map={wood} roughness={0.7} /></mesh>))}
      {chem && <Shelf quality={quality} />}
      {chem && <FumeCupboard />}
      {quality === 'medium' && <ContactShadows position={[0, BENCH_Y + 0.0015, 0.05]} scale={[3.4, 1.0]} width={3.4} height={1.0} far={0.45} blur={2.4} opacity={0.5} resolution={256} frames={Infinity} />}
    </group>
  )
}
function BenchTop() {
  const epoxy = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#050608', roughness: 0.35, metalness: 0, clearcoat: 0.2, clearcoatRoughness: 0.2, envMapIntensity: 0.1, specularIntensity: 0.3 }), [])
  const y = BENCH_Y - 0.015
  const pieces: [number, number, number, number][] = [[-0.24, 0.05, 3.12 + 0.0, 0.96], [1.72, -0.2, 0.2, 0.5], [1.72, 0.3, 0.2, 0.4], [1.62, -0.33, 0.0, 0.0]]
  void pieces
  // main slab x in [-1.8, 1.34]; strip x in [1.7, 1.8]; hole x in [1.34,1.7], z in [-0.14, 0.22]
  return (<group>
    <mesh position={[-0.23, y, 0.05]} material={epoxy} receiveShadow><boxGeometry args={[3.14, 0.03, 0.96]} /></mesh>
    <mesh position={[1.75, y, 0.05]} material={epoxy} receiveShadow><boxGeometry args={[0.1, 0.03, 0.96]} /></mesh>
    <mesh position={[1.52, y, -0.31]} material={epoxy} receiveShadow><boxGeometry args={[0.36, 0.03, 0.34]} /></mesh>
    <mesh position={[1.52, y, 0.355]} material={epoxy} receiveShadow><boxGeometry args={[0.36, 0.03, 0.26]} /></mesh>
    <mesh position={[0, y - 0.0, 0.535]} material={M.alu}><boxGeometry args={[3.6, 0.034, 0.012]} /></mesh>
  </group>)
}
function Sink() {
  const sx = SINK_POS[0], sz = SINK_POS[2]
  return (<group position={[sx, 0, sz]}>
    <mesh position={[0, BENCH_Y - 0.17, 0]} material={M.steel}><boxGeometry args={[0.36, 0.01, 0.36]} /></mesh>
    {[[-0.18, 0, 0.01, 0.36], [0.18, 0, 0.01, 0.36], [0, -0.18, 0.36, 0.01], [0, 0.18, 0.36, 0.01]].map(([x, z, w, d], i) => (<mesh key={i} position={[x, BENCH_Y - 0.085, z]} material={M.steel}><boxGeometry args={[w, 0.17, d]} /></mesh>))}
    <mesh position={[0, BENCH_Y - 0.164, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.03, 20]} /><meshStandardMaterial color="#222" metalness={0.6} roughness={0.5} /></mesh>
    <mesh position={[0, BENCH_Y + 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.178, 0.205, 4, 1, Math.PI / 4]} /><meshStandardMaterial color="#c3c9cf" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} /></mesh>
    {/* swan-neck tap */}
    <mesh position={[0, BENCH_Y + 0.14, -0.26]} material={M.steel}><cylinderGeometry args={[0.014, 0.017, 0.28, 14]} /></mesh>
    <mesh position={[0, BENCH_Y + 0.28, -0.2]} rotation={[Math.PI / 2, 0, 0]} material={M.steel}><cylinderGeometry args={[0.011, 0.011, 0.13, 12]} /></mesh>
    <mesh position={[0.05, BENCH_Y + 0.2, -0.26]} rotation={[0, 0, Math.PI / 2]} material={M.steel}><cylinderGeometry args={[0.007, 0.007, 0.07, 8]} /></mesh>
  </group>)
}
/** Large dark label text for shelf bottles: short name, wrapped over up to 3 lines so it stays legible at bench distance. */
const shelfLabelCache = new Map<string, THREE.CanvasTexture>()
function shelfLabel(label: string): THREE.CanvasTexture {
  const hit = shelfLabelCache.get(label); if (hit) return hit
  const text = label.replace(/ solution$/i, '').replace(/ indicator$/i, '').replace(/^Concentrated /i, 'Conc. ').replace(/^Dilute /i, 'Dil. ').replace(/\s*\(.*\)$/, '')
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 248)
  g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const words = text.split(/\s+/); const lines: string[] = []; let cur = ''
  for (const w of words) { if (cur && (cur + ' ' + w).length > 9 && lines.length < 2) { lines.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w }
  lines.push(cur)
  let size = 84; const fit = () => { g.font = `800 ${size}px Arial, sans-serif` }; fit()
  while (size > 24 && Math.max(...lines.map(l => g.measureText(l).width)) > 232) { size -= 4; fit() }
  const lh = size * 1.08; lines.forEach((l, i) => g.fillText(l, 128, 128 + (i - (lines.length - 1) / 2) * lh))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; shelfLabelCache.set(label, t); return t
}
function Shelf({ quality }: { quality: Quality }) {
  const max = quality === 'low' ? 24 : quality === 'medium' ? 36 : 60
  const bottles = useMemo(() => {
    const w = makeChem(0); const out: { id: string; label: string; kind: string; c: THREE.Color; solid: boolean }[] = []
    for (const s of w.shelf().slice(0, max)) { const v = w.createVessel('beaker'); const solid = s.kind === 'solid'; try { if (solid) w.add(v.id, s.id, { g: 5 }); else w.add(v.id, s.id, { mL: 20 }) } catch { continue }
      const o = w.observe(v.id); const c = solid && o.precipitate ? o.precipitate.color : o.solution.color; out.push({ id: s.id, label: s.label, kind: s.kind, solid, c: new THREE.Color().setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace) }) }
    return out
  }, [max])
  const shape = SHAPES['reagent-bottle']; const geo = useMemo(() => glassGeometry(shape, 14), [shape]); const mat = glassMaterial(quality)
  const lbl = useMemo(() => bottles.map(b => shelfLabel(b.label)), [bottles])
  const per = 17, tiers = Math.ceil(bottles.length / per)
  return (<group position={[-0.72, 0, -0.42]}>
    {Array.from({ length: tiers }).map((_, t) => (<group key={t} position={[0, 1.27 + t * 0.34, 0]}>
      <mesh position={[0, -0.01, 0]}><boxGeometry args={[2.3, 0.03, 0.2]} /><meshStandardMaterial map={woodTexture()} roughness={0.6} /></mesh>
      {[-1.12, 1.12].map(x => (<mesh key={x} position={[x, -0.09, -0.02]} material={M.alu}><boxGeometry args={[0.03, 0.16, 0.12]} /></mesh>))}
    </group>))}
    {bottles.map((b, i) => { const t = Math.floor(i / per), k = i % per; const x = -1.03 + k * (2.06 / (per - 1)); return (
      <group key={b.id} position={[x, 1.27 + t * 0.34 + 0.005, 0]} userData={{ shelf: b.id }} scale={b.kind === 'indicator' ? 0.8 : 0.9}>
        <mesh geometry={geo} material={mat} userData={{ shelf: b.id }} />
        <mesh position={[0, 0.045, 0]} userData={{ shelf: b.id }}><cylinderGeometry args={[shape.inner[1][0] * 0.96, shape.inner[1][0] * 0.96, 0.088, 14]} /><meshStandardMaterial color={b.c} transparent={!b.solid} opacity={b.solid ? 1 : 0.85} roughness={b.solid ? 0.95 : 0.1} /></mesh>
        <mesh position={[0, 0.058, 0]} userData={{ shelf: b.id }}><cylinderGeometry args={[0.0306, 0.0306, 0.08, 16, 1, true, -1.1, 2.2]} /><meshStandardMaterial map={lbl[i]} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      </group>) })}
  </group>)
}
function FumeCupboard() {
  return (<group position={[-2.45, 0, -0.18]}>
    <mesh position={[0, 0.45, 0]}><boxGeometry args={[0.9, 0.9, 0.6]} /><meshStandardMaterial color="#cfd5d9" roughness={0.5} metalness={0.3} /></mesh>
    <mesh position={[0, 1.0, 0]}><boxGeometry args={[0.9, 0.04, 0.6]} /><meshStandardMaterial color="#1b1e22" roughness={0.3} /></mesh>
    <mesh position={[0, 1.55, 0]}><boxGeometry args={[0.9, 1.1, 0.6]} /><meshStandardMaterial color="#d9dee1" roughness={0.45} metalness={0.3} /></mesh>
    <mesh position={[0, 1.5, 0.302]}><planeGeometry args={[0.76, 0.85]} /><meshPhysicalMaterial color="#cfe4ea" transparent opacity={0.28} roughness={0.05} clearcoat={1} /></mesh>
    <mesh position={[0, 1.08, 0.31]} material={M.steel}><boxGeometry args={[0.8, 0.03, 0.02]} /></mesh>
    <mesh position={[0, 2.35, 0]}><boxGeometry args={[0.3, 0.5, 0.3]} /><meshStandardMaterial color="#c3c9cd" metalness={0.5} roughness={0.5} /></mesh>
  </group>)
}
