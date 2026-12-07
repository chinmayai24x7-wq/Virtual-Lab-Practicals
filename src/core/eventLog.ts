export type LogEvent = { i: number; kind: string; data?: Record<string, unknown> }
export class EventLog {
  private ev: LogEvent[] = []
  private key: string | null = null
  /** Log that survives a page reload (saved under localStorage `key`). */
  static restore(key: string): EventLog {
    const l = new EventLog(); l.key = key
    try { const raw = localStorage.getItem(key); if (raw) l.ev = JSON.parse(raw) as LogEvent[] } catch { /* ignore */ }
    return l
  }
  push(kind: string, data?: Record<string, unknown>): void {
    this.ev.push({ i: this.ev.length, kind, data })
    if (this.key) { try { localStorage.setItem(this.key, JSON.stringify(this.ev)) } catch { /* ignore */ } }
  }
  all(): readonly LogEvent[] { return this.ev }
  has(kind: string, pred?: (e: LogEvent) => boolean): boolean { return this.ev.some(e => e.kind === kind && (!pred || pred(e))) }
  firstIndex(kind: string): number { return this.ev.findIndex(e => e.kind === kind) }
  count(kind: string, pred?: (e: LogEvent) => boolean): number { return this.ev.filter(e => e.kind === kind && (!pred || pred(e))).length }
}
