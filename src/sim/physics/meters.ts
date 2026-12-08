import type { Part } from './circuit'

/** Critically damped, quantized instrument response; at 0.6 s the needle is settled. */
export function meterDisplay(part: Part, trueValue: number, t: number, rng: () => number = Math.random): { needleDeg?: number; digits?: string } {
  const q=part.params, resolution=Math.max(0,Number.isFinite(q.resolution)?q.resolution:0), zero=Number.isFinite(q.zeroError)?q.zeroError:0
  const noise=Number.isFinite(q.noise)?q.noise:0
  const noisy=trueValue+zero+(noise?noise*(2*rng()-1):0)
  const quantized=resolution?Math.round(noisy/resolution)*resolution:noisy
  if(part.type==='voltmeter'&&q.digital){const places=Math.max(0,Math.min(6,Math.floor(q.decimals??2)));return {digits:quantized.toFixed(places)}}
  const range=Math.max(1e-12,Math.abs(q.range??(part.type==='milliammeter'?0.01:1)))
  const divisions=Math.max(1,q.divisions??30), scale=Math.max(0,Math.min(1.25,Math.abs(quantized)/range))
  const elapsed=Math.max(0,Number.isFinite(t)?t:0), settled=1-(1+elapsed/.15)*Math.exp(-elapsed/.15)
  return {needleDeg:(quantized<0?-1:1)*scale*divisions*settled}
}
