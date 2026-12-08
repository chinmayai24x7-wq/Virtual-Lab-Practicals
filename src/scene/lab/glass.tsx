import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt, BENCH_Y } from '../../bench/runtime'
import { SHAPES, tiltedLevel, innerRadius, levelForVolume, type VesselShape, type P2 } from '../../bench/vessels'
import type { Quality } from '../../bench/quality'
import { Emitter } from './fx'

const SEG = { low: 20, medium: 32, high: 48 } as const
const glassMats: Partial<Record<Quality, THREE.Material>> = {}
export function glassMaterial(q: Quality): THREE.Material {
  let m = glassMats[q]; if (m) return m
  if (q === 'high') m = new THREE.MeshPhysicalMaterial({ color: '#f2fbff', transmission: 1, thickness: 0.002, ior: 1.5, roughness: 0.03, metalness: 0, transparent: true, opacity: 1, envMapIntensity: 1.6, side: THREE.DoubleSide, attenuationColor: new THREE.Color('#d7efe6'), attenuationDistance: 0.4, specularIntensity: 1 })
  else if (q === 'medium') m = new THREE.MeshPhysicalMaterial({ color: '#eaf6fa', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: false })
  else m = new THREE.MeshStandardMaterial({ color: '#e9f5f8', transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false })
  glassMats[q] = m; return m
}
export const lathe = (pts: P2[], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), seg)
/** One closed glass wall: outer profile up, over the rim, inner profile back down. */
export function glassGeometry(shape: VesselShape, seg: number) {
  const o = shape.outer, i = shape.inner; const pts: P2[] = [...o, [i[i.length - 1][0], o[o.length - 1][1]], ...[...i].reverse()]
  return lathe(pts, seg)
}
const gradientColor = (geo: THREE.BufferGeometry, ymin: number, ymax: number) => {
  const p = geo.getAttribute('position'); const c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const t = ymax > ymin ? (p.getY(i) - ymin) / (ymax - ymin) : 1; const k = 0.78 + 0.22 * Math.min(1, Math.max(0, t)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
}
const unitCap = (() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(u, u * u)) } return new THREE.LatheGeometry(pts, 28) })()
const col = new THREE.Color()
const tmpQ = new THREE.Quaternion()
export const hiddenRay = () => null

export interface LiquidProps { yOff?: number; uid: string; shape: VesselShape; quality: Quality; solid?: boolean; tilt: React.MutableRefObject<THREE.Group | null> }
/** Liquid body (clipped by a world-space plane so the surface stays level when tilted), meniscus cap,
 *  settled precipitate, suspended solid, bubbles, steam, fumes. Everything comes from observe(). */
