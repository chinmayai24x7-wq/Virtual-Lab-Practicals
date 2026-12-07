export type RowResult = { id: string; label: string; max: number; earned: number; reason: string }
export type MarkSheet = { rows: RowResult[]; total: number; max: number }
export function row(id: string, label: string, max: number, earned: number, reason: string): RowResult {
  return { id, label, max, earned: Math.max(0, Math.min(max, earned)), reason }
}
export function makeSheet(rows: RowResult[]): MarkSheet {
  return { rows, total: rows.reduce((a, r) => a + r.earned, 0), max: rows.reduce((a, r) => a + r.max, 0) }
}
