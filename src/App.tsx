import { useEffect } from 'react'
import { Home } from './ui/Home'
import { TitrationLab } from './labs/TitrationLab'
import { SaltLab } from './labs/SaltLab'
import { PhysicsLab } from './labs/PhysicsLab'
import { physicsById } from './physics/registry'
import { useLab } from './core/store'

export function App() {
  const { experimentId, restore, leave, attemptSeed, startAttempt } = useLab()
  useEffect(() => {
    const m = /^#\/([A-Z]\d+)(?:\/(exam|practice))?(?:\/(\d+))?$/.exec(location.hash)
    restore()
    if (m) { const st = useLab.getState(); if (st.experimentId !== m[1] || (m[3] && st.attemptSeed !== Number(m[3]))) startAttempt(m[1], (m[2] as 'exam' | 'practice') ?? 'practice', m[3] ? Number(m[3]) : undefined) }
  }, [restore, startAttempt])
  if (!experimentId) return <Home />
  const key = `${experimentId}-${attemptSeed}`
  if (experimentId === 'C1') return <TitrationLab key={key} kind="FAS" onExit={leave} />
  if (experimentId === 'C2') return <TitrationLab key={key} kind="OXALIC" onExit={leave} />
  if (experimentId === 'C3') return <SaltLab key={key} onExit={leave} />
  const pe = physicsById(experimentId)
  if (pe) return <PhysicsLab key={key} exp={pe} onExit={leave} />
  return <div className="nowebgl"><div><h2>{experimentId}</h2><p>Coming up.</p><button className="btn" onClick={leave}>Home</button></div></div>
}
