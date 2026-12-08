import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { smoothDamp, type V3 } from '../handsRig'
import { Label } from './models'

export const brass = { color: '#C9A24B', metalness: 0.85, roughness: 0.3 } as const
export const steel = { color: '#B7C0C9', metalness: 0.85, roughness: 0.28 } as const
export const black = { color: '#232833', roughness: 0.4, metalness: 0.2 } as const
export const timber = { color: '#8E6234', roughness: 0.55 } as const

/** Moves its children smoothly to a new position instead of jumping there. */
export function Glide({ to, children, time = 0.18 }: { to: V3; children: ReactNode; time?: number }) {
  const ref = useRef<THREE.Group>(null!)
  const pos = useRef<V3>([...to]); const vel = useRef<V3>([0, 0, 0])
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05)
    for (let i = 0; i < 3; i++) [pos.current[i], vel.current[i]] = smoothDamp(pos.current[i], to[i], vel.current[i], time, step)
    ref.current.position.set(...pos.current)
  })
  return <group ref={ref}>{children}</group>
}

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas'); el.width = w; el.height = h
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

export function Terminal({ position, color = '#C23B32' }: { position: V3; color?: string }) {
  return (<group position={position}>
    <mesh position={[0, 0.006, 0]}><cylinderGeometry args={[0.006, 0.008, 0.012, 16]} /><meshStandardMaterial {...brass} /></mesh>
    <mesh position={[0, 0.016, 0]}><cylinderGeometry args={[0.0075, 0.0075, 0.008, 16]} /><meshStandardMaterial color={color} roughness={0.35} /></mesh>
  </group>)
}

/** A lead that leaves a terminal, rests on the bench and climbs to the next one. */
export function Cable({ a, b, floor, color }: { a: V3; b: V3; floor: number; color: string }) {
  const curve = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
    const low = (t: number) => { const p = A.clone().lerp(B, t); p.y = floor + 0.006; p.z += 0.035; return p }
    return new THREE.CatmullRomCurve3([A, low(0.22), low(0.5), low(0.78), B])
  }, [a[0], a[1], a[2], b[0], b[1], b[2], floor])
  return (<mesh><tubeGeometry args={[curve, 40, 0.0042, 8]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>)
}

/** Analog meter with a printed scale and a needle that swings and settles like a real one. */
export function Meter({ position, label, value, max, unit, zeroCentre }: { position: V3; label: string; value: number; max: number; unit: string; zeroCentre?: boolean }) {
  const needle = useRef<THREE.Group>(null!); const cur = useRef(zeroCentre ? 0.5 : 0); const vel = useRef(0)
  const frac = Math.min(1.03, Math.max(-0.03, zeroCentre ? 0.5 + value / (2 * max) : value / max))
  useFrame((_, dt) => {
    const h = Math.min(dt, 0.033)
    vel.current += (140 * (frac - cur.current) - 13 * vel.current) * h
    cur.current += vel.current * h
    needle.current.rotation.z = (0.5 - cur.current) * 1.9
  })
  const face = useMemo(() => canvasTexture(512, 300, c => {
    c.fillStyle = '#FBFAF4'; c.fillRect(0, 0, 512, 300)
    c.strokeStyle = c.fillStyle = '#1F2A4D'; c.textAlign = 'center'; c.textBaseline = 'middle'
    const cx = 256, cy = 270, ang = (f: number) => -Math.PI / 2 + (f - 0.5) * 1.9
    c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 200, ang(0), ang(1)); c.stroke()
    for (let k = 0; k <= 50; k++) {
      const a = ang(k / 50), major = k % 10 === 0
      c.lineWidth = major ? 4 : 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * 200, cy + Math.sin(a) * 200); c.lineTo(cx + Math.cos(a) * (major ? 172 : 186), cy + Math.sin(a) * (major ? 172 : 186)); c.stroke()
      if (major) { const v = zeroCentre ? Math.abs((k / 25 - 1) * max) : (k / 50) * max; c.font = '600 30px sans-serif'; c.fillText(String(Number(v.toFixed(2))), cx + Math.cos(a) * 228, cy + Math.sin(a) * 228) }
    }
    c.font = '700 52px sans-serif'; c.fillText(unit, cx, 200)
  }), [max, unit, zeroCentre])
  return (<group position={position}>
    <RoundedBox args={[0.19, 0.135, 0.09]} radius={0.016} smoothness={4} position={[0, 0.068, 0]}><meshStandardMaterial {...black} /></RoundedBox>
    <mesh position={[0, 0.082, 0.0456]}><planeGeometry args={[0.162, 0.095]} /><meshStandardMaterial map={face} roughness={0.6} /></mesh>
    <group ref={needle} position={[0, 0.043, 0.048]}><mesh position={[0, 0.032, 0]}><boxGeometry args={[0.0022, 0.066, 0.001]} /><meshBasicMaterial color="#C8322B" /></mesh></group>
    <mesh position={[0, 0.043, 0.049]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.006, 0.006, 0.004, 16]} /><meshStandardMaterial {...steel} /></mesh>
    <Terminal position={[-0.06, 0.135, 0]} color="#C23B32" /><Terminal position={[0.06, 0.135, 0]} color="#23272F" />
    <Label text={label} y={0.2} />
  </group>)
}

