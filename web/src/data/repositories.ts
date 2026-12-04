import type { Device, FocusLive, NewReminder, NewTask, Reminder, ReminderDelivery, StudySession, Subject, Task, UserProfile } from '@/domain/types'

/**
 * Data access contracts. The UI only talks to these interfaces.
 * Today they are implemented with localStorage (see localRepositories.ts);
 * later a Supabase implementation can replace it without touching screens.
 */
export interface TaskRepository {
  list(): Promise<Task[]>
  create(input: NewTask): Promise<Task>
  update(id: string, patch: Partial<Task>): Promise<Task>
  remove(id: string): Promise<void>
}

export interface SessionRepository {
  list(): Promise<StudySession[]>
  create(session: Omit<StudySession, 'id'>): Promise<StudySession>
}

export interface SubjectRepository {
  list(): Promise<Subject[]>
}

export interface ProfileRepository {
  get(): Promise<UserProfile>
  update(patch: Partial<UserProfile>): Promise<UserProfile>
  /** Publishes the live focus timer for the robot (null = no session). */
  setFocusLive(live: FocusLive | null): Promise<void>
}

export interface ReminderRepository {
  list(): Promise<Reminder[]>
  create(input: NewReminder): Promise<Reminder>
  update(id: string, patch: Partial<Reminder>): Promise<Reminder>
  remove(id: string): Promise<void>
}

export interface DeliveryRepository {
  list(): Promise<ReminderDelivery[]>
  record(delivery: Omit<ReminderDelivery, 'id'>): Promise<ReminderDelivery>
  update(id: string, patch: Partial<ReminderDelivery>): Promise<ReminderDelivery>
}

export interface DeviceRepository {
  /** False when devices can't be linked (local mode has no server for the robot). */
  readonly supported: boolean
  list(): Promise<Device[]>
  /** Creates a device and returns its token "<id>.<secret>". The secret is shown only once. */
  create(name: string): Promise<{ device: Device; token: string }>
  remove(id: string): Promise<void>
}

export interface Repositories {
  tasks: TaskRepository
  sessions: SessionRepository
  subjects: SubjectRepository
  profile: ProfileRepository
  reminders: ReminderRepository
  deliveries: DeliveryRepository
  devices: DeviceRepository
}
