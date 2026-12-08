import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
/** State that survives a reload. Saves shortly after changes stop, so a running tap does not write on every tick. */
export function useBench<T>(key: string, init: T): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(() => { try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : init } catch { return init } })
  const latest = useRef(v); latest.current = v
  const write = useRef(() => { try { localStorage.setItem(key, JSON.stringify(latest.current)) } catch { /* private mode */ } }).current
  useEffect(() => { const t = setTimeout(write, 250); return () => clearTimeout(t) }, [v, write])
  useEffect(() => { window.addEventListener('pagehide', write); return () => { window.removeEventListener('pagehide', write); write() } }, [write])
  return [v, setV]
}
