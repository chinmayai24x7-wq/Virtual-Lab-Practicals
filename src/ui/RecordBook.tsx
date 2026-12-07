import { useRef, useState, type ReactNode } from 'react'
import type { MarkSheet } from '../core/scheme'
import type { PhysExperiment, PhysRecord } from '../physics/types'
import type { TitrationRecord } from '../chem/titration/grader'
import type { SaltRecord } from '../chem/salt/grader'
import { parseNumber } from '../core/units'
import { linearFit } from '../physics/graph/fit'
import { G } from '../physics/experiments/util'

export function usePersisted<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => { try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : init } catch { return init } })
  const set = (n: T | ((p: T) => T)) => setV(p => { const nv = typeof n === 'function' ? (n as (p: T) => T)(p) : n; try { localStorage.setItem(key, JSON.stringify(nv)) } catch { /* ignore */ } return nv })
  return [v, set]
}

const SYMBOLS = ['π', 'ρ', 'μ', 'θ', 'Ω', '√', '×', '−', '′', '²', '⁻¹', '°', '±', '≈']
export function TextField({ label, value, onChange, rows = 3, symbols, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; symbols?: boolean; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const ins = (s: string) => { const el = ref.current; if (!el) return onChange(value + s); const a = el.selectionStart, b = el.selectionEnd; onChange(value.slice(0, a) + s + value.slice(b)); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + s.length, a + s.length) }) }
  return (
    <label className="field">{label}
      <textarea ref={ref} value={value} rows={rows} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
      {symbols && <span className="symbols">{SYMBOLS.map(s => <button type="button" key={s} onClick={() => ins(s)} aria-label={`Insert ${s}`}>{s}</button>)}</span>}
    </label>
  )
}
export function DiagramField({ labels, onChange }: { labels: string[]; onChange: (l: string[]) => void }) {
  const [raw, setRaw] = useState(labels.join(', '))
  return <TextField label="Labels in my diagram" value={raw} rows={3} onChange={v => { setRaw(v); onChange(v.split(/[,;\n]/).map(s => s.trim()).filter(Boolean)) }} />
}
export function Line({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (<label className="field">{label}<input value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} /></label>)
}

export function Sheet({ title, tabs, onClose }: { title: string; tabs: { id: string; label: string; body: ReactNode }[]; onClose: () => void }) {
  const [tab, setTab] = useState(tabs[0].id)
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><h2 style={{ flex: 1 }}>{title}</h2><button className="btn" onClick={onClose}>Close</button></div>
        <div className="tabs" role="tablist">{tabs.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
        {tabs.find(t => t.id === tab)?.body}
      </div>
    </div>
  )
}

export function MarksPanel({ sheet, title, onClose, bestId }: { sheet: MarkSheet; title: string; onClose: () => void; bestId?: string }) {
  if (bestId) { try { const k = 'vlab.best.' + bestId; const old = Number(localStorage.getItem(k) ?? -1); if (sheet.total > old) localStorage.setItem(k, String(sheet.total)) } catch { /* ignore */ } }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Marks" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet marks">
        <div style={{ display: 'flex', alignItems: 'center' }}><h2 style={{ flex: 1 }}>{title}</h2><button className="btn" onClick={onClose}>Close</button></div>
        <div className="tot">{sheet.total} / {sheet.max}</div>
        <table><thead><tr><th>Row</th><th>Marks</th><th>Why</th></tr></thead><tbody>
          {sheet.rows.map(r => (<tr key={r.id}><td>{r.label}</td><td className={`mono ${r.earned === r.max ? 'full' : r.earned > 0 ? 'part' : 'none'}`}>{r.earned}/{r.max}</td><td>{r.reason}</td></tr>))}
        </tbody></table>
      </div>
    </div>
  )
}