export function Liquid({ uid, shape, quality, solid, tilt, yOff = 0 }: LiquidProps) {
  const seg = SEG[quality]
  const body = useMemo(() => { const g = lathe([[0, shape.inner[0][1]], ...shape.inner.slice(0, -1).map(([r, y]) => [r * 0.994, y] as P2), [shape.inner[shape.inner.length - 1][0] * 0.994, shape.inner[shape.inner.length - 1][1]]], seg); gradientColor(g, shape.inner[0][1], shape.height); return g }, [shape, seg])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), [])
  const pplane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), [])
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: !solid, opacity: 0.6, roughness: solid ? 0.95 : 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: !!solid, clippingPlanes: [plane], envMapIntensity: 1.3 }), [plane, solid])
  const pMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, clippingPlanes: [pplane] }), [pplane])
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ transparent: !solid, opacity: 0.8, roughness: solid ? 0.95 : 0.05, side: THREE.DoubleSide, envMapIntensity: 1.8 }), [solid])
  const pcapMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), [])
  const bodyRef = useRef<THREE.Mesh>(null!), pRef = useRef<THREE.Mesh>(null!), capRef = useRef<THREE.Mesh>(null!), pcapRef = useRef<THREE.Mesh>(null!), ringRef = useRef<THREE.Mesh>(null!)
  const st = useRef({ vol: -1, tilt: -1, pv: -1, c: 0, pc: 0 })
  const lipTop = shape.inner[shape.inner.length - 1][1]
  const narrow = shape.mouthR < 0.02
  useEffect(() => () => { body.dispose(); bodyMat.dispose(); pMat.dispose(); capMat.dispose(); pcapMat.dispose() }, [body, bodyMat, pMat, capMat, pcapMat])
  const tc = useRef(new THREE.Vector3())
  useFrame(() => {
    const d = rt.d(uid); const o = d.obs; const xf = rt.xf.get(uid); if (!xf) return
    const vol = d.vol, tl = d.tilt
    const ppt = o?.precipitate && !solid ? o.precipitate : undefined; const pvol = ppt ? Math.min(vol * 0.35, (ppt.amount / 200) * (0.15 + 0.85 * d.settle)) : 0
    const s = st.current
    if (Math.abs(vol - s.vol) > 0.01 || Math.abs(tl - s.tilt) > 0.002 || Math.abs(pvol - s.pv) > 0.005) {
      s.vol = vol; s.tilt = tl; s.pv = pvol
      s.c = vol > 0.005 ? tiltedLevel(shape, vol, tl) : -1; s.pc = pvol > 0.005 ? tiltedLevel(shape, pvol, tl) : -1
    }
    const has = vol > 0.005
    bodyRef.current.visible = has; capRef.current.visible = has
    pRef.current.visible = pcapRef.current.visible = pvol > 0.005
    if (!has) { ringRef.current.visible = false; return }
    plane.constant = xf.pos[1] + yOff + s.c; pplane.constant = xf.pos[1] + yOff + s.pc
    // colour from observe(); solid powders are opaque
    const sol = o?.solution; const base = sol?.color ?? { r: 0.9, g: 0.95, b: 0.97, a: 0.2 }
    if (solid) { const pc = o?.precipitate?.color; col.setRGB(pc ? pc.r : 0.93, pc ? pc.g : 0.92, pc ? pc.b : 0.9, THREE.SRGBColorSpace) }
    else col.setRGB(base.r, base.g, base.b, THREE.SRGBColorSpace)
    const turb = (1 - (sol?.clarity ?? 1)) * (ppt ? 1 - 0.8 * d.settle : 1)
    bodyMat.color.copy(col); capMat.color.copy(col)
    const op = solid ? 1 : Math.min(0.97, 0.16 + base.a * 0.85 + turb * 0.55); bodyMat.opacity = op; capMat.opacity = Math.min(1, op + 0.12)
    if (turb > 0.05 && !solid) { bodyMat.roughness = 0.08 + turb * 0.7 }
    // surface cap (kept horizontal in world space)
    const t = tilt.current; const cosT = Math.cos(tl); const s0 = Math.min(lipTop, Math.max(shape.inner[0][1], s.c / Math.max(0.2, cosT)))
    const R = innerRadius(shape, s0) * 0.985; const men = narrow ? Math.min(0.0022, 0.0006 + 0.28 * R * (R < 0.012 ? 1 : 0.3)) : 0.0004
    capRef.current.position.set(0, s0, 0); capRef.current.scale.set(R, men, R)
    if (t) { tmpQ.copy(t.quaternion).invert(); capRef.current.quaternion.copy(tmpQ); capRef.current.position.set(0, s0, 0) } else capRef.current.quaternion.identity()
    // keep the pivot of the cap on the vessel axis; with tilt the plane point moves to height c
    if (pvol > 0.005 && ppt) {
      col.setRGB(ppt.color.r, ppt.color.g, ppt.color.b, THREE.SRGBColorSpace); pMat.color.copy(col); pcapMat.color.copy(col)
      const ps0 = Math.min(lipTop, Math.max(shape.inner[0][1], s.pc / Math.max(0.2, cosT))); const pR = innerRadius(shape, ps0) * 0.985
      pcapRef.current.position.set(0, ps0, 0); pcapRef.current.scale.set(pR, 0.0006 * (ppt.texture === 'crystalline' ? 2 : 1), pR); if (t) pcapRef.current.quaternion.copy(tmpQ.copy(t.quaternion).invert())
    }
    // brown-ring / interface ring
    const ring = o?.surfaceRing; ringRef.current.visible = !!ring && has
    if (ring) { col.setRGB(ring.color.r, ring.color.g, ring.color.b, THREE.SRGBColorSpace); (ringRef.current.material as THREE.MeshBasicMaterial).color.copy(col); const ry = Math.max(shape.inner[0][1], levelForVolume(shape, vol * 0.62)); ringRef.current.position.set(0, ry, 0); ringRef.current.scale.set(innerRadius(shape, ry) * 0.99, 0.004, innerRadius(shape, ry) * 0.99) }
  })
  void tc; void BENCH_Y
  const ringGeo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), [])
  const myR = (p: { x: number; y: number; z: number }, frac = 1) => { const lvl = Math.max(0.004, st.current.c); const y = shape.inner[0][1] + Math.random() * Math.max(0.002, lvl * frac - shape.inner[0][1]); const r = innerRadius(shape, y) * 0.85 * Math.sqrt(Math.random()); const a = Math.random() * 6.283; p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.y = y }
  return (
    <group>
      <mesh ref={bodyRef} geometry={body} material={bodyMat} raycast={hiddenRay} renderOrder={2} visible={false} />
      <mesh ref={capRef} geometry={unitCap} material={capMat} raycast={hiddenRay} renderOrder={3} visible={false} />
      <mesh ref={pRef} geometry={body} material={pMat} raycast={hiddenRay} renderOrder={2} visible={false} />
      <mesh ref={pcapRef} geometry={unitCap} material={pcapMat} raycast={hiddenRay} renderOrder={3} visible={false} />
      <mesh ref={ringRef} geometry={ringGeo} raycast={hiddenRay} renderOrder={3} visible={false}><meshBasicMaterial transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {!solid && <>
        {/* suspended precipitate: cloud that swirls with the vessel and settles over time */}
        <Emitter max={quality === 'low' ? 60 : 220} soft={0.5} color={() => { const p = rt.d(uid).obs?.precipitate; return p ? new THREE.Color().setRGB(p.color.r, p.color.g, p.color.b, THREE.SRGBColorSpace) : '#fff' }}
          rate={() => { const d = rt.d(uid); const p = d.obs?.precipitate; const k = Math.min(1, (p?.amount ?? 0) / 60); return p ? (d.swirl > 0.15 ? 70 * k * d.swirl : 14 * k * (1 - d.settle)) : 0 }}
          spawn={p => { myR(p); p.life = 3 + Math.random() * 2; p.size = 0.0016 + Math.random() * 0.0016; p.vx = (Math.random() - 0.5) * 0.01; p.vy = 0; p.vz = (Math.random() - 0.5) * 0.01 }}
          update={(p, dt) => { const d = rt.d(uid); const sw = d.swirl; p.vx += -p.z * sw * 18 * dt; p.vz += p.x * sw * 18 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.96; p.vz *= 0.96; p.y -= 0.012 * dt; const r = innerRadius(shape, Math.max(p.y, shape.inner[0][1])) * 0.9; const h = Math.hypot(p.x, p.z); if (h > r) { p.x *= r / h; p.z *= r / h } if (p.y < shape.inner[0][1] + 0.002) p.life = 0 }}
          alpha={p => 0.7 * Math.min(1, (p.life - p.age) / 1.5)} />
        {/* bubbles: rate from observe().gas.bubbleRate */}
        <Emitter max={quality === 'low' ? 30 : 120} soft={0.55} color={() => '#ffffff'}
          rate={() => { const g = rt.d(uid).obs?.gas; const b = rt.d(uid).obs?.boiling; return (g && g.bubbleRate > 0.0005 ? Math.min(70, 6 + g.bubbleRate * 120) : 0) + (b ? 40 : 0) }}
          spawn={p => { myR(p, 0.15); p.life = 2; p.size = 0.0013 + Math.random() * 0.0018; p.vy = 0.03 + Math.random() * 0.03; p.vx = p.vz = 0 }}
          update={(p, dt) => { p.y += p.vy * dt; p.x += Math.sin(p.age * 9 + p.z * 90) * 0.0002; if (p.y >= st.current.c - 0.001) p.life = 0 }}
          alpha={() => 0.7} />
        {/* steam / gas / fumes above the mouth */}
        <Emitter max={quality === 'low' ? 36 : 110} soft={0.05} color={() => { const o = rt.d(uid).obs; if (o?.gas && o.gas.color.a > 0.08) return new THREE.Color().setRGB(o.gas.color.r, o.gas.color.g, o.gas.color.b, THREE.SRGBColorSpace); return '#f4f7f8' }}
          rate={() => { const o = rt.d(uid).obs; if (!o) return 0; return (o.boiling ? 22 : 0) + (o.gas && (o.gas.fumes || o.gas.color.a > 0.08) ? Math.min(18, 5 + o.gas.bubbleRate * 6) : 0) }}
          spawn={p => { const a = Math.random() * 6.283, r = Math.random() * shape.mouthR * 0.7; p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.y = lipTop; p.life = 1.8 + Math.random(); p.size = 0.012 + Math.random() * 0.01; p.vy = 0.045 + Math.random() * 0.03; p.vx = (Math.random() - 0.5) * 0.015; p.vz = (Math.random() - 0.5) * 0.015 }}
          update={(p, dt) => { p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.size += dt * 0.012 }}
          alpha={p => 0.32 * Math.sin(Math.PI * (p.age / p.life))} />
      </>}
    </group>
  )
}
export { SHAPES }
