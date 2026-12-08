import { Html, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, type ReactNode, type Ref } from 'react'
import * as THREE from 'three'
import { BENCH_Y } from './Room'

type P = { position?: [number, number, number]; rotation?: [number, number, number] }
const glassProps = { color: '#E6F6FF', transparent: true, opacity: 0.26, roughness: 0.03, metalness: 0.15, envMapIntensity: 3, depthWrite: false } as const
const V = (x: number, y: number) => new THREE.Vector2(x, y)
const BOTTLE = [V(0, 0), V(0.028, 0), V(0.034, 0.007), V(0.034, 0.088), V(0.03, 0.104), V(0.014, 0.12), V(0.012, 0.134), V(0, 0.134)]
const FLASK = [V(0, 0), V(0.054, 0), V(0.062, 0.006), V(0.06, 0.016), V(0.021, 0.15), V(0.018, 0.162), V(0.018, 0.222), V(0.023, 0.23)]
const metal = { color: '#9AA4AE', roughness: 0.4, metalness: 0.6 } as const

export function Label({ text, y = 0.2 }: { text: string; y?: number }) {
  return (<Html position={[0, y, 0]} center zIndexRange={[1, 0]} style={{ pointerEvents: 'none' }}><div className="tag3d">{text}</div></Html>)
}

/** Generic stand-in block for any item without a bespoke model. */
export function Block({ label, color = '#C9D3DC', size = [0.18, 0.1, 0.12], ...p }: P & { label: string; color?: string; size?: [number, number, number] }) {
  return (<group {...p}><RoundedBox args={size} radius={Math.min(...size) * 0.18} smoothness={4} position={[0, size[1] / 2, 0]}><meshStandardMaterial color={color} roughness={0.45} /></RoundedBox><Label text={label} y={size[1] + 0.07} /></group>)
}

export function Liquid({ r1, r2, h, color, opacity = 0.85 }: { r1: number; r2: number; h: number; color: string; opacity?: number }) {
  if (h <= 0.0005) return null
  return (<mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r2, r1, h, 20]} /><meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.2} /></mesh>)
}