// ---------------- Titration ----------------
export const EMPTY_TITRATION: TitrationRecord = { readings: [{ initial: '', final: '' }, { initial: '', final: '' }, { initial: '', final: '' }], concordant: '', formula: '', substitution: '', molarity: '', unit: '' }
export function TitrationBook({ rec, setRec, kind, onClose }: { rec: TitrationRecord; setRec: (r: TitrationRecord) => void; kind: 'FAS' | 'OXALIC'; onClose: () => void }) {
  const set = (p: Partial<TitrationRecord>) => setRec({ ...rec, ...p })
  const std = kind === 'FAS' ? 'ferrous ammonium sulphate (FAS)' : 'oxalic acid'
  return (
    <Sheet title="Record: titration of KMnO₄" onClose={onClose} tabs={[
      { id: 'table', label: 'Table', body: (<div>
        <p style={{ fontSize: 13, margin: '0 0 8px' }}>Burette: KMnO₄. Conical flask: 10 mL of 0.1 M {std} + 1 M H₂SO₄. Enter each burette reading you read from the scale (mL).</p>
        <table className="rec"><thead><tr><th>Trial</th><th>Final reading x (mL)</th><th>Initial reading y (mL)</th></tr></thead><tbody>
          {rec.readings.map((r, i) => (<tr key={i}><td>{i + 1}</td>
            <td><input className="cell mono" value={r.final} onChange={e => set({ readings: rec.readings.map((q, j) => (j === i ? { ...q, final: e.target.value } : q)) })} aria-label={`Final reading, trial ${i + 1}`} /></td>
            <td><input className="cell mono" value={r.initial} onChange={e => set({ readings: rec.readings.map((q, j) => (j === i ? { ...q, initial: e.target.value } : q)) })} aria-label={`Initial reading, trial ${i + 1}`} /></td></tr>))}
        </tbody></table>
        <button className="btn small" style={{ marginTop: 8 }} onClick={() => set({ readings: [...rec.readings, { initial: '', final: '' }] })}>Add a trial</button>
        <Line label="Concordant volume of KMnO₄, V₁ = (x − y) mL" value={rec.concordant} onChange={v => set({ concordant: v })} placeholder="e.g. 10.05" />
      </div>) },
      { id: 'calc', label: 'Calculation', body: (<div>
        <TextField label="Formula" symbols value={rec.formula} onChange={v => set({ formula: v })} rows={2} />
        <TextField label="Substitution" symbols value={rec.substitution} onChange={v => set({ substitution: v })} rows={2} />
      </div>) },
      { id: 'result', label: 'Result', body: (<div>
        <Line label="Molarity of KMnO₄ solution" value={rec.molarity} onChange={v => set({ molarity: v })} placeholder="e.g. 0.0201" />
        <Line label="Unit" value={rec.unit} onChange={v => set({ unit: v })} placeholder="M" />
      </div>) },
    ]} />
  )
}

// ---------------- Salt analysis ----------------
export const EMPTY_SALT: SaltRecord = { prelim: ['', '', ''], anion: '', cation: '', anionGroup: '', cationGroup: '', anionConfirm: '', cationConfirm: '' }
export function SaltBook({ rec, setRec, log, onClose }: { rec: SaltRecord; setRec: (r: SaltRecord) => void; log: { text: string }[]; onClose: () => void }) {
  const set = (p: Partial<SaltRecord>) => setRec({ ...rec, ...p })
  const names = ['State (crystalline / amorphous)', 'Colour (white / light pink)', 'Solubility in water (soluble / insoluble)']
  return (
    <Sheet title="Record: salt analysis" onClose={onClose} tabs={[
      { id: 'prelim', label: 'Preliminary tests', body: (<div>{names.map((n, i) => (<Line key={i} label={n} value={rec.prelim[i] ?? ''} onChange={v => set({ prelim: names.map((_, j) => (j === i ? v : rec.prelim[j] ?? '')) })} />))}</div>) },
      { id: 'anion', label: 'Acid radical', body: (<div>
        <Line label="Group of the anion (0, I, II, III …)" value={rec.anionGroup} onChange={v => set({ anionGroup: v })} />
        <Line label="Acid radical present" value={rec.anion} onChange={v => set({ anion: v })} placeholder="e.g. chloride" />
        <TextField label="Confirmatory test: reagent and observation" value={rec.anionConfirm} onChange={v => set({ anionConfirm: v })} />
      </div>) },
      { id: 'cation', label: 'Basic radical', body: (<div>
        <Line label="Group of the cation (0, I, II … VI)" value={rec.cationGroup} onChange={v => set({ cationGroup: v })} />
        <Line label="Basic radical present" value={rec.cation} onChange={v => set({ cation: v })} placeholder="e.g. barium" />
        <TextField label="Confirmatory test: reagent and observation" value={rec.cationConfirm} onChange={v => set({ cationConfirm: v })} />
      </div>) },
      { id: 'log', label: 'Tests done so far', body: (<ol style={{ fontSize: 13, lineHeight: 1.5 }}>{log.length ? log.map((l, i) => <li key={i}>{l.text}</li>) : <li>No tests yet.</li>}</ol>) },
    ]} />
  )
}

