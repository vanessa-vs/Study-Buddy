import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { localRepositories } from '@/data/localRepositories'
import type { Repositories } from '@/data/repositories'
import { robot } from '@/device/RobotConnection'
import type { Device, NewReminder, NewTask, Reminder, ReminderDelivery, StudySession, Subject, Task, FocusLive, UserProfile } from '@/domain/types'
import { defaultMessage, toDateKey } from '@/lib/reminders'

interface AppState {
  ready: boolean
  /** Set when the initial load fails (e.g. network or missing tables). */
  error: string | null
  tasks: Task[]
  sessions: StudySession[]
  subjects: Subject[]
  profile: UserProfile | null
  reminders: Reminder[]
  deliveries: ReminderDelivery[]
  subjectName: (id: string) => string
  addTask: (input: NewTask) => Promise<Task>
  updateTask: (id: string, patch: Partial<Task>) => Promise<Task>
  toggleTask: (id: string) => Promise<void>
  removeTask: (id: string) => Promise<void>
  addSession: (s: Omit<StudySession, 'id'>) => Promise<void>
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>
  publishFocus: (live: FocusLive | null) => Promise<void>
  addReminder: (input: NewReminder) => Promise<void>
  updateReminder: (id: string, patch: Partial<Reminder>) => Promise<void>
  removeReminder: (id: string) => Promise<void>
  /** Create, update or (with null) remove the reminder linked to a task. */
  setTaskReminder: (task: Task, offsetMinutes: number | null) => Promise<void>
  devices: Device[]
  devicesSupported: boolean
  linkDevice: (name: string) => Promise<string>
  unlinkDevice: (id: string) => Promise<void>
  refreshDevices: () => Promise<void>
  recordDelivery: (d: Omit<ReminderDelivery, 'id'>) => Promise<ReminderDelivery>
  updateDelivery: (id: string, patch: Partial<ReminderDelivery>) => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

/** Time and date of a task reminder, `offsetMinutes` before the task is due. */
function taskReminderSlot(task: Task, offsetMinutes: number) {
  const when = new Date(new Date(task.dueAt).getTime() - offsetMinutes * 60_000)
  const time = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`
  return { time, schedule: { type: 'once' as const, date: toDateKey(when) } }
}

export function AppStoreProvider({ children, repos = localRepositories }: { children: ReactNode; repos?: Repositories }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [sessions, setSessions] = useState<StudySession[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [deliveries, setDeliveries] = useState<ReminderDelivery[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      repos.tasks.list(),
      repos.sessions.list(),
      repos.subjects.list(),
      repos.profile.get(),
      repos.reminders.list(),
      repos.deliveries.list(),
      repos.devices.list(),
    ]).then(([t, s, sub, p, r, d, dev]) => {
      setDevices(dev)
      setTasks(t)
      setSessions(s)
      setSubjects(sub)
      setProfile(p)
      setReminders(r)
      setDeliveries(d)
      setReady(true)
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [repos])

  const subjectName = useCallback((id: string) => subjects.find((s) => s.id === id)?.name ?? 'General', [subjects])

  /* ---------- Reminders ---------- */
  const addReminder = useCallback(
    async (input: NewReminder) => {
      const r = await repos.reminders.create(input)
      setReminders((prev) => [...prev, r])
    },
    [repos],
  )

  const updateReminder = useCallback(
    async (id: string, patch: Partial<Reminder>) => {
      const r = await repos.reminders.update(id, patch)
      setReminders((prev) => prev.map((x) => (x.id === id ? r : x)))
    },
    [repos],
  )

  const removeReminder = useCallback(
    async (id: string) => {
      await repos.reminders.remove(id)
      setReminders((prev) => prev.filter((r) => r.id !== id))
      setDeliveries((prev) => prev.filter((d) => d.reminderId !== id))
    },
    [repos],
  )

  const setTaskReminder = useCallback(
    async (task: Task, offsetMinutes: number | null) => {
      const existing = reminders.find((r) => r.taskId === task.id)
      if (offsetMinutes === null) {
        if (existing) await removeReminder(existing.id)
        return
      }
      const slot = taskReminderSlot(task, offsetMinutes)
      const data = {
        ...slot,
        offsetMinutes,
        title: task.title,
        subjectId: task.subjectId,
        message: defaultMessage('task', undefined, task.title),
      }
      if (existing) await updateReminder(existing.id, data)
      else await addReminder({ ...data, kind: 'task', taskId: task.id, sound: true, enabled: true })
    },
    [reminders, addReminder, updateReminder, removeReminder],
  )

  /* ---------- Tasks ---------- */
  const addTask = useCallback(
    async (input: NewTask) => {
      const t = await repos.tasks.create(input)
      setTasks((prev) => [...prev, t])
      return t
    },
    [repos],
  )

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      const t = await repos.tasks.update(id, patch)
      setTasks((prev) => prev.map((x) => (x.id === id ? t : x)))
      return t
    },
    [repos],
  )

  const toggleTask = useCallback(
    async (id: string) => {
      const current = tasks.find((t) => t.id === id)
      if (!current) return
      const completed = !current.completed
      await updateTask(id, { completed, completedAt: completed ? new Date().toISOString() : undefined })
      // No point reminding about a task that is already done.
      const linked = reminders.find((r) => r.taskId === id)
      if (linked) await updateReminder(linked.id, { enabled: !completed })
      if (completed) robot.send({ type: 'task.completed', taskTitle: current.title })
    },
    [tasks, reminders, updateTask, updateReminder],
  )

  const removeTask = useCallback(
    async (id: string) => {
      await repos.tasks.remove(id)
      setTasks((prev) => prev.filter((t) => t.id !== id))
      const linked = reminders.find((r) => r.taskId === id)
      if (linked) await removeReminder(linked.id)
    },
    [repos, reminders, removeReminder],
  )

  /* ---------- Sessions & profile ---------- */
  const addSession = useCallback(
    async (input: Omit<StudySession, 'id'>) => {
      const s = await repos.sessions.create(input)
      setSessions((prev) => [...prev, s])
    },
    [repos],
  )

  const publishFocus = useCallback((live: FocusLive | null) => repos.profile.setFocusLive(live), [repos])

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      setProfile(await repos.profile.update(patch))
    },
    [repos],
  )

  /* ---------- Devices (robot) ---------- */
  const linkDevice = useCallback(
    async (name: string) => {
      const { device, token } = await repos.devices.create(name)
      setDevices((prev) => [...prev, device])
      return token
    },
    [repos],
  )

  const unlinkDevice = useCallback(
    async (id: string) => {
      await repos.devices.remove(id)
      setDevices((prev) => prev.filter((d) => d.id !== id))
    },
    [repos],
  )

  const refreshDevices = useCallback(async () => {
    setDevices(await repos.devices.list())
  }, [repos])

  /* ---------- Deliveries ---------- */
  const recordDelivery = useCallback(
    async (input: Omit<ReminderDelivery, 'id'>) => {
      const d = await repos.deliveries.record(input)
      setDeliveries((prev) => [...prev, d].slice(-200))
      return d
    },
    [repos],
  )

  const updateDelivery = useCallback(
    async (id: string, patch: Partial<ReminderDelivery>) => {
      const d = await repos.deliveries.update(id, patch)
      setDeliveries((prev) => prev.map((x) => (x.id === id ? d : x)))
    },
    [repos],
  )

  const value = useMemo(
    () => ({
      ready,
      error,
      tasks,
      sessions,
      subjects,
      profile,
      reminders,
      deliveries,
      subjectName,
      addTask,
      updateTask,
      toggleTask,
      removeTask,
      addSession,
      updateProfile,
      publishFocus,
      addReminder,
      updateReminder,
      removeReminder,
      setTaskReminder,
      devices,
      devicesSupported: repos.devices.supported,
      linkDevice,
      unlinkDevice,
      refreshDevices,
      recordDelivery,
      updateDelivery,
    }),
    [
      ready,
      error,
      tasks,
      sessions,
      subjects,
      profile,
      reminders,
      deliveries,
      subjectName,
      addTask,
      updateTask,
      toggleTask,
      removeTask,
      addSession,
      updateProfile,
      publishFocus,
      addReminder,
      updateReminder,
      removeReminder,
      setTaskReminder,
      devices,
      repos,
      linkDevice,
      unlinkDevice,
      refreshDevices,
      recordDelivery,
      updateDelivery,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppStore() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider')
  return ctx
}
