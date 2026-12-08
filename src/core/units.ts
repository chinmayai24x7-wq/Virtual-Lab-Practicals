const UNIT = /\s*(mol\s*\/\s*l|mol\s*l-?1|mol\s*dm-?3|mol\/dm3|mL|ml|cm3|cm³|cm|ohm[\s-]*m|Ω[\s-]*m|ohm\/m|Ω\/m|ohm|Ω|A\/div|mA|µA|Hz|kg|V|A|m|N|M|g|°|deg)\s*$/i
/** Parse a student-typed number: comma decimals, 4,000 style thousands, powers of ten and a trailing unit. Returns null if not a finite number. */
export function parseNumber(s: string): number | null {
  if (typeof s !== 'string') return null
  let t = s.trim().replace(/\u2212/g, '-').replace(UNIT, '').trim()
  t = t.replace(/10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/, (_, e: string) => '10^' + e.normalize('NFKC').replace(/\u2212/g, '-'))
  const thousands = /^[-+]?[1-9]\d{0,2}(,\d{2,3})*,\d{3}(?!\d)/.test(t)
  t = t.replace(/,/g, thousands ? '' : '.')
  const power = /^(?:([-+]?(?:\d+\.?\d*|\.\d+))\s*[x×*]\s*)?10\s*\^\s*\(?([-+]?\d+)\)?$/i.exec(t)
  if (power) t = `${power[1] ?? 1}e${power[2]}`
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
