export const EXAM_MS = 7_200_000
export function remainingMs(startedAt: number, now: number, limitMs = EXAM_MS): number { return Math.max(0, limitMs - (now - startedAt)) }
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)); const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}
