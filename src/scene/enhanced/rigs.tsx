import { Line, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { RigProps } from '../classic/rigs'
import type { V3 } from '../handsRig'
import { Beaker, Label } from './models'
import { Battery, black, brass, Cable, canvasTexture, Diode, Glide, Meter, PlugKey, ResistanceBox, Rheostat, steel, timber, WireBoard } from './parts'
import { BENCH_Y as Y } from './Room'
import { traceRay } from './optics'

const glass = { color: '#CFEBF5', transparent: true, opacity: 0.38, roughness: 0.02, metalness: 0.1, envMapIntensity: 3, depthWrite: false } as const

// ---------------- circuits (P1, P8, P3, P10, P6) ----------------
type Spot = { at: [number, number]; h: number; half: number }
const SPOTS: Record<string, Spot> = {
  cell: { at: [-0.6, -0.14], h: 0.1, half: 0.04 }, key: { at: [-0.37, -0.24], h: 0.035, half: 0.045 }, 'key-k1': { at: [-0.37, -0.24], h: 0.035, half: 0.045 },
  'key-k2': { at: [0.6, 0.08], h: 0.035, half: 0.045 }, rheostat: { at: [-0.04, -0.24], h: 0.105, half: 0.13 }, wire: { at: [0.5, -0.24], h: 0.032, half: 0.155 },
  diode: { at: [0.46, -0.22], h: 0.032, half: 0.062 }, 'resbox-r': { at: [-0.05, -0.2], h: 0.077, half: 0.085 }, 'resbox-s': { at: [0.4, -0.2], h: 0.077, half: 0.085 },
  ammeter: { at: [-0.3, 0.14], h: 0.145, half: 0.06 }, milliammeter: { at: [-0.3, 0.14], h: 0.145, half: 0.06 }, galvanometer: { at: [0, 0.14], h: 0.145, half: 0.06 }, voltmeter: { at: [0.24, 0.15], h: 0.145, half: 0.06 },
}
/** Series loop of each experiment, then the parallel connections. */
const LOOP: Record<string, string[]> = {
  P1: ['cell', 'key', 'rheostat', 'wire', 'ammeter', 'cell'], P8: ['cell', 'key', 'rheostat', 'wire', 'ammeter', 'cell'],
  P6: ['cell', 'key', 'rheostat', 'diode', 'milliammeter', 'cell'], P3: ['cell', 'key-k1', 'resbox-r', 'galvanometer', 'cell'],
  P10: ['cell', 'key', 'rheostat', 'cell'],
}
const PARALLEL: Record<string, [string, string][]> = { P1: [['voltmeter', 'wire']], P8: [['voltmeter', 'wire']], P6: [['voltmeter', 'diode']], P3: [['galvanometer', 'key-k2'], ['key-k2', 'resbox-s']], P10: [['voltmeter', 'rheostat'], ['galvanometer', 'resbox-r'], ['resbox-r', 'rheostat']] }
const spot = (id: string, exp: string): Spot => exp === 'P10' && id === 'resbox-r' ? { ...SPOTS[id], at: [0.42, -0.2] } : exp === 'P10' && id === 'galvanometer' ? { ...SPOTS[id], at: [-0.3, 0.14] } : SPOTS[id]
const term = (id: string, exp: string, end: -1 | 1): V3 => { const s = spot(id, exp); return [s.at[0] + end * s.half, Y + s.h, s.at[1]] }
const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]

