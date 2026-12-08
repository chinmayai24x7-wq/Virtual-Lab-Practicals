import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { BenchItem } from '../../bench/store'
import { entryOf } from '../../bench/catalog'
import { rt, BENCH_Y, BURNER_TOP, type Dyn } from '../../bench/runtime'
import { SHAPES, levelForVolume, innerRadius, volumeUpTo, type VesselShape } from '../../bench/vessels'
import type { Quality } from '../../bench/quality'
import { glassGeometry, glassMaterial, lathe, Liquid, hiddenRay } from './glass'
import { Flame } from './flame'
import { gradTexture, labelTexture } from './textures'
import { M } from './mats'

type V = [number, number, number]
export interface ItemProps { item: BenchItem; quality: Quality }
export const Cyl = ({ r, h, p = [0, 0, 0], m = M.steel, rt: r2, seg = 18, rot, ud, open }: { r: number; h: number; p?: V; m?: THREE.Material; rt?: number; seg?: number; rot?: V; ud?: Record<string, unknown>; open?: boolean }) =>
  (<mesh position={p} rotation={rot} material={m} userData={ud}><cylinderGeometry args={[r2 ?? r, r, h, seg, 1, open]} /></mesh>)
export const Box = ({ s, p = [0, 0, 0], m = M.iron, rot, ud }: { s: V; p?: V; m?: THREE.Material; rot?: V; ud?: Record<string, unknown> }) =>
  (<mesh position={p} rotation={rot} material={m} userData={ud}><boxGeometry args={s} /></mesh>)
export const Ball = ({ r, p = [0, 0, 0], m = M.steel, ud, seg = 14 }: { r: number; p?: V; m?: THREE.Material; ud?: Record<string, unknown>; seg?: number }) =>
  (<mesh position={p} material={m} userData={ud}><sphereGeometry args={[r, seg, Math.round(seg * 0.7)]} /></mesh>)
const mkLathe = (pts: [number, number][], seg = 24) => lathe(pts, seg)

/** Wraps an item: reads transform each frame; tilt group inside for pouring. */
export function Tilt({ uid, children }: { uid: string; children: (ref: React.MutableRefObject<THREE.Group | null>) => ReactNode }) {
  const g = useRef<THREE.Group | null>(null); const ax = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => { const d = rt.d(uid); if (!g.current) return; if (d.tilt < 1e-3) { g.current.quaternion.identity(); return } ax.set(Math.sin(d.tiltDir), 0, -Math.cos(d.tiltDir)); g.current.quaternion.setFromAxisAngle(ax, d.tilt) })
  return <group ref={g}>{children(g)}</group>
}
const wrapCap = (shape: VesselShape) => shape.height
/** Graduation sleeve. Ticks are placed by true volume, so a reading from the glass is honest. */
function Sleeve({ shape, spec, y0, y1, r, arc = 1.5, ppm = 2200, rotY = 0 }: { shape: VesselShape; spec: Parameters<typeof gradTexture>[1]; y0: number; y1: number; r: number; arc?: number; ppm?: number; rotY?: number }) {
  const tex = useMemo(() => gradTexture(shape, spec, y0, y1, ppm), [shape, spec, y0, y1, ppm])
  return (<mesh position={[0, (y0 + y1) / 2, 0]} rotation={[0, rotY, 0]} raycast={hiddenRay} renderOrder={5}><cylinderGeometry args={[r, r, y1 - y0, 24, 1, true, -arc / 2 + Math.PI * 0 - 0.0, arc]} /><meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} /></mesh>)
}
/** Rubber teat + dropper for bottles. */
function Teat({ y, r }: { y: number; r: number }) { return (<group position={[0, y, 0]}><Cyl r={r * 0.9} h={0.006} p={[0, 0.003, 0]} m={M.black} /><mesh position={[0, 0.02, 0]} scale={[1, 1.7, 1]} material={M.rubber}><sphereGeometry args={[r * 0.9, 14, 10]} /></mesh></group>) }

