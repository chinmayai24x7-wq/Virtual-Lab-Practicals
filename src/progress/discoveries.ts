export type Phenomenon = { key: string; t: number; text: string }
export type Discovery = { key: string; text: string; colour: string }

export const DISCOVERY_CATALOG: Discovery[] = [
  { key: 'ppt:curdy:white', text: 'A curdy white solid settles.', colour: '#F5F3EB' },
  { key: 'ppt:gelatinous:blue', text: 'A gelatinous blue solid forms.', colour: '#69A7DC' },
  { key: 'gas:brown', text: 'A brown gas rises.', colour: '#A85A32' },
  { key: 'flame:crimson', text: 'The flame burns crimson.', colour: '#D84B55' },
  { key: 'flame:green', text: 'The flame burns green.', colour: '#3CA36C' },
  { key: 'meter:needle-reversed', text: 'The meter needle moves in reverse.', colour: '#C0392B' },
  { key: 'diode:knee', text: 'The diode begins conducting.', colour: '#2370D3' },
]

export const discoveriesKey = 'vlab.discoveries'

export function mergeDiscoveries(existing: Phenomenon[], observed: Phenomenon[]): Phenomenon[] {
  const map = new Map(existing.map(p => [p.key, p]))
  observed.forEach(p => { if (!map.has(p.key)) map.set(p.key, p) })
  return [...map.values()]
}

export function loadDiscoveries(): Phenomenon[] {
  try {
    const raw = localStorage.getItem(discoveriesKey)
    return raw ? JSON.parse(raw) as Phenomenon[] : []
  } catch { return [] }
}

export function saveDiscoveries(items: Phenomenon[]): void {
  try { localStorage.setItem(discoveriesKey, JSON.stringify(items)) } catch { /* private mode */ }
}
