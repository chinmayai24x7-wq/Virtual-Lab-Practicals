/** Normalise student-typed text/formulae so keyboard ASCII matches the printed symbols. */
export function normText(s: string): string {
  return s.toLowerCase()
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/[×·*]/g, '')
    .replace(/√|sqrt/g, '√')
    .replace(/pi|π/g, 'π')
    .replace(/mu|μ|µ/g, 'μ')
    .replace(/theta|θ/g, 'θ')
    .replace(/rho|ρ/g, 'ρ')
    .replace(/['’′`]|prime/g, '′')
    .replace(/\^2|²/g, '2')
    .replace(/degrees?|deg\b/g, '°')
    .replace(/hertz/g, 'hz')
    .replace(/ohms?|Ω|Ω/gi, 'ω')
    .replace(/⁻¹|\^-1/g, '-1')
    .replace(/\[/g, '(').replace(/\]/g, ')')
    .replace(/[\s_.,;:{}]/g, '')
}
