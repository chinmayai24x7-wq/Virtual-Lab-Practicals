import { Html } from '@react-three/drei'
import type { ReactNode } from 'react'
import { BENCH_Y } from './Room'

type P = { position?: [number, number, number]; rotation?: [number, number, number] }
const glassProps = { color: '#EAF4F8', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.0, depthWrite: false } as const
const metal = { color: '#9AA4AE', roughness: 0.4, metalness: 0.6 } as const

export function Label({ text, y = 0.2 }: { text: string; y?: number }) {
  return (<Html position={[0, y, 0]} center zIndexRange={[1, 0]} style={{ pointerEvents: 'none' }}><div className="tag3d">{text}</div></Html>)
}

/** Generic stand-in block for any item without a bespoke model. */
export function Block({ label, color = '#C9D3DC', size = [0.18, 0.1, 0.12], ...p }: P & { label: string; color?: string; size?: [number, number, number] }) {
  return (<group {...p}><mesh position={[0, size[1] / 2, 0]}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.6} /></mesh><Label text={label} y={size[1] + 0.07} /></group>)
}

export function Liquid({ r1, r2, h, color, opacity = 0.85, matRef }: { r1: number; r2: number; h: number; color: string; opacity?: number; matRef?: import('react').Ref<import('three').MeshStandardMaterial> }) {
  if (h <= 0.0005) return null
  return (<mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r2, r1, h, 20]} /><meshStandardMaterial ref={matRef} color={color} transparent opacity={opacity} roughness={0.2} /></mesh>)
}

export function Flask({ color, level = 0.5, liquidRef, ...p }: P & { color: string; level?: number; liquidRef?: import('react').Ref<import('three').MeshStandardMaterial> }) {
  const H = 0.16, r0 = 0.06, r1 = 0.016; const h = H * level; const rr = r0 + (r1 - r0) * (h / H)
  return (
    <group {...p}>
      <mesh position={[0, H / 2, 0]}><cylinderGeometry args={[r1, r0, H, 24, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh>
      <mesh position={[0, H + 0.04, 0]}><cylinderGeometry args={[0.019, 0.017, 0.08, 16, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh>
      <Liquid matRef={liquidRef} r1={r0 * 0.97} r2={rr * 0.97} h={h} color={color} />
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
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.032, 0.034, 0.1, 18]} /><meshStandardMaterial color={color} transparent opacity={0.8} roughness={0.2} /></mesh>
      <mesh position={[0, 0.115, 0]}><cylinderGeometry args={[0.012, 0.03, 0.03, 14]} /><meshStandardMaterial color={color} transparent opacity={0.8} /></mesh>
      <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.012, 0.012, 0.02, 10]} /><meshStandardMaterial color="#2a2f3a" /></mesh>
      <mesh position={[0, 0.05, 0.0345]}><planeGeometry args={[0.05, 0.05]} /><meshStandardMaterial color="#fff" /></mesh>
      <Label text={label} y={0.2} />
    </group>
  )
}
export function Beaker({ color, level = 0.5, ...p }: P & { color: string; level?: number }) {
  const H = 0.11
  return (<group {...p}><mesh position={[0, H / 2, 0]}><cylinderGeometry args={[0.045, 0.042, H, 22, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh><Liquid r1={0.041} r2={0.044} h={H * level} color={color} /></group>)
}
export function Tile(p: P) { return (<mesh {...p} position={[p.position?.[0] ?? 0, (p.position?.[1] ?? 0) + 0.006, p.position?.[2] ?? 0]}><boxGeometry args={[0.2, 0.012, 0.2]} /><meshStandardMaterial color="#FAFAF7" roughness={0.3} /></mesh>) }

/** Burette on a stand. level = 0..1 fraction of the 50 mL scale already used (0 = full at top). */
export function BuretteStand({ fill, color, dropping, children, scale = 1, ...p }: P & { scale?: number } & { fill: number; color: string; dropping?: boolean; children?: ReactNode }) {
  const top = 0.78, bot = 0.18, H = top - bot; const h = H * Math.max(0, Math.min(1, fill))
  return (
    <group {...p} scale={scale}>
      <mesh position={[0, 0.01, 0]}><boxGeometry args={[0.26, 0.02, 0.16]} /><meshStandardMaterial {...metal} /></mesh>
      <mesh position={[-0.1, 0.5, 0]}><cylinderGeometry args={[0.008, 0.008, 1.0, 10]} /><meshStandardMaterial {...metal} /></mesh>
      <mesh position={[-0.05, 0.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.1, 8]} /><meshStandardMaterial {...metal} /></mesh>
      <mesh position={[0, 0.18 + H / 2, 0]}><cylinderGeometry args={[0.012, 0.012, H, 16, 1, true]} /><meshStandardMaterial {...glassProps} side={2} /></mesh>
      <mesh position={[0, 0.18 + (H * (1 - fill)) / 2 + 0, 0]} />
      {h > 0 && <mesh position={[0, bot + h / 2, 0]}><cylinderGeometry args={[0.0105, 0.0105, h, 14]} /><meshStandardMaterial color={color} transparent opacity={0.9} /></mesh>}
      <mesh position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.01, 0.01, 0.045, 10]} /><meshStandardMaterial color="#2a2f3a" /></mesh>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.003, 0.0015, 0.08, 8]} /><meshStandardMaterial {...glassProps} /></mesh>
      {dropping && <mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.005, 8, 8]} /><meshStandardMaterial color={color} /></mesh>}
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