export function VesselItem({ item, quality }: ItemProps) {
  const cat = entryOf(item.catalogId); const shape = SHAPES[cat.shape!]; const solid = cat.id === 'solid-jar'
  const geo = useMemo(() => glassGeometry(shape, quality === 'low' ? 20 : quality === 'medium' ? 30 : 44), [shape, quality])
  const mat = glassMaterial(quality); const stopper = useRef<THREE.Group>(null!)
  const label = item.params?.label as string | undefined; const lt = useMemo(() => (label ? labelTexture(label, undefined, cat.id === 'reagent-bottle' ? undefined : undefined) : null), [label])
  useFrame(() => { if (stopper.current) { const x = rt.xf.get(item.uid); stopper.current.visible = !(x?.held) && rt.d(item.uid).tilt < 0.05 } })
  const R = shape.outer[Math.min(3, shape.outer.length - 1)][0]
  const id = cat.id
  return (
    <Tilt uid={item.uid}>{tilt => (
      <group>
        <mesh geometry={geo} material={mat} renderOrder={1} userData={{ body: true }} />
        <Liquid uid={item.uid} shape={shape} quality={quality} solid={solid} tilt={tilt} />
        {(id === 'measuring-cylinder-100') && <Sleeve shape={shape} spec={{ maxmL: 100, minor: 1, major: 10, label: 10 }} y0={0.012} y1={0.275} r={0.0158} arc={1.6} ppm={3400} />}
        {(id === 'beaker-250') && <Sleeve shape={shape} spec={{ maxmL: 250, minor: 25, major: 50, label: 50 }} y0={0.01} y1={0.09} r={0.0366} arc={0.9} ppm={5200} rotY={0.0} />}
        {(id === 'beaker-100') && <Sleeve shape={shape} spec={{ maxmL: 100, minor: 10, major: 50, label: 50 }} y0={0.01} y1={0.066} r={0.0266} arc={0.9} ppm={6500} />}
        {id === 'conical-flask-250' && <ConicalMarks shape={shape} />}
        {id === 'china-dish' && null}
        {(id === 'reagent-bottle' || id === 'dropper-bottle' || id === 'solid-jar' || id === 'wash-bottle') && lt && (
          <mesh position={[0, shape.height * 0.37, 0]} raycast={hiddenRay} renderOrder={5}><cylinderGeometry args={[R + 0.0004, R + 0.0004, shape.height * 0.34, 20, 1, true, -0.95, 1.9]} /><meshStandardMaterial map={lt} roughness={0.8} side={THREE.DoubleSide} /></mesh>)}
        <group ref={stopper}>
          {id === 'reagent-bottle' && <><mesh position={[0, shape.height + 0.012, 0]} material={mat}><sphereGeometry args={[0.014, 14, 10]} /></mesh><Cyl r={0.008} h={0.02} p={[0, shape.height - 0.005, 0]} m={mat} /></>}
          {id === 'dropper-bottle' && <><Teat y={shape.height} r={0.008} /><Cyl r={0.0025} h={0.05} p={[0, shape.height - 0.02, 0]} m={mat} /></>}
          {id === 'solid-jar' && <Cyl r={shape.mouthR + 0.003} h={0.012} p={[0, shape.height + 0.004, 0]} m={M.black} />}
          {id === 'wash-bottle' && <><Cyl r={0.008} h={0.02} p={[0, shape.height + 0.008, 0]} m={M.white} /><mesh position={[0.012, shape.height + 0.025, 0]} rotation={[0, 0, -0.9]} material={M.white}><cylinderGeometry args={[0.0025, 0.0025, 0.045, 8]} /></mesh></>}
        </group>
        {id === 'china-dish' && null}
      </group>)}</Tilt>
  )
}
function ConicalMarks({ shape }: { shape: VesselShape }) {
  const ticks = [50, 100, 150, 200]
  const rOut = (y: number) => { const o = shape.outer; for (let i = 1; i < o.length; i++) if (y <= o[i][1]) { const t = (y - o[i - 1][1]) / (o[i][1] - o[i - 1][1]); return o[i - 1][0] + (o[i][0] - o[i - 1][0]) * t } return o[o.length - 1][0] }
  return (<group>{ticks.map(v => { const y = levelForVolume(shape, v); const r = rOut(y) + 0.0003; return (<mesh key={v} position={[0, y, 0]} rotation={[0, 0, 0]} raycast={hiddenRay}><cylinderGeometry args={[r, r, 0.0009, 24, 1, true, -0.35, 0.7]} /><meshBasicMaterial color="#0c1a2b" /></mesh>) })}
    <mesh position={[0, 0.042, 0.0]} raycast={hiddenRay}><cylinderGeometry args={[rOut(0.042) + 0.0002, rOut(0.042) + 0.0002, 0.026, 20, 1, true, 0.55, 0.9]} /><meshStandardMaterial color="#f4f4f1" roughness={0.5} side={THREE.DoubleSide} /></mesh></group>)
}

