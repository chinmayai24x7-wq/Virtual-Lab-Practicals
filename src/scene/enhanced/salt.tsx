import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { Cue } from '../../chem/salt/tests'
import type { V3 } from '../handsRig'
import { Bottle, Label } from './models'
import { black, brass, steel, timber } from './parts'
import { BENCH_Y as Y } from './Room'

const glass = { color: '#E6F6FF', transparent: true, opacity: 0.24, roughness: 0.03, metalness: 0.15, envMapIntensity: 3, depthWrite: false } as const
const PPT: Record<string, string> = { white: '#FBFBF7', 'gelatinous white': '#EFEFE6', 'curdy white': '#FAFAF2', 'pale yellow': '#EDE48C', yellow: '#F2C81E', 'reddish-brown': '#9A431F', flesh: '#E8B39C', brown: '#82522C', milky: '#ECECE2' }
const FLAME: Record<string, string> = { 'apple green': '#93E84A', 'crimson red': '#E01236', 'brick red': '#EA5320' }

const TUBE: V3 = [0.3, Y, 0.02]
const BURNER: V3 = [0.58, Y, -0.02]
/** Where each item stands. Reagents sit on a stepped shelf, six to a step. */
export function saltSlots(chemicals: string[]): Record<string, V3> {
  const slots: Record<string, V3> = { testtube: TUBE, rack: TUBE, bunsen: BURNER, glassrod: [0.42, Y + 0.008, 0.24], watchglass: [0.66, Y, 0.2], copper: [0.18, Y, 0.22] }
  chemicals.forEach((id, i) => { const row = Math.floor(i / 6); slots[id] = [-0.68 + (i % 6) * 0.132, Y + row * 0.075, 0.2 - row * 0.15] })
  return slots
}

function Bubbles({ color, from, to }: { color: string; from: number; to: number }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => { ref.current.children.forEach((b, i) => { const t = (clock.elapsedTime * 0.9 + i / 10) % 1; b.position.set(Math.sin(i * 2.1 + t * 6) * 0.007, from + (to - from) * t, Math.cos(i * 1.7) * 0.007) }) })
  return (<group ref={ref}>{Array.from({ length: 10 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.0028, 8, 8]} /><meshStandardMaterial color={color} transparent opacity={0.8} /></mesh>)}</group>)
}
function Fumes({ color }: { color: string }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    ref.current.children.forEach((f, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 7) % 1
      f.position.set(Math.sin(i * 3 + t * 4) * 0.03 * t, t * 0.17, Math.cos(i * 2) * 0.02 * t); f.scale.setScalar(0.5 + t * 1.8)
      ;((f as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.42 * (1 - t)
    })
  })
  return (<group ref={ref}>{Array.from({ length: 7 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.014, 14, 12]} /><meshStandardMaterial color={color} transparent depthWrite={false} /></mesh>)}</group>)
}
/** A precipitate that appears cloudy and then settles. `run` changes with every test, so it plays again. */
function Precipitate({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null!); const t = useRef(0)
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt / 2.2)
    const k = t.current, h = 0.09 - 0.055 * k
    ref.current.scale.y = h; ref.current.position.y = h / 2 + 0.002
    ;(ref.current.material as THREE.MeshStandardMaterial).opacity = Math.min(1, 0.25 + k)
  })
  return (<mesh ref={ref}><cylinderGeometry args={[0.0172, 0.0172, 1, 28]} /><meshStandardMaterial color={color} roughness={0.95} transparent /></mesh>)
}
function BoilingTube({ cue, filled, run }: { cue: Cue; filled: boolean; run: number }) {
  const liquid = cue.colour === 'brown' ? '#B5772F' : '#CBE7F7'
  const h = filled ? 0.1 : 0.012
  return (<group position={[TUBE[0], Y + 0.045, TUBE[2]]}>
    <mesh position={[0, 0.085, 0]}><cylinderGeometry args={[0.019, 0.019, 0.17, 32, 1, true]} /><meshPhysicalMaterial {...glass} clearcoat={1} side={THREE.DoubleSide} /></mesh>
    <mesh><sphereGeometry args={[0.019, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshPhysicalMaterial {...glass} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.171, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.019, 0.0022, 8, 32]} /><meshStandardMaterial color="#C9DEEA" /></mesh>
    <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.0176, 0.0176, h, 28]} /><meshStandardMaterial color={liquid} transparent opacity={0.55} roughness={0.1} /></mesh>
    {cue.ppt && <Precipitate key={run} color={PPT[cue.ppt] ?? '#F4F4F0'} />}
    {cue.colour === 'brown ring' && <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.018, 0.018, 0.008, 28]} /><meshStandardMaterial color="#6E3B17" /></mesh>}
    {cue.gas && filled && <Bubbles key={'b' + run} color="#FFFFFF" from={0.008} to={h} />}
    {cue.gas && <group position={[0, 0.17, 0]}><Fumes key={'f' + run} color={cue.gas === 'reddish-brown' ? '#A8481F' : '#F7F7F7'} /></group>}
  </group>)
}
function Rack() {
  return (<group position={TUBE}>
    <RoundedBox args={[0.34, 0.022, 0.1]} radius={0.006} position={[0, 0.011, 0]}><meshStandardMaterial {...timber} /></RoundedBox>
    {[-0.16, 0.16].map(x => <mesh key={x} position={[x, 0.07, 0]}><boxGeometry args={[0.016, 0.12, 0.09]} /><meshStandardMaterial {...timber} /></mesh>)}
    {[-0.03, 0.03].map(z => <mesh key={z} position={[0, 0.12, z]}><boxGeometry args={[0.32, 0.012, 0.016]} /><meshStandardMaterial {...timber} /></mesh>)}
  </group>)
}
function Burner({ lit, colour }: { lit: boolean; colour?: string }) {
  const outer = useRef<THREE.Mesh>(null), inner = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = 1 + Math.sin(t * 23) * 0.06 + Math.sin(t * 41) * 0.04
    outer.current?.scale.set(1, k, 1); inner.current?.scale.set(1, 2 - k, 1)
  })
  return (<group position={BURNER}>
    <mesh position={[0, 0.008, 0]}><cylinderGeometry args={[0.055, 0.065, 0.016, 36]} /><meshStandardMaterial {...black} /></mesh>
    <mesh position={[0, 0.085, 0]}><cylinderGeometry args={[0.012, 0.012, 0.14, 24]} /><meshStandardMaterial {...steel} /></mesh>
    <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.017, 0.017, 0.03, 24]} /><meshStandardMaterial {...brass} /></mesh>
    {lit && <>
      <mesh ref={outer} position={[0, 0.2, 0]}><coneGeometry args={[colour ? 0.026 : 0.015, colour ? 0.11 : 0.08, 20, 1, true]} /><meshBasicMaterial color={colour ?? '#4F9DF5'} transparent opacity={0.75} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={inner} position={[0, 0.178, 0]}><coneGeometry args={[0.007, 0.036, 16]} /><meshBasicMaterial color="#BFE4FF" transparent opacity={0.9} toneMapped={false} /></mesh>
      {colour && <pointLight position={[0, 0.22, 0.05]} color={colour} intensity={0.5} distance={1.2} />}
    </>}
    <Label text="Bunsen burner" y={0.3} />
  </group>)
}

