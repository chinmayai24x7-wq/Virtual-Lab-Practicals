import { useState } from 'react'
import { useBench } from '../../bench/store'
import { usePersisted, TextField } from '../RecordBook'

/** What each reading row means, so the table matches how the exam is graded. */
function rowLabels(examId?: string): string[] {
  if (examId === 'C1' || examId === 'C2') return ['Trial 1: initial burette reading (mL)', 'Trial 1: final burette reading (mL)', 'Trial 2: initial burette reading (mL)', 'Trial 2: final burette reading (mL)', 'Concordant volume (mL)', 'Molarity of KMnO4 (M)']
  if (examId === 'C3') return ['Preliminary test 1', 'Preliminary test 2', 'Preliminary test 3', 'Note 4', 'Note 5', 'Note 6']
  return [1, 2, 3, 4, 5, 6].map(n => `Reading ${n}`)
}

export function RecordBook() {
  const bench = useBench()
  const [tab, setTab] = useState<'observations' | 'calculations'>('observations')
  const [observation, setObservation] = usePersisted('vlab.notebook.observation', '')
  const [inference, setInference] = usePersisted('vlab.notebook.inference', '')
  const [calculation, setCalculation] = usePersisted('vlab.notebook.calculation', '')
  const [table, setTable] = usePersisted<string[]>('vlab.notebook.table', ['', '', '', '', '', ''])
  const labels = rowLabels(bench.mode === 'exam' ? bench.examId : undefined)
  return <div className="record-book">
    <nav className="record-tabs" aria-label="Record book sections" role="tablist"><b>Record book</b>
      <button role="tab" aria-selected={tab === 'observations'} className={tab === 'observations' ? 'on' : ''} onClick={() => setTab('observations')}>Observations</button>
      <button role="tab" aria-selected={tab === 'calculations'} className={tab === 'calculations' ? 'on' : ''} onClick={() => setTab('calculations')}>Calculations</button></nav>
    {tab === 'observations' ? <div className="record-grid">
      <section><TextField label="Observation" value={observation} onChange={setObservation} rows={7} /><TextField label="Inference" value={inference} onChange={setInference} rows={5} /></section>
    </div> : <div className="record-grid">
      <section><h3>Readings</h3><table className="reading-table"><thead><tr><th>Row</th><th>What to enter</th><th>Value</th></tr></thead><tbody>{table.map((v, i) => <tr key={i}><td>{i + 1}</td><td>{labels[i]}</td><td><input aria-label={labels[i]} value={v} onChange={e => setTable(table.map((x, j) => j === i ? e.target.value : x))} /></td></tr>)}</tbody></table></section>
      <section><TextField label="Calculation" value={calculation} onChange={setCalculation} rows={9} /></section>
    </div>}
    <section className="action-journal"><h3>Neutral action journal</h3>{bench.journal.length ? <ol>{bench.journal.map((j, i) => <li key={i}><time>{j.t}s</time><span>{j.text}</span></li>)}</ol> : <p>No bench actions yet.</p>}</section>
  </div>
}
