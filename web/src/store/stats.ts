import type { StudySession, Task } from '@/domain/types'
import { addDays, isSameDay, startOfDay, startOfWeek } from '@/lib/dates'

export type TaskFilter = 'hoy' | 'semana' | 'todas'

export function filterTasks(tasks: Task[], filter: TaskFilter, now = new Date()) {
  const sorted = [...tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueAt.localeCompare(b.dueAt))
  if (filter === 'todas') return sorted
  if (filter === 'hoy') return sorted.filter((t) => isSameDay(new Date(t.dueAt), now))
  const end = addDays(startOfDay(now), 7)
  return sorted.filter((t) => {
    const d = new Date(t.dueAt)
    return d < end && (d >= startOfDay(now) || !t.completed)
  })
}

export function taskSummary(tasks: Task[]) {
  const pending = tasks.filter((t) => !t.completed)
  return {
    pending: pending.length,
    completed: tasks.length - pending.length,
    minutesLeft: pending.reduce((sum, t) => sum + t.estimatedMinutes, 0),
  }
}

export type Range = 'semana' | 'mes'

export function progressStats(tasks: Task[], sessions: StudySession[], range: Range, now = new Date()) {
  const start = range === 'semana' ? startOfWeek(now) : new Date(now.getFullYear(), now.getMonth(), 1)
  const prevStart = range === 'semana' ? addDays(start, -7) : new Date(now.getFullYear(), now.getMonth() - 1, 1)

  const inRange = (iso: string, from: Date, to: Date) => {
    const d = new Date(iso)
    return d >= from && d < to
  }
  const current = sessions.filter((s) => inRange(s.startedAt, start, addDays(now, 1)))
  const previous = sessions.filter((s) => inRange(s.startedAt, prevStart, start))
  const minutes = (list: StudySession[]) => list.reduce((sum, s) => sum + s.focusedSeconds / 60, 0)

  const focusMinutes = minutes(current)
  const prevMinutes = minutes(previous)
  const delta = prevMinutes > 0 ? Math.round(((focusMinutes - prevMinutes) / prevMinutes) * 100) : null

  const rangeTasks = tasks.filter((t) => inRange(t.dueAt, start, addDays(start, range === 'semana' ? 7 : 31)))
  const completedRate = rangeTasks.length ? Math.round((rangeTasks.filter((t) => t.completed).length / rangeTasks.length) * 100) : 0

  const weekStart = startOfWeek(now)
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(weekStart, i)
    return {
      day,
      minutes: Math.round(minutes(sessions.filter((s) => isSameDay(new Date(s.startedAt), day)))),
      isToday: isSameDay(day, now),
    }
  })

  const completedTasks = tasks.filter((t) => t.completed).length
  const completedSessions = sessions.filter((s) => s.status === 'completed').length
  const points = completedTasks * 50 + completedSessions * 20 + Math.floor(minutes(sessions) / 5) * 5

  return { focusMinutes, delta, completedRate, sessionsCount: current.length, points, weekly }
}

/** Consecutive days (ending today or yesterday) with at least one focus session. */
export function streakDays(sessions: StudySession[], now = new Date()) {
  let streak = 0
  let day = startOfDay(now)
  if (!sessions.some((s) => isSameDay(new Date(s.startedAt), day))) day = addDays(day, -1)
  while (sessions.some((s) => isSameDay(new Date(s.startedAt), day))) {
    streak++
    day = addDays(day, -1)
  }
  return streak
}
