import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { smoothDamp, solveArm, type V3 } from '../handsRig'
import { useHands, type Side } from '../handsStore'
import { LOOK_Y } from './Room'

const UP = new THREE.Vector3(0, 1, 0)
const LOOK = new THREE.Vector3(0, LOOK_Y, 0)
const REDUCED = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const SLEEVE = '#F4F6F8', GLOVE = '#3F8FD2', GLOVE_DARK = '#2F78B8'
const FINGERS = [-0.0315, -0.0105, 0.0105, 0.0315]

function place(mesh: THREE.Object3D, a: V3, b: V3, radius: number) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const d = B.clone().sub(A); const l = d.length() || 1e-4
  mesh.position.copy(A.clone().add(B).multiplyScalar(0.5)); mesh.quaternion.setFromUnitVectors(UP, d.normalize()); mesh.scale.set(radius, l, radius)
}
function ndcToWorld(cam: THREE.Camera, x: number, y: number, dist: number): V3 {
  const p = new THREE.Vector3(x, y, 0.5).unproject(cam); const o = cam.position.clone(); const dir = p.sub(o).normalize(); const w = o.add(dir.multiplyScalar(dist)); return [w.x, w.y, w.z]
}

function Arm({ side }: { side: Side }) {
  const cam = useThree(s => s.camera)
  const upper = useRef<THREE.Mesh>(null!), fore = useRef<THREE.Mesh>(null!), cuff = useRef<THREE.Mesh>(null!), hand = useRef<THREE.Group>(null!), fingers = useRef<THREE.Group>(null!), joint = useRef<THREE.Mesh>(null!)
  const cur = useRef<V3 | null>(null); const vel = useRef<V3>([0, 0, 0]); const grip = useRef(0)
  const sign = side === 'left' ? -1 : 1
  const mats = useMemo(() => ({ sleeve: new THREE.MeshStandardMaterial({ color: SLEEVE, roughness: 0.9 }), glove: new THREE.MeshStandardMaterial({ color: GLOVE, roughness: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: GLOVE_DARK, roughness: 0.4 }) }), [])
  useFrame((_, dt) => {
    const st = useHands.getState()[side]
    // shoulders and resting hands are tied to the screen, so they sit just inside the drawers at any window size
    const reachDist = cam.position.distanceTo(LOOK)
    const shoulder = ndcToWorld(cam, sign * 1.15, -1.7, reachDist * 0.8)
    const rest = ndcToWorld(cam, sign * 0.57, -0.7, reachDist * 0.82)
    const goal = st.target ?? rest
    if (!cur.current) cur.current = [...rest] as V3
    const c = cur.current, step = Math.min(dt, 0.05)
    for (let i = 0; i < 3; i++) {
      if (REDUCED) c[i] = goal[i]
      else [c[i], vel.current[i]] = smoothDamp(c[i], goal[i], vel.current[i], st.target ? 0.15 : 0.22, step)
    }
    const { elbow, wrist } = solveArm(shoulder, c, 1.05, 1.0, [sign * 0.3, -1, 0.35])
    place(upper.current, shoulder, elbow, 0.046); place(fore.current, elbow, wrist, 0.038); joint.current.position.set(...elbow)
    const fd = new THREE.Vector3(...wrist).sub(new THREE.Vector3(...elbow)).normalize()
    place(cuff.current, [wrist[0] - fd.x * 0.1, wrist[1] - fd.y * 0.1, wrist[2] - fd.z * 0.1], wrist, 0.034)
    hand.current.position.set(...wrist); hand.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), fd)
    grip.current += ((st.grip ? 1 : 0) - grip.current) * (1 - Math.exp(-dt * 12))
    fingers.current.children.forEach(f => { f.rotation.x = -0.15 - grip.current * 0.8; f.children[1].rotation.x = -0.2 - grip.current * 0.9 })
  })
  return (
    <group>
      <mesh ref={upper} material={mats.sleeve}><cylinderGeometry args={[1, 1.05, 1, 28]} /></mesh>
      <mesh ref={joint} material={mats.sleeve} scale={0.046}><sphereGeometry args={[1, 24, 16]} /></mesh>
      <mesh ref={fore} material={mats.sleeve}><cylinderGeometry args={[0.82, 1.15, 1, 28]} /></mesh>
      <mesh ref={cuff} material={mats.dark}><cylinderGeometry args={[0.95, 1, 1, 28]} /></mesh>
      <group ref={hand}>
        <RoundedBox args={[0.084, 0.034, 0.086]} radius={0.016} smoothness={5} position={[0, 0, -0.04]} material={mats.glove} />
        <group ref={fingers} position={[0, 0, -0.078]}>
          {FINGERS.map((x, i) => { const l = i === 1 || i === 2 ? 0.03 : 0.024; return (
            <group key={x} position={[x, 0, 0]}>
              <mesh position={[0, 0, -l / 2]} rotation={[Math.PI / 2, 0, 0]} material={mats.glove}><capsuleGeometry args={[0.0108, l, 6, 14]} /></mesh>
              <group position={[0, 0, -l - 0.004]}><mesh position={[0, 0, -l * 0.4]} rotation={[Math.PI / 2, 0, 0]} material={mats.glove}><capsuleGeometry args={[0.0098, l * 0.8, 6, 14]} /></mesh></group>
            </group>) })}
        </group>
        <mesh position={[sign * -0.05, -0.004, -0.05]} rotation={[Math.PI / 2, 0, sign * -0.55]} material={mats.glove}><capsuleGeometry args={[0.0125, 0.042, 6, 14]} /></mesh>
      </group>
    </group>
  )
}
export function Hands() { return (<><Arm side="left" /><Arm side="right" /></>) }
