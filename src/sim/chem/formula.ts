/** Molar mass from a chemical formula, e.g. 'Ca3(PO4)2', 'MgNH4PO4·6H2O', 'Pb(CH3COO)2'. IUPAC 2021 atomic weights. */
const AW: Record<string, number> = {
  H: 1.008, Li: 6.94, C: 12.011, N: 14.007, O: 15.999, Na: 22.99, Mg: 24.305, Al: 26.982, P: 30.974, S: 32.06, Cl: 35.45,
  K: 39.098, Ca: 40.078, Cr: 51.996, Mn: 54.938, Fe: 55.845, Cu: 63.546, Zn: 65.38, Br: 79.904, Sr: 87.62, Ag: 107.868,
  I: 126.904, Ba: 137.327, Hg: 200.59, Pb: 207.2,
}
const cache = new Map<string, number>()

export function molarMass(formula: string): number {
  const hit = cache.get(formula); if (hit !== undefined) return hit
  let total = 0
  for (const part of formula.split(/[·.]/)) {
    const m = /^(\d+)(.*)$/.exec(part)
    const k = m ? Number(m[1]) : 1
    total += k * parseGroup(m ? m[2] : part)
  }
  cache.set(formula, total)
  return total
}

function parseGroup(s: string): number {
  let i = 0
  const read = (): number => {
    let sum = 0
    while (i < s.length && s[i] !== ')') {
      let v: number
      if (s[i] === '(') { i++; v = read(); i++ }
      else {
        const m = /^[A-Z][a-z]?/.exec(s.slice(i)); if (!m) throw new Error(`bad formula ${s}`)
        const w = AW[m[0]]; if (w === undefined) throw new Error(`unknown element ${m[0]}`)
        v = w; i += m[0].length
      }
      const n = /^\d+/.exec(s.slice(i)); if (n) { v *= Number(n[0]); i += n[0].length }
      sum += v
    }
    return sum
  }
  return read()
}
