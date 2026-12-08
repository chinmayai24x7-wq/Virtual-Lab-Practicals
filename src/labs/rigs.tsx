import * as classic from '../scene/classic/rigs'
import { useClassic } from '../scene/look'

export const RIG_CUSTOM = classic.RIG_CUSTOM
export type RigProps = classic.RigProps
export function Rig(p: classic.RigProps) { useClassic(); return <classic.Rig {...p} /> }
