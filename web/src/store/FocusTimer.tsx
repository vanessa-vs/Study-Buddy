import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { robot } from '@/device/RobotConnection'
import { useAppStore } from './AppStore'

export const MIN_FOCUS_MINUTES = 1
export const MAX_FOCUS_MINUTES = 240
export const clampMinutes = (m: number) => Math.min(MAX_FOCUS_MINUTES, Math.max(MIN_FOCUS_MINUTES, Math.round(m) || MIN_FOCUS_MINUTES))

export type TimerStatus = 'idle' | 'running' | 'paused'
export type TimerPhase = 'focus' | 'break'

interface FocusTimerState {
  status: TimerStatus
  phase: TimerPhase
  totalSeconds: number
  remainingSeconds: number
  taskId?: string
  distractions: number
  /** Set when a distraction paused the session; cleared on resume. */
  distracted: boolean
  /** Length of the focus session in minutes (what the user picked, the task's estimate, or the profile default). */
  focusMinutes: number
  setFocusMinutes: (minutes: number) => void
  /** Picks the task and, while idle, takes its estimated time as the session length. */
  setTask: (taskId?: string) => void
  start: () => void
  pause: () => void
  resume: () => void
  finish: () => void
  reportDistraction: () => void
}

const Ctx = createContext<FocusTimerState | null>(null)

/** Lives above the router so a session keeps running while the user browses other sections. */
export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const { profile, tasks, addSession, publishFocus } = useAppStore()
  // null = follow the profile's default; otherwise what the user (or the chosen task) set.
  const [customMinutes, setCustomMinutes] = useState<number | null>(null)
  const focusMinutes = customMinutes ?? profile?.focusMinutes ?? 25
  const focusSeconds = focusMinutes * 60
  const breakSeconds = (profile?.breakMinutes ?? 5) * 60

  const [status, setStatus] = useState<TimerStatus>('idle')
  const [phase, setPhase] = useState<TimerPhase>('focus')
  const [taskId, setTaskId] = useState<string>()
  const [remaining, setRemaining] = useState(focusSeconds)
  const [distractions, setDistractions] = useState(0)
  const [distracted, setDistracted] = useState(false)
  const endAt = useRef<number | null>(null)
  const startedAt = useRef<string | null>(null)

  const setFocusMinutes = useCallback((m: number) => setCustomMinutes(clampMinutes(m)), [])
  const setTask = useCallback(
    (id?: string) => {
      setTaskId(id)
      const t = tasks.find((x) => x.id === id)
      setCustomMinutes(t ? clampMinutes(t.estimatedMinutes) : null)
    },
    [tasks],
  )

  const total = phase === 'focus' ? focusSeconds : breakSeconds

  // Keep idle timer in sync with settings.
  useEffect(() => {
    if (status === 'idle') setRemaining(phase === 'focus' ? focusSeconds : breakSeconds)
  }, [focusSeconds, breakSeconds, phase, status])

  const saveSession = useCallback(
    (focused: number, completed: boolean) => {
      if (!startedAt.current || focused < 30) return
      addSession({
        taskId,
        startedAt: startedAt.current,
        endedAt: new Date().toISOString(),
        plannedMinutes: focusSeconds / 60,
        focusedSeconds: focused,
        status: completed ? 'completed' : 'interrupted',
        distractions,
      })
      robot.send({ type: 'session.finished', focusedSeconds: focused, completed })
    },
    [addSession, taskId, focusSeconds, distractions],
  )

  const reset = useCallback((nextPhase: TimerPhase) => {
    endAt.current = null
    startedAt.current = null
    setStatus('idle')
    setPhase(nextPhase)
    setDistractions(0)
    setDistracted(false)
    setRemaining(nextPhase === 'focus' ? focusSeconds : breakSeconds)
  }, [focusSeconds, breakSeconds])

  // Ticking
  useEffect(() => {
    if (status !== 'running') return
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round(((endAt.current ?? Date.now()) - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        if (phase === 'focus') saveSession(focusSeconds, true)
        reset(phase === 'focus' ? 'break' : 'focus')
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [status, phase, focusSeconds, saveSession, reset])

  const start = useCallback(() => {
    endAt.current = Date.now() + remaining * 1000
    if (phase === 'focus') {
      startedAt.current = new Date().toISOString()
      robot.send({ type: 'session.started', plannedMinutes: focusSeconds / 60, taskTitle: tasks.find((t) => t.id === taskId)?.title })
    }
    setStatus('running')
  }, [remaining, phase, focusSeconds, tasks, taskId])

  const pause = useCallback(() => {
    if (status !== 'running') return
    setRemaining(Math.max(0, Math.round(((endAt.current ?? Date.now()) - Date.now()) / 1000)))
    endAt.current = null
    setStatus('paused')
    robot.send({ type: 'session.paused' })
  }, [status])

  const resume = useCallback(() => {
    endAt.current = Date.now() + remaining * 1000
    setDistracted(false)
    setStatus('running')
    robot.send({ type: 'session.resumed' })
  }, [remaining])

  const finish = useCallback(() => {
    if (phase === 'focus' && status !== 'idle') saveSession(total - remaining, false)
    reset('focus')
  }, [phase, status, total, remaining, saveSession, reset])

  const reportDistraction = useCallback(() => {
    if (status !== 'running' || phase !== 'focus') return
    setDistractions((n) => n + 1)
    setDistracted(true)
    pause()
  }, [status, phase, pause])

  // Mirror the timer to the robot whenever it starts, pauses, resumes or ends (not on every tick).
  // Writes are chained so a quick pause/resume cannot arrive out of order.
  const publishQueue = useRef(Promise.resolve())
  const title = tasks.find((t) => t.id === taskId)?.title ?? 'Estudio libre'
  useEffect(() => {
    const left = endAt.current ? Math.max(0, Math.round((endAt.current - Date.now()) / 1000)) : remaining
    const live =
      status === 'idle'
        ? null
        : {
            status,
            phase,
            endsAt: endAt.current ? new Date(endAt.current).toISOString() : undefined,
            remainingSeconds: left,
            totalSeconds: total,
            title,
            updatedAt: new Date().toISOString(),
          }
    publishQueue.current = publishQueue.current
      .then(() => publishFocus(live))
      .catch((e) => console.warn('No se pudo avisar al robot del modo enfoque:', e))
    // `remaining` is deliberately left out: it changes every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, phase, total, title, publishFocus])

  // The robot may report distractions in the future (sensor, button…).
  useEffect(() => robot.onEvent((e) => e.type === 'distraction.detected' && reportDistraction()), [reportDistraction])

  const value = useMemo(
    () => ({
      status,
      phase,
      totalSeconds: total,
      remainingSeconds: remaining,
      taskId,
      distractions,
      distracted,
      focusMinutes,
      setFocusMinutes,
      setTask,
      start,
      pause,
      resume,
      finish,
      reportDistraction,
    }),
    [status, phase, total, remaining, taskId, distractions, distracted, focusMinutes, setFocusMinutes, setTask, start, pause, resume, finish, reportDistraction],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useFocusTimer() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useFocusTimer must be used inside FocusTimerProvider')
  return ctx
}