export function SaltScene({ placed, chemicals, cue, run }: { placed: string[]; chemicals: { id: string; short: string; color?: string }[]; cue: Cue; run: number }) {
  const slots = saltSlots(chemicals.map(c => c.id))
  const has = (id: string) => placed.includes(id)
  return (<group>
    {[1, 2, 3].map(row => chemicals.some((c, i) => has(c.id) && Math.floor(i / 6) === row) && <RoundedBox key={row} args={[0.82, row * 0.075, 0.13]} radius={0.006} position={[-0.35, Y + (row * 0.075) / 2, 0.2 - row * 0.15]}><meshStandardMaterial color="#9A7048" roughness={0.6} /></RoundedBox>)}
    {chemicals.filter(c => has(c.id)).map(c => <Bottle key={c.id} position={slots[c.id]} color={c.color ?? '#aaa'} label={c.short} />)}
    {has('rack') && <Rack />}
    {has('testtube') && <BoilingTube cue={cue} filled={run > 0} run={run} />}
    {has('bunsen') && <Burner lit={run > 0} colour={cue.flame ? FLAME[cue.flame] : undefined} />}
    {has('glassrod') && <mesh position={slots.glassrod} rotation={[0, 0.5, Math.PI / 2]}><cylinderGeometry args={[0.0048, 0.0048, 0.22, 14]} /><meshPhysicalMaterial {...glass} opacity={0.6} /></mesh>}
    {has('watchglass') && <group position={slots.watchglass}><mesh position={[0, 0.13, 0]} rotation={[Math.PI, 0, 0]}><sphereGeometry args={[0.13, 40, 12, 0, Math.PI * 2, 0, 0.42]} /><meshPhysicalMaterial {...glass} opacity={0.4} side={THREE.DoubleSide} /></mesh><Label text="Watch glass" y={0.07} /></group>}
    {has('copper') && <group position={slots.copper}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.3) * 0.018, 0.008 + (i % 3) * 0.005, Math.sin(i * 2.3) * 0.018]} rotation={[i, i * 1.7, 0]}><torusGeometry args={[0.01, 0.0022, 6, 16, Math.PI * 1.5]} /><meshStandardMaterial color="#C7743F" metalness={0.9} roughness={0.3} /></mesh>)}<Label text="Copper turnings" y={0.07} /></group>}
  </group>)
}
