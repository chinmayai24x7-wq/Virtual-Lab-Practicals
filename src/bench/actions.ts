// "Use" actions on a carried item: squeeze a dropper, draw with a pipette, dip a probe, shake out a solid, flame test.
import { entryOf } from './catalog'
import { rt, originY, targetBelow, flameHeight, BURNER_TOP, BENCH_Y, SINK_POS, SINK_R, type V3 } from './runtime'
import { SHAPES, levelForVolume, innerRadius } from './vessels'
import type { BenchItem } from './store'
import { WATER_ID, phys } from './adapters'

const dist2 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2])
const name = (it: BenchItem) => entryOf(it.catalogId).name.toLowerCase()
/** Vessel whose opening is under the tool tip; `inside` is true when the tip is below the rim. */
export function vesselAt(items: BenchItem[], tip: V3, skip: string) {
  for (const o of items) {
    if (o.uid === skip || !o.vesselId) continue; const c = entryOf(o.catalogId); if (!c.shape || c.role !== 'vessel') continue
    const xf = rt.xf.get(o.uid)!; if (xf.held) continue; const sh = SHAPES[c.shape]; const oy = originY(o, xf); const rim = oy + sh.height
    const dd = dist2(tip, xf.pos); if (dd < Math.max(sh.mouthR, 0.008) + 0.004 && tip[1] > oy + 0.003 && tip[1] < rim + 0.12) {
      const d = rt.d(o.uid); const surf = oy + levelForVolume(sh, d.vol); return { it: o, inside: tip[1] < rim, inLiquid: d.vol > 0.01 && tip[1] < surf, surf, rim }
    }
  }
  return null
}
const last = new Map<string, number>()
const limit = (k: string, every: number) => { const t = rt.t; if ((last.get(k) ?? -9) + every > t) return false; last.set(k, t); return true }

