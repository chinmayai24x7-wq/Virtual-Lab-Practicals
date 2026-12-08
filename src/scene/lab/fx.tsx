import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

const vert = /* glsl */ `attribute float aAlpha; attribute float aSize; varying float vA; uniform float uPx;
void main(){ vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=max(1.0,aSize*uPx/-mv.z); gl_Position=projectionMatrix*mv; }`
const frag = /* glsl */ `precision mediump float; varying float vA; uniform vec3 uColor; uniform float uSoft;
void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p)*2.0; float a=smoothstep(1.0,uSoft,d)*vA; if(a<0.01) discard; gl_FragColor=vec4(uColor,a); }`
export interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number }
export interface EmitterProps {
  max: number; color: () => THREE.ColorRepresentation; soft?: number; additive?: boolean
  rate: () => number                                   // particles / second (0 = off)
  spawn: (p: P) => void; update: (p: P, dt: number) => void; alpha: (p: P) => number
}
/** Tiny GPU-point particle system (bubbles, steam, fumes, suspended solid). Lives in its parent's space. */
export function Emitter({ max, color, soft = 0.2, additive, rate, spawn, update, alpha }: EmitterProps) {
  const { size, camera } = useThree()
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3)); g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(max), 1)); g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(max), 1)); return g }, [max])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uPx: { value: 500 }, uColor: { value: new THREE.Color('#fff') }, uSoft: { value: soft } } }), [additive, soft])
  const ps = useRef<P[]>([]); const carry = useRef(0)
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05); const arr = ps.current; const r = rate()
    carry.current += r * dt
    while (carry.current >= 1 && arr.length < max) { carry.current -= 1; const p: P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1 }; spawn(p); arr.push(p) }
    if (carry.current > 3) carry.current = 0
    const pos = geo.getAttribute('position') as THREE.BufferAttribute, al = geo.getAttribute('aAlpha') as THREE.BufferAttribute, sz = geo.getAttribute('aSize') as THREE.BufferAttribute
    let n = 0
    for (let i = arr.length - 1; i >= 0; i--) { const p = arr[i]; p.age += dt; if (p.age >= p.life) { arr.splice(i, 1); continue } update(p, dt) }
    for (const p of arr) { pos.setXYZ(n, p.x, p.y, p.z); al.setX(n, alpha(p)); sz.setX(n, p.size); n++ }
    geo.setDrawRange(0, n); pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true
    mat.uniforms.uColor.value.set(color()); mat.uniforms.uPx.value = size.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
  })
  return <points geometry={geo} material={mat} frustumCulled={false} raycast={() => null} renderOrder={4} />
}
