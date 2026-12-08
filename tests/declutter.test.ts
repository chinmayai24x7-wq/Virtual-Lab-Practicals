import { describe, expect, it } from 'vitest'
import { lifts, type Box } from '../src/ui/declutter'

const box = (left: number, top: number): Box => ({ left, top, right: left + 50, bottom: top + 18 })
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

describe('name tag declutter', () => {
  it('leaves tags that do not touch where they are', () => {
    expect(lifts([box(0, 100), box(80, 100)])).toEqual([0, 0])
  })
  it('separates a pile of tags', () => {
    const boxes = [box(0, 100), box(20, 102), box(40, 104), box(10, 90)]
    const moved = lifts(boxes).map((up, i) => ({ ...boxes[i], top: boxes[i].top - up, bottom: boxes[i].bottom - up }))
    moved.forEach((a, i) => moved.slice(i + 1).forEach(b => expect(overlaps(a, b)).toBe(false)))
  })
})
