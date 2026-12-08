import { create } from 'zustand'
/** 'classic' is the original graphics of the app, 'enhanced' the newer ones. Marking and steps are the same in both. */
export type Look = 'classic' | 'enhanced'
const KEY = 'vlab.look'
const saved = (): Look => { try { return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'enhanced' } catch { return 'enhanced' } }
export const useLook = create<{ look: Look; setLook(l: Look): void }>(set => ({
  look: saved(),
  setLook: look => { try { localStorage.setItem(KEY, look) } catch { /* private mode */ } set({ look }) },
}))
export const useClassic = () => useLook(s => s.look === 'classic')

/** Phones and low-memory devices draw fewer pixels and cheaper shadows; the full settings can get the tab killed there. */
export const LITE = typeof window !== 'undefined' && (!!window.matchMedia?.('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4)
