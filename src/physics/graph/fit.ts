export function linearFit(xs: number[], ys: number[]): { slope: number; intercept: number; r2: number } {
  const n = xs.length; if (n < 2) return { slope: NaN, intercept: NaN, r2: NaN }
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n
  let sxx = 0, sxy = 0, syy = 0
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2 }
  const slope = sxy / sxx, intercept = my - slope * mx
  return { slope, intercept, r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy) }
}
/** Slope triangle on a fitted line over [x0,x1]: AB (rise), BC (run), slope. */
export function slopeTriangle(xs: number[], ys: number[]): { AB: number; BC: number; slope: number } {
  const f = linearFit(xs, ys); const x0 = Math.min(...xs), x1 = Math.max(...xs)
  return { AB: f.slope * (x1 - x0), BC: x1 - x0, slope: f.slope }
}
/** x where (ys - xs) changes sign, by linear interpolation. Used for u = v crossing. */
export function crossing(xs: number[], ys: number[]): number | null {
  for (let i = 0; i < xs.length - 1; i++) {
    const a = ys[i] - xs[i], b = ys[i + 1] - xs[i + 1]
    if (a === 0) return xs[i]
    if (a * b < 0) return xs[i] + (xs[i + 1] - xs[i]) * (a / (a - b))
  }
  return null
}
