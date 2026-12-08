import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt, flameHeight, BURNER_TOP } from '../../bench/runtime'
import type { Quality } from '../../bench/quality'

const vert = /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime; uniform float uMode;
void main(){ vUv=uv; vec3 p=position; float h=uv.y; float fl=sin(uTime*21.0+h*9.0)*0.0005+sin(uTime*13.0+h*5.0)*0.0004; p.x+=fl*h*(0.4+uMode*2.2); p.z+=cos(uTime*17.0+h*7.0)*0.0004*h*(0.4+uMode*2.2);
  vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`
const frag = /* glsl */ `precision highp float; varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uMode; uniform vec3 uTint; uniform float uAmt; uniform float uAlpha; uniform float uInner; uniform float uTime;
void main(){ float h=vUv.y; float rim=pow(abs(dot(normalize(vN),normalize(vV))),0.7);
  vec3 blue=mix(vec3(0.10,0.22,1.0), vec3(0.45,0.75,1.0), smoothstep(0.0,0.5,h)); vec3 yel=mix(vec3(1.0,0.78,0.25), vec3(1.0,0.42,0.08), h);
  vec3 c=mix(blue,yel,uMode); if(uInner>0.5){ c=mix(vec3(0.25,0.9,0.85), vec3(0.6,1.0,0.95), h); }
  c=mix(c, uTint*1.3, uAmt*smoothstep(0.15,0.55,h)*(1.0-uInner));
  float a=pow(1.0-h,uMode>0.5?0.7:1.1)*rim*uAlpha*(0.8+0.2*sin(uTime*30.0+h*12.0)); a*=smoothstep(0.0,0.05,h); a=clamp(a*0.9,0.0,0.85); if(uInner>0.5) a*=0.9;
  gl_FragColor=vec4(c,a); }`
const flameGeo = (() => { const pts: THREE.Vector2[] = []; const N = 14; for (let i = 0; i <= N; i++) { const t = i / N; const r = Math.sin(Math.pow(t, 0.55) * Math.PI) * (1 - t * 0.35) * 0.5 + (i === N ? 0 : 0.0); pts.push(new THREE.Vector2(Math.max(0, r), t)) } pts[N].x = 0; return new THREE.LatheGeometry(pts, 20) })()
const cols = { blue: new THREE.Color(0.2, 0.4, 1), out: new THREE.Color() }

export function Flame({ uid, quality }: { uid: string; quality: Quality }) {
  const g = useRef<THREE.Group>(null!), outer = useRef<THREE.Mesh>(null!), inner = useRef<THREE.Mesh>(null!), glow = useRef<THREE.Mesh>(null!), light = useRef<THREE.PointLight>(null!)
  const mk = (inn: number) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { uTime: { value: 0 }, uMode: { value: 0 }, uTint: { value: new THREE.Color('#fff') }, uAmt: { value: 0 }, uAlpha: { value: 1 }, uInner: { value: inn } } })
  const mats = useMemo(() => [mk(0), mk(1)], [])
  const mode = useRef(0)
  useFrame((_, dt) => {
    const d = rt.d(uid); const on = d.lit; g.current.visible = on; if (light.current) light.current.intensity = on ? 0.4 + d.gas * 0.8 : 0
    if (!on) return
    const target = d.air > 0.45 ? 0 : 1; mode.current += (target - mode.current) * Math.min(1, dt * 6)
    const h = flameHeight(d) * (0.97 + Math.random() * 0.06)
    const w = 0.0125 + 0.004 * mode.current + 0.004 * d.gas
    outer.current.scale.set(w * 2, h, w * 2); inner.current.scale.set(w * 1.1, h * 0.38, w * 1.1); inner.current.visible = mode.current < 0.5
    const tint = d.tint && d.tint.until > rt.t ? d.tint : null; const k = tint ? Math.min(1, (d.tint!.until - rt.t) / 1.5) * Math.min(1, tint.c.a * 1.2 + 0.2) : 0
    for (const m of mats) { m.uniforms.uTime.value = rt.t; m.uniforms.uMode.value = mode.current; m.uniforms.uAmt.value = k; if (tint) m.uniforms.uTint.value.setRGB(tint.c.r, tint.c.g, tint.c.b, THREE.SRGBColorSpace); m.uniforms.uAlpha.value = 0.55 + 0.45 * d.gas }
    glow.current.visible = quality !== 'low'; glow.current.scale.setScalar(0.06 + h * 0.8); (glow.current.material as THREE.MeshBasicMaterial).opacity = (0.1 + 0.1 * mode.current + 0.2 * k) * (quality === 'high' ? 1.4 : 1)
    if (light.current && tint) light.current.color.setRGB(tint.c.r, tint.c.g, tint.c.b, THREE.SRGBColorSpace); else if (light.current) light.current.color.set(mode.current > 0.5 ? '#ffb15a' : '#7aa8ff')
  })
  return (
    <group ref={g} position={[0, BURNER_TOP, 0]} visible={false}>
      <mesh ref={outer} geometry={flameGeo} material={mats[0]} raycast={() => null} renderOrder={6} />
      <mesh ref={inner} geometry={flameGeo} material={mats[1]} raycast={() => null} renderOrder={7} />
      <mesh ref={glow} position={[0, 0.04, 0]} raycast={() => null} renderOrder={5}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#8fb2ff" transparent opacity={0.15} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      {quality !== 'low' && <pointLight ref={light} position={[0, 0.06, 0]} distance={0.7} decay={2} intensity={0} color="#ffb15a" />}
    </group>
  )
}
export { cols }