export function Flask({ color, level = 0.5, liquidRef, ...p }: P & { color: string; level?: number; liquidRef?: Ref<THREE.MeshStandardMaterial> }) {
  const H = 0.15, r0 = 0.059, r1 = 0.02; const h = H * level; const rr = r0 + (r1 - r0) * (h / H)
  return (
    <group {...p}>
      <mesh><latheGeometry args={[FLASK, 48]} /><meshPhysicalMaterial {...glassProps} clearcoat={1} side={2} /></mesh>
      <mesh position={[0, 0.231, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.023, 0.0022, 8, 36]} /><meshPhysicalMaterial {...glassProps} opacity={0.6} /></mesh>
      {h > 0.0005 && <mesh position={[0, h / 2 + 0.003, 0]}><cylinderGeometry args={[rr * 0.95, r0 * 0.95, h, 40]} /><meshStandardMaterial ref={liquidRef} color={color} transparent opacity={0.82} roughness={0.12} /></mesh>}
    </group>
  )
}
export function TestTube({ color = '#EAF4F8', level = 0.4, ppt, ...p }: P & { color?: string; level?: number; ppt?: string }) {
  const H = 0.14; const h = H * level
  return (
    <group {...p}>
      <mesh position={[0, H / 2, 0]}><cylinderGeometry args={[0.013, 0.013, H, 14, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh>
      <mesh position={[0, 0, 0]}><sphereGeometry args={[0.013, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial {...glassProps} side={2} /></mesh>
      <Liquid r1={0.0115} r2={0.0115} h={h} color={color} />
      {ppt && <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.0105, 0.0105, 0.02 + h * 0.15, 12]} /><meshStandardMaterial color={ppt} roughness={0.9} /></mesh>}
    </group>
  )
}
export function Bottle({ color, label, ...p }: P & { color: string; label: string }) {
  return (
    <group {...p}>
      <mesh><latheGeometry args={[BOTTLE, 40]} /><meshPhysicalMaterial color={color} transparent opacity={0.86} roughness={0.08} clearcoat={1} /></mesh>
      <mesh position={[0, 0.145, 0]}><cylinderGeometry args={[0.015, 0.015, 0.022, 28]} /><meshStandardMaterial color="#262C38" roughness={0.45} /></mesh>
      <mesh position={[0, 0.052, 0]}><cylinderGeometry args={[0.0346, 0.0346, 0.044, 32, 1, true, -0.9, 1.8]} /><meshStandardMaterial color="#FBFAF4" roughness={0.8} /></mesh>
      <Label text={label} y={0.2} />
    </group>
  )
}
export function Beaker({ color, level = 0.5, ...p }: P & { color: string; level?: number }) {
  const H = 0.11
  return (<group {...p}><mesh position={[0, H / 2, 0]}><cylinderGeometry args={[0.045, 0.042, H, 22, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh><Liquid r1={0.041} r2={0.044} h={H * level} color={color} /></group>)
}
export function Funnel({ ...p }: P) {
  return (
    <group {...p}>
      <mesh position={[0, 0.078, 0]}><cylinderGeometry args={[0.04, 0.007, 0.05, 36, 1, true]} /><meshPhysicalMaterial {...glassProps} opacity={0.45} side={2} /></mesh>
      <mesh position={[0, 0.103, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.04, 0.0022, 8, 36]} /><meshStandardMaterial color="#C9D9E4" roughness={0.1} /></mesh>
      <mesh position={[0, 0.027, 0]}><cylinderGeometry args={[0.007, 0.005, 0.054, 16, 1, true]} /><meshPhysicalMaterial {...glassProps} opacity={0.45} side={2} /></mesh>
    </group>
  )
}
/** Drops falling from the burette nozzle while the stopcock is open. */
function Drops({ color, from, to }: { color: string; from: number; to: number }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    ref.current.children.forEach((d, i) => { const t = (clock.elapsedTime * 3 + i / 3) % 1; d.position.y = from + (to - from) * t * t })
  })
  return (<group ref={ref}>{[0, 1, 2].map(i => <mesh key={i} position={[0, from, 0]} scale={[1, 1.5, 1]}><sphereGeometry args={[0.0055, 12, 12]} /><meshStandardMaterial color={color} roughness={0.15} /></mesh>)}</group>)
}
/** Liquid column that glides to its new height instead of jumping. */
function Column({ height, bottom, color }: { height: number; bottom: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null!); const shown = useRef(height)
  useFrame((_, dt) => {
    shown.current = THREE.MathUtils.damp(shown.current, height, 14, dt)
    const h = Math.max(shown.current, 0.0001)
    ref.current.scale.y = h; ref.current.position.y = bottom + h / 2; ref.current.visible = shown.current > 0.001
  })
  return (<mesh ref={ref}><cylinderGeometry args={[0.0105, 0.0105, 1, 24]} /><meshStandardMaterial color={color} transparent opacity={0.92} roughness={0.15} /></mesh>)
}
export function Tile(p: P) { return (<mesh {...p} position={[p.position?.[0] ?? 0, (p.position?.[1] ?? 0) + 0.006, p.position?.[2] ?? 0]}><boxGeometry args={[0.2, 0.012, 0.2]} /><meshStandardMaterial color="#FAFAF7" roughness={0.3} /></mesh>) }

/** Burette on a stand. level = 0..1 fraction of the 50 mL scale already used (0 = full at top). */
export function BuretteStand({ fill, color, dropping, children, scale = 1, ...p }: P & { scale?: number } & { fill: number; color: string; dropping?: boolean; children?: ReactNode }) {
  const LIFT = 0.34, bot = 0.18 + LIFT, H = 0.6; const h = H * Math.max(0, Math.min(1, fill))
  return (
    <group {...p} scale={scale}>
      <RoundedBox args={[0.3, 0.022, 0.18]} radius={0.008} position={[-0.05, 0.011, 0]}><meshStandardMaterial color="#434B57" roughness={0.45} metalness={0.7} /></RoundedBox>
      <mesh position={[-0.13, 0.67, 0]}><cylinderGeometry args={[0.009, 0.009, 1.32, 24]} /><meshStandardMaterial {...metal} metalness={0.9} roughness={0.25} /></mesh>
      {[0.62, 0.98].map(y => (<group key={y} position={[0, y, 0]}>
        <mesh position={[-0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.12, 16]} /><meshStandardMaterial {...metal} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.015, 0.005, 10, 28]} /><meshStandardMaterial color="#2a2f3a" roughness={0.5} /></mesh>
      </group>))}
      <mesh position={[0, bot + H / 2, 0]}><cylinderGeometry args={[0.013, 0.013, H + 0.04, 32, 1, true]} /><meshPhysicalMaterial {...glassProps} clearcoat={1} side={2} /></mesh>
      {Array.from({ length: 26 }, (_, i) => (<mesh key={i} position={[0, bot + (H * i) / 25, 0.0132]}><boxGeometry args={[i % 5 ? 0.008 : 0.015, 0.0016, 0.0006]} /><meshBasicMaterial color="#1F2A4D" /></mesh>))}
      <Column height={h} bottom={bot} color={color} />
      <mesh position={[0, bot - 0.02, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, 0.055, 20]} /><meshStandardMaterial color="#2a2f3a" roughness={0.4} /></mesh>
      <mesh position={[0, bot - 0.065, 0]}><cylinderGeometry args={[0.006, 0.0022, 0.07, 16]} /><meshPhysicalMaterial {...glassProps} opacity={0.5} /></mesh>
      {dropping && <Drops color={color} from={bot - 0.1} to={0.16} />}
      {children}
    </group>
  )
}
export function Pipette({ color = '#E0B35B', ...p }: P & { color?: string }) {
  return (<group {...p}><mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.004, 0.004, 0.28, 8]} /><meshStandardMaterial {...glassProps} /></mesh><mesh position={[0, 0.15, 0]}><sphereGeometry args={[0.014, 12, 12]} /><meshStandardMaterial {...glassProps} /></mesh><mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.012, 10, 10]} /><meshStandardMaterial color="#E0568C" /></mesh><Liquid r1={0.0025} r2={0.0025} h={0.08} color={color} /></group>)
}
export function Bunsen({ lit, ...p }: P & { lit?: boolean }) {
  return (<group {...p}><mesh position={[0, 0.005, 0]}><cylinderGeometry args={[0.05, 0.055, 0.012, 16]} /><meshStandardMaterial {...metal} /></mesh><mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.012, 0.014, 0.17, 12]} /><meshStandardMaterial {...metal} /></mesh>{lit && <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.014, 0.08, 10]} /><meshBasicMaterial color="#6CC7FF" transparent opacity={0.85} /></mesh>}</group>)
}
export function Thermometer({ tempC, ...p }: P & { tempC: number }) {
  const h = Math.min(0.18, 0.18 * (tempC / 100))
  return (<group {...p}><mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.005, 0.005, 0.2, 8]} /><meshStandardMaterial {...glassProps} /></mesh><mesh position={[0, 0.01 + h / 2, 0]}><cylinderGeometry args={[0.0022, 0.0022, h, 8]} /><meshStandardMaterial color="#D83A3A" /></mesh></group>)
}
export function Rail({ length = 2.2, ...p }: P & { length?: number }) {
  return (<group {...p}><mesh position={[0, 0.02, 0]}><boxGeometry args={[length, 0.04, 0.09]} /><meshStandardMaterial color="#4A5568" roughness={0.5} /></mesh>{Array.from({ length: Math.floor(length * 10) + 1 }).map((_, i) => (<mesh key={i} position={[-length / 2 + i * 0.1, 0.041, 0.0]}><boxGeometry args={[0.004, 0.002, 0.05]} /><meshStandardMaterial color="#fff" /></mesh>))}</group>)
}
export function Dial({ label, angle = 0, ...p }: P & { label: string; angle?: number }) {
  return (<group {...p}><mesh position={[0, 0.05, 0]}><boxGeometry args={[0.16, 0.1, 0.1]} /><meshStandardMaterial color="#2B3A55" roughness={0.5} /></mesh><mesh position={[0, 0.06, 0.052]}><circleGeometry args={[0.04, 24, 0, Math.PI]} /><meshStandardMaterial color="#F7F9FA" /></mesh><mesh position={[0, 0.05, 0.056]} rotation={[0, 0, -angle]}><boxGeometry args={[0.003, 0.04, 0.002]} /><meshStandardMaterial color="#D83A3A" /></mesh><Label text={label} y={0.17} /></group>)
}
export { BENCH_Y }
