import * as classic from '../scene/classic/rigs'
import * as enhanced from '../scene/enhanced/rigs'
import { useClassic } from '../scene/look'

export type RigProps = classic.RigProps
/** Items the rig draws itself; anything else gets a generic block on the bench. */
export function useRig(id: string): { custom: string[]; view?: number; tilt?: number; lookY?: number } {
  const old = useClassic(); const base = classic.RIG_CUSTOM[id] ?? []
  return old ? { custom: base } : { custom: [...base, ...(enhanced.RIG_CUSTOM_EXTRA[id] ?? [])], ...enhanced.rigView(id) }
}
export function Rig(p: RigProps) { return useClassic() ? <classic.Rig {...p} /> : <enhanced.Rig {...p} /> }
