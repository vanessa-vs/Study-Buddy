import type { IsoWeekday, Reminder, ReminderDelivery, ReminderKind } from '@/domain/types'
import { REMINDER_MESSAGE_MAX } from '@/domain/types'
import { addDays, startOfDay } from './dates'

export const weekdayOptions: { value: IsoWeekday; short: string; long: string }[] = [
  { value: 1, short: 'L', long: 'lunes' },
  { value: 2, short: 'M', long: 'martes' },
  { value: 3, short: 'X', long: 'miércoles' },
  { value: 4, short: 'J', long: 'jueves' },
  { value: 5, short: 'V', long: 'viernes' },
  { value: 6, short: 'S', long: 'sábado' },
  { value: 7, short: 'D', long: 'domingo' },
]

export const isoWeekday = (d: Date) => (((d.getDay() + 6) % 7) + 1) as IsoWeekday

export function toDateKey(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function atTime(day: Date, time: string) {
  const [h, m] = time.split(':').map(Number)
  const d = new Date(day)
  d.setHours(h, m, 0, 0)
  return d
}

/** Next moment (>= from) this reminder should fire, or null if it never will again. */
export function nextOccurrence(r: Reminder, from = new Date()): Date | null {
  if (!r.enabled) return null
  if (r.schedule.type === 'once') {
    const [y, mo, d] = r.schedule.date.split('-').map(Number)
    const when = atTime(new Date(y, mo - 1, d), r.time)
    return when >= from ? when : null
  }
  if (r.schedule.days.length === 0) return null
  for (let i = 0; i < 8; i++) {
    const day = addDays(startOfDay(from), i)
    if (!r.schedule.days.includes(isoWeekday(day))) continue
    const when = atTime(day, r.time)
    if (when >= from) return when
  }
  return null
}

/** Like nextOccurrence, but skips occurrences that were already delivered. */
export function nextPendingOccurrence(r: Reminder, deliveries: ReminderDelivery[], from = new Date()): Date | null {
  let cursor = from
  for (let guard = 0; guard < 10; guard++) {
    const next = nextOccurrence(r, cursor)
    if (!next) return null
    const iso = next.toISOString()
    if (!deliveries.some((d) => d.reminderId === r.id && d.scheduledFor === iso)) return next
    cursor = new Date(next.getTime() + 60_000)
  }
  return null
}

/** Occurrences that fall within [from, to). Used by the scheduler to catch up after a pause. */
export function occurrencesBetween(r: Reminder, from: Date, to: Date): Date[] {
  const out: Date[] = []
  let cursor = from
  for (let guard = 0; guard < 50; guard++) {
    const next = nextOccurrence(r, cursor)
    if (!next || next >= to) break
    out.push(next)
    cursor = new Date(next.getTime() + 60_000)
  }
  return out
}

export function describeSchedule(r: Pick<Reminder, 'schedule' | 'time'>, now = new Date()) {
  if (r.schedule.type === 'once') {
    const [y, mo, d] = r.schedule.date.split('-').map(Number)
    const date = new Date(y, mo - 1, d)
    const diff = Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / 86_400_000)
    const label =
      diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : date.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')
    return `${capitalize(label)} · ${r.time}`
  }
  const days = [...r.schedule.days].sort()
  const key = days.join('')
  const label =
    key === '1234567' ? 'Todos los días' : key === '12345' ? 'Lun a vie' : key === '67' ? 'Fines de semana' : days.map((d) => weekdayOptions[d - 1].short).join(' · ')
  return `${label} · ${r.time}`
}

/** "en 25 min", "en 3 h", "mañana 16:00"… */
export function relativeTime(when: Date, now = new Date()) {
  const mins = Math.round((when.getTime() - now.getTime()) / 60_000)
  if (mins <= 0) return 'ahora'
  if (mins < 60) return `en ${mins} min`
  const sameDay = startOfDay(when).getTime() === startOfDay(now).getTime()
  if (sameDay) {
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return m ? `en ${h} h ${m} min` : `en ${h} h`
  }
  const tomorrow = startOfDay(addDays(now, 1)).getTime() === startOfDay(when).getTime()
  const time = when.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })
  if (tomorrow) return `mañana ${time}`
  return `${when.toLocaleDateString('es', { weekday: 'long' })} ${time}`
}

export function defaultMessage(kind: ReminderKind, subject?: string, taskTitle?: string) {
  const msg =
    kind === 'study'
      ? `¡Es hora de estudiar!${subject ? ` ${subject}` : ''}`
      : kind === 'task'
        ? `Recuerda: ${taskTitle ?? 'tienes una tarea'}`
        : '¡Hora de tu recordatorio!'
  return msg.slice(0, REMINDER_MESSAGE_MAX)
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
