import * as THREE from 'three'
import { levelForVolume, volumeUpTo, type VesselShape } from '../../bench/vessels'
const cache = new Map<string, THREE.Texture>()
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}
const memo = (k: string, f: () => THREE.Texture) => { let t = cache.get(k); if (!t) { t = f(); cache.set(k, t) } return t }
export const tileTexture = () => memo('tile', () => {
  const c = canvas(512, 512), g = c.getContext('2d')!; g.fillStyle = '#c9cfcc'; g.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const l = 238 + Math.round(Math.sin(x * 7 + y * 3) * 4); g.fillStyle = `rgb(${l},${l + 2},${l})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122)
    const gr = g.createLinearGradient(x * 128, y * 128, x * 128 + 128, y * 128 + 128); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.06)'); g.fillStyle = gr; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122) }
  return tex(c, true, [8, 5])
})
export const floorTexture = () => memo('floor', () => {
  const c = canvas(256, 256), g = c.getContext('2d')!; g.fillStyle = '#6f7774'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},.05)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2) }
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); return tex(c, true, [8, 8])
})
export const woodTexture = () => memo('wood', () => {
  const c = canvas(512, 128), g = c.getContext('2d')!; g.fillStyle = '#9b6b3e'; g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 20},10,${0.08 + Math.random() * .12})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * 128; g.moveTo(0, y); g.bezierCurveTo(150, y + Math.random() * 8 - 4, 350, y + Math.random() * 8 - 4, 512, y); g.stroke() }
  return tex(c)
})
export const blobTexture = () => memo('blob', () => {
  const c = canvas(64, 64), g = c.getContext('2d')!; const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return tex(c, false)
})
/** Paper bottle label: honest text only. */
export function labelTexture(title: string, sub?: string, hazard?: string[]) {
  return memo(`lab:${title}|${sub}|${hazard}`, () => {
    const c = canvas(256, 160), g = c.getContext('2d')!; g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 256, 160)
    g.strokeStyle = '#1b2530'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 150)
    g.fillStyle = '#10161f'; g.textAlign = 'center'; g.textBaseline = 'middle'
    let size = 46; g.font = `700 ${size}px "Instrument Sans", Arial, sans-serif`; while (g.measureText(title).width > 226 && size > 16) { size -= 2; g.font = `700 ${size}px "Instrument Sans", Arial, sans-serif` }
    g.fillText(title, 128, sub ? 62 : 80); if (sub) { g.font = '500 24px "IBM Plex Mono", monospace'; g.fillText(sub, 128, 108) }
    if (hazard?.length) { g.fillStyle = '#c0392b'; g.fillRect(5, 134, 246, 21); g.fillStyle = '#fff'; g.font = '700 15px Arial'; g.fillText(hazard.join(' · ').toUpperCase(), 128, 145) }
    return tex(c)
  })
}
export interface GradSpec { maxmL: number; minor: number; major: number; label: number; reverse?: boolean; zeroY?: number }
/** Graduation sleeve: texture for a cylinder wrapped from y0..y1. Tick y positions come from true volumes. */
export function gradTexture(shape: VesselShape, spec: GradSpec, y0: number, y1: number, ppm: number) {
  return memo(`grad:${shape.id}:${JSON.stringify(spec)}:${ppm}`, () => {
    const H = Math.min(4096, Math.round((y1 - y0) * ppm)), W = 256; const c = canvas(W, H), g = c.getContext('2d')!; g.clearRect(0, 0, W, H)
    g.strokeStyle = '#0c1a2b'; g.fillStyle = '#0c1a2b'; g.textBaseline = 'middle'
    const total = spec.reverse ? volumeUpTo(shape, spec.zeroY ?? y1) * 1e6 : 0
    const yOf = (k: number) => (spec.reverse ? levelForVolume(shape, total - k) : levelForVolume(shape, k))
    const px = (y: number) => H - ((y - y0) / (y1 - y0)) * H
    const n = Math.round(spec.maxmL / spec.minor)
    for (let i = 0; i <= n; i++) {
      const k = i * spec.minor; const y = yOf(k); if (y < y0 - 1e-6 || y > y1 + 1e-6) continue
      const isMajor = Math.abs(k / spec.major - Math.round(k / spec.major)) < 1e-6, isMid = !isMajor && Math.abs(k / (spec.major / 2) - Math.round(k / (spec.major / 2))) < 1e-6
      const len = isMajor ? 120 : isMid ? 86 : 54; const lw = isMajor ? Math.max(1.6, H / 2600) : Math.max(1.1, H / 3400); g.lineWidth = lw
      g.beginPath(); g.moveTo(40, px(y)); g.lineTo(40 + len, px(y)); g.stroke()
      if (Math.abs(k / spec.label - Math.round(k / spec.label)) < 1e-6) { const fs = Math.max(14, Math.min(46, ppm * 0.0048)); g.font = `600 ${fs}px "IBM Plex Mono", monospace`; g.textAlign = 'left'; g.fillText(String(Math.round(k * 10) / 10), 168, px(y)) }
    }
    return tex(c)
  })
}
/** Instrument dial face. fraction 0..1 of scale between -50..+50 degrees. */
export function dialTexture(unit: string, max: number, centreZero = false) {
  return memo(`dial:${unit}:${max}:${centreZero}`, () => {
    const S = 512, c = canvas(S, S), g = c.getContext('2d')!; g.fillStyle = '#f4f0e2'; g.fillRect(0, 0, S, S)
    const cx = S / 2, cy = S * 0.82, R = S * 0.62
    g.strokeStyle = '#161616'; g.fillStyle = '#161616'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const a0 = -Math.PI / 2 - 0.85, a1 = -Math.PI / 2 + 0.85
    g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke()
    const N = 50
    for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N; const major = i % 10 === 0, mid = i % 5 === 0; const L = major ? 30 : mid ? 22 : 14; g.lineWidth = major ? 3 : 1.6
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R - L), cy + Math.sin(a) * (R - L)); g.stroke()
      if (major) { const v = centreZero ? ((i - N / 2) / (N / 2)) * max : (i / N) * max; g.font = '600 26px "IBM Plex Mono", monospace'; g.fillText((Math.round(v * 100) / 100).toString(), cx + Math.cos(a) * (R - 54), cy + Math.sin(a) * (R - 54)) } }
    g.font = '700 54px "Instrument Sans", Arial'; g.fillText(unit, cx, S * 0.42)
    g.font = '500 18px "IBM Plex Mono", monospace'; g.fillText('CLASS 1.5', cx, S * 0.93)
    return tex(c)
  })
}
/** Linear scale strip, mm resolution. length_m across the u axis. */
export function rulerTexture(length_m: number, ppm = 2000, numberedEvery_cm = 10) {
  return memo(`ruler:${length_m}:${ppm}`, () => {
    const W = Math.min(4096, Math.round(length_m * ppm)), H = 96; const c = canvas(W, H), g = c.getContext('2d')!; g.fillStyle = '#efe9d4'; g.fillRect(0, 0, W, H); g.fillStyle = '#121212'; g.strokeStyle = '#121212'; g.textAlign = 'center'
    const mm = W / (length_m * 1000)
    for (let i = 0; i <= length_m * 1000; i++) { const cm = i % 10 === 0, half = i % 5 === 0; g.lineWidth = cm ? 2 : 1; const L = cm ? 40 : half ? 28 : 18; g.beginPath(); g.moveTo(i * mm, 0); g.lineTo(i * mm, L); g.stroke()
      if (cm && (i / 10) % (numberedEvery_cm / 10 || 1) === 0) { g.font = `600 ${Math.max(18, mm * 9)}px "IBM Plex Mono", monospace`; g.fillText(String(i / 10), i * mm, 66) } }
    return tex(c)
  })
}
export const needleCache = cache