export function Battery({ position }: { position: V3 }) {
  return (<group position={position}>
    <RoundedBox args={[0.14, 0.09, 0.085]} radius={0.012} smoothness={4} position={[0, 0.045, 0]}><meshStandardMaterial color="#2F4C86" roughness={0.35} /></RoundedBox>
    <mesh position={[0, 0.045, 0.043]}><planeGeometry args={[0.11, 0.04]} /><meshStandardMaterial color="#F4C64E" roughness={0.6} /></mesh>
    <Terminal position={[-0.04, 0.09, 0]} /><Terminal position={[0.04, 0.09, 0]} color="#23272F" />
    <Label text="Battery" y={0.16} />
  </group>)
}

export function PlugKey({ position, label, closed }: { position: V3; label: string; closed: boolean }) {
  return (<group position={position}>
    <RoundedBox args={[0.11, 0.025, 0.07]} radius={0.006} position={[0, 0.0125, 0]}><meshStandardMaterial {...timber} /></RoundedBox>
    {[-0.022, 0.022].map(x => <mesh key={x} position={[x, 0.032, 0]}><boxGeometry args={[0.034, 0.014, 0.03]} /><meshStandardMaterial {...brass} /></mesh>)}
    <Glide to={[0, closed ? 0.045 : 0.085, 0]}><mesh><cylinderGeometry args={[0.007, 0.005, 0.03, 16]} /><meshStandardMaterial {...brass} /></mesh><mesh position={[0, 0.024, 0]}><cylinderGeometry args={[0.012, 0.012, 0.018, 20]} /><meshStandardMaterial {...black} /></mesh></Glide>
    <Terminal position={[-0.045, 0.025, 0.018]} /><Terminal position={[0.045, 0.025, 0.018]} color="#23272F" />
    <Label text={label} y={0.14} />
  </group>)
}

