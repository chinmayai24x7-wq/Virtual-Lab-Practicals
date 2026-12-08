import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import type { PhysExperiment, Truth } from '../../physics/types'
import { Block, Dial, Label, Rail } from './models'
import { BENCH_Y } from './Room'

export type RigProps = { exp: PhysExperiment; placed: ReadonlySet<string>; setting: number; truth: Truth; measured: Record<string, number>; idx: number; extra: number }
const Y = BENCH_Y
const has = (p: ReadonlySet<string>, id: string) => p.has(id)

function Pin({ x, z = 0, h = 0.16, color = '#D83A3A' }: { x: number; z?: number; h?: number; color?: string }) {
  return (<group position={[x, Y + 0.04, z]}><mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.003, 0.003, h, 8]} /><meshStandardMaterial color="#C9D3DC" metalness={0.7} roughness={0.3} /></mesh><mesh position={[0, h, 0]}><sphereGeometry args={[0.009, 10, 10]} /><meshStandardMaterial color={color} /></mesh></group>)
}
function Lens({ x, z = 0, convex = true }: { x: number; z?: number; convex?: boolean }) {
  return (<group position={[x, Y + 0.12, z]}><mesh scale={[0.25, 1, 1]}><sphereGeometry args={[0.07, 24, 18]} /><meshStandardMaterial color="#CFE6F2" transparent opacity={0.45} roughness={0.05} /></mesh><mesh position={[0, -0.09, 0]}><boxGeometry args={[0.012, 0.06, 0.04]} /><meshStandardMaterial color="#4A5568" /></mesh>{!convex && null}</group>)
}
function MirrorDish({ x, z = 0, concave = true, rotY = 0 }: { x: number; z?: number; concave?: boolean; rotY?: number }) {
  return (<group position={[x, Y + 0.12, z]} rotation={[0, rotY, 0]}><mesh rotation={[0, concave ? Math.PI / 2 : -Math.PI / 2, 0]} scale={[0.3, 1, 1]}><sphereGeometry args={[0.1, 28, 18, 0, Math.PI]} /><meshStandardMaterial color="#C9D6E0" metalness={0.9} roughness={0.12} side={2} /></mesh><mesh position={[0, -0.09, 0]}><boxGeometry args={[0.012, 0.06, 0.04]} /><meshStandardMaterial color="#4A5568" /></mesh></group>)
}
const S = 1.2 // metres of reading -> world scale on the rail

