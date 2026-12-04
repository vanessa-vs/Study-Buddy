/** Core domain model. Kept free of UI and storage concerns so a backend (e.g. Supabase) can map to it. */

export type Priority = 'alta' | 'media' | 'baja'

export interface Subject {
  id: string
  name: string
}

export interface Task {
  id: string
  title: string
  subjectId: string
  priority: Priority
  /** ISO date-time the task is due. */
  dueAt: string
  estimatedMinutes: number
  completed: boolean
  completedAt?: string
  createdAt: string
}

export type SessionStatus = 'completed' | 'interrupted'

export interface StudySession {
  id: string
  taskId?: string
  startedAt: string
  endedAt: string
  plannedMinutes: number
  focusedSeconds: number
  status: SessionStatus
  distractions: number
}

export interface UserProfile {
  name: string
  initials: string
  weeklyGoalMinutes: number
  focusMinutes: number
  breakMinutes: number
  /** IANA time zone used to turn reminder times into instants (e.g. America/Lima). */
  timezone?: string
}

/** A linked Study Buddy robot (ESP32). */
export interface Device {
  id: string
  name: string
  lastSeenAt?: string
  createdAt: string
}

export type NewTask = Omit<Task, 'id' | 'completed' | 'completedAt' | 'createdAt'>

/* ---------- Reminders ---------- */

export type ReminderKind = 'study' | 'task' | 'custom'

/** ISO weekday: 1 = lunes … 7 = domingo (same as Postgres `isodow`). */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type ReminderSchedule =
  | { type: 'once'; date: string } // YYYY-MM-DD (local date of the user)
  | { type: 'weekly'; days: IsoWeekday[] }

export interface Reminder {
  id: string
  kind: ReminderKind
  title: string
  /** Text shown on the robot screen. Kept short so it fits a small display. */
  message: string
  subjectId?: string
  taskId?: string
  /** For task reminders: minutes before the task's due time (0 = at due time). */
  offsetMinutes?: number
  /** Local time "HH:mm". */
  time: string
  schedule: ReminderSchedule
  /** Play the buzzer when the reminder fires. */
  sound: boolean
  enabled: boolean
  createdAt: string
}

export type NewReminder = Omit<Reminder, 'id' | 'createdAt'>

/** One firing of a reminder. The robot will acknowledge these (delivered → seen). */
export type DeliveryStatus = 'pending' | 'delivered' | 'seen' | 'missed'

export interface ReminderDelivery {
  id: string
  reminderId: string
  scheduledFor: string
  status: DeliveryStatus
  deliveredAt?: string
  channel: 'robot' | 'web'
}

export const REMINDER_MESSAGE_MAX = 60

/** What the focus timer is doing right now; the robot mirrors it. */
export interface FocusLive {
  status: 'running' | 'paused'
  phase: 'focus' | 'break'
  /** ISO time the countdown reaches zero (only while running). */
  endsAt?: string
  remainingSeconds: number
  totalSeconds: number
  title: string
  updatedAt: string
}
