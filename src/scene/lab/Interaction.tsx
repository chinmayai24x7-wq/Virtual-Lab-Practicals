import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useBench } from '../../bench/store'
import { entryOf, TERMINALS } from '../../bench/catalog'
import { rt, tick, BENCH_Y, SINK_POS, originY, targetBelow, type V3 } from '../../bench/runtime'
import { ui, restPosition, terminalWorld, lipOffsetOut } from '../../bench/ui'
import { useAction } from '../../bench/actions'
import { SHAPES } from '../../bench/vessels'

const TARGET0 = new THREE.Vector3(0, 0.98, 0.03)
const cam = { az: 0.0, pol: 1.2, dist: 1.6, tgt: TARGET0.clone(), az1: 0, pol1: 1.2, dist1: 1.6, tgt1: TARGET0.clone() }
/** Move the camera (used by the harness and the shell for 'look at this'). */
export function setCamera(o: { az?: number; pol?: number; dist?: number; x?: number; y?: number; z?: number }, snap = false) { if (o.az !== undefined) cam.az1 = o.az; if (o.pol !== undefined) cam.pol1 = o.pol; if (o.dist !== undefined) cam.dist1 = o.dist; if (o.x !== undefined) cam.tgt1.x = o.x; if (o.y !== undefined) cam.tgt1.y = o.y; if (o.z !== undefined) cam.tgt1.z = o.z; if (snap) { cam.az = cam.az1; cam.pol = cam.pol1; cam.dist = cam.dist1 * 1; cam.tgt.copy(cam.tgt1) } }
const MOUSE_PAN_MAX = { x: 1.5, zmin: -0.3, zmax: 0.4 }
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3()
const tubeLike = (s?: string) => s === 'test-tube' || s === 'boiling-tube'
interface Pick { uid?: string; part?: string; terminal?: number; shelf?: string }
type Drag = { kind: 'part'; uid: string; part: string; x0: number; y0: number; v0: number; moved: boolean } | { kind: 'orbit' | 'pan'; x: number; y: number } | { kind: 'wire' } | { kind: 'hold' }