function OpticsRig(p: RigProps) {
  const { exp, placed: pl, setting: u, measured: m } = p
  const lensX = exp.id === 'P12' ? -0.3 : exp.id === 'P2' ? 0 : 0.55
  return (<group>
    {has(pl, 'optical-bench') && <Rail position={[0, Y, 0]} length={1.6} />}
    {has(pl, 'convex-lens') && <Lens x={lensX} />}
    {has(pl, 'concave-mirror') && <MirrorDish x={0.55} />}
    {has(pl, 'convex-mirror') && <MirrorDish x={0.5} concave={false} />}
    {has(pl, 'object-pin') && <Pin x={lensX - u * S} color="#D83A3A" />}
    {has(pl, 'image-pin') && exp.id === 'P2' && <Pin x={lensX + (m.v ?? 0.2) * S} z={0.03} color="#2E8B57" />}
    {has(pl, 'image-pin') && exp.id === 'P5' && <Pin x={lensX - (m.v ?? 0.2) * S} z={0.04} color="#2E8B57" />}
    {has(pl, 'image-pin') && exp.id === 'P12' && <Pin x={lensX - u * S - 0.0} z={0.035} color="#2E8B57" />}
    {has(pl, 'metre-scale') && <Block position={[0, Y, 0.18]} label="Metre scale" size={[1.4, 0.008, 0.03]} color="#F6E7B8" />}
  </group>)
}
function WaterRig(p: RigProps) {
  const { exp, placed: pl, truth, measured: m } = p; const water = exp.setting.values[p.idx] === 1
  void truth; void m
  return (<group>
    {has(pl, 'clamp-stand') && <group position={[0.1, Y, -0.1]}><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.008, 0.008, 0.5, 8]} /><meshStandardMaterial color="#9AA4AE" metalness={0.6} /></mesh><mesh position={[0, 0.005, 0]}><boxGeometry args={[0.22, 0.01, 0.14]} /><meshStandardMaterial color="#9AA4AE" metalness={0.6} /></mesh><mesh position={[-0.06, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.005, 0.005, 0.12, 8]} /><meshStandardMaterial color="#9AA4AE" /></mesh></group>}
    {exp.id === 'P9' && has(pl, 'concave-mirror') && <group position={[0, Y, 0.05]}><mesh rotation={[Math.PI, 0, 0]} position={[0, 0.045, 0]}><sphereGeometry args={[0.1, 28, 14, 0, Math.PI * 2, 0, 0.75]} /><meshStandardMaterial color="#C9D6E0" metalness={0.9} roughness={0.12} side={2} /></mesh>{water && has(pl, 'water') && <mesh position={[0, 0.043, 0]}><cylinderGeometry args={[0.062, 0.062, 0.012, 24]} /><meshStandardMaterial color="#74B6E8" transparent opacity={0.6} /></mesh>}</group>}
    {exp.id === 'P13' && has(pl, 'plane-mirror') && <mesh position={[0, Y + 0.004, 0.05]}><boxGeometry args={[0.24, 0.008, 0.2]} /><meshStandardMaterial color="#D9E3EA" metalness={0.9} roughness={0.08} /></mesh>}
    {exp.id === 'P13' && has(pl, 'convex-lens') && <mesh position={[0, Y + 0.025, 0.05]} scale={[1, 0.28, 1]}><sphereGeometry args={[0.07, 24, 18]} /><meshStandardMaterial color="#CFE6F2" transparent opacity={0.5} /></mesh>}
    {exp.id === 'P13' && water && has(pl, 'water') && <mesh position={[0, Y + 0.012, 0.05]}><cylinderGeometry args={[0.03, 0.03, 0.008, 18]} /><meshStandardMaterial color="#74B6E8" transparent opacity={0.7} /></mesh>}
    {has(pl, 'pin') && <Pin x={0} z={0.05} h={0.3} />}
    {has(pl, 'metre-scale') && <Block position={[0.3, Y, 0.2]} label="Metre scale" size={[0.6, 0.008, 0.03]} color="#F6E7B8" />}
  </group>)
}
const needle = (v: number, max: number) => (Math.min(Math.max(v / max, 0), 1.04) - 0.5) * Math.PI
function CircuitRig(p: RigProps) {
  const { exp, placed: pl, measured: m, setting: s, idx } = p
  const setV = exp.columns.find(c => !c.measured)!; const nIdx = exp.setting.values.length
  const slider = -0.07 + (nIdx > 1 ? idx / (nIdx - 1) : 0) * 0.14
  const wires: [number, number, number][][] = has(pl, 'leads') || exp.id === 'P1' || exp.id === 'P8' ? [[[-0.55, Y + 0.03, 0.05], [-0.55, Y + 0.03, -0.18], [0.55, Y + 0.03, -0.18], [0.55, Y + 0.03, 0.05]], [[-0.55, Y + 0.03, 0.05], [-0.55, Y + 0.03, 0.22], [0.55, Y + 0.03, 0.22], [0.55, Y + 0.03, 0.05]]] : []
  const th = m.th ?? 0, V = m.V ?? (setV.key === 'V' ? s : 0)
  return (<group>
    {has(pl, 'leads') && wires.map((w, i) => <Line key={i} points={w} color="#C2512F" lineWidth={2} />)}
    {has(pl, 'cell') && <Block position={[-0.55, Y, 0.05]} label="Battery" size={[0.1, 0.07, 0.07]} color="#3B4A6B" />}
    {has(pl, 'key') && <Block position={[0.55, Y, 0.05]} label="Key" size={[0.07, 0.03, 0.07]} color="#B8905F" />}
    {has(pl, 'key-k1') && <Block position={[0.55, Y, 0.05]} label="K1" size={[0.06, 0.03, 0.06]} color="#B8905F" />}
    {has(pl, 'key-k2') && <Block position={[0.68, Y, 0.12]} label="K2" size={[0.06, 0.03, 0.06]} color="#B8905F" />}
    {has(pl, 'rheostat') && <group position={[-0.25, Y, -0.18]}><mesh position={[0, 0.03, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.2, 14]} /><meshStandardMaterial color="#B87C45" metalness={0.5} /></mesh><mesh position={[slider * 1.4, 0.07, 0]}><boxGeometry args={[0.025, 0.03, 0.04]} /><meshStandardMaterial color="#2B3A55" /></mesh><Label text="Rheostat" y={0.16} /></group>}
    {has(pl, 'wire') && <mesh position={[0.25, Y + 0.012, -0.18]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.003, 0.003, 0.4, 8]} /><meshStandardMaterial color="#C0793F" metalness={0.7} /></mesh>}
    {has(pl, 'ammeter') && <Dial position={[-0.2, Y, 0.22]} label="Ammeter" angle={needle(setV.key === 'I' ? s : 0, 1)} />}
    {has(pl, 'milliammeter') && <Dial position={[-0.2, Y, 0.22]} label="Milliammeter" angle={needle(m.I ?? 0, 5)} />}
    {has(pl, 'voltmeter') && <Dial position={[0.2, Y, 0.22]} label="Voltmeter" angle={needle(V, exp.id === 'P6' ? 1 : exp.id === 'P1' ? 10 : 5)} />}
    {has(pl, 'diode') && <Block position={[0.05, Y, -0.18]} label="Diode" size={[0.05, 0.03, 0.03]} color="#2B3A55" />}
    {has(pl, 'galvanometer') && <Dial position={[0, Y, 0.22]} label="Galvanometer" angle={needle(th + 20, 40)} />}
    {has(pl, 'resbox-r') && <Block position={[-0.38, Y, -0.18]} label={exp.id === 'P3' ? 'Resistance box R' : 'Resistance box'} size={[0.14, 0.05, 0.1]} color="#8E6B43" />}
    {has(pl, 'resbox-s') && <Block position={[0.38, Y, -0.18]} label="Resistance box S" size={[0.14, 0.05, 0.1]} color="#8E6B43" />}
  </group>)
}
function MicroscopeRig(p: RigProps) {
  const { placed: pl, truth, setting: k } = p; const dy = k === 3 ? 0.06 : k === 2 ? 0.035 : 0.0
  void truth
  return (<group>
    {has(pl, 'travelling-microscope') && <group position={[0, Y, 0]}><mesh position={[0, 0.01, 0]}><boxGeometry args={[0.34, 0.02, 0.18]} /><meshStandardMaterial color="#4A5568" /></mesh><mesh position={[-0.12, 0.2, 0]}><boxGeometry args={[0.03, 0.4, 0.03]} /><meshStandardMaterial color="#9AA4AE" metalness={0.6} /></mesh><group position={[-0.02, 0.1 + dy * 1.6, 0]}><mesh position={[-0.05, 0.08, 0]}><boxGeometry args={[0.1, 0.03, 0.03]} /><meshStandardMaterial color="#9AA4AE" /></mesh><mesh position={[0.01, 0.0, 0]}><cylinderGeometry args={[0.018, 0.015, 0.2, 14]} /><meshStandardMaterial color="#1F2A4D" metalness={0.5} /></mesh></group><Label text="Travelling microscope" y={0.5} /></group>}
    {has(pl, 'ink-paper') && <mesh position={[-0.02, Y + 0.003, 0]}><boxGeometry args={[0.12, 0.004, 0.12]} /><meshStandardMaterial color="#fff" /></mesh>}
    {has(pl, 'ink-paper') && <mesh position={[-0.02, Y + 0.006, 0]}><sphereGeometry args={[0.005, 8, 8]} /><meshStandardMaterial color="#111" /></mesh>}
    {has(pl, 'glass-slab') && k !== 1 && <mesh position={[-0.02, Y + 0.02, 0]}><boxGeometry args={[0.1, 0.034, 0.1]} /><meshStandardMaterial color="#BFE3E8" transparent opacity={0.45} /></mesh>}
    {has(pl, 'chalk') && k === 3 && <mesh position={[-0.02, Y + 0.038, 0]}><boxGeometry args={[0.06, 0.003, 0.06]} /><meshStandardMaterial color="#fff" /></mesh>}
  </group>)
}
function PrismRig(p: RigProps) {
  const { placed: pl, truth, setting: i, measured: m } = p
  const shape = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.11, 0); s.lineTo(0.11, 0); s.lineTo(0, 0.19); s.closePath(); return s }, [])
  const rad = Math.PI / 180, d = m.d ?? 40
  const inc = (ang: number): [number, number, number][] => [[-0.5, 0, 0], [0, 0, 0]].map(([x, y]) => [x, y, 0]) && [[-Math.sin(ang * rad) * 0.5, 0, Math.cos(ang * rad) * 0.5], [0, 0, 0]]
  void inc; void truth
  const hit: [number, number, number] = [-0.055, Y + 0.012, 0.0]
  const a = i * rad
  const p0: [number, number, number] = [hit[0] - Math.cos(a) * 0.5, hit[1], hit[2] + Math.sin(a) * 0.5 * -1 + 0.2 - 0.2]
  const e0: [number, number, number] = [0.055, Y + 0.012, 0.0]
  const outA = (i - 0) * rad - d * rad
  return (<group>
    {has(pl, 'drawing-board') && <mesh position={[0, Y + 0.01, 0]}><boxGeometry args={[0.8, 0.02, 0.6]} /><meshStandardMaterial color="#C9A06A" /></mesh>}
    {has(pl, 'white-paper') && <mesh position={[0, Y + 0.0225, 0]}><boxGeometry args={[0.6, 0.003, 0.45]} /><meshStandardMaterial color="#fff" /></mesh>}
    {has(pl, 'prism') && <mesh position={[0, Y + 0.0245, 0.09]} rotation={[-Math.PI / 2, 0, 0]}><extrudeGeometry args={[shape, { depth: 0.05, bevelEnabled: false }]} /><meshStandardMaterial color="#BFE3E8" transparent opacity={0.55} /></mesh>}
    {has(pl, 'pins') && <><Pin x={p0[0]} z={p0[2]} h={0.05} /><Pin x={e0[0] + Math.cos(outA) * 0.35} z={e0[2] - Math.sin(outA) * 0.35 + 0.0} h={0.05} color="#2E8B57" /></>}
    {has(pl, 'protractor') && <Block position={[0.3, Y + 0.02, 0.2]} label="Protractor" size={[0.14, 0.004, 0.07]} color="#EAF4F8" />}
    {has(pl, 'pencil') && <Block position={[0.32, Y + 0.02, -0.08]} label="Pencil" size={[0.14, 0.01, 0.01]} color="#E0B35B" />}
    {has(pl, 'drawing-pins') && <Block position={[-0.3, Y + 0.02, 0.2]} label="Drawing pins" size={[0.03, 0.01, 0.03]} color="#9AA4AE" />}
  </group>)
}
function SonoRig(p: RigProps) {
  const { exp, placed: pl, setting: M, measured: m } = p; const l = (m.l ?? 0.5) * 1.2; void exp
  const disks = Math.round(M / 0.5)
  return (<group>
    {has(pl, 'sonometer') && <group position={[0, Y, 0]}><mesh position={[0, 0.04, 0]}><boxGeometry args={[1.5, 0.08, 0.14]} /><meshStandardMaterial color="#C9A06A" /></mesh><Label text="Sonometer" y={0.18} /></group>}
    {has(pl, 'steel-wire') && has(pl, 'sonometer') && <Line points={[[-0.7, Y + 0.09, 0], [0.75, Y + 0.09, 0]]} color="#C9D3DC" lineWidth={1.5} />}
    {has(pl, 'sonometer') && <><mesh position={[-0.35, Y + 0.095, 0]}><boxGeometry args={[0.02, 0.03, 0.04]} /><meshStandardMaterial color="#333" /></mesh><mesh position={[-0.35 + l, Y + 0.095, 0]}><boxGeometry args={[0.02, 0.03, 0.04]} /><meshStandardMaterial color="#333" /></mesh></>}
    {has(pl, 'electromagnet') && <Block position={[-0.35 + l / 2, Y + 0.1, 0.0]} label="Electromagnet" size={[0.1, 0.05, 0.05]} color="#B23A3A" />}
    {has(pl, 'paper-rider') && <mesh position={[-0.35 + l / 2, Y + 0.115, 0]}><boxGeometry args={[0.01, 0.01, 0.025]} /><meshStandardMaterial color="#E0568C" /></mesh>}
    {has(pl, 'pulley') && <group position={[0.78, Y, 0]}><mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.02, 16]} /><meshStandardMaterial color="#9AA4AE" metalness={0.6} /></mesh><Line points={[[0, 0.09, 0], [0.03, 0.09, 0], [0.03, -0.4, 0]]} color="#C9D3DC" lineWidth={1.5} /><mesh position={[0.03, -0.43, 0]}><cylinderGeometry args={[0.015, 0.015, 0.03, 10]} /><meshStandardMaterial color="#555" /></mesh></group>}
    {has(pl, 'load-masses') && has(pl, 'pulley') && Array.from({ length: disks }).map((_, i) => (<mesh key={i} position={[0.81, Y - 0.38 + i * 0.012, 0]}><cylinderGeometry args={[0.035, 0.035, 0.01, 14]} /><meshStandardMaterial color="#3B4252" /></mesh>))}
    {has(pl, 'ac-source') && <Block position={[-0.55, Y, 0.3]} label="AC supply" size={[0.12, 0.07, 0.08]} color="#2B3A55" />}
  </group>)
}

