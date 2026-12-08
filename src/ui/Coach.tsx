import { useEffect, useState } from 'react'
import type { Step } from '../guide/coach'
import { VIVA } from '../guide/viva'
import { useBench } from './useBench'

/** The guided-mode card. It also puts a ring round the button the current step asks for. */
export function Coach({ step, experimentId }: { step: Step; experimentId: string }) {
  const [on, setOn] = useBench('vlab.guide', true)
  const [why, setWhy] = useState(false)
  const [viva, setViva] = useState<number | null>(null)
  const [answer, setAnswer] = useState(false)
  const questions = VIVA[experimentId] ?? []

  useEffect(() => {
    if (!on || !step.action) return
    const target = [...document.querySelectorAll<HTMLButtonElement>('.app button')].find(b => b.textContent?.trim().startsWith(step.action!))
    target?.classList.add('next-up')
    return () => target?.classList.remove('next-up')
  })

  const ask = (i: number) => { setViva(i); setAnswer(false) }
  return (
    <section className={`panel coach ${step.warn && on ? 'warn' : ''}`} aria-label="Guide">
      <header>
        <b>{viva !== null ? `Viva ${viva + 1} of ${questions.length}` : 'Guide'}</b>
        {viva === null && on && <button className="link" aria-expanded={why} onClick={() => setWhy(w => !w)}>Why?</button>}
        {viva === null && questions.length > 0 && <button className="link" onClick={() => ask(0)}>Viva</button>}
        <button className="link" onClick={() => (viva !== null ? setViva(null) : setOn(o => !o))}>{viva !== null ? 'Close' : on ? 'Hide' : 'Show'}</button>
      </header>
      {viva !== null ? (
        <div>
          <p>{questions[viva][0]}</p>
          {answer ? <p className="why">{questions[viva][1]}</p> : <button className="chip" onClick={() => setAnswer(true)}>Show answer</button>}
          {answer && viva + 1 < questions.length && <button className="chip" onClick={() => ask(viva + 1)}>Next question</button>}
        </div>
      ) : on && (
        <div aria-live="polite">
          <p>{step.text}</p>
          {why && <p className="why">{step.why}</p>}
        </div>
      )}
    </section>
  )
}
