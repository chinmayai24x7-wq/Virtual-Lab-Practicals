import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { makeRng } from '../../core/rng'
import { LITE } from '../look'

export const BENCH_Y = 0.93
export const LOOK_Y = 1.1

/** Frames `halfWidth` metres of bench in the space left between the two drawers. tilt = camera pitch in radians. */
export function CameraRig({ halfWidth = 0.86, tilt = 0.41, lookY = LOOK_Y }: { halfWidth?: number; tilt?: number; lookY?: number }) {
  const { camera, size } = useThree()
  useFrame(() => {
    const usable = size.width > 760 && size.width > size.height ? size.width - 460 : size.width
    const dist = THREE.MathUtils.clamp(halfWidth / (0.384 * (usable / size.height)), 1.15, 4.2)
    const y = lookY + dist * Math.sin(tilt), z = dist * Math.cos(tilt)
    if (camera.position.y === y && camera.position.z === z) return
    camera.position.set(0, y, z); camera.lookAt(0, lookY, 0)
  })
  return null
}

/** Soft studio reflections for glass and metal, generated on the device so the app still works offline. */
function Reflections() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl); const env = new RoomEnvironment()
    const target = pmrem.fromScene(env, 0.04)
    scene.environment = target.texture; scene.environmentIntensity = 0.38
    return () => { scene.environment = null; target.dispose(); env.dispose(); pmrem.dispose() }
  }, [gl, scene])
  return null
}

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat: [number, number]) {
  const el = document.createElement('canvas'); el.width = w; el.height = h
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat)
  return t
}
const wood = () => paint(1024, 512, c => {
  const r = makeRng(11)
  c.fillStyle = '#A97C4C'; c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 260; i++) {
    const y = r.range(0, 512)
    c.strokeStyle = r.next() > 0.5 ? `rgba(80,48,20,${r.range(0.05, 0.2)})` : `rgba(255,222,176,${r.range(0.04, 0.13)})`
    c.lineWidth = r.range(0.6, 3.4); c.beginPath(); c.moveTo(0, y)
    c.bezierCurveTo(340, y + r.range(-7, 7), 690, y + r.range(-7, 7), 1024, y); c.stroke()
  }
}, [2, 1])
const tiles = () => paint(256, 256, c => {
  c.fillStyle = '#C5D0CA'; c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#DAE3DD'; c.fillRect(3, 3, 250, 250)
}, [30, 8])

export function Room() {
  const woodMap = useMemo(wood, []); const tileMap = useMemo(tiles, [])
  return (
    <group>
      <color attach="background" args={['#DDE4DF']} />
      <Reflections />
      <hemisphereLight args={['#ffffff', '#a8957a', 0.55]} />
      <directionalLight position={[1.8, 3.4, 2.2]} intensity={1.5} color="#fff6e8" />
      <directionalLight position={[-2.2, 2, 0.6]} intensity={0.35} color="#dce8ff" />
      {/* floor, plaster wall and tiled splashback */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]}><planeGeometry args={[9, 7]} /><meshStandardMaterial color="#B9C0B9" roughness={0.95} /></mesh>
      <mesh position={[0, 1.7, -0.62]}><planeGeometry args={[9, 3.4]} /><meshStandardMaterial color="#E4EAE3" roughness={1} /></mesh>
      <mesh position={[0, 1.17, -0.612]}><planeGeometry args={[9, 0.48]} /><meshStandardMaterial map={tileMap} roughness={0.3} /></mesh>
      {/* window */}
      <mesh position={[1.25, 1.75, -0.605]}><planeGeometry args={[0.76, 0.58]} /><meshStandardMaterial color="#8E6B43" roughness={0.6} /></mesh>
      <mesh position={[1.25, 1.75, -0.6]}><planeGeometry args={[0.72, 0.54]} /><meshBasicMaterial color="#EAF5FF" toneMapped={false} /></mesh>
      <mesh position={[1.25, 1.75, -0.595]}><boxGeometry args={[0.018, 0.54, 0.01]} /><meshStandardMaterial color="#8E6B43" /></mesh>
      {/* shelf with bottles */}
      <mesh position={[-1.15, 1.66, -0.52]}><boxGeometry args={[0.9, 0.028, 0.18]} /><meshStandardMaterial color="#8E6B43" roughness={0.6} /></mesh>
      {[-1.46, -1.31, -1.16, -1.01, -0.86].map((x, i) => { const h = 0.12 + (i % 2) * 0.04, col = ['#6FAE99', '#C29244', '#8AA4CF', '#BF7C7C', '#9BB96B'][i]; return (
        <group key={x} position={[x, 1.675, -0.52]}>
          <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.038, 0.038, h, 28]} /><meshPhysicalMaterial color={col} roughness={0.12} clearcoat={1} /></mesh>
          <mesh position={[0, h + 0.018, 0]}><cylinderGeometry args={[0.016, 0.018, 0.036, 20]} /><meshStandardMaterial color="#2a2f3a" roughness={0.5} /></mesh>
        </group>) })}
      {/* bench */}
      <mesh position={[0, BENCH_Y - 0.03, 0.05]}><boxGeometry args={[3.6, 0.06, 1.15]} /><meshStandardMaterial map={woodMap} roughness={0.5} /></mesh>
      <mesh position={[0, 0.43, 0.03]}><boxGeometry args={[3.5, 0.88, 1.03]} /><meshStandardMaterial color="#73553A" roughness={0.85} /></mesh>
      <ContactShadows position={[0, BENCH_Y + 0.001, 0.02]} scale={[2.6, 1.1]} resolution={LITE ? 256 : 1024} blur={1.8} far={0.35} opacity={0.5} color="#3a2410" />
    </group>
  )
}
