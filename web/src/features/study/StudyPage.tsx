import clsx from 'clsx'
import { BellPlus, BookOpen, ChevronDown, Coffee, Minus, Pause, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { ReminderFormModal } from '@/features/reminders/ReminderFormModal'
import { BuddyMascot, type BuddyMood } from '@/components/brand/BuddyMascot'
import { Button, Card, Eyebrow, PillToggle, Rays } from '@/components/ui'
import { formatClock } from '@/lib/dates'
import { useAppStore } from '@/store/AppStore'
import { MAX_FOCUS_MINUTES, MIN_FOCUS_MINUTES, clampMinutes, useFocusTimer } from '@/store/FocusTimer'

const copy = {
  idle: { title: '¿Listo para empezar?', subtitle: 'Una cosa a la vez. Lo demás puede esperar.', pill: 'Listo' },
  running: { title: 'Modo enfoque activado', subtitle: 'Respira. Estás avanzando.', pill: 'Enfocado' },
  paused: { title: 'Sesión en pausa', subtitle: 'Retómala cuando estés listo.', pill: 'En pausa' },
  breakIdle: { title: '¡Buen trabajo!', subtitle: 'Tómate un descanso: estira, bebe agua.', pill: 'Descanso' },
  breakRunning: { title: 'Descansando…', subtitle: 'Aléjate de la pantalla un momento.', pill: 'Descanso' },
}

export function StudyPage() {
  const { tasks, subjectName, profile } = useAppStore()
  const timer = useFocusTimer()
  const { status, phase } = timer
  const pending = tasks.filter((t) => !t.completed)
  const task = tasks.find((t) => t.id === timer.taskId)
  const [scheduling, setScheduling] = useState(false)

  const key = phase === 'break' ? (status === 'idle' ? 'breakIdle' : 'breakRunning') : status
  const text = timer.distracted ? { ...copy.paused, title: '¡Ups! Te distrajiste', subtitle: 'No pasa nada. Vuelve cuando quieras.' } : copy[key]
  const mood: BuddyMood = timer.distracted ? 'wink' : status === 'running' ? (phase === 'break' ? 'sleep' : 'focus') : 'happy'
  const progress = 1 - timer.remainingSeconds / timer.totalSeconds

  return (
    <div className="flex flex-col items-center text-center">
      <span className="rounded-full bg-lilac-100 px-6 py-1.5">
        <Eyebrow className="tracking-[0.28em]">{phase === 'break' ? 'Modo descanso' : 'Modo concentración'}</Eyebrow>
      </span>
      <h1 className="relative mt-4 text-[30px] leading-tight font-extrabold tracking-tight sm:text-4xl">
        {text.title}
        <Rays className="absolute -top-4 -right-7 size-7" />
      </h1>
      <p className="mt-1.5 text-[15px] text-ink-soft">{text.subtitle}</p>

      <TimerRing progress={progress} phase={phase}>
        <BuddyMascot size={128} mood={mood} sparkles={status !== 'running'} />
        <div className="mt-2 text-[64px] leading-none font-extrabold tracking-tight tabular-nums sm:text-7xl" aria-live="polite" aria-atomic>
          {formatClock(timer.remainingSeconds)}
        </div>
        <span className="mt-3 rounded-full bg-lilac-100 px-5 py-1.5 text-sm font-extrabold tracking-[0.25em] uppercase">{text.pill}</span>
      </TimerRing>

      <Card tone="lilac" className="mt-6 flex w-full max-w-md items-center gap-4 p-4 text-left">
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white text-brand">
          {phase === 'break' ? <Coffee className="size-7" /> : <BookOpen className="size-7" />}
        </div>
        <div className="h-10 w-px bg-lilac-300" />
        <div className="relative min-w-0 flex-1">
          <Eyebrow className="text-[11px]">Trabajando en</Eyebrow>
          {status === 'idle' && phase === 'focus' ? (
            <label className="relative block">
              <span className="sr-only">Elige una tarea</span>
              <select
                value={timer.taskId ?? ''}
                onChange={(e) => timer.setTask(e.target.value || undefined)}
                className="w-full cursor-pointer appearance-none truncate bg-transparent pr-7 text-lg font-extrabold outline-none"
              >
                <option value="">Estudio libre</option>
                {pending.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-0 size-5 -translate-y-1/2" />
            </label>
          ) : (
            <p className="truncate text-lg font-extrabold">{task?.title ?? 'Estudio libre'}</p>
          )}
          <p className="text-sm text-ink-soft">
            {task ? `${subjectName(task.subjectId)} · ` : ''}{phase === 'break' ? `Descanso de ${profile?.breakMinutes ?? 5} min` : `Sesión de ${timer.focusMinutes} min`}
          </p>
        </div>
      </Card>

      {status === 'idle' && phase === 'focus' && <DurationPicker minutes={timer.focusMinutes} onChange={timer.setFocusMinutes} />}

      <div className="mt-5 grid w-full max-w-md grid-cols-[2fr_3fr] gap-3">
        <Button variant="soft" size="lg" onClick={timer.finish} disabled={status === 'idle' && phase === 'focus'}>
          {phase === 'break' ? 'Saltar' : 'Finalizar'}
        </Button>
        {status === 'running' ? (
          <Button size="lg" onClick={timer.pause} icon={<Pause className="size-5" strokeWidth={2.6} />}>
            Pausar
          </Button>
        ) : status === 'paused' ? (
          <Button size="lg" onClick={timer.resume} icon={<Play className="size-5" strokeWidth={2.6} />}>
            Reanudar
          </Button>
        ) : (
          <Button size="lg" onClick={timer.start} icon={<Play className="size-5" strokeWidth={2.6} />}>
            {phase === 'break' ? 'Iniciar descanso' : 'Iniciar sesión'}
          </Button>
        )}
      </div>

      {/* Placeholder until the robot can detect distractions on its own. */}
      <Button variant="link" size="sm" className="mt-3 font-bold underline" onClick={timer.reportDistraction} disabled={status !== 'running' || phase !== 'focus'}>
        Simular una distracción
      </Button>
      {timer.distractions > 0 && <p className="mt-1 text-sm text-ink-soft">Distracciones en esta sesión: {timer.distractions}</p>}

      <Card className="mt-6 flex w-full max-w-md items-center gap-4 p-4 text-left">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-lilac-100 text-brand">
          <BellPlus className="size-6" />
        </div>
        <div className="flex-1">
          <p className="font-extrabold">¿Estudias siempre a la misma hora?</p>
          <p className="text-sm text-ink-soft">Programa un aviso y tu robot te lo recordará.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => setScheduling(true)}>
          Programar
        </Button>
      </Card>
      <ReminderFormModal
        open={scheduling}
        onClose={() => setScheduling(false)}
        draft={{ kind: 'study', subjectId: task?.subjectId }}
      />
    </div>
  )
}

const PRESETS = [15, 25, 45, 60, 90]

/** Lets the user choose how long the countdown lasts (1 min to 4 h), not only the profile default. */
function DurationPicker({ minutes, onChange }: { minutes: number; onChange: (m: number) => void }) {
  // Uncontrolled field: remounted (key) whenever the time changes from a chip, the +/- buttons or a task.
  const commit = (el: HTMLInputElement) => {
    const typed = Number(el.value)
    const m = el.value.trim() === '' || Number.isNaN(typed) ? minutes : clampMinutes(typed)
    el.value = String(m)
    onChange(m)
  }
  const step = (delta: number) => onChange(minutes + delta)
  return (
    <section className="mt-5 w-full max-w-md text-left" aria-label="Duración de la sesión">
      <Eyebrow className="mb-2 text-[11px]">¿Cuánto tiempo quieres estudiar?</Eyebrow>
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((m) => (
          <PillToggle key={m} active={minutes === m} onClick={() => onChange(m)} className="h-10 px-4">
            {m} min
          </PillToggle>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-lilac-100 px-4 py-2.5">
        <span className="font-bold">Otro tiempo</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => step(-5)}
            aria-label="Restar 5 minutos"
            disabled={minutes <= MIN_FOCUS_MINUTES}
            className="grid size-9 place-items-center rounded-full bg-white hover:bg-lilac-200 disabled:opacity-40"
          >
            <Minus className="size-4" strokeWidth={3} />
          </button>
          <label className="flex items-baseline gap-1">
            <span className="sr-only">Minutos de la sesión</span>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_FOCUS_MINUTES}
              max={MAX_FOCUS_MINUTES}
              key={minutes}
              defaultValue={minutes}
              onBlur={(e) => commit(e.currentTarget)}
              onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
              className="w-16 rounded-xl bg-white py-1.5 text-center text-lg font-extrabold tabular-nums outline-none focus:ring-2 focus:ring-brand"
            />
            <span className="text-sm font-bold text-ink-soft">min</span>
          </label>
          <button
            onClick={() => step(5)}
            aria-label="Sumar 5 minutos"
            disabled={minutes >= MAX_FOCUS_MINUTES}
            className="grid size-9 place-items-center rounded-full bg-white hover:bg-lilac-200 disabled:opacity-40"
          >
            <Plus className="size-4" strokeWidth={3} />
          </button>
        </div>
      </div>
    </section>
  )
}

function TimerRing({ progress, phase, children }: { progress: number; phase: 'focus' | 'break'; children: React.ReactNode }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <div className="relative mt-6 aspect-square w-full max-w-[340px]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-lilac-200)" strokeWidth="3.2" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={phase === 'break' ? 'var(--color-mint)' : 'var(--color-brand)'}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          className={clsx('transition-[stroke-dashoffset] duration-300 ease-linear', progress === 0 && 'opacity-0')}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}