function CircuitRig({ exp, placed: pl, setting, measured: m, idx }: RigProps) {
  const id = exp.id
  const live = exp.required.every(r => pl.has(r))
  const n = exp.setting.values.length; const at = n > 1 ? idx / (n - 1) : 0.5
  const pos = (item: string): V3 => { const s = spot(item, id); return [s.at[0], Y, s.at[1]] }
  const links: [string, string][] = [...(LOOP[id] ?? []).slice(0, -1).map((a, i) => [a, LOOP[id][i + 1]] as [string, string]), ...(PARALLEL[id] ?? [])]
  const amps = live ? (id === 'P6' ? m.I ?? 0 : setting) : 0
  const volts = live ? (id === 'P6' ? setting : id === 'P10' ? 3 : m.V ?? 0) : 0
  const mA = NICE.find(x => x >= (m.I ?? 0) * 1.12) ?? 50
  return (<group>
    {pl.has('leads') && links.filter(([a, b]) => pl.has(a) && pl.has(b)).map(([a, b], i) => <Cable key={a + b} a={term(a, id, 1)} b={term(b, id, -1)} floor={Y} color={i % 2 ? '#2A2E37' : '#C2392F'} />)}
    {pl.has('cell') && <Battery position={pos('cell')} />}
    {pl.has('key') && <PlugKey position={pos('key')} label="Plug key" closed={live} />}
    {pl.has('key-k1') && <PlugKey position={pos('key-k1')} label="K1" closed={live} />}
    {pl.has('key-k2') && <PlugKey position={pos('key-k2')} label="K2" closed={false} />}
    {pl.has('rheostat') && <Rheostat position={pos('rheostat')} at={at} />}
    {pl.has('wire') && <WireBoard position={pos('wire')} />}
    {pl.has('diode') && <Diode position={pos('diode')} glow={live ? Math.min(1, (m.I ?? 0) / 4) : 0} />}
    {pl.has('resbox-r') && <ResistanceBox position={pos('resbox-r')} label={id === 'P3' ? 'Resistance box R' : 'Resistance box'} />}
    {pl.has('resbox-s') && <ResistanceBox position={pos('resbox-s')} label="Resistance box S" />}
    {pl.has('ammeter') && <Meter position={pos('ammeter')} label="Ammeter" unit="A" max={1} value={amps} />}
    {pl.has('milliammeter') && <Meter position={pos('milliammeter')} label="Milliammeter" unit="mA" max={mA} value={amps} />}
    {pl.has('voltmeter') && <Meter position={pos('voltmeter')} label="Voltmeter" unit="V" max={id === 'P6' ? 1 : id === 'P1' ? 10 : 5} value={volts} />}
    {pl.has('galvanometer') && <Meter position={pos('galvanometer')} label="Galvanometer" unit="G" max={id === 'P10' ? 50 : 40} value={live ? m.th ?? 0 : 0} zeroCentre />}
  </group>)
}

