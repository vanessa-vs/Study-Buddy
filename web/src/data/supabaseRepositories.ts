import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Device,
  IsoWeekday,
  Priority,
  Reminder,
  ReminderDelivery,
  ReminderKind,
  StudySession,
  Subject,
  Task,
  UserProfile,
} from '@/domain/types'
import type { Repositories } from './repositories'

/* ---------- Row shapes (snake_case, as stored in Postgres) ---------- */

interface TaskRow {
  id: string
  title: string
  subject_id: string | null
  priority: Priority
  due_at: string
  estimated_minutes: number
  completed: boolean
  completed_at: string | null
  created_at: string
}

interface SessionRow {
  id: string
  task_id: string | null
  started_at: string
  ended_at: string
  planned_minutes: number
  focused_seconds: number
  status: StudySession['status']
  distractions: number
}

interface ProfileRow {
  timezone: string
  name: string
  initials: string
  weekly_goal_minutes: number
  focus_minutes: number
  break_minutes: number
}

interface ReminderRow {
  id: string
  kind: ReminderKind
  title: string
  message: string
  subject_id: string | null
  task_id: string | null
  offset_minutes: number | null
  time_of_day: string
  once_on: string | null
  weekdays: number[] | null
  sound: boolean
  enabled: boolean
  created_at: string
}

interface DeliveryRow {
  id: string
  reminder_id: string
  scheduled_for: string
  status: ReminderDelivery['status']
  channel: ReminderDelivery['channel']
  delivered_at: string | null
}

/* ---------- Mapping ---------- */

/** Postgres returns "…+00:00"; the app compares ISO strings, so normalise to "…Z". */
const iso = (v: string) => new Date(v).toISOString()
const isoOpt = (v: string | null) => (v ? iso(v) : undefined)
const nullIfEmpty = (v: string | undefined) => (v ? v : null)

const toTask = (r: TaskRow): Task => ({
  id: r.id,
  title: r.title,
  subjectId: r.subject_id ?? '',
  priority: r.priority,
  dueAt: iso(r.due_at),
  estimatedMinutes: r.estimated_minutes,
  completed: r.completed,
  completedAt: isoOpt(r.completed_at),
  createdAt: iso(r.created_at),
})

function fromTask(t: Partial<Task>) {
  const row: Record<string, unknown> = {}
  if ('title' in t) row.title = t.title
  if ('subjectId' in t) row.subject_id = nullIfEmpty(t.subjectId)
  if ('priority' in t) row.priority = t.priority
  if ('dueAt' in t) row.due_at = t.dueAt
  if ('estimatedMinutes' in t) row.estimated_minutes = t.estimatedMinutes
  if ('completed' in t) row.completed = t.completed
  if ('completedAt' in t) row.completed_at = t.completedAt ?? null
  return row
}

const toSession = (r: SessionRow): StudySession => ({
  id: r.id,
  taskId: r.task_id ?? undefined,
  startedAt: iso(r.started_at),
  endedAt: iso(r.ended_at),
  plannedMinutes: r.planned_minutes,
  focusedSeconds: r.focused_seconds,
  status: r.status,
  distractions: r.distractions,
})

const toProfile = (r: ProfileRow): UserProfile => ({
  name: r.name,
  initials: r.initials,
  weeklyGoalMinutes: r.weekly_goal_minutes,
  focusMinutes: r.focus_minutes,
  breakMinutes: r.break_minutes,
  timezone: r.timezone,
})

function fromProfile(p: Partial<UserProfile>) {
  const row: Record<string, unknown> = {}
  if ('name' in p) row.name = p.name
  if ('initials' in p) row.initials = p.initials
  if ('weeklyGoalMinutes' in p) row.weekly_goal_minutes = p.weeklyGoalMinutes
  if ('focusMinutes' in p) row.focus_minutes = p.focusMinutes
  if ('breakMinutes' in p) row.break_minutes = p.breakMinutes
  if ('timezone' in p) row.timezone = p.timezone
  return row
}

const toReminder = (r: ReminderRow): Reminder => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  message: r.message,
  subjectId: r.subject_id ?? undefined,
  taskId: r.task_id ?? undefined,
  offsetMinutes: r.offset_minutes ?? undefined,
  time: r.time_of_day.slice(0, 5),
  schedule: r.once_on ? { type: 'once', date: r.once_on } : { type: 'weekly', days: (r.weekdays ?? []) as IsoWeekday[] },
  sound: r.sound,
  enabled: r.enabled,
  createdAt: iso(r.created_at),
})

function fromReminder(r: Partial<Reminder>) {
  const row: Record<string, unknown> = {}
  if ('kind' in r) row.kind = r.kind
  if ('title' in r) row.title = r.title
  if ('message' in r) row.message = r.message
  if ('subjectId' in r) row.subject_id = nullIfEmpty(r.subjectId)
  if ('taskId' in r) row.task_id = nullIfEmpty(r.taskId)
  if ('offsetMinutes' in r) row.offset_minutes = r.offsetMinutes ?? null
  if ('time' in r) row.time_of_day = r.time
  if (r.schedule) {
    row.once_on = r.schedule.type === 'once' ? r.schedule.date : null
    row.weekdays = r.schedule.type === 'weekly' ? r.schedule.days : null
  }
  if ('sound' in r) row.sound = r.sound
  if ('enabled' in r) row.enabled = r.enabled
  return row
}

