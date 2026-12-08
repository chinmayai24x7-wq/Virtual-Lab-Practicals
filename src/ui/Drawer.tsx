import { useEffect, useRef, useState } from 'react'
import type { ItemDef } from '../physics/types'

const isNarrow = () => window.matchMedia?.('(max-width:760px),(max-aspect-ratio:1/1)').matches ?? false

export type DrawerItem = ItemDef & { color?: string }
export function Drawer({ side, title, items, placed, onPick, next, guided, startOpen = true }: { side: 'left' | 'right'; title: string; items: DrawerItem[]; placed: ReadonlySet<string>; onPick: (id: string) => void; next?: string; guided?: boolean; startOpen?: boolean }) {
  const [open, setOpen] = useState(() => startOpen && !(isNarrow() && side === 'right'))
  const list = useRef<HTMLDivElement>(null)
  // scroll only the list: scrollIntoView would also shift the whole screen
  useEffect(() => {
    const box = list.current, el = box?.querySelector<HTMLElement>('.next-up'); if (!box || !el) return
    const a = box.getBoundingClientRect(), b = el.getBoundingClientRect()
    if (b.top < a.top) box.scrollTop -= a.top - b.top; else if (b.bottom > a.bottom) box.scrollTop += b.bottom - a.bottom
  }, [next, open])
  // on a phone the two drawers share one space: only one is open, and it follows the guide
  const mine = !!next && items.some(i => i.id === next)
  useEffect(() => { if (isNarrow() && guided) setOpen(mine) }, [mine, guided])
  useEffect(() => {
    const other = (e: Event) => { if (isNarrow() && (e as CustomEvent).detail !== side) setOpen(false) }
    window.addEventListener('vlab:drawer', other); return () => window.removeEventListener('vlab:drawer', other)
  }, [side])
  const toggle = () => { if (!open) window.dispatchEvent(new CustomEvent('vlab:drawer', { detail: side })); setOpen(!open) }
  return (
    <aside className={`drawer ${side} ${open ? '' : 'closed'}`} aria-label={title}>
      <button className="pull" onClick={toggle} aria-expanded={open} aria-label={`${open ? 'Close' : 'Open'} ${title}`}><span>{open ? (side === 'left' ? '◀ ' : '▶ ') : ''}{title}</span></button>
      <h2>{title}</h2>
      <div className="list" ref={list}>
        {items.map(it => (
          <button key={it.id} className={`item ${placed.has(it.id) ? 'placed' : ''} ${next === it.id ? 'next-up' : ''}`} onClick={() => onPick(it.id)} disabled={placed.has(it.id)} title={it.hint}>
            <span className="sw" style={{ background: it.color ?? '#C9D3DC' }} />
            <span>{it.label}{placed.has(it.id) && <small>On the bench</small>}</span>
          </button>
        ))}
      </div>
    </aside>
  )
}