/** Wire wound on a ceramic tube with a jockey that slides. at: 0..1 */
export function Rheostat({ position, at }: { position: V3; at: number }) {
  return (<group position={position}>
    {[-0.13, 0.13].map(x => <RoundedBox key={x} args={[0.022, 0.095, 0.07]} radius={0.006} position={[x, 0.048, 0]}><meshStandardMaterial {...black} /></RoundedBox>)}
    <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.027, 0.027, 0.24, 28]} /><meshStandardMaterial color="#D9CBB4" roughness={0.6} /></mesh>
    {Array.from({ length: 44 }, (_, i) => <mesh key={i} position={[-0.11 + i * 0.0051, 0.045, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.028, 0.0019, 6, 28]} /><meshStandardMaterial color="#9C6B3F" metalness={0.8} roughness={0.35} /></mesh>)}
    <mesh position={[0, 0.095, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.005, 0.005, 0.26, 12]} /><meshStandardMaterial {...steel} /></mesh>
    <Glide to={[-0.095 + at * 0.19, 0.095, 0]}><RoundedBox args={[0.034, 0.03, 0.036]} radius={0.006}><meshStandardMaterial {...black} /></RoundedBox><mesh position={[0, -0.018, 0]}><boxGeometry args={[0.008, 0.016, 0.014]} /><meshStandardMaterial {...brass} /></mesh></Glide>
    <Terminal position={[-0.13, 0.095, 0.018]} /><Terminal position={[0.13, 0.095, 0.018]} color="#23272F" />
    <Label text="Rheostat" y={0.17} />
  </group>)
}

export function ResistanceBox({ position, label }: { position: V3; label: string }) {
  return (<group position={position}>
    <RoundedBox args={[0.2, 0.065, 0.11]} radius={0.008} position={[0, 0.033, 0]}><meshStandardMaterial {...timber} /></RoundedBox>
    <mesh position={[0, 0.067, 0]}><boxGeometry args={[0.18, 0.004, 0.09]} /><meshStandardMaterial {...black} /></mesh>
    {Array.from({ length: 10 }, (_, i) => (<group key={i} position={[-0.064 + (i % 5) * 0.032, 0.07, i < 5 ? -0.02 : 0.018]}>
      <mesh><cylinderGeometry args={[0.011, 0.011, 0.004, 18]} /><meshStandardMaterial {...brass} /></mesh>
      <mesh position={[0, 0.011, 0]}><cylinderGeometry args={[0.007, 0.007, 0.018, 16]} /><meshStandardMaterial {...black} /></mesh>
    </group>))}
    <Terminal position={[-0.085, 0.067, 0.038]} /><Terminal position={[0.085, 0.067, 0.038]} color="#23272F" />
    <Label text={label} y={0.15} />
  </group>)
}

export function WireBoard({ position }: { position: V3 }) {
  return (<group position={position}>
    <RoundedBox args={[0.34, 0.022, 0.08]} radius={0.005} position={[0, 0.011, 0]}><meshStandardMaterial color="#C29B63" roughness={0.6} /></RoundedBox>
    {Array.from({ length: 31 }, (_, i) => <mesh key={i} position={[-0.15 + i * 0.01, 0.0225, 0.028]}><boxGeometry args={[0.0012, 0.001, i % 5 ? 0.008 : 0.016]} /><meshBasicMaterial color="#1F2A4D" /></mesh>)}
    <mesh position={[0, 0.038, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0022, 0.0022, 0.3, 10]} /><meshStandardMaterial color="#D08A4A" metalness={0.85} roughness={0.25} /></mesh>
    <Terminal position={[-0.155, 0.022, 0]} /><Terminal position={[0.155, 0.022, 0]} color="#23272F" />
    <Label text="Resistance wire" y={0.11} />
  </group>)
}

export function Diode({ position, glow }: { position: V3; glow: number }) {
  return (<group position={position}>
    <RoundedBox args={[0.15, 0.022, 0.07]} radius={0.005} position={[0, 0.011, 0]}><meshStandardMaterial color="#2E6B4F" roughness={0.5} /></RoundedBox>
    <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0025, 0.0025, 0.12, 8]} /><meshStandardMaterial {...steel} /></mesh>
    <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.016, 0.016, 0.046, 24]} /><meshStandardMaterial color="#1B1D22" roughness={0.35} emissive="#E8662C" emissiveIntensity={glow * 0.5} /></mesh>
    <mesh position={[0.014, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0163, 0.0163, 0.006, 24]} /><meshStandardMaterial {...steel} /></mesh>
    <Terminal position={[-0.062, 0.022, 0]} /><Terminal position={[0.062, 0.022, 0]} color="#23272F" />
    <Label text="Diode" y={0.11} />
  </group>)
}
