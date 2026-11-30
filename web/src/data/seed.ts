import type { Reminder, StudySession, Subject, Task, UserProfile } from '@/domain/types'

export const seedSubjects: Subject[] = [
  { id: 'lengua', name: 'Lengua' },
  { id: 'calculo', name: 'Cálculo' },
  { id: 'historia', name: 'Historia' },
  { id: 'fisica', name: 'Física' },
  { id: 'ingles', name: 'Inglés' },
]

export const seedProfile: UserProfile = {
  name: 'Sofía',
  initials: 'SO',
  weeklyGoalMinutes: 300,
  focusMinutes: 25,
  breakMinutes: 5,
}

function at(dayOffset: number, hour: number, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() + dayOffset)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

export function seedTasks(): Task[] {
  const created = at(-3, 9)
  return [
    { id: 't1', title: 'Ensayo de literatura', subjectId: 'lengua', priority: 'alta', dueAt: at(0, 18), estimatedMinutes: 45, completed: false, createdAt: created },
    { id: 't2', title: 'Ejercicios de derivadas', subjectId: 'calculo', priority: 'media', dueAt: at(0, 20), estimatedMinutes: 30, completed: false, createdAt: created },
    { id: 't3', title: 'Leer capítulo 4', subjectId: 'historia', priority: 'baja', dueAt: at(0, 16), estimatedMinutes: 25, completed: true, completedAt: at(0, 15), createdAt: created },
    { id: 't4', title: 'Problemas de cinemática', subjectId: 'fisica', priority: 'media', dueAt: at(2, 11), estimatedMinutes: 40, completed: false, createdAt: created },
    { id: 't5', title: 'Vocabulario unidad 6', subjectId: 'ingles', priority: 'baja', dueAt: at(4, 17), estimatedMinutes: 20, completed: false, createdAt: created },
    { id: 't6', title: 'Preparar exposición', subjectId: 'historia', priority: 'alta', dueAt: at(10, 9), estimatedMinutes: 60, completed: false, createdAt: created },
  ]
}

/** Two weeks of past focus sessions so Progreso has something to show on first run. */
export function seedSessions(): StudySession[] {
  // Last 14 days (oldest first) so week-over-week comparisons are meaningful.
  const minutesPerDay = [25, 40, 20, 35, 30, 50, 15, 30, 45, 25, 55, 40, 60, 20]
  return minutesPerDay.map((min, i) => {
    const start = at(-(minutesPerDay.length - i), 17)
    const end = new Date(new Date(start).getTime() + min * 60_000).toISOString()
    return {
      id: `s${i}`,
      startedAt: start,
      endedAt: end,
      plannedMinutes: min,
      focusedSeconds: min * 60,
      status: 'completed' as const,
      distractions: i % 3 === 0 ? 1 : 0,
    }
  })
}

export function seedReminders(): Reminder[] {
  const createdAt = new Date().toISOString()
  const today = new Date()
  const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return [
    {
      id: 'r1',
      kind: 'study',
      title: 'Sesión de Cálculo',
      message: '¡Es hora de estudiar! Cálculo',
      subjectId: 'calculo',
      time: '16:00',
      schedule: { type: 'weekly', days: [1, 2, 3, 4, 5] },
      sound: true,
      enabled: true,
      createdAt,
    },
    {
      id: 'r2',
      kind: 'task',
      title: 'Ensayo de literatura',
      message: 'Recuerda: Ensayo de literatura',
      subjectId: 'lengua',
      taskId: 't1',
      time: '17:30',
      schedule: { type: 'once', date: ymd },
      sound: true,
      enabled: true,
      createdAt,
    },
    {
      id: 'r3',
      kind: 'study',
      title: 'Repaso de Inglés',
      message: '¡Es hora de estudiar! Inglés',
      subjectId: 'ingles',
      time: '11:00',
      schedule: { type: 'weekly', days: [6, 7] },
      sound: false,
      enabled: false,
      createdAt,
    },
  ]
}
