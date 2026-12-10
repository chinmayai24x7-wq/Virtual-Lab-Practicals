import { physicsById } from '../physics/registry'

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'free'; subject: 'chem' | 'phys' }
  | { kind: 'exam'; examId: string }
  | { kind: 'lab'; examId: string; mode: 'exam' | 'practice' }

export function parseRoute(hash: string): AppRoute {
  const path = (hash || '#/').replace(/^#/, '')
  if (/^\/free\/chem\/?$/.test(path)) return { kind: 'free', subject: 'chem' }
  if (/^\/free\/phys\/?$/.test(path)) return { kind: 'free', subject: 'phys' }
  const exam = /^\/([CP]\d+)\/exam(?:\/(\d+))?$/.exec(path)
  if (exam) return { kind: 'exam', examId: exam[1] }
  const lab = /^\/([CP]\d+)\/?(?:practice)?(?:\/(\d+))?$/.exec(path)
  if (lab) return { kind: 'lab', examId: lab[1], mode: 'practice' }
  return { kind: 'home' }
}

export function routeToHash(route: Exclude<AppRoute, { kind: 'home' }>): string {
  if (route.kind === 'free') return `#/free/${route.subject}`
  if (route.kind === 'exam') return `#/${route.examId}/exam`
  return `#/${route.examId}`
}

/** True for the three chemistry exams and every registered physics experiment. */
export const isKnownExam = (id: string): boolean => /^C[123]$/.test(id) || !!physicsById(id)