export function Interaction({ onActive }: { onActive?: (b: boolean) => void }) {
  const { gl, camera, scene, size } = useThree()
  const drag = useRef<Drag | null>(null); const pointers = useRef(new Map<number, { x: number; y: number }>()); const pinch = useRef<{ d: number; dist: number } | null>(null)
  const settle = useRef(new Map<string, V3>()); const hoverT = useRef(0); const downT = useRef(0); const downPos = useRef({ x: 0, y: 0 })
  const sizeRef = useRef(size); sizeRef.current = size
  useEffect(() => { if (size.width < size.height * 0.9) { cam.pol1 = Math.min(cam.pol1, 0.85); cam.pol = cam.pol1; cam.dist1 = Math.max(cam.dist1, 2.4); cam.dist = cam.dist1 } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__three = { scene, camera, setCamera, gl } }, [scene, camera, gl])

  const setNdc = (e: { clientX: number; clientY: number }) => { const r = gl.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) }
  const pointOnPlane = (y: number): V3 | null => { ray.setFromCamera(ndc, camera); plane.constant = -y; return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.y, hit.z] : null }
  const pick = (): Pick => {
    ray.setFromCamera(ndc, camera)
    // generous terminal pick in screen space (fingers are big)
    const items = useBench.getState().items; let best: { uid: string; i: number } | null = null, bd = (sizeRef.current.width < 600 ? 26 : 16) ** 2
    const r = gl.domElement.getBoundingClientRect(); const px = ((ndc.x + 1) / 2) * r.width, py = ((1 - ndc.y) / 2) * r.height; const v = new THREE.Vector3()
    for (const it of items) { const c = entryOf(it.catalogId); const defs = TERMINALS[it.catalogId] ?? TERMINALS[c.part ?? ''] ?? []; for (let i = 0; i < defs.length; i++) { const w = terminalWorld(it, i); if (!w) continue; v.set(...w).project(camera); if (v.z > 1) continue; const dx = ((v.x + 1) / 2) * r.width - px, dy = ((1 - v.y) / 2) * r.height - py; const d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = { uid: it.uid, i } } } }
    if (best) return { uid: best.uid, terminal: best.i }
    const hits = ray.intersectObjects(scene.children, true)
    for (const h of hits) {
      if (!(h.object as THREE.Mesh).isMesh) continue; const m = (h.object as THREE.Mesh).material as THREE.Material | THREE.Material[]; if (!Array.isArray(m) && (m as THREE.Material).visible === false) continue
      let o: THREE.Object3D | null = h.object; let part: string | undefined, shelf: string | undefined, uid: string | undefined
      while (o) { const u = o.userData; if (u.part && !part) part = u.part; if (u.shelf && !shelf) shelf = u.shelf; if (u.uid) { uid = u.uid; break } o = o.parent }
      if (uid || shelf) return { uid, part, shelf }
      if (h.object.parent && (h.object.userData?.body)) return {}
    }
    return {}
  }
  const bounds = (x: number, z: number): [number, number] => [Math.max(-1.72, Math.min(1.72, x)), Math.max(-0.4, Math.min(0.5, z))]
  const heldEvent = (on: boolean) => window.dispatchEvent(new CustomEvent('vlab:held', { detail: on }))
  const drop = () => {
    const h = ui.held; if (!h) return; const st = useBench.getState(); const xf = rt.xf.get(h.uid)!; const d = rt.d(h.uid)
    const [x, z] = bounds(xf.pos[0], xf.pos[2]); const rp = restPosition(st.items, h.uid, x, z)
    xf.held = false; const lying = ['probe', 'paper', 'pipette'].includes(entryOf(st.items.find(i => i.uid === h.uid)!.catalogId).role); d.tiltTarget = lying ? 1.5 : 0; if (lying) { d.tiltDir = 0; rp[1] += 0.004 }; ui.held = undefined; settle.current.set(h.uid, rp); ui.use = false; onActive?.(false); heldEvent(false)
    // over the sink: rinse the vessel clean
    if (Math.hypot(rp[0] - SINK_POS[0], rp[2] - SINK_POS[2]) < 0.15) rinse(h.uid)
    st.log(`Put down the ${entryOf(st.items.find(i => i.uid === h.uid)!.catalogId).name.toLowerCase()}`)
  }
  const rinse = (uid: string) => { const st = useBench.getState(); const it = st.items.find(i => i.uid === uid); if (!it?.vesselId || !['test-tube', 'boiling-tube', 'beaker', 'conical-flask'].includes(entryOf(it.catalogId).chemKind ?? '')) return
    const c = entryOf(it.catalogId); if (c.role !== 'vessel' || it.params?.reagentId) return; const d = rt.d(uid)
    if (d.vol > 0 || d.obs?.precipitate) { rt.chem.empty(it.vesselId); d.vol = 0; d.obs = undefined; d.settle = 0; st.log(`Emptied and rinsed the ${c.name.toLowerCase()} at the sink`) } }
  const grab = (uid: string, p: V3) => { const xf = rt.xf.get(uid)!; xf.held = true; rt.d(uid).tiltTarget = 0; ui.held = { uid, started: performance.now(), moved: 0, grabOffset: [xf.pos[0] - p[0], xf.pos[2] - p[2]] }; settle.current.delete(uid); useBench.getState().setSelected(uid); onActive?.(true); heldEvent(true) }

  useEffect(() => {
    const el = gl.domElement; el.style.touchAction = 'none'
    // DOM name tag that follows the pointer over shelf bottles and bench items
    const tip = document.createElement('div'); tip.setAttribute('role', 'tooltip')
    tip.style.cssText = 'position:fixed;z-index:30;pointer-events:none;display:none;padding:4px 9px;border-radius:8px;background:rgba(16,22,31,.92);color:#fff;font:600 13px/1.3 system-ui,sans-serif;max-width:260px;box-shadow:0 2px 8px rgba(0,0,0,.3)'
    document.body.appendChild(tip)
    const moveTip = (x: number, y: number) => { tip.style.left = Math.min(x + 14, window.innerWidth - 270) + 'px'; tip.style.top = y + 16 + 'px' }
    const showTip = (name: string, x: number, y: number) => { if (!name) { tip.style.display = 'none'; return } tip.textContent = name; moveTip(x, y); tip.style.display = 'block' }
    const hideTip = () => { tip.style.display = 'none' }
    el.addEventListener('pointerleave', hideTip); el.addEventListener('pointerdown', hideTip)
    const onDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); setNdc(e); downT.current = performance.now(); downPos.current = { x: e.clientX, y: e.clientY }
      if (pointers.current.size === 2) { if (ui.held) { ui.use = true; return } const [a, b] = [...pointers.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: cam.dist1 }; drag.current = { kind: 'pan', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return }
      if (e.button === 2) { if (ui.held) { ui.use = true; return } drag.current = { kind: 'pan', x: e.clientX, y: e.clientY }; return }
      const st = useBench.getState()
      if (ui.held) { drop(); drag.current = null; return }
      const pk = pick(); const items = st.items
      if (pk.terminal !== undefined && pk.uid) { ui.draft = { from: { uid: pk.uid, i: pk.terminal }, to: [0, BENCH_Y, 0] }; drag.current = { kind: 'wire' }; return }
      if (pk.shelf) { const uid = st.spawn('shelf:' + pk.shelf); const p = pointOnPlane(BENCH_Y + 0.05); if (p) { const xf = rt.xf.get(uid)!; xf.pos = [p[0], BENCH_Y + 0.05, p[2]]; grab(uid, p) } return }
      if (pk.uid) {
        const it = items.find(i => i.uid === pk.uid)!; const c = entryOf(it.catalogId)
        if (pk.part) { drag.current = { kind: 'part', uid: it.uid, part: pk.part, x0: e.clientX, y0: e.clientY, v0: partValue(it.uid, pk.part), moved: false }; return }
        if (c.fixed) { st.setSelected(it.uid); return }
        const p = pointOnPlane(BENCH_Y + 0.05); if (p) { grab(it.uid, p); drag.current = { kind: 'hold' } } return
      }
      st.setSelected(undefined); drag.current = { kind: 'orbit', x: e.clientX, y: e.clientY }
    }
    const onMove = (e: PointerEvent) => {
      if (drag.current || ui.held || ui.draft) hideTip(); else if (tip.style.display !== 'none') moveTip(e.clientX, e.clientY)
      setNdc(e); const prev = pointers.current.get(e.pointerId); if (prev) { prev.x = e.clientX; prev.y = e.clientY }
      const p0 = pointOnPlane(BENCH_Y + 0.05); if (p0) ui.ptrWorld = p0
      const dr = drag.current
      if (pointers.current.size === 2 && pinch.current && !ui.held) { const [a, b] = [...pointers.current.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y); cam.dist1 = clampD(pinch.current.dist * (pinch.current.d / Math.max(20, dd))); const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (dr && dr.kind === 'pan') { panBy(mx - dr.x, my - dr.y); dr.x = mx; dr.y = my } return }
      if (ui.draft) { const t = pointOnPlane(BENCH_Y + 0.06); if (t) ui.draft.to = t; const pk = pick(); ui.hoverTerminal = pk.terminal !== undefined && pk.uid ? { uid: pk.uid, i: pk.terminal } : undefined; return }
      if (dr?.kind === 'orbit') { cam.az1 -= (e.clientX - dr.x) * 0.006; cam.pol1 = Math.max(0.22, Math.min(1.5, cam.pol1 - (e.clientY - dr.y) * 0.005)); cam.az1 = Math.max(-1.2, Math.min(1.2, cam.az1)); dr.x = e.clientX; dr.y = e.clientY; return }
      if (dr?.kind === 'pan') { panBy(e.clientX - dr.x, e.clientY - dr.y); dr.x = e.clientX; dr.y = e.clientY; return }
      if (dr?.kind === 'part') { dragPart(dr, e); return }
      if (ui.held) { ui.held.moved += Math.abs(e.movementX) + Math.abs(e.movementY); return }
      const t = performance.now(); if (t - hoverT.current > 40) { hoverT.current = t; const pk = pick(); ui.hover = pk.uid; ui.hoverTerminal = pk.terminal !== undefined && pk.uid ? { uid: pk.uid, i: pk.terminal } : undefined; { const st0 = useBench.getState(); const it0 = pk.uid ? st0.items.find(i => i.uid === pk.uid) : undefined; const name = pk.shelf ? (rt.chem.shelf().find(x => x.id === pk.shelf)?.label ?? '') : it0 ? String(it0.params?.label ?? entryOf(it0.catalogId).name) : ''; showTip(name, e.clientX, e.clientY) }
      el.style.cursor = pk.shelf || pk.uid || pk.terminal !== undefined ? (pk.part || pk.terminal !== undefined ? 'pointer' : 'grab') : 'default' }
    }
    const onUp = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId); setNdc(e)
      if (pointers.current.size < 2) pinch.current = null
      if (e.button === 2 || (ui.held && ui.use && pointers.current.size >= 1)) { ui.use = false }
      const dr = drag.current
      if (dr?.kind === 'wire' && ui.draft) { const pk = pick(); if (pk.terminal !== undefined && pk.uid) useBench.getState().addWire(ui.draft.from, { uid: pk.uid, i: pk.terminal }); ui.draft = undefined; ui.hoverTerminal = undefined }
      if (dr?.kind === 'part' && !dr.moved) clickPart(dr.uid, dr.part)
      if (dr?.kind === 'hold' && ui.held) { const moved = Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y); if (moved > 8 || performance.now() - downT.current > 400) drop() }
      if (pointers.current.size === 0) drag.current = null
    }
    const onWheel = (e: WheelEvent) => { e.preventDefault(); if (ui.held && entryOf(useBench.getState().items.find(i => i.uid === ui.held!.uid)?.catalogId ?? '').role === 'vessel') { const d = rt.d(ui.held.uid); d.tiltTarget = Math.max(0, Math.min(2.4, d.tiltTarget - Math.sign(e.deltaY) * 0.12)); return }
      cam.dist1 = clampD(cam.dist1 * Math.exp(e.deltaY * 0.0012)) }
    const onCtx = (e: Event) => e.preventDefault()
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const t = e.target as HTMLElement | null; if (t && /input|textarea|select/i.test(t.tagName)) return
      const st = useBench.getState(); const k = e.key.toLowerCase()
      if (k === ' ') { if (ui.held) { ui.use = down; e.preventDefault() } }
      if (k === 'shift') { if (ui.held) rt.d(ui.held.uid).alongSide = down }
      if (k === 'e') ui.tiltKey = down ? 1 : ui.tiltKey === 1 ? 0 : ui.tiltKey
      if (k === 'q') ui.tiltKey = down ? -1 : ui.tiltKey === -1 ? 0 : ui.tiltKey
      if (!down) return
      if (k === 't' && ui.held) { const d = rt.d(ui.held.uid); d.tiltTarget = d.tiltTarget > 0.2 ? 0 : 1.25 }
      if (k === 'r' && ui.held) { const xf = rt.xf.get(ui.held.uid)!; xf.rotY += Math.PI / 4 }
      if (k === 'l') { const id = ui.hover ?? ui.held?.uid; const it = st.items.find(i => i.uid === id); if (it && entryOf(it.catalogId).role === 'burner') { const d = rt.d(it.uid); if (d.gas > 0.05) { d.lit = true; st.log('Lit the burner with a match') } } }
      if ((k === 'delete' || k === 'backspace') && st.selected && !ui.held) { const it = st.items.find(i => i.uid === st.selected); if (it) { st.log(`Cleared away the ${entryOf(it.catalogId).name.toLowerCase()}`); st.remove(it.uid) } }
      if (k === 'escape') { ui.draft = undefined; if (ui.held) drop() }
    }
    const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false)
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp); el.addEventListener('wheel', onWheel, { passive: false }); el.addEventListener('contextmenu', onCtx)
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    return () => { el.removeEventListener('pointerleave', hideTip); el.removeEventListener('pointerdown', hideTip); tip.remove(); el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); el.removeEventListener('wheel', onWheel); el.removeEventListener('contextmenu', onCtx); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, scene])

  const clampD = (d: number) => Math.max(0.28, Math.min(2.4, d))
  const panBy = (dx: number, dy: number) => { const k = cam.dist1 * 0.0011; cam.tgt1.x = Math.max(-MOUSE_PAN_MAX.x, Math.min(MOUSE_PAN_MAX.x, cam.tgt1.x - dx * k)); cam.tgt1.y = Math.max(0.9, Math.min(1.5, cam.tgt1.y + dy * k)); cam.tgt1.z = Math.max(MOUSE_PAN_MAX.zmin, Math.min(MOUSE_PAN_MAX.zmax, cam.tgt1.z)) }

  const partValue = (uid: string, part: string) => { const d = rt.d(uid); return part === 'stopcock' ? d.open : part === 'knob' ? d.gas : part === 'collar' ? d.air : part === 'slider' ? d.slider : part === 'thimble' || part === 'vjaw' || part === 'scope' || part === 'jockey' ? d.ctl : 0 }
  const dragPart = (dr: Extract<Drag, { kind: 'part' }>, e: PointerEvent) => {
    const dx = e.clientX - dr.x0, dy = e.clientY - dr.y0; if (Math.abs(dx) + Math.abs(dy) > 4) dr.moved = true; if (!dr.moved) return
    const d = rt.d(dr.uid); const st = useBench.getState(); const it = st.items.find(i => i.uid === dr.uid)!; const xf = rt.xf.get(dr.uid)!
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v)); const wp = pointOnPlane(BENCH_Y + 0.05)
    switch (dr.part) {
      case 'stopcock': d.open = clamp01(dr.v0 + dx / 220); break
      case 'knob': d.gas = clamp01(dr.v0 + (dx - dy) / 160); if (d.gas < 0.04) d.gas = 0; break
      case 'collar': d.air = clamp01(dr.v0 + dx / 120); break
      case 'slider': if (wp) { d.slider = clamp01((wp[0] - xf.pos[0] + 0.1) / 0.2); rt.circuitDirty = true } break
      case 'jockey': if (wp) { d.ctl = clamp01((wp[0] - xf.pos[0] + 0.5)); rt.circuitDirty = true } break
      case 'scope': if (wp) d.ctl = clamp01((wp[0] - xf.pos[0] + 0.05) / 0.1); break
      case 'vjaw': if (wp) d.ctl = clamp01((wp[0] - xf.pos[0] + 0.073) / 0.07); break
      case 'thimble': d.ctl = clamp01(dr.v0 + (dx - dy) * 0.0008); break
      case 'bridge': if (wp) { d.slider = clamp01((2 * Math.abs(wp[0] - xf.pos[0]) - 0.2) / 0.7); d.rider = 0 } break
    }
    void it
  }
  const clickPart = (uid: string, part: string) => {
    const st = useBench.getState(); const it = st.items.find(i => i.uid === uid); if (!it) return; const d = rt.d(uid)
    if (part === 'stopcock') { d.open = d.open > 0.05 ? 0 : 0.5; st.log(d.open ? 'Opened the burette stopcock' : 'Closed the burette stopcock') }
    else if (part === 'knob') { d.gas = d.gas > 0.05 ? 0 : 0.55; st.log(d.gas ? 'Opened the gas tap' : 'Closed the gas tap') }
    else if (part === 'collar') { d.air = d.air > 0.45 ? 0.05 : 0.9; st.log(d.air > 0.45 ? 'Opened the air hole' : 'Closed the air hole') }
    else if (part === 'barrel') { if (d.gas > 0.05 && !d.lit) { d.lit = true; st.log('Lit the burner with a match') } }
    else if (part.startsWith('plug-')) { const i = Number(part.slice(5)); d.plugs[i] = !d.plugs[i]; rt.circuitDirty = true; st.log(`${d.plugs[i] ? 'Inserted' : 'Removed'} a plug in the resistance box`) }
    else if (part === 'keyplug') { d.closed = !d.closed; rt.circuitDirty = true; st.log(`${d.closed ? 'Closed' : 'Opened'} the key`) }
    else if (part === 'volts') { const set = [2, 4, 6, 9, 12]; d.volts = set[(set.indexOf(d.volts) + 1) % set.length]; rt.circuitDirty = true; st.log(`Set the battery eliminator to ${d.volts} V`) }
    else if (part === 'hanger') { d.ctl = (d.ctl + 1) % 8; d.rider = 0; st.log('Changed the hanging mass') }
  }

  // ---- per-frame: camera, held item, settling, simulation ----
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.05); const st = useBench.getState(); const items = st.items
    const portrait = size.width < size.height * 0.9; const k = 1 - Math.exp(-dt * 10)
    cam.az += (cam.az1 - cam.az) * k; cam.pol += (cam.pol1 - cam.pol) * k; cam.dist += ((cam.dist1 * (portrait ? 1.35 : 1)) - cam.dist) * k; cam.tgt.lerp(cam.tgt1, k)
    const sp = Math.sin(cam.pol), cp = Math.cos(cam.pol)
    camera.position.set(cam.tgt.x + cam.dist * sp * Math.sin(cam.az), Math.max(BENCH_Y + 0.05, cam.tgt.y + cam.dist * cp), cam.tgt.z + cam.dist * sp * Math.cos(cam.az)); camera.lookAt(cam.tgt)
    ui.cameraEye = [camera.position.x, camera.position.y, camera.position.z]; rt.eyeShiftMm = (camera.position.x - cam.tgt.x) * 300
    // held item follows the pointer; hand-feel via exponential smoothing
    const h = ui.held
    if (h) {
      const it = items.find(i => i.uid === h.uid); const xf = rt.xf.get(h.uid)
      if (!it || !xf) { ui.held = undefined; heldEvent(false) } else {
        const c = entryOf(it.catalogId); const d = rt.d(h.uid)
        const [tx, tz] = bounds(ui.ptrWorld[0] + h.grabOffset[0] * 0, ui.ptrWorld[2] + h.grabOffset[1] * 0)
        let target: V3 = restPosition(items, h.uid, tx, tz); target = [target[0], target[1] + (c.role === 'vessel' || c.role === 'dropper' ? 0.06 : 0.05), target[2]]
        if (c.role === 'vessel' || c.role === 'pipette' || c.role === 'dropper' || c.role === 'probe' || c.role === 'paper') { if (ui.tiltKey) d.tiltTarget = Math.max(0, Math.min(2.4, d.tiltTarget + ui.tiltKey * dt * 1.4)) }
        if (c.role === 'vessel') {
          const dd = d.tilt
          if (dd > 0.02) {
            let bestD = 0.3, bp: V3 | null = null, btop = BENCH_Y; for (const o of items) { if (o.uid === h.uid || !o.vesselId) continue; const oc = entryOf(o.catalogId); if (!oc.shape || oc.role === 'dropper') continue; const ox = rt.xf.get(o.uid)!; if (ox.held) continue; const dist = Math.hypot(ox.pos[0] - xf.pos[0], ox.pos[2] - xf.pos[2]); if (dist < bestD) { bestD = dist; bp = ox.pos; btop = originY(o, ox) + SHAPES[oc.shape].height } }
            if (bp) { const ang = Math.atan2(bp[2] - xf.pos[2], bp[0] - xf.pos[0]); const da = Math.atan2(Math.sin(ang - d.tiltDir), Math.cos(ang - d.tiltDir)); d.tiltDir += da * Math.min(1, dt * 8)
              if (dd > 0.5) { const out = lipOffsetOut(it.catalogId, dd); const sh = SHAPES[c.shape!]; target = [bp[0] - Math.cos(d.tiltDir) * out, Math.max(BENCH_Y + 0.03, btop + 0.028 - (sh.height * Math.cos(dd) - sh.mouthR * Math.sin(dd))), bp[2] - Math.sin(d.tiltDir) * out] } }
            else if (Math.hypot(xf.pos[0] - SINK_POS[0], xf.pos[2] - SINK_POS[2]) < 0.4) { d.tiltDir += (Math.atan2(SINK_POS[2] - xf.pos[2], SINK_POS[0] - xf.pos[0]) - d.tiltDir) * Math.min(1, dt * 8) }
          } else { d.tiltDir = Math.atan2(-1, 0.3) }
        }
        const kk = 1 - Math.exp(-dt * 16); for (let i = 0; i < 3; i++) xf.pos[i] += (target[i] - xf.pos[i]) * kk
        if (ui.use) useActionSoon = { it, dt }
      }
    }
    // dropped items ease down onto their resting place
    settle.current.forEach((p, uid) => { const xf = rt.xf.get(uid); if (!xf) { settle.current.delete(uid); return }; const kk = 1 - Math.exp(-dt * 14); let dl = 0; for (let i = 0; i < 3; i++) { xf.pos[i] += (p[i] - xf.pos[i]) * kk; dl += Math.abs(p[i] - xf.pos[i]) }; if (dl < 0.0004) { xf.pos = [...p] as V3; settle.current.delete(uid); st.commit(uid, xf.pos, xf.rotY); if (entryOf(items.find(i => i.uid === uid)?.catalogId ?? '').role === 'optic') rt.opticsDirty = true } })
    tick(dt)
    if (useActionSoon) { useAction(useBench.getState().items, useActionSoon.it, dt); useActionSoon = null }
    // thermometer reading
    for (const it of items) if (it.catalogId === 'thermometer') { const xf = rt.xf.get(it.uid)!; const d = rt.d(it.uid); let T = 27; for (const o of items) { if (!o.vesselId || o.uid === it.uid) continue; const oc = entryOf(o.catalogId); if (oc.role !== 'vessel' || !oc.shape) continue; const ox = rt.xf.get(o.uid)!; const sh = SHAPES[oc.shape]; if (Math.hypot(ox.pos[0] - xf.pos[0], ox.pos[2] - xf.pos[2]) < sh.mouthR && xf.pos[1] < ox.pos[1] + sh.height && xf.pos[1] > ox.pos[1] - 0.02) { const od = rt.d(o.uid); if (od.obs) T = od.obs.temperatureC } } d.reading = (d.reading ?? 27) + (T - (d.reading ?? 27)) * Math.min(1, dt * 0.8) }
    void targetBelow
  })
  return null
}
let useActionSoon: { it: import('../../bench/store').BenchItem; dt: number } | null = null
