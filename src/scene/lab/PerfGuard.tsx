import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useBench } from '../../bench/store'
import type { Quality } from '../../bench/quality'

/** Rolling fps meter and a one-way automatic downgrade (never upgrades, so no thrash). Toggle the meter with ?fps. */
export function PerfGuard({ showFps }: { showFps: boolean }) {
  const gl = useThree(s => s.gl); const acc = useRef({ t: 0, n: 0, bad: 0, cool: 3 }); const el = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!showFps) return; const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:8px;bottom:8px;padding:3px 8px;border-radius:8px;background:rgba(14,23,38,.78);color:#fff;font:600 12px "IBM Plex Mono",monospace;z-index:9999;pointer-events:none'; document.body.appendChild(d); el.current = d
    return () => { d.remove(); el.current = null } }, [showFps])
  useFrame((_, dt) => {
    const a = acc.current; a.t += dt; a.n++
    if (a.t >= 1) {
      const fps = a.n / a.t; a.t = 0; a.n = 0; (window as unknown as { __vlabFps?: number; __vlabInfo?: unknown }).__vlabFps = fps; (window as unknown as { __vlabInfo?: unknown }).__vlabInfo = { calls: gl.info.render.calls, tris: gl.info.render.triangles }
      if (el.current) el.current.textContent = `${fps.toFixed(0)} fps · ${useBench.getState().quality} · ${gl.info.render.calls} calls · ${(gl.info.render.triangles / 1000).toFixed(0)}k tris`
      if (a.cool > 0) { a.cool--; return }
      if (fps < 40) a.bad++; else a.bad = 0
      if (a.bad >= 3) { a.bad = 0; a.cool = 4; const q = useBench.getState().quality; const next: Quality | null = q === 'high' ? 'medium' : q === 'medium' ? 'low' : null; if (next) useBench.getState().setQuality(next) }
    }
  })
  return null
}