const toDelivery = (r: DeliveryRow): ReminderDelivery => ({
  id: r.id,
  reminderId: r.reminder_id,
  scheduledFor: iso(r.scheduled_for),
  status: r.status,
  channel: r.channel,
  deliveredAt: isoOpt(r.delivered_at),
})

function fromDelivery(d: Partial<ReminderDelivery>) {
  const row: Record<string, unknown> = {}
  if ('reminderId' in d) row.reminder_id = d.reminderId
  if ('scheduledFor' in d) row.scheduled_for = d.scheduledFor
  if ('status' in d) {
    row.status = d.status
    if (d.status === 'seen') row.seen_at = new Date().toISOString()
  }
  if ('channel' in d) row.channel = d.channel
  if ('deliveredAt' in d) row.delivered_at = d.deliveredAt ?? null
  return row
}

interface DeviceRow {
  id: string
  name: string
  last_seen_at: string | null
  created_at: string
}

const toDevice = (r: DeviceRow): Device => ({ id: r.id, name: r.name, lastSeenAt: isoOpt(r.last_seen_at), createdAt: iso(r.created_at) })

function randomHex(bytes: number) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Throws with a readable message instead of returning `{ error }`. */
function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

/* ---------- Repositories ---------- */

export function createSupabaseRepositories(db: SupabaseClient, userId: string): Repositories {
  return {
    tasks: {
      async list() {
        return must(await db.from('tasks').select('*').order('due_at')).map(toTask)
      },
      async create(input) {
        return toTask(must(await db.from('tasks').insert(fromTask(input)).select().single()))
      },
      async update(id, patch) {
        return toTask(must(await db.from('tasks').update(fromTask(patch)).eq('id', id).select().single()))
      },
      async remove(id) {
        must(await db.from('tasks').delete().eq('id', id))
      },
    },
    sessions: {
      async list() {
        return must(await db.from('study_sessions').select('*').order('started_at')).map(toSession)
      },
      async create(s) {
        const row = {
          task_id: nullIfEmpty(s.taskId),
          started_at: s.startedAt,
          ended_at: s.endedAt,
          planned_minutes: s.plannedMinutes,
          focused_seconds: s.focusedSeconds,
          status: s.status,
          distractions: s.distractions,
        }
        return toSession(must(await db.from('study_sessions').insert(row).select().single()))
      },
    },
    subjects: {
      async list() {
        return must(await db.from('subjects').select('id, name').order('created_at')) as Subject[]
      },
    },
    profile: {
      async get() {
        const profile = toProfile(must(await db.from('profiles').select('*').eq('id', userId).single()))
        // Reminder times are entered in the browser's local time; keep the server in the same zone
        // so the robot API computes the same instants.
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone
        if (browserTz && profile.timezone !== browserTz) {
          return toProfile(must(await db.from('profiles').update({ timezone: browserTz }).eq('id', userId).select().single()))
        }
        return profile
      },
      async update(patch) {
        return toProfile(must(await db.from('profiles').update(fromProfile(patch)).eq('id', userId).select().single()))
      },
      async setFocusLive(live) {
        must(await db.from('profiles').update({ focus_live: live }).eq('id', userId).select('id').single())
      },
    },
    reminders: {
      async list() {
        return must(await db.from('reminders').select('*').order('time_of_day')).map(toReminder)
      },
      async create(input) {
        return toReminder(must(await db.from('reminders').insert(fromReminder(input)).select().single()))
      },
      async update(id, patch) {
        return toReminder(must(await db.from('reminders').update(fromReminder(patch)).eq('id', id).select().single()))
      },
      async remove(id) {
        must(await db.from('reminders').delete().eq('id', id))
      },
    },
    devices: {
      supported: true,
      async list() {
        return must(await db.from('devices').select('id, name, last_seen_at, created_at').order('created_at')).map(toDevice)
      },
      async create(name) {
        // Only the hash is stored; the plain secret goes to the robot and is never shown again.
        const secret = randomHex(24)
        const row = must<DeviceRow>(
          await db.from('devices').insert({ name, secret_hash: await sha256Hex(secret) }).select('id, name, last_seen_at, created_at').single(),
        )
        return { device: toDevice(row), token: `${row.id}.${secret}` }
      },
      async remove(id) {
        must(await db.from('devices').delete().eq('id', id))
      },
    },
    deliveries: {
      async list() {
        return must(await db.from('reminder_deliveries').select('*').order('scheduled_for', { ascending: false }).limit(200)).map(toDelivery)
      },
      async record(d) {
        const res = await db.from('reminder_deliveries').insert(fromDelivery(d)).select().single()
        // Another tab (or the robot) already recorded this firing: return the existing row.
        if (res.error?.code === '23505') {
          return toDelivery(
            must(await db.from('reminder_deliveries').select('*').eq('reminder_id', d.reminderId).eq('scheduled_for', d.scheduledFor).single()),
          )
        }
        return toDelivery(must(res))
      },
      async update(id, patch) {
        return toDelivery(must(await db.from('reminder_deliveries').update(fromDelivery(patch)).eq('id', id).select().single()))
      },
    },
  }
}
