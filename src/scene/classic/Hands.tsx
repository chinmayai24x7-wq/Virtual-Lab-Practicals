import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { easeInOut, solveArm, type V3 } from '../handsRig'
import { useHands, type Side } from '../handsStore'

const UP = new THREE.Vector3(0, 1, 0)
const REDUCED = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const SLEEVE = '#F4F6F8', GLOVE = '#3F8FD2', GLOVE_DARK = '#2F78B8'

function place(mesh: THREE.Object3D, a: V3, b: V3, radius: number) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const d = B.clone().sub(A); const l = d.length() || 1e-4
  mesh.position.copy(A.clone().add(B).multiplyScalar(0.5)); mesh.quaternion.setFromUnitVectors(UP, d.normalize()); mesh.scale.set(radius, l, radius)
}
function ndcToWorld(cam: THREE.Camera, x: number, y: number, dist: number): V3 {
  const p = new THREE.Vector3(x, y, 0.5).unproject(cam); const o = cam.position.clone(); const dir = p.sub(o).normalize(); const w = o.add(dir.multiplyScalar(dist)); return [w.x, w.y, w.z]
}

function Arm({ side }: { side: Side }) {
  const cam = useThree(s => s.camera)
  const upper = useRef<THREE.Mesh>(null!), fore = useRef<THREE.Mesh>(null!), cuff = useRef<THREE.Mesh>(null!), hand = useRef<THREE.Group>(null!), fingers = useRef<THREE.Group>(null!)
  const cur = useRef<V3 | null>(null); const grip = useRef(0)
  const sign = side === 'left' ? -1 : 1
  const mats = useMemo(() => ({ sleeve: new THREE.MeshStandardMaterial({ color: SLEEVE, roughness: 0.9 }), glove: new THREE.MeshStandardMaterial({ color: GLOVE, roughness: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: GLOVE_DARK, roughness: 0.4 }) }), [])
  useFrame((_, dt) => {
    const st = useHands.getState()[side]
    const shoulder = ndcToWorld(cam, sign * 1.3, -1.25, 1.5)
    const rest: V3 = [sign * 0.5, 1.0, 0.6]
    const goal = st.target ?? rest
    if (!cur.current) cur.current = [...rest] as V3
    const k = REDUCED ? 1 : 1 - Math.exp(-dt * (st.target ? 7 : 4)); const c = cur.current
    for (let i = 0; i < 3; i++) c[i] += (goal[i] - c[i]) * easeInOut(k)
    const { elbow, wrist } = solveArm(shoulder, c, 1.05, 1.0, [sign * 0.3, -1, 0.35])
    place(upper.current, shoulder, elbow, 0.062); place(fore.current, elbow, wrist, 0.052)
    const fd = new THREE.Vector3(...wrist).sub(new THREE.Vector3(...elbow)).normalize()
    place(cuff.current, [wrist[0] - fd.x * 0.1, wrist[1] - fd.y * 0.1, wrist[2] - fd.z * 0.1], wrist, 0.056)
    hand.current.position.set(...wrist); hand.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), fd)
    grip.current += ((st.grip ? 1 : 0) - grip.current) * Math.min(1, dt * 10)
    fingers.current.children.forEach(f => { f.rotation.x = -grip.current * 1.1 })
  })
  return (
    <group>
      <mesh ref={upper} material={mats.sleeve}><cylinderGeometry args={[1, 0.9, 1, 14]} /></mesh>
      <mesh ref={fore} material={mats.sleeve}><cylinderGeometry args={[1, 0.85, 1, 14]} /></mesh>
      <mesh ref={cuff} material={mats.dark}><cylinderGeometry args={[1, 1, 1, 14]} /></mesh>
      <group ref={hand}>
        <mesh position={[0, 0, -0.05]} material={mats.glove}><boxGeometry args={[0.1, 0.034, 0.1]} /></mesh>
        <group ref={fingers} position={[0, 0, -0.1]}>
          {[-0.036, -0.012, 0.012, 0.036].map((x, i) => (
            <group key={i} position={[x, 0, 0]}><mesh position={[0, 0, -0.04]} material={mats.glove}><boxGeometry args={[0.022, 0.024, 0.085 - Math.abs(i - 1.5) * 0.008]} /></mesh></group>
          ))}
        </group>
        <mesh position={[sign * -0.062, -0.002, -0.055]} rotation={[0, sign * 0.5, 0]} material={mats.glove}><boxGeometry args={[0.03, 0.026, 0.075]} /></mesh>
      </group>
    </group>
  )
}
export function Hands() { return (<><Arm side="left" /><Arm side="right" /></>) }