export const RIG_CUSTOM: Record<string, string[]> = {
  P2: ['optical-bench', 'convex-lens', 'object-pin', 'image-pin', 'metre-scale'], P5: ['optical-bench', 'concave-mirror', 'object-pin', 'image-pin', 'metre-scale'],
  P12: ['optical-bench', 'convex-lens', 'convex-mirror', 'object-pin', 'image-pin', 'metre-scale'],
  P9: ['clamp-stand', 'concave-mirror', 'water', 'pin', 'metre-scale'], P13: ['clamp-stand', 'plane-mirror', 'convex-lens', 'water', 'pin', 'metre-scale'],
  P7: ['travelling-microscope', 'ink-paper', 'glass-slab', 'chalk'], P11: ['drawing-board', 'white-paper', 'prism', 'pins', 'protractor', 'pencil', 'drawing-pins'],
  P4: ['sonometer', 'steel-wire', 'electromagnet', 'paper-rider', 'pulley', 'load-masses', 'ac-source'],
  P1: ['leads', 'cell', 'key', 'rheostat', 'wire', 'ammeter', 'voltmeter'], P8: ['leads', 'cell', 'key', 'rheostat', 'wire', 'ammeter', 'voltmeter'],
  P3: ['leads', 'cell', 'key-k1', 'key-k2', 'galvanometer', 'resbox-r', 'resbox-s'], P10: ['leads', 'cell', 'key', 'rheostat', 'galvanometer', 'resbox-r', 'voltmeter'],
  P6: ['leads', 'cell', 'key', 'rheostat', 'milliammeter', 'voltmeter', 'diode'],
}
export function Rig(p: RigProps) {
  switch (p.exp.id) {
    case 'P2': case 'P5': case 'P12': return <OpticsRig {...p} />
    case 'P9': case 'P13': return <WaterRig {...p} />
    case 'P7': return <MicroscopeRig {...p} />
    case 'P11': return <PrismRig {...p} />
    case 'P4': return <SonoRig {...p} />
    default: return <CircuitRig {...p} />
  }
}