// ---------------- optical bench (P2, P5, P12) ----------------
const S = 1.2
function Upright({ x, z = 0, children, label, labelY = 0.27 }: { x: number; z?: number; children: React.ReactNode; label: string; labelY?: number }) {
  return (<Glide to={[x, Y + 0.052, z]}>
    <RoundedBox args={[0.055, 0.03, 0.1]} radius={0.006} position={[0, 0.015, 0]}><meshStandardMaterial {...black} /></RoundedBox>
    <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.0055, 0.0055, 0.07, 14]} /><meshStandardMaterial {...steel} /></mesh>
    {children}<Label text={label} y={labelY} />
  </Glide>)
}
function OpticalPin({ color }: { color: string }) {
  return (<group><mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.0024, 0.0024, 0.08, 10]} /><meshStandardMaterial {...steel} /></mesh>
    <mesh position={[0, 0.175, 0]}><coneGeometry args={[0.008, 0.026, 18]} /><meshStandardMaterial color={color} roughness={0.35} /></mesh></group>)
}
function Rail() {
  const scale = useMemo(() => canvasTexture(2048, 64, c => {
    c.fillStyle = '#F2E4B8'; c.fillRect(0, 0, 2048, 64); c.fillStyle = '#1F2A4D'; c.font = '600 22px sans-serif'; c.textAlign = 'center'
    for (let k = 0; k <= 160; k++) { const x = 8 + k * 12.7; c.fillRect(x, 0, 2, k % 10 === 0 ? 30 : k % 5 === 0 ? 22 : 14); if (k % 10 === 0) c.fillText(String(k), x, 56) }
  }), [])
  return (<group position={[0, Y, 0]}>
    {[-0.03, 0.03].map(z => <mesh key={z} position={[0, 0.036, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, 1.72, 20]} /><meshStandardMaterial {...steel} /></mesh>)}
    {[-0.84, 0, 0.84].map(x => <RoundedBox key={x} args={[0.07, 0.034, 0.14]} radius={0.008} position={[x, 0.017, 0]}><meshStandardMaterial {...black} /></RoundedBox>)}
    <mesh position={[0, 0.004, 0.1]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.64, 0.05]} /><meshStandardMaterial map={scale} /></mesh>
  </group>)
}
function Lens() {
  return (<group position={[0, 0.16, 0]}>
    <mesh scale={[0.2, 1, 1]}><sphereGeometry args={[0.062, 40, 28]} /><meshPhysicalMaterial {...glass} clearcoat={1} /></mesh>
    <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.065, 0.007, 14, 48]} /><meshStandardMaterial {...brass} /></mesh>
  </group>)
}
function Mirror({ concave }: { concave: boolean }) {
  const cap = 0.62, R = 0.11
  return (<group position={[0, 0.16, 0]}>
    <mesh position={[concave ? -R * Math.cos(cap) : R * Math.cos(cap), 0, 0]} rotation={[0, 0, concave ? -Math.PI / 2 : Math.PI / 2]}><sphereGeometry args={[R, 40, 20, 0, Math.PI * 2, 0, cap]} /><meshStandardMaterial color="#E4EDF4" metalness={1} roughness={0.07} side={THREE.DoubleSide} /></mesh>
    <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[R * Math.sin(cap), 0.007, 14, 48]} /><meshStandardMaterial {...black} /></mesh>
  </group>)
}
function OpticsRig({ exp, placed: pl, setting: u, measured: m, truth }: RigProps) {
  const lensX = exp.id === 'P12' ? -0.3 : exp.id === 'P2' ? 0 : 0.55
  const objectX = lensX - u * S
  const imageX = exp.id === 'P2' ? lensX + (m.v ?? 0.2) * S : exp.id === 'P5' ? lensX - (m.v ?? 0.2) * S : objectX
  // P12: the convex mirror sits where the lens would focus, less its radius of curvature
  const mirrorX = exp.id === 'P12' ? lensX + ((u * truth.lensF) / (u - truth.lensF) - (m.R ?? truth.R)) * S : 0.55
  return (<group>
    {pl.has('optical-bench') && <Rail />}
    {pl.has('convex-lens') && <Upright x={lensX} label="Convex lens"><Lens /></Upright>}
    {pl.has('concave-mirror') && <Upright x={0.55} label="Concave mirror"><Mirror concave /></Upright>}
    {pl.has('convex-mirror') && <Upright x={mirrorX} label="Convex mirror"><Mirror concave={false} /></Upright>}
    {pl.has('object-pin') && <Upright x={objectX} label="Object pin"><OpticalPin color="#D8362F" /></Upright>}
    {pl.has('image-pin') && <Upright x={imageX} z={0.035} label="Image pin" labelY={0.34}><OpticalPin color="#24925A" /></Upright>}
    {pl.has('metre-scale') && <group position={[0, Y, 0.2]}><RoundedBox args={[1.2, 0.012, 0.035]} radius={0.004} position={[0, 0.006, 0]}><meshStandardMaterial color="#E9C877" roughness={0.5} /></RoundedBox>{Array.from({ length: 61 }, (_, i) => <mesh key={i} position={[-0.6 + i * 0.02, 0.0125, -0.008]}><boxGeometry args={[0.0014, 0.001, i % 5 ? 0.01 : 0.019]} /><meshBasicMaterial color="#1F2A4D" /></mesh>)}</group>}
  </group>)
}

