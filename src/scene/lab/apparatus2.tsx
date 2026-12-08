import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { entryOf, TERMINALS } from '../../bench/catalog'
import { rt, dialRange, RBOX, BENCH_Y } from '../../bench/runtime'
import { phys } from '../../bench/adapters'
import type { BenchItem } from '../../bench/store'
import type { Quality } from '../../bench/quality'
import { Cyl, Box, Ball, type ItemProps } from './apparatus'
import { M } from './mats'
import { dialTexture, rulerTexture } from './textures'
import { glassMaterial, lathe } from './glass'

type V = [number, number, number]
export const RAIL_TOP = 0.09
const txt = new Map<string, THREE.CanvasTexture>()
function textTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  let t = txt.get(key); if (!t) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; txt.set(key, t) } return t
}
export function Terminals({ catalogId }: { catalogId: string }) {
  const c = entryOf(catalogId); const defs = TERMINALS[catalogId] ?? TERMINALS[c.part ?? ''] ?? []
  return (<>{defs.map((t, i) => (
    <group key={i} position={t.at}><Cyl r={0.0042} h={0.012} m={t.pin === '+' ? M.red : M.black} p={[0, 0, 0]} ud={{ terminal: i }} seg={12} /><Cyl r={0.0065} h={0.004} m={M.brass} p={[0, 0.007, 0]} ud={{ terminal: i }} seg={12} /><Ball r={0.0075} p={[0, 0.012, 0]} m={M.brass} ud={{ terminal: i }} seg={10} /></group>))}</>)
}
function Needle({ uid, centre }: { uid: string; centre?: boolean }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(() => { const d = rt.d(uid); const f = Math.max(-0.2, Math.min(1.15, d.needle)); g.current.rotation.z = -(centre ? Math.max(-1.1, Math.min(1.1, f)) * 0.85 : (f * 2 - 1) * 0.85) })
  return <group ref={g} position={[0, -0.032, 0.0015]}><Box s={[0.0016, 0.062, 0.0008]} p={[0, 0.031, 0]} m={M.black} /><Box s={[0.006, 0.01, 0.0008]} p={[0, -0.008, 0]} m={M.black} /></group>
}
export function Meter({ item }: ItemProps) {
  const c = entryOf(item.catalogId); const unit = c.part === 'ammeter' ? 'A' : c.part === 'milliammeter' ? 'mA' : c.part === 'voltmeter' ? 'V' : 'G'
  const range = dialRange(c.part!); const shown = c.part === 'milliammeter' ? range * 1000 : c.part === 'galvanometer' ? 30 : range
  const tex = useMemo(() => dialTexture(unit, shown, c.part === 'galvanometer'), [unit, shown, c.part])
  return (
    <group>
      <mesh position={[0, 0.05, 0]} material={M.bakelite}><boxGeometry args={[0.14, 0.1, 0.1]} /></mesh>
      <mesh position={[0, 0.06, 0.0505]}><circleGeometry args={[0.052, 32]} /><meshStandardMaterial color="#cfd5da" metalness={0.9} roughness={0.3} /></mesh>
      <group position={[0, 0.07, 0.0512]}><mesh><planeGeometry args={[0.1, 0.1]} /><meshStandardMaterial map={tex} roughness={0.5} /></mesh><Needle uid={item.uid} centre={c.part === 'galvanometer'} />
        <mesh position={[0, 0, 0.003]} raycast={() => null}><circleGeometry args={[0.049, 32]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.07} roughness={0.02} clearcoat={1} envMapIntensity={1.8} depthWrite={false} /></mesh></group>
      <Terminals catalogId={item.catalogId} />
    </group>)
}
export function Cell() { return (<group><Cyl r={0.017} h={0.05} p={[0, 0.025, 0]} m={M.steel} seg={20} /><Cyl r={0.0172} h={0.012} p={[0, 0.012, 0]} m={M.yellow} seg={20} /><Cyl r={0.006} h={0.008} p={[0, 0.054, 0]} m={M.brass} seg={12} /><Cyl r={0.017} h={0.002} p={[0, 0.0, 0]} m={M.black} /><Terminals catalogId="cell" /></group>) }
export function BatteryEliminator({ item }: ItemProps) {
  const tex = useRef<THREE.CanvasTexture | null>(null); const last = useRef(-1); const knob = useRef<THREE.Group>(null!)
  useEffect(() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; tex.current = new THREE.CanvasTexture(c); tex.current.colorSpace = THREE.SRGBColorSpace }, [])
  useFrame(() => { const d = rt.d(item.uid); if (knob.current) knob.current.rotation.y = -((d.volts - 2) / 10) * 4.5 + 2.2; if (tex.current && last.current !== d.volts) { last.current = d.volts; const g = tex.current.image.getContext('2d')!; g.fillStyle = '#0b1b10'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#6dff9a'; g.font = '700 40px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText(d.volts.toFixed(1) + 'V', 64, 46); tex.current.needsUpdate = true } })
  return (<group><Box s={[0.18, 0.07, 0.14]} p={[0, 0.035, 0]} m={M.bluebox} />
    <mesh position={[-0.03, 0.045, 0.0705]}><planeGeometry args={[0.06, 0.03]} /><meshBasicMaterial map={tex.current ?? undefined} color="#fff" /></mesh>
    <group ref={knob} position={[-0.05, 0.07, 0.0]}><Cyl r={0.017} h={0.012} p={[0, 0.006, 0]} m={M.black} ud={{ part: 'volts' }} /><Box s={[0.003, 0.004, 0.015]} p={[0, 0.013, 0.008]} m={M.enamel} ud={{ part: 'volts' }} /></group>
    <Terminals catalogId="battery-eliminator" /></group>)
}
export function Rheostat({ item }: ItemProps) {
  const sl = useRef<THREE.Group>(null!)
  useFrame(() => { sl.current.position.x = -0.1 + rt.d(item.uid).slider * 0.2 })
  const coil = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#b86b3a'; g.fillRect(0, 0, 256, 32); g.strokeStyle = '#4a2a14'; g.lineWidth = 3; for (let x = 0; x < 256; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 32); g.stroke() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return (<group>
    <Box s={[0.03, 0.04, 0.07]} p={[-0.13, 0.02, 0]} m={M.black} /><Box s={[0.03, 0.04, 0.07]} p={[0.13, 0.02, 0]} m={M.black} />
    <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.028, 0.028, 0.23, 24]} /><meshStandardMaterial map={coil} roughness={0.6} /></mesh>
    <Box s={[0.26, 0.006, 0.01]} p={[0, 0.095, 0]} m={M.steel} /><Box s={[0.26, 0.006, 0.01]} p={[0, 0.094, 0.026]} m={M.steel} />
    <group ref={sl} position={[0, 0.095, 0]}><Box s={[0.022, 0.016, 0.04]} p={[0, 0.01, 0.012]} m={M.black} ud={{ part: 'slider' }} /><Box s={[0.01, 0.012, 0.01]} p={[0, 0.026, 0.012]} m={M.brass} ud={{ part: 'slider' }} /><Cyl r={0.003} h={0.02} p={[0, -0.01, 0.0]} m={M.steel} /></group>
    <Terminals catalogId="rheostat" /></group>)
}
export function ResistanceBox({ item }: ItemProps) {
  const plugs = useRef<(THREE.Group | null)[]>([])
  const label = useMemo(() => textTexture('rbox', 1024, 96, g => { g.fillStyle = '#2b211c'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#f3e8c9'; g.font = '700 30px "IBM Plex Mono", monospace'; g.textAlign = 'center'; RBOX.forEach((r, i) => g.fillText(String(r), 70 + i * 74, 60)); g.font = '600 20px Arial'; g.textAlign = 'left'; g.fillText('RESISTANCE BOX (OHM)  •  remove plug to include coil', 20, 22) }), [])
  useFrame(() => { const d = rt.d(item.uid); plugs.current.forEach((g, i) => { if (g) g.position.y = d.plugs[i] ? 0.004 : 0.026 }) })
  return (<group>
    <Box s={[0.28, 0.055, 0.12]} p={[0, 0.0275, 0]} m={M.bakelite} />
    <mesh position={[0, 0.0553, 0.0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.272, 0.1]} /><meshStandardMaterial color="#2b211c" roughness={0.4} /></mesh>
    <mesh position={[0, 0.0556, 0.03]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.27, 0.0254]} /><meshBasicMaterial map={label} /></mesh>
    {RBOX.map((_, i) => { const x = -0.111 + i * 0.01845; return (<group key={i} position={[x, 0.0556, -0.006]}>
      <Box s={[0.0125, 0.003, 0.03]} p={[0, 0.0015, 0]} m={M.brass} /><Box s={[0.0045, 0.0032, 0.03]} p={[0, 0.0012, 0]} m={M.black} />
      <group ref={el => { plugs.current[i] = el }} position={[0, 0.004, 0]}><Cyl r={0.0048} h={0.022} p={[0, 0.006, 0]} m={M.brass} seg={10} ud={{ part: `plug-${i}` }} /><Cyl r={0.0065} h={0.008} p={[0, 0.02, 0]} m={M.black} seg={10} ud={{ part: `plug-${i}` }} /></group></group>) })}
    <Terminals catalogId="resistance-box" /></group>)
}
export function KeyItem({ item }: ItemProps) {
  const plug = useRef<THREE.Group>(null!)
  useFrame(() => { plug.current.position.y = rt.d(item.uid).closed ? 0.018 : 0.046 })
  return (<group><Box s={[0.1, 0.012, 0.05]} p={[0, 0.006, 0]} m={M.wood} /><Box s={[0.03, 0.018, 0.02]} p={[-0.03, 0.021, 0]} m={M.brass} /><Box s={[0.03, 0.018, 0.02]} p={[0.03, 0.021, 0]} m={M.brass} />
    <group ref={plug} position={[0, 0.018, 0]}><Cyl r={0.0065} h={0.03} p={[0, 0, 0]} m={M.brass} seg={10} ud={{ part: 'keyplug' }} /><Cyl r={0.011} h={0.012} p={[0, 0.02, 0]} m={M.black} seg={12} ud={{ part: 'keyplug' }} /></group><Terminals catalogId="key" /></group>)
}
export function DiodeBoard() { return (<group><Box s={[0.14, 0.01, 0.06]} p={[0, 0.005, 0]} m={M.wood} /><Cyl r={0.0042} h={0.034} p={[0, 0.02, 0]} m={M.black} rot={[0, 0, Math.PI / 2]} /><Cyl r={0.0044} h={0.003} p={[0.012, 0.02, 0]} m={M.enamel} rot={[0, 0, Math.PI / 2]} /><Cyl r={0.0006} h={0.09} p={[0, 0.02, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} /><Terminals catalogId="diode-board" /></group>) }
export function Resistor() { return (<group><Cyl r={0.005} h={0.03} p={[0, 0.012, 0]} m={M.cream} rot={[0, 0, Math.PI / 2]} />{[-0.008, -0.003, 0.002, 0.009].map((x, i) => <Cyl key={i} r={0.0054} h={0.0025} p={[x, 0.012, 0]} m={[M.red, M.black, M.yellow, M.brass][i]} rot={[0, 0, Math.PI / 2]} />)}<Terminals catalogId="resistor-10" /></group>) }
export function BulbItem({ item }: ItemProps) {
  const m = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => { const I = Math.abs(rt.d(item.uid).reading ?? 0); m.current.emissiveIntensity = Math.min(3, I * 14) })
  return (<group><Cyl r={0.02} h={0.016} p={[0, 0.008, 0]} m={M.brass} /><mesh position={[0, 0.04, 0]} material={glassMaterial('medium')}><sphereGeometry args={[0.025, 16, 12]} /></mesh><mesh position={[0, 0.036, 0]}><torusGeometry args={[0.008, 0.0008, 6, 14]} /><meshStandardMaterial ref={m} color="#444" emissive="#ffb347" emissiveIntensity={0} /></mesh><Terminals catalogId="bulb" /></group>)
}
/** Metre bridge / potentiometer: wire along a ruler scale, with a slideable jockey. */
export function WireBoard({ item }: ItemProps) {
  const pot = item.catalogId === 'potentiometer'; const jock = useRef<THREE.Group>(null!)
  const ruler = useMemo(() => rulerTexture(1, 1800, 10), [])
  useFrame(() => { jock.current.position.x = -0.5 + rt.d(item.uid).ctl * 1 })
  return (<group>
    <Box s={[1.06, 0.02, 0.24]} p={[0, 0.01, 0]} m={M.wood} />
    <mesh position={[0, 0.0205, 0.075]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.0, 0.03]} /><meshStandardMaterial map={ruler} roughness={0.6} /></mesh>
    <Cyl r={0.0008} h={1.0} p={[0, 0.0235, 0.05]} m={M.copper} rot={[0, 0, Math.PI / 2]} seg={6} />
    {pot ? [-0.5, 0.5].map(x => <Box key={x} s={[0.03, 0.006, 0.06]} p={[x, 0.023, 0.07]} m={M.brass} />) : <>
      <Box s={[0.08, 0.006, 0.06]} p={[-0.47, 0.023, 0.04]} m={M.brass} /><Box s={[0.14, 0.006, 0.06]} p={[0, 0.023, 0.0]} m={M.brass} /><Box s={[0.08, 0.006, 0.06]} p={[0.47, 0.023, 0.04]} m={M.brass} />
      {[-0.28, -0.22, 0.22, 0.28].map(x => <Box key={x} s={[0.04, 0.004, 0.03]} p={[x, 0.022, 0.06]} m={M.brass} />)}</>}
    <group ref={jock} position={[0, 0.0235, 0.05]}><Box s={[0.012, 0.04, 0.012]} p={[0, 0.03, 0]} m={M.black} ud={{ part: 'jockey' }} /><Box s={[0.02, 0.02, 0.02]} p={[0, 0.058, 0]} m={M.black} ud={{ part: 'jockey' }} /><Box s={[0.002, 0.012, 0.002]} p={[0, 0.005, 0]} m={M.steel} /></group>
    <Terminals catalogId={item.catalogId} /></group>)
}
// ---- optics ----
export function OpticalBench() {
  const ruler = useMemo(() => rulerTexture(1, 1800, 10), [])
  return (<group><Box s={[1.04, 0.04, 0.06]} p={[0, 0.07, 0]} m={M.alu} />{[-0.46, 0.46].map(x => <Box key={x} s={[0.03, 0.05, 0.1]} p={[x, 0.025, 0]} m={M.iron} />)}
    <mesh position={[0, RAIL_TOP + 0.0006, 0.021]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.0, 0.016]} /><meshStandardMaterial map={ruler} roughness={0.5} /></mesh></group>)
}
function Holder({ h = 0.12, children }: { h?: number; children?: React.ReactNode }) { return (<group><Box s={[0.05, 0.018, 0.045]} p={[0, 0.009, 0]} m={M.iron} /><Cyl r={0.004} h={h} p={[0, h / 2 + 0.018, 0]} m={M.steel} />{children}</group>) }
const lensGeo = (convex: boolean) => lathe(convex ? [[0, -0.0045], [0.015, -0.0035], [0.03, -0.0018], [0.04, 0], [0.03, 0.0018], [0.015, 0.0035], [0, 0.0045]] : [[0, -0.0008], [0.015, -0.0015], [0.03, -0.0035], [0.04, -0.0042], [0.04, 0.0042], [0.03, 0.0035], [0.015, 0.0015], [0, 0.0008]], 36)
export function OpticItem({ item, quality }: ItemProps) {
  const c = entryOf(item.catalogId); const t = c.optic!; const g = glassMaterial(quality)
  const lg = useMemo(() => (t === 'convex-lens' || t === 'concave-lens' ? lensGeo(t === 'convex-lens') : null), [t])
  if (t === 'convex-lens' || t === 'concave-lens') return (<Holder><mesh geometry={lg!} material={g} position={[0, 0.138, 0]} rotation={[0, 0, Math.PI / 2]} />
    <mesh position={[0, 0.138, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.041, 0.0025, 8, 28]} /><meshStandardMaterial color="#222" roughness={0.5} /></mesh></Holder>)
  if (t === 'concave-mirror' || t === 'convex-mirror') return (<Holder><mesh position={[0, 0.138, 0]} rotation={[0, t === 'concave-mirror' ? Math.PI / 2 : -Math.PI / 2, 0]}><sphereGeometry args={[0.2, 28, 12, 0, Math.PI * 2, 0, 0.2]} /><meshStandardMaterial color="#d9dee3" metalness={1} roughness={0.04} side={THREE.DoubleSide} envMapIntensity={1.5} /></mesh></Holder>)
  if (t === 'prism') return (<group><Box s={[0.1, 0.004, 0.1]} p={[0, 0.002, 0]} m={M.white} /><mesh position={[0, 0.002, 0]} material={g}><extrudeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-0.0375, -0.0325); s.lineTo(0.0375, -0.0325); s.lineTo(0, 0.0325); s.closePath(); return s })(), { depth: 0.06, bevelEnabled: false }]} /></mesh></group>)
  if (t === 'glass-slab') return (<mesh position={[0, 0.015, 0]} material={g}><boxGeometry args={[0.1, 0.03, 0.06]} /></mesh>)
  if (t === 'object-pin' || t === 'needle') return <Pin item={item} image={t === 'needle'} />
  if (t === 'candle') return <Candle />
  if (t === 'screen') return <Screen />
  return null
}
function Pin({ item, image }: { item: BenchItem; image: boolean }) {
  const tip = useRef<THREE.Group>(null!)
  useFrame(() => { if (image && tip.current) { const off = rt.parallaxMm * 0.001 * Math.sign(rt.eyeShiftMm || 1); tip.current.position.x = off } })
  return (<Holder h={0.13}><group ref={tip}><Cyl r={0.0007} h={0.07} p={[0, 0.165, 0]} m={M.steel} seg={6} /><Cyl r={0.0016} h={0.006} p={[0, 0.2, 0]} m={image ? M.red : M.black} seg={8} /></group><Cyl r={0.0022} h={0.02} p={[0, 0.13, 0.0]} m={M.black} rot={[Math.PI / 2, 0, 0]} />{item ? null : null}</Holder>)
}
function Candle() {
  const fl = useRef<THREE.Mesh>(null!)
  useFrame(() => { fl.current.scale.y = 1 + Math.sin(rt.t * 18) * 0.05 + Math.random() * 0.04 })
  return (<Holder h={0.07}><Cyl r={0.011} h={0.1} p={[0, 0.09, 0]} m={M.wax} seg={14} /><mesh ref={fl} position={[0, 0.157, 0]}><sphereGeometry args={[0.0058, 10, 8]} /><meshBasicMaterial color="#ffd36a" toneMapped={false} /></mesh><mesh position={[0, 0.157, 0]} scale={[1, 1.9, 1]}><sphereGeometry args={[0.009, 10, 8]} /><meshBasicMaterial color="#ff9a2e" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></Holder>)
}
/** Screen: image from screenImage() (blur + size + brightness) and erect/inverted from imageAt(). */
function Screen() {
  const cv = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 256; return c }, [])
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t }, [cv])
  const last = useRef('')
  useFrame(() => {
    const im = rt.screenImg; const key = im ? `${im.blur.toFixed(1)}|${im.size.toFixed(0)}|${im.brightness.toFixed(2)}|${im.erect}|${im.real}` : 'none'; if (key === last.current) return; last.current = key
    const g = cv.getContext('2d')!; g.filter = 'none'; g.fillStyle = '#f1f1ec'; g.fillRect(0, 0, 256, 256)
    if (im && im.real && Number.isFinite(im.blur)) {
      const h = Math.min(230, Math.max(8, im.size * 2.1)); g.save(); g.translate(128, 128); if (!im.erect) g.scale(1, -1); g.filter = `blur(${Math.min(40, im.blur * 2.1).toFixed(1)}px)`; g.globalAlpha = Math.min(1, 0.35 + im.brightness * 0.65)
      g.fillStyle = '#e8741a'; g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(h * 0.14, h * 0.28); g.lineTo(-h * 0.14, h * 0.28); g.closePath(); g.fill(); g.fillStyle = '#ffd36a'; g.beginPath(); g.ellipse(0, -h * 0.12, h * 0.07, h * 0.18, 0, 0, 7); g.fill(); g.fillStyle = '#e9e3d0'; g.fillRect(-h * 0.04, h * 0.28, h * 0.08, h * 0.2); g.restore() }
    tex.needsUpdate = true
  })
  return (<Holder h={0.1}><Box s={[0.012, 0.13, 0.13]} p={[0, 0.125, 0]} m={M.iron} /><mesh position={[0.0065, 0.125, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.12, 0.12]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh><mesh position={[-0.0065, 0.125, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.12, 0.12]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh></Holder>)
}
export function TravellingMicroscope({ item }: ItemProps) {
  const tube = useRef<THREE.Group>(null!)
  useFrame(() => { tube.current.position.x = -0.05 + rt.d(item.uid).ctl * 0.1 })
  return (<group><Box s={[0.3, 0.025, 0.1]} p={[0, 0.0125, 0]} m={M.iron} /><Box s={[0.26, 0.012, 0.03]} p={[0, 0.03, 0]} m={M.steel} /><mesh position={[0, 0.032, 0.0165]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.24, 0.006]} /><meshStandardMaterial map={rulerTexture(0.24, 3000, 10)} /></mesh>
    <group ref={tube} position={[0, 0.04, 0]}><Box s={[0.04, 0.02, 0.05]} p={[0, 0.01, 0]} m={M.iron} ud={{ part: 'scope' }} /><Cyl r={0.01} h={0.04} p={[0, 0.06, 0]} m={M.iron} ud={{ part: 'scope' }} /><Cyl r={0.014} h={0.14} p={[0, 0.14, 0]} m={M.black} rot={[Math.PI / 2, 0, 0]} ud={{ part: 'scope' }} /><Cyl r={0.009} h={0.04} p={[0, 0.14, 0.09]} m={M.steel} rot={[Math.PI / 2, 0, 0]} /></group></group>)
}
// ---- measuring instruments ----
export function Vernier({ item }: ItemProps) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [])
  const jaw = useRef<THREE.Group>(null!); const last = useRef(-1)
  const lc = 0.1, ppm = 24000
  useFrame(() => {
    const d = rt.d(item.uid); const open = d.ctl * 70; jaw.current.position.x = open / 1000
    if (Math.abs(open - last.current) < 0.01) return; last.current = open
    const g = tex.image.getContext('2d')!; g.fillStyle = '#e9e5d3'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#111'; g.strokeStyle = '#111'; const pxmm = ppm / 1000
    for (let mm = 0; mm <= 85; mm++) { const x = 10 + mm * pxmm; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, mm % 10 === 0 ? 40 : mm % 5 === 0 ? 30 : 22); g.stroke(); if (mm % 10 === 0) { g.font = '600 20px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText(String(mm / 10), x, 62) } }
    g.fillStyle = '#f2efe0'; g.fillRect(10 + open * pxmm - 4, 66, 10 * 0.9 * pxmm + 18, 60); g.strokeStyle = '#111'
    for (let i = 0; i <= 10; i++) { const x = 10 + (open + i * (1 - lc)) * pxmm; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 68); g.lineTo(x, i % 5 === 0 ? 108 : 94); g.stroke(); if (i % 5 === 0) { g.font = '600 16px "IBM Plex Mono", monospace'; g.fillText(String(i), x, 122) } }
    tex.needsUpdate = true
    void phys.vernierReading(open, lc, 0)
  })
  return (<group>
    <Box s={[0.17, 0.014, 0.003]} p={[0.01, 0.045, 0]} m={M.steel} /><Box s={[0.004, 0.06, 0.005]} p={[-0.075, 0.035, 0]} m={M.steel} /><Box s={[0.003, 0.03, 0.005]} p={[-0.072, 0.07, 0]} m={M.steel} />
    <mesh position={[-0.075 + 0.0425, 0.056, 0.0018]}><planeGeometry args={[0.085, 0.0053]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    <group position={[-0.073, 0, 0]}><group ref={jaw}><Box s={[0.032, 0.03, 0.006]} p={[0.016, 0.052, 0]} m={M.steel} ud={{ part: 'vjaw' }} /><Box s={[0.004, 0.06, 0.005]} p={[0.001, 0.025, 0]} m={M.steel} ud={{ part: 'vjaw' }} /><Box s={[0.003, 0.03, 0.005]} p={[0.0, 0.07, 0.0]} m={M.steel} ud={{ part: 'vjaw' }} /></group></group>
    <mesh position={[-0.0715, 0.025, 0]}><cylinderGeometry args={[0.008, 0.008, 0.04, 14]} /><meshStandardMaterial color="#b07a3a" metalness={0.8} roughness={0.35} /></mesh>
  </group>)
}
export function ScrewGauge({ item }: ItemProps) {
  const thimble = useRef<THREE.Group>(null!), spin = useRef<THREE.Group>(null!)
  const tTex = useMemo(() => textTexture('thimble', 1024, 128, g => { g.fillStyle = '#dedad0'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#111'; g.strokeStyle = '#111'; for (let i = 0; i < 50; i++) { const x = (i / 50) * 1024; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, i % 5 === 0 ? 50 : 30); g.stroke(); if (i % 5 === 0) { g.font = '700 34px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText(String(i), x + 10, 84) } } }), [])
  const sTex = useMemo(() => textTexture('sleeve', 1024, 64, g => { g.fillStyle = '#e8e4d6'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#111'; g.strokeStyle = '#111'; for (let k = 0; k <= 25; k++) { const x = 20 + k * 40; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 32); g.lineTo(x, 8); g.stroke(); if (k < 25) { g.beginPath(); g.moveTo(x + 20, 32); g.lineTo(x + 20, 22); g.stroke() } if (k % 5 === 0) { g.font = '600 18px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText(String(k), x, 54) } } g.lineWidth = 2; g.beginPath(); g.moveTo(0, 32); g.lineTo(1024, 32); g.stroke() }), [])
  useFrame(() => { const d = rt.d(item.uid); const gap = d.ctl * 0.025; thimble.current.position.x = gap; spin.current.rotation.x = (gap * 1000 / 0.5) * Math.PI * 2 })
  void phys.screwGaugeReading
  return (<group rotation={[0, 0, 0]}>
    <mesh position={[-0.01, 0.06, 0]} material={M.iron}><torusGeometry args={[0.06, 0.007, 8, 24, Math.PI]} /></mesh>
    <Cyl r={0.0045} h={0.012} p={[0.0, 0.0, 0.0]} m={M.steel} rot={[0, 0, Math.PI / 2]} />
    <group position={[0, 0.06, 0]}>
      <Cyl r={0.005} h={0.01} p={[-0.005, 0, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} />
      <mesh position={[0.019, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0062, 0.0062, 0.04, 20]} /><meshStandardMaterial map={sTex} roughness={0.4} metalness={0.5} /></mesh>
      <group ref={thimble}><Cyl r={0.004} h={0.03} p={[0.0, 0, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} />
        <group position={[0.038, 0, 0]} ref={spin}><mesh rotation={[0, 0, Math.PI / 2]} userData={{ part: 'thimble' }}><cylinderGeometry args={[0.0105, 0.0105, 0.03, 28]} /><meshStandardMaterial map={tTex} roughness={0.5} metalness={0.4} /></mesh><Cyl r={0.0125} h={0.008} p={[0.019, 0, 0]} m={M.black} rot={[0, 0, Math.PI / 2]} ud={{ part: 'thimble' }} /></group></group>
    </group></group>)
}
export function Sonometer({ item }: ItemProps) {
  const rider = useRef<THREE.Group>(null!), hanger = useRef<THREE.Group>(null!); const br = useRef<(THREE.Mesh | null)[]>([]); const wire = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const d = rt.d(item.uid); const L = sonoLength(d.slider); br.current[0]?.position.set(-L / 2, 0.083, 0); br.current[1]?.position.set(L / 2, 0.083, 0)
    rider.current.position.set(0, 0.0 + (d.rider >= 8 ? -0.012 : 0.0) + Math.sin(rt.t * 90) * 0.0005 * Math.min(8, d.rider), d.rider >= 8 ? 0.05 : 0); rider.current.rotation.z = d.rider >= 8 ? 1.2 : 0
    hanger.current.position.y = -0.1 - d.ctl * 0.01; void wire
  })
  return (<group>
    <Box s={[1.0, 0.07, 0.12]} p={[0, 0.035, 0]} m={M.wood} />
    <Box s={[0.012, 0.03, 0.012]} p={[-0.48, 0.085, 0]} m={M.steel} /><Box s={[0.012, 0.03, 0.012]} p={[0.46, 0.085, 0]} m={M.steel} />
    <Cyl r={0.0004} h={0.94} p={[-0.01, 0.1, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} seg={4} />
    {[0, 1].map(i => <mesh key={i} ref={el => { br.current[i] = el }} position={[i ? 0.3 : -0.3, 0.083, 0]} material={M.steel} userData={{ part: 'bridge' }}><boxGeometry args={[0.008, 0.032, 0.022]} /></mesh>)}
    <mesh position={[0, 0.0705, 0.045]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.96, 0.016]} /><meshStandardMaterial map={rulerTexture(0.96, 1700, 10)} /></mesh>
    <group ref={rider} position={[0, 0, 0]}><mesh position={[0, 0.106, 0]}><coneGeometry args={[0.004, 0.012, 4]} /><meshStandardMaterial color="#d8d0b8" /></mesh></group>
    <Cyl r={0.01} h={0.014} p={[0.5, 0.098, 0]} m={M.steel} rot={[Math.PI / 2, 0, 0]} />
    <group ref={hanger} position={[0.5, -0.1, 0]}><Cyl r={0.0006} h={0.14} p={[0, 0.2, 0]} m={M.steel} /><Cyl r={0.018} h={0.012} p={[0, 0.12, 0]} m={M.iron} ud={{ part: 'hanger' }} />{[0, 1, 2, 3].map(i => <Cyl key={i} r={0.016} h={0.01} p={[0, 0.132 + i * 0.011, 0]} m={M.iron} ud={{ part: 'hanger' }} />)}</group>
  </group>)
}
/** Vibrating length (m) between the two bridges from the slider 0..1. */
export const sonoLength = (slider: number) => 0.2 + 0.7 * slider
export function Probe({ item, quality }: ItemProps) {
  const id = item.catalogId; const mat = glassMaterial(quality as Quality)
  const strip = useRef<THREE.MeshStandardMaterial>(null!); const merc = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const d = rt.d(item.uid)
    if (strip.current) { const base = id === 'litmus-red' ? [0.78, 0.2, 0.25] : id === 'litmus-blue' ? [0.3, 0.4, 0.82] : id === 'ph-paper' ? [0.93, 0.82, 0.3] : id === 'lead-acetate-paper' ? [0.96, 0.95, 0.9] : [0.95, 0.95, 0.96]; const c = d.paper; strip.current.color.setRGB(c ? c.r : base[0], c ? c.g : base[1], c ? c.b : base[2], THREE.SRGBColorSpace) }
    if (merc.current) { const T = (d.reading ?? 27); merc.current.scale.y = Math.max(0.05, (T + 10) / 120) }
  })
  if (id === 'glass-rod') return <mesh position={[0, 0.1, 0]} material={mat}><cylinderGeometry args={[0.003, 0.003, 0.2, 10]} /></mesh>
  if (id === 'platinum-wire') return <group><Cyl r={0.0045} h={0.09} p={[0, 0.06, 0]} m={M.woodDark} /><Cyl r={0.0002} h={0.05} p={[0, 0.0, 0]} m={M.steel} seg={4} /></group>
  if (id === 'thermometer') return (<group><mesh position={[0, 0.15, 0]} material={mat}><cylinderGeometry args={[0.0035, 0.0035, 0.3, 10]} /></mesh><mesh ref={merc} position={[0, 0.0, 0]} material={M.redLiquid}><cylinderGeometry args={[0.0012, 0.0012, 0.2, 6]} /></mesh><Ball r={0.0035} p={[0, 0.002, 0]} m={M.redLiquid} /></group>)
  if (id === 'tuning-fork') return (<group><Cyl r={0.002} h={0.04} p={[0, 0.02, 0]} m={M.steel} /><Box s={[0.003, 0.1, 0.006]} p={[-0.0045, 0.09, 0]} m={M.steel} /><Box s={[0.003, 0.1, 0.006]} p={[0.0045, 0.09, 0]} m={M.steel} /></group>)
  return (<mesh position={[0, 0.025, 0]}><boxGeometry args={[0.006, 0.05, 0.0008]} /><meshStandardMaterial ref={strip} color="#fff" roughness={0.9} /></mesh>)
}
void BENCH_Y
