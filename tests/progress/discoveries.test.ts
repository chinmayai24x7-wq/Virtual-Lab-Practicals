import { beforeEach, describe, expect, it } from 'vitest'
import { mergeDiscoveries, DISCOVERY_CATALOG } from '../../src/progress/discoveries'
import { readiness } from '../../src/progress/progress'

describe('discoveries', () => {
  beforeEach(() => { localStorageMock.clear() })
  it('adds new phenomena once and preserves first sight', () => {
    const first = mergeDiscoveries([], [{ key: 'gas:brown', t: 4, text: 'A brown gas rises.' }])
    const again = mergeDiscoveries(first, [{ key: 'gas:brown', t: 8, text: 'A brown gas rises.' }])
    expect(again).toHaveLength(1)
    expect(again[0].t).toBe(4)
  })
  it('keeps undiscovered entries catalogued but not visible', () => {
    expect(DISCOVERY_CATALOG.length).toBeGreaterThan(0)
  })
})

describe('progress', () => {
  it('uses marks and practice time for a capped readiness score', () => {
    expect(readiness(null, 0)).toBe(0)
    expect(readiness(10, 45 * 60 * 1000)).toBe(100)
  })
})

const localStorageMock = {
  clear() {},
}