// ---------------- refractive index of water (P9, P13) ----------------
function WaterRig({ exp, placed: pl, measured: m, idx }: RigProps) {
  const water = exp.setting.values[idx] === 1 && pl.has('water')
  const cm = m.R ?? m.F ?? 20
  const pinY = 0.06 + cm * 0.0085
  return (<group>
    {pl.has('clamp-stand') && <group position={[0.27, Y, -0.04]}>
      <RoundedBox args={[0.18, 0.022, 0.14]} radius={0.007} position={[0, 0.011, 0]}><meshStandardMaterial {...black} /></RoundedBox>
      <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.008, 0.008, 0.44, 20]} /><meshStandardMaterial {...steel} /></mesh>
    </group>}
    {pl.has('pin') && <Glide to={[0, Y + pinY, -0.04]} time={0.3}>
      <mesh position={[0.135, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.003, 0.003, 0.27, 10]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position={[-0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.008, 0.026, 16]} /><meshStandardMaterial color="#D8362F" /></mesh>
      {pl.has('clamp-stand') && <RoundedBox args={[0.035, 0.035, 0.035]} radius={0.007} position={[0.27, 0, 0]}><meshStandardMaterial {...brass} /></RoundedBox>}
    </Glide>}
    {exp.id === 'P9' && pl.has('concave-mirror') && <group position={[0, Y, -0.04]}>
      <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.095, 0.1, 0.024, 48]} /><meshStandardMaterial {...black} /></mesh>
      <mesh position={[0, 0.14 + 0.025, 0]} rotation={[Math.PI, 0, 0]}><sphereGeometry args={[0.14, 48, 20, 0, Math.PI * 2, 0, 0.62]} /><meshStandardMaterial color="#E4EDF4" metalness={1} roughness={0.07} side={THREE.DoubleSide} /></mesh>
      {water && <mesh position={[0, 0.036, 0]}><cylinderGeometry args={[0.062, 0.045, 0.016, 40]} /><meshPhysicalMaterial color="#69B7EE" transparent opacity={0.62} roughness={0.03} clearcoat={1} /></mesh>}
      <Label text={water ? 'Concave mirror with water' : 'Concave mirror'} y={-0.0} />
    </group>}
    {exp.id === 'P13' && <group position={[0, Y, -0.04]}>
      {pl.has('plane-mirror') && <><RoundedBox args={[0.26, 0.012, 0.22]} radius={0.004} position={[0, 0.006, 0]}><meshStandardMaterial {...black} /></RoundedBox><mesh position={[0, 0.0135, 0]}><boxGeometry args={[0.24, 0.002, 0.2]} /><meshStandardMaterial color="#E8F0F6" metalness={1} roughness={0.05} /></mesh></>}
      {water && <mesh position={[0, 0.019, 0]}><cylinderGeometry args={[0.045, 0.052, 0.01, 40]} /><meshPhysicalMaterial color="#69B7EE" transparent opacity={0.7} roughness={0.03} /></mesh>}
      {pl.has('convex-lens') && <Glide to={[0, water ? 0.038 : 0.028, 0]}><mesh scale={[1, 0.24, 1]}><sphereGeometry args={[0.07, 40, 28]} /><meshPhysicalMaterial {...glass} clearcoat={1} /></mesh></Glide>}
    </group>}
    {pl.has('metre-scale') && <group position={[-0.2, Y, -0.08]}><RoundedBox args={[0.036, 0.42, 0.012]} radius={0.004} position={[0, 0.21, 0]}><meshStandardMaterial color="#E9C877" /></RoundedBox>{Array.from({ length: 41 }, (_, i) => <mesh key={i} position={[0.006, 0.01 + i * 0.01, 0.0065]}><boxGeometry args={[i % 5 ? 0.012 : 0.022, 0.0012, 0.001]} /><meshBasicMaterial color="#1F2A4D" /></mesh>)}<Label text="Metre scale" y={0.46} /></group>}
    {pl.has('water') && <group position={[-0.34, Y, 0.08]}><Beaker color="#69B7EE" level={water ? 0.4 : 0.75} /><Label text="Water" y={0.16} /></group>}
  </group>)
}

