const DAY = 86_400_000

export function startOfDay(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** Monday-based week start. */
export function startOfWeek(d = new Date()) {
  const x = startOfDay(d)
  const dow = (x.getDay() + 6) % 7
  return new Date(x.getTime() - dow * DAY)
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY)
}

export function isSameDay(a: Date, b: Date) {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

const weekdayShort = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
export const weekdayLetters = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** "Hoy, 18:00" · "Mañana, 10:00" · "Vie, 16:00" · "12 dic, 09:00" */
export function formatDue(iso: string, now = new Date()) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY)
  if (diff === 0) return `Hoy, ${time}`
  if (diff === 1) return `Mañana, ${time}`
  if (diff === -1) return `Ayer, ${time}`
  if (diff > 1 && diff < 7) return `${weekdayShort[d.getDay()]}, ${time}`
  return `${d.toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '')}, ${time}`
}

export function formatDuration(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60)
  const m = Math.round(totalMinutes % 60)
  if (h === 0) return `${m} m`
  return m === 0 ? `${h} h` : `${h} h ${m} m`
}

export function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function greeting(now = new Date()) {
  const h = now.getHours()
  if (h < 12) return 'Buenos días'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
}
