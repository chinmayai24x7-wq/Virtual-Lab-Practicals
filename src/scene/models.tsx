import type { ComponentProps, ComponentType } from 'react'
import * as classic from './classic/models'
import * as enhanced from './enhanced/models'
import { useClassic } from './look'

function pick<C extends ComponentType<any>>(Old: ComponentType<any>, New: C) {
  return function Look(p: ComponentProps<C>) { const C: ComponentType<any> = useClassic() ? Old : New; return <C {...p} /> }
}
export const Label = pick(classic.Label, enhanced.Label)
export const Block = pick(classic.Block, enhanced.Block)
export const Liquid = pick(classic.Liquid, enhanced.Liquid)
export const Flask = pick(classic.Flask, enhanced.Flask)
export const TestTube = pick(classic.TestTube, enhanced.TestTube)
export const Bottle = pick(classic.Bottle, enhanced.Bottle)
export const Beaker = pick(classic.Beaker, enhanced.Beaker)
export const Tile = pick(classic.Tile, enhanced.Tile)
export const BuretteStand = pick(classic.BuretteStand, enhanced.BuretteStand)
export const Pipette = pick(classic.Pipette, enhanced.Pipette)
export const Bunsen = pick(classic.Bunsen, enhanced.Bunsen)
export const Thermometer = pick(classic.Thermometer, enhanced.Thermometer)
export const Rail = pick(classic.Rail, enhanced.Rail)
export const Dial = pick(classic.Dial, enhanced.Dial)
export const Funnel = enhanced.Funnel
export { BENCH_Y } from './Room'
