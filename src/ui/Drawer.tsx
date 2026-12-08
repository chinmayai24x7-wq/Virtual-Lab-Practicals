import { useEffect, useRef, useState } from 'react'
import type { ItemDef } from '../physics/types'

export type DrawerItem = ItemDef & { color?: string }
export function Drawer({ side, title, items, placed, onPick, next, startOpen = true }: { side: 'left' | 'right'; title: string; items: DrawerItem[]; placed: ReadonlySet<string>; onPick: (id: string) => void; next?: string; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { list.current?.querySelector('.next-up')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [next])
  return (
    <aside className={`drawer ${side} ${open ? '' : 'closed'}`} aria-label={title}>
      <button className="pull" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`${open ? 'Close' : 'Open'} ${title}`}><span>{open ? (side === 'left' ? '◀ ' : '▶ ') : ''}{title}</span></button>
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
