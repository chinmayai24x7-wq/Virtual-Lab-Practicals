import * as classic from './classic/Room'
import * as enhanced from './enhanced/Room'
import { useClassic } from './look'

export const BENCH_Y = enhanced.BENCH_Y
export function Room() { return useClassic() ? <classic.Room /> : <enhanced.Room /> }
export function CameraRig(p: { halfWidth?: number; tilt?: number; lookY?: number }) { return useClassic() ? <classic.CameraRig /> : <enhanced.CameraRig {...p} /> }
