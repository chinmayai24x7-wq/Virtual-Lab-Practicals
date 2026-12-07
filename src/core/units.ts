/** Parse a student-typed number. Accepts comma decimals and a trailing unit. Returns null if not a finite number. */
export function parseNumber(s: string): number | null {
  if (typeof s !== 'string') return null
  const t = s.trim().replace(/,/g, '.').replace(/\s*(mol\s*\/\s*l|mol\s*l-?1|mol\s*dm-?3|mol\/dm3|mL|ml|cm3|cm³|cm|ohm m|ohm|Ω|V|A|mA|µA|m|N|Hz|M|kg|g|°|deg)\s*$/i, '').trim()
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
