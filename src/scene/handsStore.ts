import { create } from 'zustand'
import type { V3 } from './handsRig'
export type Side = 'left' | 'right'
export type HandState = { target: V3 | null; grip: boolean; token: number }
type S = { left: HandState; right: HandState; reach(side: Side, target: V3, o?: { grip?: boolean; holdMs?: number }): void; release(side: Side): void }
const timers: Record<Side, ReturnType<typeof setTimeout> | undefined> = { left: undefined, right: undefined }
export const useHands = create<S>((set, get) => ({
  left: { target: null, grip: false, token: 0 }, right: { target: null, grip: false, token: 0 },
  reach: (side, target, o) => {
    if (timers[side]) clearTimeout(timers[side])
    set({ [side]: { target, grip: !!o?.grip, token: get()[side].token + 1 } } as Partial<S>)
    timers[side] = setTimeout(() => get().release(side), o?.holdMs ?? 1100)
  },
  release: side => set({ [side]: { target: null, grip: false, token: get()[side].token + 1 } } as Partial<S>),
}))
/** Pick the hand nearest the item: chemicals (left of bench) use the left hand. */
export const handFor = (x: number): Side => (x < 0 ? 'left' : 'right')
