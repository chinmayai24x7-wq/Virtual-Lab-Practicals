import { describe, it, expect } from 'vitest'
import { chemicalGroups, isTypingTarget, useBench } from '../src/bench/store'
import { rt } from '../src/bench/runtime'

describe('U4 typing guard', () => {
  it.each(['INPUT', 'textarea', 'Select'])('ignores %s', tag => expect(isTypingTarget({ tagName: tag })).toBe(true))
  it('ignores contenteditable', () => expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true))
  it('lets other targets through', () => { expect(isTypingTarget({ tagName: 'BODY' })).toBe(false); expect(isTypingTarget(null)).toBe(false) })
})
describe('U1 chemical list', () => {
  useBench.getState().boot('free-chem', 1)
  const all = rt.chem.shelf()
  it('covers every shelf reagent once', () => expect(chemicalGroups(all).flatMap(g => g.items).length).toBe(all.length))
  it('has acids and indicators', () => { const t = chemicalGroups(all).map(g => g.title); expect(t).toContain('Acids'); expect(t).toContain('Indicators') })
  it('searches by label', () => { const g = chemicalGroups(all, 'hydrochloric').flatMap(x => x.items); expect(g.length).toBeGreaterThan(0); expect(g.every(c => /hydrochloric/i.test(c.label))).toBe(true) })
  it('spawns from a listed id', () => { const id = chemicalGroups(all)[0].items[0].id; const u = useBench.getState().spawn('shelf:' + id); expect(useBench.getState().items.some(i => i.uid === u)).toBe(true) })
})
