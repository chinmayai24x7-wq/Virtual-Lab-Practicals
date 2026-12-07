import { create } from 'zustand'
export type Mode = 'practice' | 'exam'
type Saved = { attemptSeed: number; mode: Mode; experimentId: string | null; startedAt: number | null }
const KEY = 'vlab.attempt'
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } }
export const useLab = create<Saved & { startAttempt(id: string, mode: Mode, seed?: number): void; restore(): void; leave(): void }>((set, get) => ({
  attemptSeed: 1, mode: 'practice', experimentId: null, startedAt: null,
  startAttempt: (id, mode, seed) => { const s = { attemptSeed: seed ?? Math.floor(Math.random() * 2 ** 31), mode, experimentId: id, startedAt: Date.now() }; set(s); save(s) },
  restore: () => { try { const raw = localStorage.getItem(KEY); if (raw) set(JSON.parse(raw) as Saved) } catch { /* ignore */ } },
  leave: () => { const s = { ...get(), experimentId: null, startedAt: null }; set({ experimentId: null, startedAt: null }); save({ attemptSeed: s.attemptSeed, mode: s.mode, experimentId: null, startedAt: null }) },
}))
