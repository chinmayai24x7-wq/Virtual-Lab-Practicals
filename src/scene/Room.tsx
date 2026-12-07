import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export const BENCH_Y = 0.93
export function CameraRig() {
  const { camera, size } = useThree()
  useFrame(() => {
    const aspect = size.width / size.height
    const z = aspect >= 1.3 ? 1.75 : 1.75 + (1.3 / aspect - 1) * 1.5
    const y = 1.85 + (aspect < 1 ? 0.25 : 0)
    camera.position.set(0, y, z); camera.lookAt(0, 0.98, 0.0); ;(camera as THREE.PerspectiveCamera).fov = 42; camera.updateProjectionMatrix()
  })
  return null
}
export function Room() {
  return (
    <group>
      <color attach="background" args={['#E3E8E2']} />
      <hemisphereLight args={['#ffffff', '#b9a78a', 0.85]} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.15} />
      <pointLight position={[-2, 2.4, 1]} intensity={0.35} color="#fff4e0" />
      {/* floor and back wall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]}><planeGeometry args={[9, 7]} /><meshStandardMaterial color="#C9CFC8" roughness={0.95} /></mesh>
      <mesh position={[0, 1.7, -0.62]}><planeGeometry args={[9, 3.4]} /><meshStandardMaterial color="#E3E8E2" roughness={1} /></mesh>
      <mesh position={[0, 1.35, -0.615]}><planeGeometry args={[9, 1.1]} /><meshStandardMaterial color="#D3DCD5" roughness={1} /></mesh>
      {/* window */}
      <mesh position={[1.7, 1.95, -0.6]}><planeGeometry args={[1.1, 0.9]} /><meshBasicMaterial color="#F7FBFF" /></mesh>
      <mesh position={[1.7, 1.95, -0.598]}><boxGeometry args={[0.02, 0.9, 0.01]} /><meshBasicMaterial color="#C9D3DC" /></mesh>
      {/* shelf with bottles */}
      <mesh position={[-1.55, 1.75, -0.5]}><boxGeometry args={[1.3, 0.04, 0.22]} /><meshStandardMaterial color="#B8905F" /></mesh>
      {[-2.0, -1.8, -1.6, -1.4, -1.2].map((x, i) => (
        <mesh key={i} position={[x, 1.86, -0.5]}><cylinderGeometry args={[0.035, 0.035, 0.16 + (i % 2) * 0.04, 12]} /><meshStandardMaterial color={['#7FB6A4', '#C9A25B', '#9BB2D6', '#C98E8E', '#A9C47F'][i]} transparent opacity={0.75} /></mesh>
      ))}
      {/* bench */}
      <mesh position={[0, BENCH_Y - 0.03, 0.05]}><boxGeometry args={[3.6, 0.06, 1.15]} /><meshStandardMaterial color="#B8905F" roughness={0.7} /></mesh>
      <mesh position={[0, 0.45, 0.05]}><boxGeometry args={[3.5, 0.9, 1.05]} /><meshStandardMaterial color="#8E6B43" roughness={0.9} /></mesh>
      <mesh position={[0, BENCH_Y - 0.004, 0.05]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3.58, 1.13]} /><meshStandardMaterial color="#B8905F" roughness={0.65} /></mesh>
    </group>
  )
}
