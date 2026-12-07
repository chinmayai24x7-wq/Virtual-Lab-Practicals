import { describe, it, expect } from 'vitest'
import { makeRng } from '../src/core/rng'
describe('smoke', () => { it('rng exists', () => { expect(typeof makeRng(1).next()).toBe('number') }) })
