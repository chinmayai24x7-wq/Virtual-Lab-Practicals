import { useState } from 'react'
import { useBench } from '../../bench/store'
import { usePersisted, TextField } from '../RecordBook'

export function RecordBook() {
  const bench = useBench()
  const [observation, setObservation] = usePersisted('vlab.notebook.observation', '')
  const [inference, setInference] = usePersisted('vlab.notebook.inference', '')
  const [table, setTable] = usePersisted<string[]>('vlab.notebook.table', ['', '', '', '', '', ''])
  return <div className="record-book">
    <nav className="record-tabs" aria-label="Record book sections"><b>Record book</b><span>Observations</span><span>Calculations</span></nav>
    <div className="record-grid">
      <section><TextField label="Observation" value={observation} onChange={setObservation} rows={7} /><TextField label="Inference" value={inference} onChange={setInference} rows={5} /></section>
      <section><h3>Readings</h3><table className="reading-table"><thead><tr><th>Row</th><th>Reading</th></tr></thead><tbody>{table.map((v, i) => <tr key={i}><td>{i + 1}</td><td><input aria-label={`Reading ${i + 1}`} value={v} onChange={e => setTable(table.map((x, j) => j === i ? e.target.value : x))} /></td></tr>)}</tbody></table></section>
    </div>
    <section className="action-journal"><h3>Neutral action journal</h3>{bench.journal.length ? <ol>{bench.journal.map((j, i) => <li key={i}><time>{j.t}s</time><span>{j.text}</span></li>)}</ol> : <p>No bench actions yet.</p>}</section>
  </div>
}