// ---------------- travelling microscope (P7) ----------------
function MicroscopeRig({ placed: pl, setting: k }: RigProps) {
  const lift = k === 3 ? 0.07 : k === 2 ? 0.038 : 0
  return (<group>
    {pl.has('travelling-microscope') && <group position={[0, Y, 0]}>
      <RoundedBox args={[0.4, 0.03, 0.2]} radius={0.01} position={[-0.09, 0.015, -0.1]}><meshStandardMaterial {...black} /></RoundedBox>
      <mesh position={[-0.17, 0.22, -0.1]}><boxGeometry args={[0.032, 0.4, 0.032]} /><meshStandardMaterial {...steel} /></mesh>
      {Array.from({ length: 37 }, (_, i) => <mesh key={i} position={[-0.17, 0.06 + i * 0.009, -0.0835]}><boxGeometry args={[i % 5 ? 0.012 : 0.022, 0.0011, 0.001]} /><meshBasicMaterial color="#1F2A4D" /></mesh>)}
      <Glide to={[0, 0.13 + lift, 0]} time={0.35}>
        <RoundedBox args={[0.06, 0.05, 0.055]} radius={0.008} position={[-0.17, 0.07, -0.1]}><meshStandardMaterial {...brass} /></RoundedBox>
        <mesh position={[-0.09, 0.07, -0.05]} rotation={[0, -0.56, 0]}><boxGeometry args={[0.16, 0.022, 0.022]} /><meshStandardMaterial {...black} /></mesh>
        <mesh position={[-0.02, 0.07, 0]}><cylinderGeometry args={[0.024, 0.024, 0.15, 32]} /><meshStandardMaterial {...black} /></mesh>
        <mesh position={[-0.02, 0.165, 0]}><cylinderGeometry args={[0.017, 0.02, 0.045, 28]} /><meshStandardMaterial {...brass} /></mesh>
        <mesh position={[-0.02, -0.02, 0]}><cylinderGeometry args={[0.02, 0.011, 0.034, 28]} /><meshStandardMaterial {...brass} /></mesh>
        <mesh position={[-0.215, 0.07, -0.1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.022, 0.022, 0.022, 24]} /><meshStandardMaterial {...steel} /></mesh>
      </Glide>
      <Label text="Travelling microscope" y={0.5} />
    </group>}
    <group position={[-0.02, Y, 0]}>
      {pl.has('ink-paper') && <><mesh position={[0, 0.002, 0]}><boxGeometry args={[0.13, 0.003, 0.13]} /><meshStandardMaterial color="#FDFCF7" /></mesh><mesh position={[0, 0.0045, 0]}><cylinderGeometry args={[0.006, 0.006, 0.001, 20]} /><meshStandardMaterial color="#14161C" /></mesh></>}
      {pl.has('glass-slab') && <Glide to={k === 1 ? [0.2, 0, 0.06] : [0, 0, 0]} time={0.25}><RoundedBox args={[0.1, 0.036, 0.1]} radius={0.004} position={[0, 0.022, 0]}><meshPhysicalMaterial {...glass} opacity={0.42} clearcoat={1} /></RoundedBox></Glide>}
      {pl.has('chalk') && k === 3 && Array.from({ length: 40 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.4) * 0.004 * Math.sqrt(i), 0.0412, Math.sin(i * 2.4) * 0.004 * Math.sqrt(i)]}><sphereGeometry args={[0.0022, 6, 6]} /><meshStandardMaterial color="#FFFFFF" roughness={1} /></mesh>)}
      {pl.has('chalk') && k !== 3 && <mesh position={[0.24, 0.012, -0.05]} rotation={[0, 0.5, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.08, 20]} /><meshStandardMaterial color="#FFFFFF" roughness={1} /></mesh>}
    </group>
    {pl.has('reading-lens') && <group position={[0.24, Y + 0.012, 0.1]} rotation={[0, -0.5, 0]}><mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.038, 0.006, 12, 40]} /><meshStandardMaterial {...brass} /></mesh><mesh scale={[1, 0.15, 1]}><sphereGeometry args={[0.035, 32, 20]} /><meshPhysicalMaterial {...glass} /></mesh><mesh position={[0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.007, 0.007, 0.07, 14]} /><meshStandardMaterial {...black} /></mesh><Label text="Reading lens" y={0.08} /></group>}
  </group>)
}

