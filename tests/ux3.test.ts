import { describe, it, expect } from 'vitest'
import { freeSpot, useBench } from '../src/bench/store'
import { entryOf } from '../src/bench/catalog'

describe('U3 kit fits the view', () => {
  it.each(['C1', 'C2', 'C3'])('%s kit stays inside x -0.5..0.65 on the bench', id => {
    useBench.getState().boot('exam', 1, id)
    const items = useBench.getState().items
    expect(items.length).toBeGreaterThan(4)
    for (const it of items) { expect(it.pos[0]).toBeGreaterThanOrEqual(-0.5); expect(it.pos[0]).toBeLessThanOrEqual(0.65) }
  })
  it('C3 kit has its full set of items placed', () => {
    useBench.getState().boot('exam', 1, 'C3')
    expect(useBench.getState().items.length).toBeGreaterThanOrEqual(12)
  })
})
describe('U22 spawn start', () => {
  it('freeSpot honours a start x to the right of the panel', () => {
    const p = freeSpot([], 0.03, undefined, -0.1)
    expect(p[0]).toBeGreaterThanOrEqual(-0.1)
  })
})
describe('U6 names', () => {
  it('empty bottles are named as empty', () => {
    expect(entryOf('reagent-bottle').name).toBe('Empty reagent bottle')
    expect(entryOf('dropper-bottle').name).toBe('Empty dropper bottle')
  })
})
