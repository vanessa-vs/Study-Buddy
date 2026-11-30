import type { StudySession, Task } from '@/domain/types'

export interface Achievement {
  id: string
  title: string
  description: string
  points: number
}

/** Ordered from hardest to easiest; the first one earned is shown as the latest. */
export function latestAchievement(tasks: Task[], sessions: StudySession[], streak: number): Achievement | null {
  const done = tasks.filter((t) => t.completed).length
  const focusMin = sessions.reduce((s, x) => s + x.focusedSeconds / 60, 0)
  const rules: [boolean, Achievement][] = [
    [streak >= 7, { id: 'streak7', title: 'Semana imparable', description: `${streak} días seguidos estudiando. ¡Increíble!`, points: 150 }],
    [focusMin >= 300, { id: 'focus5h', title: 'Mente enfocada', description: 'Superaste 5 horas de concentración.', points: 100 }],
    [done >= 5, { id: 'tasks5', title: 'Imparable', description: `Completaste ${done} tareas. ¡Sigue así!`, points: 80 }],
    [done >= 1, { id: 'tasks1', title: 'Constancia en marcha', description: `Completaste ${done} tarea${done > 1 ? 's' : ''}. ¡Sigue así!`, points: 50 }],
  ]
  return rules.find(([ok]) => ok)?.[1] ?? null
}
