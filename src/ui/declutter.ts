/** Keeps the name tags on the bench readable: a tag that would sit on another one is lifted above it. */
import { useEffect } from 'react'

export type Box = { left: number; right: number; top: number; bottom: number }
const GAP = 2

/** How far up each tag has to move (pixels, same order as given) so that no two overlap. */
export function lifts(boxes: Box[]): number[] {
  const placed: Box[] = []
  const out = boxes.map(() => 0)
  // lowest tags first: they stay put, the ones behind them move up
  for (const i of boxes.map((_, i) => i).sort((a, b) => boxes[b].bottom - boxes[a].bottom || boxes[a].left - boxes[b].left)) {
    const box = { ...boxes[i] }
    for (;;) {
      const hit = placed.find(o => box.left < o.right + GAP && box.right > o.left - GAP && box.top < o.bottom + GAP && box.bottom > o.top - GAP)
      if (!hit) break
      const up = box.bottom - hit.top + GAP + 1
      box.top -= up; box.bottom -= up; out[i] += up
    }
    placed.push(box)
  }
  return out
}

export function useDeclutter() {
  useEffect(() => {
    const run = () => {
      const tags = [...document.querySelectorAll<HTMLElement>('.tag3d')]
      // measure where each tag would be without its current lift
      const boxes = tags.map(t => {
        const r = t.getBoundingClientRect(), now = Number(t.dataset.lift ?? 0)
        return { left: r.left, right: r.right, top: r.top + now, bottom: r.bottom + now }
      })
      lifts(boxes).forEach((up, i) => {
        if (Number(tags[i].dataset.lift ?? 0) === up) return
        tags[i].dataset.lift = String(up)
        tags[i].style.transform = up ? `translateY(${-up}px)` : ''
      })
    }
    const id = window.setInterval(run, 300)
    return () => window.clearInterval(id)
  }, [])
}