/** Burette on a stand, graduations drawn to scale (0 at top). */
const noTilt = { current: null } as React.MutableRefObject<THREE.Group | null>
export function BuretteItem({ item, quality }: ItemProps) {
  const shape = SHAPES['burette-50']; const geo = useMemo(() => glassGeometry(shape, 28), [shape]); const mat = glassMaterial(quality)
  const y0 = 0.595, yTop = 0.66
  const V0 = volumeUpTo(shape, y0) * 1e6
  const cock = useRef<THREE.Group>(null!)
  useFrame(() => { const d = rt.d(item.uid); if (cock.current) cock.current.rotation.z = -d.open * Math.PI / 2 })
  const base = 0.2
  return (
    <group>
      {/* stand */}
      <Cyl r={0.12} h={0.02} p={[-0.1, 0.01, 0.0]} m={M.iron} rt={0.115} seg={28} />
      <Box s={[0.26, 0.022, 0.15]} p={[-0.03, 0.011, 0]} m={M.iron} />
      <Cyl r={0.007} h={1.05} p={[-0.13, 0.525, 0]} m={M.steel} />
      <group position={[-0.13, 0.72, 0]}><Box s={[0.035, 0.03, 0.03]} p={[0, 0, 0]} m={M.iron} /><Cyl r={0.004} h={0.12} p={[0.065, 0, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} />
        <mesh position={[0.125, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.iron}><torusGeometry args={[0.0095, 0.0025, 8, 18, 4.6]} /></mesh></group>
      <group position={[-0.13, 0.44, 0]}><Box s={[0.035, 0.03, 0.03]} m={M.iron} /><Cyl r={0.004} h={0.12} p={[0.065, 0, 0]} m={M.steel} rot={[0, 0, Math.PI / 2]} />
        <mesh position={[0.125, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.iron}><torusGeometry args={[0.0095, 0.0025, 8, 18, 4.6]} /></mesh></group>
      <group position={[0, base, 0]}>
        <mesh geometry={geo} material={mat} renderOrder={1} />
        <Liquid uid={item.uid} yOff={0.2} shape={shape} quality={quality} tilt={noTilt} />
        <Sleeve shape={shape} spec={{ maxmL: 50, minor: 0.1, major: 1, label: 1, reverse: true, zeroY: y0 }} y0={0.07} y1={y0 + 0.004} r={0.00863} arc={1.25} ppm={3900} />
        <mesh position={[0, y0 + 0.0, 0]} raycast={hiddenRay}><cylinderGeometry args={[0.0088, 0.0088, 0.0006, 20, 1, true]} /><meshBasicMaterial color="#0c1a2b" /></mesh>
        {/* funnel-less open top rim */}
        {/* stopcock */}
        <group position={[0, 0.045, 0]}>
          <Cyl r={0.0075} h={0.03} m={M.steel} rot={[0, 0, Math.PI / 2]} p={[0, 0, 0]} />
          <group ref={cock}><Box s={[0.05, 0.007, 0.012]} p={[0.027, 0, 0]} m={M.black} ud={{ part: 'stopcock' }} /><Box s={[0.012, 0.014, 0.022]} p={[0.056, 0, 0]} m={M.black} ud={{ part: 'stopcock' }} /></group>
        </group>
        <Cyl r={0.0022} rt={0.0011} h={0.03} p={[0, 0.012, 0]} m={mat} />
      </group>
      <mesh visible={false}><boxGeometry args={[0.0001, 0.0001, 0.0001]} /></mesh>
      {V0 < 0 ? null : null}
      {wrapCap(shape) > yTop ? null : null}
    </group>
  )
}
export function PipetteItem({ item, quality }: ItemProps) {
  const shape = SHAPES['pipette-25']; const geo = useMemo(() => glassGeometry(shape, 20), [shape]); const mat = glassMaterial(quality)
  const markY = levelForVolume(shape, 25)
  const bulb = useRef<THREE.Mesh>(null!)
  useFrame(() => { const d = rt.d(item.uid); if (bulb.current) bulb.current.scale.setScalar(1 - (d.pipetteMode ? 0.18 : 0)) })
  return (
    <Tilt uid={item.uid}>{tilt => (
      <group>
        <mesh geometry={geo} material={mat} renderOrder={1} />
        <Liquid uid={item.uid} shape={shape} quality={quality} tilt={tilt} />
        <mesh position={[0, markY, 0]} raycast={hiddenRay}><cylinderGeometry args={[0.00335, 0.00335, 0.0008, 16, 1, true]} /><meshBasicMaterial color="#b3261e" /></mesh>
        <mesh ref={bulb} position={[0, 0.405, 0]} material={M.red}><sphereGeometry args={[0.019, 16, 12]} /></mesh>
        <Cyl r={0.006} h={0.015} p={[0, 0.372, 0]} m={M.red} />
      </group>)}</Tilt>
  )
}

export function Bunsen({ item, quality }: ItemProps) {
  const base = useMemo(() => mkLathe([[0, 0], [0.048, 0], [0.05, 0.004], [0.042, 0.012], [0.02, 0.025], [0.011, 0.04], [0.011, 0.05]], 28), [])
  const barrel = useMemo(() => mkLathe([[0.0075, 0.04], [0.0095, 0.05], [0.0095, 0.17], [0.0105, 0.175], [0.0105, 0.178]].map(([r, y]) => [r, y] as [number, number]), 22), [])
  const collar = useRef<THREE.Group>(null!), knob = useRef<THREE.Mesh>(null!)
  useFrame(() => { const d = rt.d(item.uid); if (collar.current) collar.current.rotation.y = d.air * 1.4; if (knob.current) knob.current.rotation.x = d.gas * 3.2 })
  return (
    <group>
      <mesh geometry={base} material={M.iron} /><mesh geometry={barrel} material={M.steel} userData={{ part: 'barrel' }}>{null}</mesh>
      <group ref={collar} position={[0, 0.06, 0]}>
        <Cyl r={0.0125} h={0.026} m={M.brass} seg={22} ud={{ part: 'collar' }} />
        <Box s={[0.003, 0.012, 0.004]} p={[0.0125, 0, 0]} m={M.black} ud={{ part: 'collar' }} />
      </group>
      {/* gas inlet + needle valve */}
      <Cyl r={0.005} h={0.04} p={[0.03, 0.022, 0]} m={M.brass} rot={[0, 0, Math.PI / 2]} />
      <mesh ref={knob} position={[0.054, 0.022, 0]} rotation={[0, 0, 0]} userData={{ part: 'knob' }}><cylinderGeometry args={[0.009, 0.009, 0.012, 16]} /><meshStandardMaterial color="#b3261e" roughness={0.4} /></mesh>
      <Cyl r={0.004} h={0.05} p={[0.0, 0.022, 0.05]} m={M.rubber} rot={[Math.PI / 2, 0, 0]} />
      <Flame uid={item.uid} quality={quality} />
    </group>
  )
}
export function TripodGauze() {
  const legs = [0, 2.094, 4.189]
  return (
    <group>
      {legs.map((a, i) => { const x = Math.cos(a) * 0.055, z = Math.sin(a) * 0.055; return (<group key={i}><mesh position={[x * 0.9, 0.105, z * 0.9]} rotation={[-Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17]} material={M.steel}><cylinderGeometry args={[0.0042, 0.0042, 0.21, 8]} /></mesh></group>) })}
      <mesh position={[0, 0.205, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.steel}><torusGeometry args={[0.062, 0.0045, 8, 3]} /></mesh>
      <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.06, 3]} /><meshStandardMaterial color="#8a8f94" roughness={0.9} side={THREE.DoubleSide} wireframe={false} /></mesh>
      <mesh position={[0, 0.2005, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.053, 24]} /><meshStandardMaterial color="#9a9fa4" roughness={0.9} metalness={0.4} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.0, 0.019, 24]} /><meshStandardMaterial color="#e7e7e0" roughness={0.8} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}
export function Rack({ quality }: { quality: Quality }) {
  void quality
  const holes = useMemo(() => { const o: [number, number][] = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) o.push([-0.0625 + c * 0.025, (r - 0.5) * 0.04]); return o }, [])
  return (
    <group>
      <Box s={[0.18, 0.005, 0.075]} p={[0, 0.0475, 0]} m={M.wood} /><Box s={[0.18, 0.005, 0.075]} p={[0, 0.0125, 0]} m={M.wood} />
      {[-0.0875, 0.0875].map(x => (<Box key={x} s={[0.005, 0.05, 0.075]} p={[x, 0.025, 0]} m={M.woodDark} />))}
      {holes.map(([x, z], i) => (<mesh key={i} position={[x, 0.0503, z]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.0092, 0.0125, 16]} /><meshStandardMaterial color="#5a3b1f" roughness={0.8} /></mesh>))}
    </group>
  )
}
export function Tile() { return (<mesh position={[0, 0.006, 0]} material={M.porcelain}><boxGeometry args={[0.15, 0.012, 0.15]} /></mesh>) }
export function Holder() { return (<group rotation={[0, 0, 0]}><Box s={[0.012, 0.012, 0.17]} p={[0, 0.008, 0]} m={M.steel} rot={[0, 0, 0]} /><mesh position={[0, 0.008, -0.095]} rotation={[Math.PI / 2, 0, 0]} material={M.steel}><torusGeometry args={[0.009, 0.0018, 8, 14, 5]} /></mesh><Cyl r={0.007} h={0.07} p={[0, 0.008, 0.045]} m={M.wood} rot={[Math.PI / 2, 0, 0]} /></group>) }
export function Funnel({ quality }: { quality: Quality }) {
  const geo = useMemo(() => glassGeometry({ ...SHAPES['beaker-100'], outer: [[0.0035, 0], [0.0035, 0.05], [0.004, 0.056], [0.032, 0.1], [0.034, 0.102]], inner: [[0.0025, 0], [0.0025, 0.05], [0.003, 0.056], [0.031, 0.1]] }, 24), [])
  return <mesh geometry={geo} material={glassMaterial(quality)} position={[0, 0.0, 0]} />
}
export function Wash() { return null }
void BENCH_Y; void BURNER_TOP; void innerRadius; void (null as unknown as Dyn)