// ---------------- prism on the drawing board (P11) ----------------
function PrismRig({ placed: pl, setting: i, truth }: RigProps) {
  const ray = useMemo(() => traceRay(i, truth.mu), [i, truth.mu])
  const shape = useMemo(() => { const s = new THREE.Shape(); const [a, b, c] = ray.corners; s.moveTo(a[0], -a[1]); s.lineTo(b[0], -b[1]); s.lineTo(c[0], -c[1]); s.closePath(); return s }, [ray.corners])
  const top = Y + 0.03
  const p3 = ([x, z]: [number, number], dy = 0): V3 => [x, top + dy, z]
  const between = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const showRay = pl.has('prism') && pl.has('pins')
  const pin = (at: [number, number], color: string) => (<Glide to={p3(at)}><mesh position={[0, 0.028, 0]}><cylinderGeometry args={[0.0022, 0.0022, 0.056, 8]} /><meshStandardMaterial {...steel} /></mesh><mesh position={[0, 0.058, 0]}><sphereGeometry args={[0.008, 18, 14]} /><meshStandardMaterial color={color} roughness={0.3} /></mesh></Glide>)
  return (<group>
    {pl.has('drawing-board') && <RoundedBox args={[0.84, 0.022, 0.56]} radius={0.008} position={[0, Y + 0.011, 0]}><meshStandardMaterial color="#C79A62" roughness={0.65} /></RoundedBox>}
    {pl.has('white-paper') && <mesh position={[0, Y + 0.0235, 0]}><boxGeometry args={[0.7, 0.002, 0.46]} /><meshStandardMaterial color="#FDFCF7" roughness={0.9} /></mesh>}
    {pl.has('prism') && <mesh position={[0, Y + 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}><extrudeGeometry args={[shape, { depth: 0.06, bevelEnabled: false }]} /><meshPhysicalMaterial {...glass} color="#7FC4DE" opacity={0.5} clearcoat={1} /></mesh>}
    {showRay && <>
      <Line points={[p3(ray.start), p3(ray.enter)]} color="#D8362F" lineWidth={2.5} />
      {ray.exit && ray.end && <>
        <Line points={[p3(ray.enter), p3(ray.exit)]} color="#E8832C" lineWidth={2.5} />
        <Line points={[p3(ray.exit), p3(ray.end)]} color="#24925A" lineWidth={2.5} />
        <Line points={[p3(ray.enter), p3(ray.ahead)]} color="#D8362F" lineWidth={1.2} dashed dashSize={0.014} gapSize={0.01} />
        {pin(between(ray.exit, ray.end, 0.45), '#24925A')}{pin(between(ray.exit, ray.end, 0.85), '#24925A')}
      </>}
      {pin(between(ray.start, ray.enter, 0.15), '#D8362F')}{pin(between(ray.start, ray.enter, 0.6), '#D8362F')}
    </>}
    {pl.has('protractor') && <group position={[0.26, Y + 0.03, 0.17]} rotation={[-Math.PI / 2, 0, 0]}><mesh><circleGeometry args={[0.075, 40, 0, Math.PI]} /><meshPhysicalMaterial color="#BFE0EE" transparent opacity={0.6} /></mesh><mesh><ringGeometry args={[0.066, 0.07, 40, 1, 0, Math.PI]} /><meshBasicMaterial color="#1F2A4D" /></mesh></group>}
    {pl.has('pencil') && <group position={[0.3, Y + 0.032, -0.14]} rotation={[0, 0.7, Math.PI / 2]}><mesh><cylinderGeometry args={[0.007, 0.007, 0.15, 6]} /><meshStandardMaterial color="#E8B730" /></mesh><mesh position={[0, 0.085, 0]}><coneGeometry args={[0.007, 0.022, 6]} /><meshStandardMaterial color="#D9B48A" /></mesh></group>}
    {pl.has('drawing-pins') && [[-0.33, -0.21], [0.33, -0.21], [-0.33, 0.21], [0.33, 0.21]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, Y + 0.028, z]}><sphereGeometry args={[0.01, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial {...brass} /></mesh>)}
  </group>)
}

// ---------------- sonometer (P4) ----------------
function VibratingWire({ from, to, y }: { from: number; to: number; y: number }) {
  const ref = useRef<THREE.Mesh>(null!)
  const len = to - from
  const curve = useMemo(() => new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3((len * i) / 12, Math.sin((Math.PI * i) / 12) * 0.014, 0))), [len])
  useFrame(({ clock }) => { ref.current.scale.y = Math.sin(clock.elapsedTime * 38) * 1.4 })
  return (<mesh ref={ref} position={[from, y, 0]}><tubeGeometry args={[curve, 48, 0.0022, 6]} /><meshStandardMaterial {...steel} /></mesh>)
}
function SonoRig({ exp, placed: pl, setting: M, measured: m }: RigProps) {
  const l = (m.l ?? 0.5) * 1.2
  const from = -0.52, to = from + l, wireY = 0.17, mid = from + l / 2
  const live = exp.required.every(r => pl.has(r))
  const disks = Math.round(M / 0.5)
  const bridge = (x: number) => (<Glide to={[x, 0.115, 0]}><mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.03, 0.065, 4]} /><meshStandardMaterial {...black} /></mesh></Glide>)
  return (<group position={[0, Y, 0]}>
    {pl.has('sonometer') && <>
      <RoundedBox args={[1.5, 0.11, 0.17]} radius={0.012} position={[0, 0.055, 0]}><meshStandardMaterial color="#B98650" roughness={0.5} /></RoundedBox>
      {[-0.45, 0, 0.45].map(x => <mesh key={x} position={[x, 0.055, 0.086]}><circleGeometry args={[0.028, 28]} /><meshStandardMaterial color="#3A2718" /></mesh>)}
      <mesh position={[-0.72, 0.14, 0]}><cylinderGeometry args={[0.012, 0.012, 0.07, 16]} /><meshStandardMaterial {...steel} /></mesh>
      {bridge(from)}{bridge(to)}
      <Label text="Sonometer" y={0.0} />
    </>}
    {pl.has('steel-wire') && pl.has('sonometer') && <>
      <Line points={[[-0.72, wireY, 0], [from, wireY, 0]]} color="#3F4854" lineWidth={1.6} />
      <Line points={[[to, wireY, 0], [0.76, wireY, 0]]} color="#3F4854" lineWidth={1.6} />
      <Line points={[[from, wireY, 0], [to, wireY, 0]]} color="#3F4854" lineWidth={1.8} />
      {live && <VibratingWire from={from} to={to} y={wireY} />}
    </>}
    {pl.has('electromagnet') && <Glide to={[mid, 0.24, 0]}>
      <mesh><cylinderGeometry args={[0.032, 0.032, 0.06, 28]} /><meshStandardMaterial color="#B4562F" metalness={0.6} roughness={0.4} /></mesh>
      {[-0.032, 0.032].map(y => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.038, 0.038, 0.006, 28]} /><meshStandardMaterial {...black} /></mesh>)}
      <mesh position={[0, -0.045, 0]}><cylinderGeometry args={[0.008, 0.008, 0.03, 12]} /><meshStandardMaterial {...steel} /></mesh>
      <Label text="Electromagnet" y={0.09} />
    </Glide>}
    {pl.has('paper-rider') && <Glide to={[mid + 0.06, wireY + 0.008, 0]}><mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.016, 0.016, 0.02]} /><meshStandardMaterial color="#E0568C" /></mesh></Glide>}
    {pl.has('pulley') && <group position={[0.78, 0, 0]}>
      <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.026, 0.007, 12, 32]} /><meshStandardMaterial {...brass} /></mesh>
      <Line points={[[0, 0.17, 0], [0.028, 0.145, 0], [0.028, 0.1, 0]]} color="#3F4854" lineWidth={1.6} />
      <mesh position={[0.028, 0.055, 0]}><cylinderGeometry args={[0.004, 0.004, 0.095, 10]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position={[0.028, 0.008, 0]}><cylinderGeometry args={[0.032, 0.032, 0.008, 24]} /><meshStandardMaterial {...black} /></mesh>
      {pl.has('load-masses') && Array.from({ length: disks }, (_, i) => <mesh key={i} position={[0.028, 0.018 + i * 0.013, 0]}><cylinderGeometry args={[0.034, 0.034, 0.011, 28]} /><meshStandardMaterial color="#59616E" metalness={0.8} roughness={0.35} /></mesh>)}
      <Label text={pl.has('load-masses') ? `${M} kg` : 'Hanger'} y={0.22} />
    </group>}
    {pl.has('ac-source') && <group position={[-0.55, 0, 0.2]}><RoundedBox args={[0.16, 0.08, 0.1]} radius={0.01} position={[0, 0.04, 0]}><meshStandardMaterial {...timber} color="#2B3A55" /></RoundedBox><mesh position={[0.04, 0.045, 0.051]}><circleGeometry args={[0.009, 16]} /><meshBasicMaterial color={live ? '#4CE07A' : '#5B6472'} /></mesh><Label text="AC supply" y={0.13} /></group>}
  </group>)
}

export const RIG_CUSTOM_EXTRA: Record<string, string[]> = { P7: ['reading-lens'] }
/** Framing for each kind of set-up: half width of the bench to show, camera pitch and the height looked at. */
export function rigView(id: string): { view: number; tilt?: number; lookY?: number } {
  if (id === 'P2' || id === 'P5' || id === 'P12') return { view: 0.92 }
  if (id === 'P4') return { view: 0.9 }
  if (id === 'P9' || id === 'P13') return { view: 0.6 }
  if (id === 'P7') return { view: 0.54 }
  if (id === 'P11') return { view: 0.46, tilt: 0.75, lookY: Y }
  return { view: 0.76, tilt: 0.52 }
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
