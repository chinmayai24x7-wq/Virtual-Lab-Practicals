import { describe, it, expect } from 'vitest'
import { pickTier, minQuality } from '../../src/bench/quality'
import { colourName } from '../../src/bench/colour'
describe('pickTier', () => {
  it('phones are low', () => expect(pickTier({ touch: true, cores: 8, memoryGB: 8 })).toBe('low'))
  it('software renderer is low', () => expect(pickTier({ renderer: 'Google SwiftShader', cores: 16 })).toBe('low'))
  it('i3 desktop is low', () => expect(pickTier({ cores: 4, memoryGB: 8, renderer: 'Intel(R) HD Graphics 530' })).toBe('low'))
  it('big discrete is high', () => expect(pickTier({ cores: 12, memoryGB: 16, renderer: 'NVIDIA GeForce RTX 3060' })).toBe('high'))
  it('mid integrated is medium', () => expect(pickTier({ cores: 8, memoryGB: 8, renderer: 'Intel Iris Xe' })).toBe('medium'))
  it('min', () => expect(minQuality('high', 'low')).toBe('low'))
})
describe('colourName', () => {
  it('names', () => { expect(colourName({ r: 1, g: 1, b: 1, a: 1 })).toBe('white'); expect(colourName({ r: 0.5, g: 0.05, b: 0.45, a: 1 })).toMatch(/purple|violet/); expect(colourName({ r: 0.2, g: 0.4, b: 0.95, a: 1 })).toBe('blue') })
})
