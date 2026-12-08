export type Quality = 'low' | 'medium' | 'high'
export interface DeviceSignals { memoryGB?: number; cores?: number; renderer?: string; touch?: boolean; mobileUA?: boolean }
const ORDER: Quality[] = ['low', 'medium', 'high']
export const minQuality = (a: Quality, b: Quality): Quality => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))]
/** Pure heuristic: pick a tier before the first frame. Conservative; runtime only ever downgrades. */
export function pickTier(s: DeviceSignals): Quality {
  const r = (s.renderer ?? '').toLowerCase()
  if (/swiftshader|llvmpipe|software|softpipe|mali-4|mali-t[0-7]|adreno \(tm\) [2-5]\d\d|powervr/.test(r)) return 'low'
  if (s.touch || s.mobileUA) return 'low'
  if ((s.memoryGB ?? 8) <= 4 || (s.cores ?? 4) <= 4) return 'low'
  const discrete = /nvidia|geforce|rtx|gtx|radeon rx|radeon pro|apple m\d|apple gpu|arc /.test(r)
  if (discrete && (s.cores ?? 4) >= 8) return 'high'
  return 'medium'
}
export function detectSignals(): DeviceSignals {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined
  let renderer: string | undefined
  try {
    const c = document.createElement('canvas'); const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    const ext = gl?.getExtension('WEBGL_debug_renderer_info'); renderer = ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : undefined
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* ignore */ }
  return { memoryGB: nav?.deviceMemory, cores: nav?.hardwareConcurrency, renderer, touch: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, mobileUA: /android|iphone|ipad|mobile/i.test(nav?.userAgent ?? '') }
}
let cached: Quality | undefined
export function detectQuality(): Quality {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('q') : null
  if (q === 'low' || q === 'medium' || q === 'high') return q
  return (cached ??= pickTier(detectSignals()))
}
export const qualityForced = (): boolean => typeof location !== 'undefined' && ['low', 'medium', 'high'].includes(new URLSearchParams(location.search).get('q') ?? '')