export function useAction(items: BenchItem[], it: BenchItem, dt: number) {
  const c = entryOf(it.catalogId); const xf = rt.xf.get(it.uid)!; const d = rt.d(it.uid); const pos = xf.pos
  const find = (id: string) => items.find(i => i.uid === id)
  if (c.role === 'dropper' && it.vesselId) {
    const tip: V3 = [pos[0], pos[1], pos[2]]
    const tg = targetBelow(items, [tip[0], tip[1] + (SHAPES[c.shape!]?.height ?? 0.1) * 0.0, tip[2]], it.uid)
    if (c.id === 'dropper-bottle' && limit(it.uid + 'drop', 0.22) && d.vol > 0 && tg.kind === 'vessel' && tg.id) {
      const td = rt.d(tg.it.uid); rt.chem.transfer(it.vesselId, tg.id, { drops: 1 }); d.vol -= 0.05; td.vol += 0.05
      d.drops.push({ t: 0, from: [pos[0], pos[1] - 0.005, pos[2]], to: [pos[0], tg.surfaceY, pos[2]], c: d.obs?.solution.color ?? { r: 1, g: 1, b: 1, a: 0.3 } }); rt.hooks?.log(`Added a drop of ${(it.params?.label as string) ?? 'a reagent'} to the ${name(tg.it)}`)
    }
    if (c.id === 'solid-jar' && limit(it.uid + 'sol', 0.25) && d.vol > 0 && tg.kind === 'vessel' && tg.id) {
      rt.chem.transfer(it.vesselId, tg.id, { g: 0.1 }); rt.d(tg.it.uid).vol += 0.1; d.vol -= 0.1; rt.hooks?.log(`Shook a little of ${(it.params?.label as string) ?? 'the solid'} into the ${name(tg.it)}`)
    }
    if (c.id === 'wash-bottle' && d.vol > 0) {
      const lip: V3 = [pos[0], pos[1] + 0.14, pos[2]]; const t2 = targetBelow(items, lip, it.uid); const mL = Math.min(d.vol, 6 * dt)
      d.stream = { from: lip, to: [lip[0], t2.surfaceY, lip[2]] }; if (t2.kind !== 'floor' && t2.id) { rt.chem.transfer(it.vesselId, t2.id, { mL }); d.vol -= mL; if (t2.kind === 'vessel') rt.d(t2.it.uid).vol += mL }
      else rt.chem.transfer(it.vesselId, rt.sink, { mL }) ; d.rate = 6
      if (limit(it.uid + 'wlog', 2)) rt.hooks?.log('Squirted from the wash bottle')
    }
    return
  }
  if (c.role === 'pipette' && it.vesselId) {
    const v = vesselAt(items, pos, it.uid)
    if (v?.inLiquid && v.it.vesselId) { const mL = Math.min(5 * dt, 25 - d.vol, rt.d(v.it.uid).vol); if (mL > 0) { rt.chem.transfer(v.it.vesselId, it.vesselId, { mL }); d.vol += mL; rt.d(v.it.uid).vol -= mL; d.pipetteMode = 'fill'; if (limit(it.uid + 'pf', 3)) rt.hooks?.log('Drew liquid up into the pipette') } }
    else if (d.vol > 0) { const tg = targetBelow(items, [pos[0], pos[1] - 0.001, pos[2]], it.uid); const mL = Math.min(d.vol, 5 * dt); d.pipetteMode = 'release'
      if (tg.kind === 'vessel' && tg.id) { rt.chem.transfer(it.vesselId, tg.id, { mL }); rt.d(tg.it.uid).vol += mL } else rt.chem.transfer(it.vesselId, rt.sink, { mL }); d.vol -= mL; d.rate = 5; d.stream = { from: [pos[0], pos[1], pos[2]], to: [pos[0], tg.surfaceY, pos[2]] }
      if (limit(it.uid + 'pr', 3)) rt.hooks?.log(`Let liquid out of the pipette${tg.kind === 'vessel' ? ` into the ${name(tg.it)}` : ''}`) }
    return
  }
  if (c.role === 'paper' || c.id === 'glass-rod' || c.id === 'platinum-wire') {
    const v = vesselAt(items, pos, it.uid); const tip: V3 = pos
    if (c.role === 'paper' && v && v.it.vesselId && limit(it.uid + 'p', 0.5)) {
      const r = rt.chem.insert(v.it.vesselId, c.probe as never); d.paper = r.color ?? d.paper; rt.hooks?.log(`Held ${c.name.toLowerCase()} ${v.inLiquid ? 'in the liquid' : 'at the mouth'} of the ${name(v.it)}`)
      if (r.color) rt.first(`paper:${c.id}`, `The ${c.name.toLowerCase()} changes colour`)
    }
    if (c.id === 'glass-rod') {
      if (v?.inLiquid && v.it.vesselId) { if (limit(it.uid + 'scr', 1.2) && rt.d(v.it.uid).speed >= 0) { rt.chem.scratch(v.it.vesselId); rt.hooks?.log(`Scratched the inside of the ${name(v.it)} with the glass rod`) } const lbl = String(v.it.params?.reagentId ?? ''); if (/HCl|NH3|NH4OH|ammon/i.test(lbl) || /HCl|NH3/i.test(String(v.it.params?.label ?? ''))) { d.wet = String(v.it.params?.label ?? lbl); if (limit(it.uid + 'w', 1)) rt.hooks?.log(`Dipped the glass rod in ${d.wet}`) } rt.d(v.it.uid).swirl = Math.max(rt.d(v.it.uid).swirl, 0.7) }
      else if (v && !v.inLiquid && d.wet && v.it.vesselId && limit(it.uid + 'rod', 0.6)) { const kind = /HCl/i.test(d.wet) ? 'glass-rod-HCl' : 'glass-rod-NH3'; const r = rt.chem.insert(v.it.vesselId, kind); rt.hooks?.log(`Held the rod wetted with ${d.wet} at the mouth of the ${name(v.it)}`); if (r.fumes) rt.first('rod:dense-fumes', 'Dense white fumes form around the rod') }
    }
    if (c.id === 'platinum-wire') {
      if (v?.inLiquid && v.it.vesselId) { d.sample = v.it.vesselId; if (limit(it.uid + 's', 1)) rt.hooks?.log(`Dipped the platinum wire in the ${name(v.it)}`) }
      for (const b of items) if (b.catalogId === 'bunsen') { const bx = rt.xf.get(b.uid)!; const bd = rt.d(b.uid); const top = bx.pos[1] + BURNER_TOP
        if (bd.lit && dist2(tip, bx.pos) < 0.02 && tip[1] > top && tip[1] < top + flameHeight(bd) && d.sample && limit(it.uid + 'ft', 0.4)) { const f = rt.chem.flameTest(d.sample); bd.tint = { c: f.color, until: rt.t + Math.max(1, f.persists_s) }; rt.hooks?.log('Held the platinum wire in the flame'); const { colourName } = nameFns; rt.first(`flame:${colourName(f.color)}`, `The flame is tinged ${colourName(f.color)}`) } }
    }
    return
  }
  if (c.id === 'tuning-fork') {
    const s = items.find(i => i.catalogId === 'sonometer'); if (!s) return; const sx = rt.xf.get(s.uid)!.pos; const sd = rt.d(s.uid)
    if (Math.abs(pos[0] - sx[0]) < 0.5 && Math.abs(pos[2] - sx[2]) < 0.09 && pos[1] < sx[1] + 0.14 && limit(it.uid + 'fk', 0.3)) {
      const L = 0.2 + 0.7 * sd.slider, T = 0.5 * (1 + sd.ctl) * 9.81, f0 = phys.stringFundamental(L, T, 0.9e-3), fk = Number(it.params?.f ?? 320)
      const amp = phys.resonanceAmplitude(fk, f0, 40); if (amp > sd.rider) sd.rider = amp
      rt.hooks?.log('Struck the tuning fork and touched its stem to the sonometer box'); if (sd.rider >= 8) rt.first('sono:rider-off', 'The paper rider is thrown off the wire')
    }
  }
  void find; void SINK_POS; void SINK_R; void BENCH_Y; void WATER_ID; void innerRadius
}
import { colourName } from './colour'
const nameFns = { colourName }
