export type ExperimentProgress = { id: string; bestMarks: number | null; practisedMs: number; readiness: number }
const key = (id: string) => `vlab.progress.${id}`

export function loadProgress(id: string): ExperimentProgress {
  try {
    const raw = localStorage.getItem(key(id))
    if (raw) return JSON.parse(raw) as ExperimentProgress
  } catch { /* ignore */ }
  return { id, bestMarks: null, practisedMs: 0, readiness: 0 }
}

export function saveProgress(p: ExperimentProgress): void {
  try { localStorage.setItem(key(p.id), JSON.stringify(p)) } catch { /* private mode */ }
}

export function readiness(bestMarks: number | null, practisedMs: number): number {
  const marks = bestMarks == null ? 0 : Math.min(1, bestMarks / 10)
  const time = Math.min(1, practisedMs / (45 * 60 * 1000))
  return Math.round((marks * 0.75 + time * 0.25) * 100)
}
