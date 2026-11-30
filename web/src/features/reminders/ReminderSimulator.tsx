import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Button } from '@/components/ui'
import { robot } from '@/device/RobotConnection'
import type { Reminder } from '@/domain/types'
import { occurrencesBetween } from '@/lib/reminders'
import { useAppStore } from '@/store/AppStore'
import { RobotScreen } from './RobotScreen'

/**
 * Stand-in for the real delivery pipeline while there is no backend nor robot.
 *
 * While the web app is open it checks every few seconds whether a reminder is due,
 * records a delivery, sends `reminder.due` to the robot connection (no-op today)
 * and shows on screen what the ESP32 will display, with a buzzer-like beep.
 *
 * Later the backend/robot will own this; the browser will just show deliveries.
 */
interface Alert {
  reminder: Reminder
  deliveryId?: string
  test: boolean
}

const Ctx = createContext<{ test: (r: Pick<Reminder, 'message' | 'sound' | 'time' | 'title'>) => void } | null>(null)

const CHECK_EVERY_MS = 10_000

export function ReminderSimulatorProvider({ children }: { children: ReactNode }) {
  const { reminders, deliveries, recordDelivery, updateDelivery } = useAppStore()
  const [queue, setQueue] = useState<Alert[]>([])
  const lastCheck = useRef(new Date())
  // Refs so the interval always sees fresh data without being re-created.
  const state = useRef({ reminders, deliveries })
  useEffect(() => {
    state.current = { reminders, deliveries }
  }, [reminders, deliveries])

  useEffect(() => {
    const check = async () => {
      const from = lastCheck.current
      const to = new Date()
      lastCheck.current = to
      for (const r of state.current.reminders) {
        if (!r.enabled) continue
        for (const when of occurrencesBetween(r, from, to)) {
          const scheduledFor = when.toISOString()
          const already = state.current.deliveries.some((d) => d.reminderId === r.id && d.scheduledFor === scheduledFor)
          if (already) continue
          const d = await recordDelivery({ reminderId: r.id, scheduledFor, status: 'delivered', deliveredAt: new Date().toISOString(), channel: 'web' })
          robot.send({ type: 'reminder.due', reminderId: r.id, deliveryId: d.id, message: r.message, sound: r.sound, scheduledFor })
          setQueue((q) => [...q, { reminder: r, deliveryId: d.id, test: false }])
        }
      }
    }
    const id = window.setInterval(check, CHECK_EVERY_MS)
    return () => window.clearInterval(id)
  }, [recordDelivery])

  // Acknowledgements coming from the robot (button press) in the future.
  useEffect(
    () =>
      robot.onEvent((e) => {
        if (e.type !== 'reminder.seen') return
        updateDelivery(e.deliveryId, { status: 'seen' })
        setQueue((q) => q.filter((a) => a.deliveryId !== e.deliveryId))
      }),
    [updateDelivery],
  )

  const current = queue[0]
  useEffect(() => {
    if (current?.reminder.sound) buzz()
  }, [current])

  const dismiss = async () => {
    if (current?.deliveryId) await updateDelivery(current.deliveryId, { status: 'seen' })
    setQueue((q) => q.slice(1))
  }

  const test = useCallback((r: Pick<Reminder, 'message' | 'sound' | 'time' | 'title'>) => {
    const fake: Reminder = {
      ...r,
      id: 'test',
      kind: 'custom',
      schedule: { type: 'weekly', days: [] },
      enabled: true,
      createdAt: new Date().toISOString(),
    }
    setQueue((q) => [...q, { reminder: fake, test: true }])
  }, [])

  return (
    <Ctx.Provider value={{ test }}>
      {children}
      {current && <RobotAlert alert={current} onDismiss={dismiss} />}
    </Ctx.Provider>
  )
}

export function useReminderSimulator() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useReminderSimulator must be used inside ReminderSimulatorProvider')
  return ctx
}

function RobotAlert({ alert, onDismiss }: { alert: Alert; onDismiss: () => void }) {
  const { reminder: r } = alert
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label={`Recordatorio: ${r.message}`}>
      <div className="absolute inset-0 animate-fade-in bg-ink/45 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-sm animate-pop-in rounded-[32px] bg-canvas p-6 text-center shadow-pop">
        <p className="text-xs font-bold tracking-[0.22em] text-ink-soft uppercase">{alert.test ? 'Prueba · así lo verás' : 'Simulación del robot'}</p>
        <BuddyMascot size={110} sparkles className="mx-auto mt-3" />
        <RobotScreen message={r.message} time={r.time} sound={r.sound} ringing className="mt-4 text-left" />
        <p className="mt-3 text-sm text-ink-soft">
          {r.sound ? 'El buzzer está sonando. ' : ''}
          {alert.test ? 'Así se verá en la pantalla del robot.' : 'Cuando conectes tu robot, este aviso aparecerá en su pantalla.'}
        </p>
        <Button block size="lg" className="mt-5" onClick={onDismiss} autoFocus>
          ¡Entendido!
        </Button>
      </div>
    </div>
  )
}

/** Three short square-wave beeps, imitating a piezo buzzer. */
function buzz() {
  try {
    const ctx = new AudioContext()
    const t0 = ctx.currentTime
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = 2200
      gain.gain.value = 0.05
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0 + i * 0.28)
      osc.stop(t0 + i * 0.28 + 0.16)
    }
    setTimeout(() => ctx.close(), 1500)
  } catch {
    /* audio unavailable (autoplay policy, etc.) */
  }
}
