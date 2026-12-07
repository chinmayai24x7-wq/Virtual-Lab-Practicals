import type { PhysExperiment } from './types'
import { P1, P8 } from './experiments/ohm'
import { P2, P5, P12, P9, P13, P7, P11 } from './experiments/optics'
import { P3, P10, P4, P6 } from './experiments/electric'

export const PHYSICS: PhysExperiment[] = [P1, P8, P2, P5, P12, P9, P13, P7, P11, P3, P10, P4, P6]
export const physicsById = (id: string) => PHYSICS.find(e => e.id === id)
