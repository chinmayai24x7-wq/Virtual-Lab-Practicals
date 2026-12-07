export type LogEvent = { i: number; kind: string; data?: Record<string, unknown> }
export class EventLog {
  private ev: LogEvent[] = []
  push(kind: string, data?: Record<string, unknown>): void { this.ev.push({ i: this.ev.length, kind, data }) }
  all(): readonly LogEvent[] { return this.ev }
  has(kind: string, pred?: (e: LogEvent) => boolean): boolean { return this.ev.some(e => e.kind === kind && (!pred || pred(e))) }
  firstIndex(kind: string): number { return this.ev.findIndex(e => e.kind === kind) }
  count(kind: string, pred?: (e: LogEvent) => boolean): number { return this.ev.filter(e => e.kind === kind && (!pred || pred(e))).length }
}
