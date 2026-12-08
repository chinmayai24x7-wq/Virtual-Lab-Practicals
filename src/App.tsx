import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CATALOG, getExamContext, useBench } from './bench/store'
import { rt } from './bench/runtime'
import { parseRoute } from './ui/router'
import { DISCOVERY_CATALOG, loadDiscoveries, mergeDiscoveries, saveDiscoveries, type Phenomenon } from './progress/discoveries'
import { loadProgress, saveProgress, readiness } from './progress/progress'
import { PHYSICS, physicsById } from './physics/registry'
import { RecordBook } from './ui/v2/RecordBook'
import { NOT_MODELLED } from './sim/chem'
import { gradeTitration, type TitrationRecord } from './chem/titration/grader'
import type { TitrationTruth } from './chem/titration/model'
import { gradeSalt, type SaltRecord } from './chem/salt/grader'
import { gradePhysics } from './physics/grade'
import type { PhysRecord } from './physics/types'
import { EventLog, type LogEvent } from './core/eventLog'

type SheetName = 'notebook' | 'shelf' | 'settings' | 'discoveries' | 'explain' | 'about' | 'shortcuts' | 'submit' | null

const Workbench = lazy(() => import('./labs/Workbench').then(module => ({ default: module.default })))

function Icon({ name }: { name: 'back' | 'book' | 'settings' | 'grid' | 'search' | 'close' }) {
  const paths: Record<string, ReactNode> = {
    back: <path d="M15 18l-6-6 6-6M9 12h12" />,
    book: <><path d="M4 5.5A2.5 2.5 0 014.5 3H11a2 2 0 012 2v16a2 2 0 00-2-2H4.5A2.5 2.5 0 014 16.5z" /><path d="M13 5a2 2 0 012-2h4.5A2.5 2.5 0 0122 5.5v11A2.5 2.5 0 0119.5 19H15a2 2 0 00-2 2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6v.2h-2.6V20a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 00.3-1.9A1.7 1.7 0 006.4 14H6v-2.6h.4A1.7 1.7 0 008 10.4a1.7 1.7 0 00-.3-1.9l-.1-.1L9.4 6.6l.1.1A1.7 1.7 0 0011.4 7a1.7 1.7 0 001-1.6v-.2H15v.2a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1h.2V14H21a1.7 1.7 0 00-1.6 1z" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    search: <><circle cx="11" cy="11" r="6" /><path d="M16 16l5 5" /></>,
    close: <path d="M6 6l12 12M18 6L6 18" />,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return <div className="modal" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className={`sheet${wide ? ' sheet-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
    <header className="sheet-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label={`Close ${title}`}><Icon name="close" /></button></header>{children}
  </section></div>
}

function Home() {
  const bench = useBench()
  const hasResume = bench.items.length > 0 || bench.journal.length > 0
  const [discoveries, setDiscoveries] = useState(loadDiscoveries)
  useEffect(() => { const found = mergeDiscoveries(discoveries, bench.phenomena); if (found.length !== discoveries.length) { saveDiscoveries(found); setDiscoveries(found) } }, [bench.phenomena])
  const go = (hash: string) => { location.hash = hash }
  const ids = ['C1', 'C2', 'C3', 'P1', 'P2', 'P5', 'P7', 'P13']
  return <main className="home">
    <header className="home-head"><div className="brand-mark" aria-hidden="true"><span /><span /><span /></div><span>Virtual Lab</span></header>
    <div className="home-grid">
      <section className="subject-hero">
        <div className="hero-bench" aria-label="Live chemistry bench"><div className="hero-rack" /><div className="hero-flask"><span /></div><div className="hero-bottle hero-bottle-blue" /><div className="hero-bottle hero-bottle-violet" /><div className="hero-tube" /></div>
        <div className="hero-copy"><p>II PUC practicals</p><h1>A real bench.<br />Your own method.</h1><p className="hero-lede">Mix, measure, wire and observe. The apparatus stays honest; there are no answers in the room.</p></div>
      </section>
      <section className="doors" aria-label="Choose a lab">
        <button className="door door-chem" onClick={() => go('#/free/chem')}><span><b>Free Chemistry</b><small>Open bench</small></span><span className="door-arrow">→</span></button>
        <button className="door door-phys" onClick={() => go('#/free/phys')}><span><b>Free Physics</b><small>Circuits and optics</small></span><span className="door-arrow">→</span></button>
        <button className="door door-exam" onClick={() => go('#/C1/exam')}><span><b>Exam practice</b><small>C1-C3 · P1-P13</small></span><span className="door-arrow">→</span></button>
      </section>
    </div>
    {hasResume && <button className="resume" onClick={() => go(bench.mode === 'free-chem' ? '#/free/chem' : bench.mode === 'free-phys' ? '#/free/phys' : bench.examId ? `#/${bench.examId}/exam` : '#/C1/exam')}><span>Unfinished bench</span><b>Resume exactly where you left off</b><span className="resume-time">{bench.journal.length} actions</span></button>}
    <section className="readiness">
      <div className="section-heading"><h2>Exam readiness</h2><button onClick={() => go('#/C1/exam')}>View C1-C3 / P1-P13</button></div>
      <div className="progress-grid">{ids.map(id => {
        const p = loadProgress(id); const exp = physicsById(id); const name = exp?.title ?? ({ C1: 'Titration: KMnO4 vs FAS', C2: 'Titration: KMnO4 vs oxalic acid', C3: 'Salt analysis' } as Record<string, string>)[id] ?? id
        const pc = readiness(p.bestMarks, p.practisedMs)
        return <article className="progress-card" key={id}><header><b>{id}</b><span>{p.bestMarks == null ? 'Not practised' : `Best ${p.bestMarks}`}</span></header><p>{name}</p><div className="progress-track" aria-label={`${pc}% ready`}><span style={{ width: `${pc}%` }} /></div><small>{pc}% ready</small></article>
      })}</div>
    </section>
  </main>
}

function ShelfPanel({ onSpawn }: { onSpawn: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const groups = ['glassware', 'heating', 'reagents', 'electrical', 'optical', 'measuring', 'misc'] as const
  const filtered = CATALOG.filter(c => c.name.toLowerCase().includes(query.toLowerCase()))
  return <div className="shelf-panel"><label className="search-box"><Icon name="search" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search apparatus" aria-label="Search apparatus" /></label>
    {groups.map(group => { const items = filtered.filter(c => c.group === group); if (!items.length) return null
      return <section className="catalog-group" key={group}><h3>{group}</h3><div>{items.map(item => <button key={item.id} onClick={() => onSpawn(item.id)}><span className="apparatus-dot" /><span>{item.name}</span><small>{item.id}</small></button>)}</div></section>
    })}
  </div>
}

function SettingsPanel({ onAbout }: { onAbout: () => void }) {
  const bench = useBench()
  const [explain, setExplain] = useState(() => localStorage.getItem('vlab.explain') !== 'off')
  const [sound, setSound] = useState(() => localStorage.getItem('vlab.sound') === 'on')
  const [motion, setMotion] = useState(() => localStorage.getItem('vlab.motion') === 'reduce')
  const [large, setLarge] = useState(() => localStorage.getItem('vlab.text') === 'large')
  useEffect(() => {
    document.documentElement.classList.toggle('text-large', large)
    document.documentElement.classList.toggle('reduce-motion', motion)
    localStorage.setItem('vlab.text', large ? 'large' : 'normal')
    localStorage.setItem('vlab.motion', motion ? 'reduce' : 'normal')
  }, [large, motion])
  const toggleExplain = () => { const next = !explain; setExplain(next); localStorage.setItem('vlab.explain', next ? 'on' : 'off') }
  return <div className="settings-list">
    <fieldset><legend>Quality</legend>{(['auto', 'low', 'medium', 'high'] as const).map(q => <button key={q} className={q === 'auto' ? '' : bench.quality === q ? 'on' : ''} onClick={() => bench.setQuality(q === 'auto' ? bench.quality : q)}>{q}</button>)}</fieldset>
    <label><span><b>Explain my bench</b><small>Post-hoc only; never in exam mode</small></span><input type="checkbox" checked={explain && bench.mode !== 'exam'} disabled={bench.mode === 'exam'} onChange={toggleExplain} /></label>
    <label><span><b>Sound</b><small>Glass, pour and burner cues</small></span><input type="checkbox" checked={sound} onChange={() => { setSound(!sound); localStorage.setItem('vlab.sound', !sound ? 'on' : 'off') }} /></label>
    <label><span><b>Reduced motion</b><small>Keep the interface still</small></span><input type="checkbox" checked={motion} onChange={() => setMotion(!motion)} /></label>
    <label><span><b>Larger text</b><small>Increase shell text</small></span><input type="checkbox" checked={large} onChange={() => setLarge(!large)} /></label>
    <button className="about-link" onClick={onAbout}>About the simulation</button>
  </div>
}

function Discoveries() {
  const bench = useBench()
  const found = mergeDiscoveries(loadDiscoveries(), bench.phenomena)
  useEffect(() => saveDiscoveries(found), [found])
  return <div className="discoveries"><p className="discovery-count"><b>{found.length}</b> / {DISCOVERY_CATALOG.length} observed</p><div className="discovery-grid">{DISCOVERY_CATALOG.map(card => {
    const item = found.find(p => p.key === card.key)
    return <article className={item ? 'found' : 'locked'}><div className="swatch" style={item ? { background: card.colour } : undefined} /><b>{item ? 'Observed' : 'Not observed'}</b><p>{item ? card.text : 'Sensory detail hidden'}</p></article>
  })}</div></div>
}

function Debrief({ onClose }: { onClose: () => void }) {
  const bench = useBench()
  const ctx = getExamContext()
  const journal = bench.journal
  const sheet = useMemo(() => {
    if (!ctx) return null
    const log = new EventLog()
    const ctxLog = ctx.log as LogEvent[]
    ctxLog.forEach(event => log.push(event.kind, event.data))
    if (/^C[12]$/.test(ctx.examId)) {
      const table = (() => { try { return JSON.parse(localStorage.getItem('vlab.notebook.table') ?? '[]') as string[] } catch { return [] } })()
      const record: TitrationRecord = {
        readings: [{ initial: table[0] ?? '', final: table[1] ?? '' }, { initial: table[2] ?? '', final: table[3] ?? '' }],
        concordant: table[4] ?? '', formula: '', substitution: '', molarity: table[5] ?? '',
        unit: 'M',
      }
      return gradeTitration(record, ctx.truth as TitrationTruth, log)
    }
    if (ctx.examId === 'C3') {
      const prelim = (() => { try { return JSON.parse(localStorage.getItem('vlab.notebook.table') ?? '[]') as string[] } catch { return [] } })()
      const saltRecord: SaltRecord = { prelim: prelim.slice(0, 3), anion: '', cation: '', anionGroup: '', cationGroup: '', anionConfirm: '', cationConfirm: '' }
      return gradeSalt(saltRecord, ctx.truth as never, log)
    }
    const exp = physicsById(ctx.examId)
    if (exp) {
      const record: PhysRecord = { principle: '', formula: '', diagramLabels: [], tableHeaders: exp.columns.map(c => c.label), rows: [], calculation: '', resultValue: '', resultUnit: '' }
      return gradePhysics(exp, record, ctx.truth as Record<string, number>, log)
    }
    return null
  }, [ctx?.examId, ctx?.seed])
  useEffect(() => {
    if (!ctx || !sheet) return
    const previous = loadProgress(ctx.examId)
    saveProgress({ ...previous, bestMarks: Math.max(previous.bestMarks ?? 0, sheet.total), practisedMs: previous.practisedMs + 1 })
  }, [ctx, sheet])
  return <Modal title="Exam debrief" onClose={onClose} wide>
    <div className="debrief-hero"><span>Attempt complete</span><h3>What you did well</h3><p>{journal.length ? 'You kept a trace of your actions and measurements.' : 'A complete record helps examiners understand your method.'}</p></div>
    <div className="debrief-grid"><section><h3>Mark scheme</h3>{sheet ? <><b className="mark-total">{sheet.total} / {sheet.max}</b><table className="mark-table"><tbody>{sheet.rows.map(row => <tr key={row.id}><td>{row.label}</td><td>{row.earned}/{row.max}</td></tr>)}</tbody></table></> : <div className="mark-placeholder"><b>{ctx ? 'KSEAB context available' : 'Record unavailable'}</b><p>Complete the record book before submitting for a graded debrief.</p></div>}</section><section><h3>What to fix</h3>{sheet ? sheet.rows.filter(row => row.earned < row.max).map(row => <p key={row.id}><b>{row.label}</b><br />{row.reason}</p>) : <p>Compare your table, units and observations with the record book.</p>}</section></div>
    <section className="replay"><h3>Action replay</h3><ol>{journal.length ? journal.map((j, i) => <li key={i}><time>{j.t}s</time><span>{j.text}</span></li>) : <li><span>No actions recorded.</span></li>}</ol></section>
  </Modal>
}

export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const [sheet, setSheet] = useState<SheetName>(null)
  const [onboarding, setOnboarding] = useState(false)
  const [step, setStep] = useState(0)
  const bench = useBench()
  useEffect(() => {
    const onHash = () => setRoute(parseRoute(location.hash))
    window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (route.kind === 'home') return
    if (route.kind === 'free') bench.boot(route.subject === 'chem' ? 'free-chem' : 'free-phys', Date.now() % 2147483647)
    else bench.boot('exam', route.kind === 'exam' ? 1 : Math.floor(Math.random() * 2147483647), route.examId)
    if (localStorage.getItem('vlab.onboarding') !== 'done') setOnboarding(true)
  }, [route.kind, route.kind === 'free' ? route.subject : route.kind === 'exam' ? route.examId : 'lab'])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === '?' || (e.shiftKey && e.key === '/')) setSheet('shortcuts'); if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) setSheet('notebook') }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [])
  const closeOnboarding = () => { localStorage.setItem('vlab.onboarding', 'done'); setOnboarding(false) }

  if (route.kind === 'home') return <Home />

  const exam = route.kind === 'exam' || (route.kind === 'lab' && route.mode === 'exam')
  const title = exam ? route.examId : route.kind === 'free' ? (route.subject === 'chem' ? 'Free Chemistry' : 'Free Physics') : route.examId
  return <div className="lab-app">
    <header className="lab-topbar"><button className="icon-button" onClick={() => { location.hash = '#/' }} aria-label="Back home"><Icon name="back" /></button><h1>{title}</h1>{exam && <time className="exam-timer" role="timer">02:00:00</time>}
      <div className="top-actions"><button className="icon-button" onClick={() => setSheet('discoveries')} aria-label="Discoveries">◎</button><button className="icon-button" onClick={() => setSheet('notebook')} aria-label="Notebook"><Icon name="book" /></button><button className="icon-button" onClick={() => setSheet('settings')} aria-label="Settings"><Icon name="settings" /></button></div>
    </header>
    <main className="lab-stage"><Suspense fallback={<div className="bench-loading" role="status">Preparing the bench…</div>}><Workbench mode={bench.mode} examId={bench.examId} seed={bench.seed} quality={bench.quality} /></Suspense>
      <aside className="shelf"><header><span>Apparatus</span><button onClick={() => setSheet('shelf')} aria-label="Open apparatus shelf"><Icon name="grid" /></button></header><ShelfPanel onSpawn={id => useBench.getState().spawn(id)} /></aside>
      {bench.mode !== 'exam' && localStorage.getItem('vlab.explain') !== 'off' && <button className="explain-bench" onClick={() => setSheet('explain')}>Explain my bench</button>}
      {exam && <button className="submit-exam" onClick={() => setSheet('submit')}>Submit exam</button>}
    </main>
    {sheet === 'notebook' && <Modal title="Record book" onClose={() => setSheet(null)} wide><RecordBook /></Modal>}
    {sheet === 'shelf' && <Modal title="Apparatus shelf" onClose={() => setSheet(null)}><ShelfPanel onSpawn={id => useBench.getState().spawn(id)} /></Modal>}
    {sheet === 'settings' && <Modal title="Settings" onClose={() => setSheet(null)}><SettingsPanel onAbout={() => setSheet('about')} /></Modal>}
    {sheet === 'discoveries' && <Modal title="Discoveries" onClose={() => setSheet(null)}><Discoveries /></Modal>}
    {sheet === 'shortcuts' && <Modal title="Keyboard shortcuts" onClose={() => setSheet(null)}><div className="shortcut-list"><p><kbd>N</kbd> Notebook</p><p><kbd>Esc</kbd> Close panel</p><p><kbd>?</kbd> Shortcuts</p></div></Modal>}
    {sheet === 'explain' && <Modal title="Explain my bench" onClose={() => setSheet(null)}><div className="bench-explanation">{rt.chem.vessels().flatMap(vessel => rt.chem.explain(vessel.id)).length ? rt.chem.vessels().flatMap(vessel => rt.chem.explain(vessel.id)).map((line, i) => <p key={i}>{line}</p>) : <p>No vessel has enough post-lab state to explain yet.</p>}</div></Modal>}
    {sheet === 'about' && <Modal title="About the simulation" onClose={() => setSheet(null)}><div className="about-sim"><p>The post-hoc explanation describes what has already happened. It cannot predict or suggest what to do next.</p><h3>NOT_MODELLED</h3><ul>{NOT_MODELLED.map(limit => <li key={limit}>{limit}</li>)}</ul></div></Modal>}
    {sheet === 'submit' && <Debrief onClose={() => setSheet(null)} />}
    {onboarding && <Onboarding step={step} setStep={setStep} onClose={closeOnboarding} />}
  </div>
}

function Onboarding({ step, setStep, onClose }: { step: number; setStep: (n: number) => void; onClose: () => void }) {
  const steps = [{ title: 'Pick it up', text: 'Open the shelf and place an object on the bench.' }, { title: 'Pour carefully', text: 'Carry a liquid vessel over another vessel and tilt it.' }, { title: 'Complete a circuit', text: 'Choose electrical parts, then connect matching terminals.' }]
  return <Modal title="Three controls" onClose={onClose}><div className="onboarding"><span>{step + 1} / 3</span><h3>{steps[step].title}</h3><p>{steps[step].text}</p><div><button onClick={onClose}>Skip</button><button className="primary" onClick={() => step === 2 ? onClose() : setStep(step + 1)}>{step === 2 ? 'Finish' : 'Next'}</button></div></div></Modal>
}
