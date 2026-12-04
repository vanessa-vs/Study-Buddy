import type { Reminder, ReminderDelivery, StudySession, Subject, Task, UserProfile } from '@/domain/types'
import type { Repositories } from './repositories'
import { seedProfile, seedReminders, seedSessions, seedSubjects, seedTasks } from './seed'

const KEY = 'study-buddy:v1'

interface Db {
  tasks: Task[]
  sessions: StudySession[]
  subjects: Subject[]
  profile: UserProfile
  reminders: Reminder[]
  deliveries: ReminderDelivery[]
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Db>
      // Data saved by an older version may lack newer collections.
      return {
        tasks: stored.tasks ?? seedTasks(),
        sessions: stored.sessions ?? seedSessions(),
        subjects: stored.subjects ?? seedSubjects,
        profile: stored.profile ?? seedProfile,
        reminders: stored.reminders ?? seedReminders(),
        deliveries: stored.deliveries ?? [],
      }
    }
  } catch {
    /* corrupted storage → reseed */
  }
  const db: Db = {
    tasks: seedTasks(),
    sessions: seedSessions(),
    subjects: seedSubjects,
    profile: seedProfile,
    reminders: seedReminders(),
    deliveries: [],
  }
  localStorage.setItem(KEY, JSON.stringify(db))
  return db
}

let db = load()
const save = () => localStorage.setItem(KEY, JSON.stringify(db))
const id = () => crypto.randomUUID()

export function resetLocalData() {
  localStorage.removeItem(KEY)
  db = load()
}

export const localRepositories: Repositories = {
  tasks: {
    async list() {
      return [...db.tasks]
    },
    async create(input) {
      const task: Task = { ...input, id: id(), completed: false, createdAt: new Date().toISOString() }
      db.tasks = [...db.tasks, task]
      save()
      return task
    },
    async update(taskId, patch) {
      let updated: Task | undefined
      db.tasks = db.tasks.map((t) => (t.id === taskId ? (updated = { ...t, ...patch }) : t))
      if (!updated) throw new Error(`Task ${taskId} not found`)
      save()
      return updated
    },
    async remove(taskId) {
      db.tasks = db.tasks.filter((t) => t.id !== taskId)
      save()
    },
  },
  sessions: {
    async list() {
      return [...db.sessions]
    },
    async create(input) {
      const session = { ...input, id: id() }
      db.sessions = [...db.sessions, session]
      save()
      return session
    },
  },
  subjects: {
    async list() {
      return [...db.subjects]
    },
  },
  profile: {
    async get() {
      return { ...db.profile }
    },
    async update(patch) {
      db.profile = { ...db.profile, ...patch }
      save()
      return { ...db.profile }
    },
    async setFocusLive() {
      /* no robot in local mode */
    },
  },
  reminders: {
    async list() {
      return [...db.reminders]
    },
    async create(input) {
      const reminder: Reminder = { ...input, id: id(), createdAt: new Date().toISOString() }
      db.reminders = [...db.reminders, reminder]
      save()
      return reminder
    },
    async update(reminderId, patch) {
      let updated: Reminder | undefined
      db.reminders = db.reminders.map((r) => (r.id === reminderId ? (updated = { ...r, ...patch }) : r))
      if (!updated) throw new Error(`Reminder ${reminderId} not found`)
      save()
      return updated
    },
    async remove(reminderId) {
      db.reminders = db.reminders.filter((r) => r.id !== reminderId)
      db.deliveries = db.deliveries.filter((d) => d.reminderId !== reminderId)
      save()
    },
  },
  devices: {
    supported: false,
    async list() {
      return []
    },
    async create() {
      throw new Error('Vincular un robot requiere una cuenta (Supabase).')
    },
    async remove() {},
  },
  deliveries: {
    async list() {
      return [...db.deliveries]
    },
    async record(input) {
      const delivery = { ...input, id: id() }
      // Keep the local history bounded.
      db.deliveries = [...db.deliveries, delivery].slice(-200)
      save()
      return delivery
    },
    async update(deliveryId, patch) {
      let updated: ReminderDelivery | undefined
      db.deliveries = db.deliveries.map((d) => (d.id === deliveryId ? (updated = { ...d, ...patch }) : d))
      if (!updated) throw new Error(`Delivery ${deliveryId} not found`)
      save()
      return updated
    },
  },
}