// ---------------- Physics ----------------
export const emptyPhys = (exp: PhysExperiment): PhysRecord => ({ principle: '', formula: '', diagramLabels: [], tableHeaders: exp.columns.map(() => ''), rows: [], calculation: '', resultValue: '', resultUnit: '' })
function derive(exp: PhysExperiment, rows: Record<string, string>[], key: string): number[] {
  return rows.map(r => { const get = (k: string) => parseNumber(r[k] ?? ''); if (key === 'T') { const m = get('M'); return m === null ? NaN : m * G } if (key === 'l2') { const l = get('l'); return l === null ? NaN : l * l } return get(key) ?? NaN })
}
function Plot({ exp, rows }: { exp: PhysExperiment; rows: Record<string, string>[] }) {
  const g = exp.graph; if (!g) return null
  const xs = derive(exp, rows, g.x), ys = derive(exp, rows, g.y); const pts = xs.map((x, i) => [x, ys[i]] as const).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
  if (pts.length < 2) return <p style={{ fontSize: 13 }}>Fill in at least two complete rows in the table to plot {g.title}.</p>
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]))
  const padx = (x1 - x0) * 0.1 || 1, pady = (y1 - y0) * 0.1 || 1; const W = 420, H = 280, L = 52, B = 36
  const sx = (v: number) => L + ((v - (x0 - padx)) / (x1 - x0 + 2 * padx)) * (W - L - 10), sy = (v: number) => H - B - ((v - (y0 - pady)) / (y1 - y0 + 2 * pady)) * (H - B - 10)
  const fit = linearFit(pts.map(p => p[0]), pts.map(p => p[1]))
  const tick = (a: number, b: number, n = 5) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 460, background: '#fff', border: '1px solid var(--line)', borderRadius: 8 }} role="img" aria-label={g.title}>
      {tick(x0 - padx, x1 + padx).map((v, i) => (<g key={'x' + i}><line x1={sx(v)} x2={sx(v)} y1={10} y2={H - B} stroke="#E5EAEE" /><text x={sx(v)} y={H - B + 14} fontSize={9} textAnchor="middle" fill="#1F2A4D">{Number(v.toPrecision(3))}</text></g>))}
      {tick(y0 - pady, y1 + pady).map((v, i) => (<g key={'y' + i}><line x1={L} x2={W - 10} y1={sy(v)} y2={sy(v)} stroke="#E5EAEE" /><text x={L - 4} y={sy(v) + 3} fontSize={9} textAnchor="end" fill="#1F2A4D">{Number(v.toPrecision(3))}</text></g>))}
      <line x1={L} x2={L} y1={10} y2={H - B} stroke="#1F2A4D" /><line x1={L} x2={W - 10} y1={H - B} y2={H - B} stroke="#1F2A4D" />
      {g.kind === 'line' && Number.isFinite(fit.slope) && <line x1={sx(x0)} y1={sy(fit.intercept + fit.slope * x0)} x2={sx(x1)} y2={sy(fit.intercept + fit.slope * x1)} stroke="#3F8FD2" strokeWidth={1.3} />}
      {g.kind !== 'line' && <polyline fill="none" stroke="#3F8FD2" strokeWidth={1.3} points={[...pts].sort((a, b) => a[0] - b[0]).map(p => `${sx(p[0])},${sy(p[1])}`).join(' ')} />}
      {pts.map((p, i) => <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={3.2} fill="#E0568C" />)}
      <text x={(L + W) / 2} y={H - 4} fontSize={10} textAnchor="middle" fill="#1F2A4D">{g.xLabel}</text>
      <text x={12} y={H / 2} fontSize={10} textAnchor="middle" fill="#1F2A4D" transform={`rotate(-90 12 ${H / 2})`}>{g.yLabel}</text>
    </svg>
  )
}
export function PhysBook({ exp, rec, setRec, truthGiven, onClose }: { exp: PhysExperiment; rec: PhysRecord; setRec: (r: PhysRecord) => void; truthGiven: { label: string; value: string }[]; onClose: () => void }) {
  const set = (p: Partial<PhysRecord>) => setRec({ ...rec, ...p })
  const setCell = (i: number, k: string, v: string) => { const rows = [...rec.rows]; while (rows.length <= i) rows.push({}); rows[i] = { ...rows[i], [k]: v }; set({ rows }) }
  const nRows = Math.max(rec.rows.length, exp.minRows, exp.setting.values.length)
  return (
    <Sheet title={`Record: ${exp.title}`} onClose={onClose} tabs={[
      { id: 'principle', label: 'Principle', body: (<div><p style={{ fontSize: 13 }}><b>Aim:</b> {exp.aim}</p><TextField label="Principle of the experiment" value={rec.principle} onChange={v => set({ principle: v })} rows={4} /></div>) },
      { id: 'formula', label: 'Formula', body: (<TextField label="Formula, and the meaning of each term" symbols value={rec.formula} onChange={v => set({ formula: v })} rows={4} placeholder="Write the formula, then ‘where …’ and explain each term" />) },
      { id: 'diagram', label: 'Diagram', body: (<div><p style={{ fontSize: 13 }}>Draw the figure/circuit/ray diagram in your notebook. Here, list the parts you labelled (comma separated). Look at the 3D set-up on the bench for reference.</p><DiagramField labels={rec.diagramLabels} onChange={l => set({ diagramLabels: l })} /></div>) },
      { id: 'table', label: 'Table', body: (<div>
        {truthGiven.length > 0 && <p style={{ fontSize: 13, margin: '0 0 8px' }}>{truthGiven.map(g => `${g.label}: ${g.value}`).join(' · ')}</p>}
        <table className="rec"><thead><tr><th>#</th>{exp.columns.map((c, j) => (<th key={c.key}><input className="cell" value={rec.tableHeaders[j] ?? ''} placeholder="Column heading" aria-label={`Heading for column ${j + 1}`} onChange={e => set({ tableHeaders: exp.columns.map((_, q) => (q === j ? e.target.value : rec.tableHeaders[q] ?? '')) })} /></th>))}</tr></thead>
          <tbody>{Array.from({ length: nRows }).map((_, i) => (<tr key={i}><td>{i + 1}</td>{exp.columns.map(c => (<td key={c.key}><input className="cell mono" value={rec.rows[i]?.[c.key] ?? ''} aria-label={`Row ${i + 1} ${c.label}`} onChange={e => setCell(i, c.key, e.target.value)} /></td>))}</tr>))}</tbody></table>
        <button className="btn small" style={{ marginTop: 8 }} onClick={() => set({ rows: Array.from({ length: nRows + 1 }, (_, i) => rec.rows[i] ?? {}) })}>Add a row</button>
      </div>) },
      { id: 'calc', label: exp.graph ? 'Graph and calculation' : 'Calculation', body: (<div>{exp.graph && <Plot exp={exp} rows={rec.rows} />}<TextField label="Substitution and calculation" symbols value={rec.calculation} onChange={v => set({ calculation: v })} rows={5} /></div>) },
      { id: 'result', label: 'Result', body: (<div><p style={{ fontSize: 13 }}>{exp.answerLabel}</p><Line label="Value" value={rec.resultValue} onChange={v => set({ resultValue: v })} placeholder="e.g. 0.105" /><Line label="Unit" value={rec.resultUnit} onChange={v => set({ resultUnit: v })} placeholder={exp.answerUnit || '(no unit)'} /></div>) },
    ]} />
  )
}
