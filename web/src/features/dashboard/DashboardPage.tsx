import { ArrowRight, BellRing, ChevronRight, Flame, Play, Target } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Button, Card, Eyebrow, Rays } from '@/components/ui'
import { TaskCard } from '@/features/tasks/TaskCard'
import { TipOfTheDay } from '@/features/tips/tips'
import { formatDue, formatDuration, greeting, isSameDay } from '@/lib/dates'
import { useAppStore } from '@/store/AppStore'
import { useFocusTimer } from '@/store/FocusTimer'
import { describeSchedule, nextPendingOccurrence, relativeTime } from '@/lib/reminders'
import { useNow } from '@/features/reminders/useNow'
import { filterTasks, streakDays, taskSummary } from '@/store/stats'

export function DashboardPage() {
  const { tasks, sessions, profile, reminders, deliveries, subjectName, toggleTask } = useAppStore()
  const timer = useFocusTimer()
  const navigate = useNavigate()

  const today = useMemo(() => filterTasks(tasks, 'hoy'), [tasks])
  const summary = taskSummary(today)
  const next = filterTasks(tasks, 'todas').find((t) => !t.completed)
  const upcoming = filterTasks(tasks, 'semana').filter((t) => !t.completed && t.id !== next?.id).slice(0, 3)
  const todayMinutes = sessions.filter((s) => isSameDay(new Date(s.startedAt), new Date())).reduce((m, s) => m + s.focusedSeconds / 60, 0)
  const dailyGoal = Math.round((profile?.weeklyGoalMinutes ?? 300) / 7)
  const streak = streakDays(sessions)
  const now = useNow()
  const nextReminder = reminders
    .map((r) => ({ r, at: nextPendingOccurrence(r, deliveries, now) }))
    .filter((x): x is { r: (typeof reminders)[number]; at: Date } => x.at !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0]

  const studyNext = () => {
    if (next && timer.status === 'idle') timer.setTask(next.id)
    navigate('/estudiar')
  }

  return (
    <div className="space-y-5">
      <section className="flex items-center justify-between gap-4">
        <div>
          <Eyebrow className="mb-1">{greeting()}</Eyebrow>
          <h1 className="text-[34px] leading-tight font-extrabold tracking-tight sm:text-4xl">
            Hola, {profile?.name ?? 'estudiante'}
          </h1>
          <p className="mt-1 text-ink-soft">
            {summary.pending > 0
              ? `Tienes ${summary.pending} tarea${summary.pending > 1 ? 's' : ''} para hoy. ¡Tú puedes!`
              : 'Hoy no tienes tareas pendientes. ¡Bien hecho!'}
          </p>
        </div>
        <BuddyMascot size={104} sparkles className="hidden min-[400px]:block" />
      </section>

      {next && (
        <Card tone="brand" className="relative overflow-hidden p-6">
          <div className="absolute -top-16 -right-16 size-56 rounded-full bg-white/10" aria-hidden />
          <p className="relative text-sm font-bold tracking-[0.12em] text-white/80 uppercase">Siguiente paso</p>
          <h2 className="relative mt-1 text-2xl font-extrabold tracking-tight">{next.title}</h2>
          <p className="relative mt-1 text-white/80">
            {subjectName(next.subjectId)} · {formatDue(next.dueAt)} · {next.estimatedMinutes} min
          </p>
          <Button
            onClick={studyNext}
            className="relative mt-5 !bg-white !text-brand shadow-none hover:!bg-lilac-50"
            icon={<Play className="size-5" strokeWidth={2.6} />}
          >
            {timer.status === 'idle' ? 'Empezar a estudiar' : 'Volver a la sesión'}
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-ink-soft">
            <Target className="size-5 text-brand" strokeWidth={2.5} />
            <span className="text-sm font-bold">Enfoque de hoy</span>
          </div>
          <p className="mt-3 text-3xl font-extrabold tabular-nums">{formatDuration(todayMinutes)}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-lilac-100">
            <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${Math.min(100, (todayMinutes / dailyGoal) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-ink-soft">Meta diaria: {dailyGoal} min</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-ink-soft">
            <Flame className="size-5 text-danger" strokeWidth={2.5} />
            <span className="text-sm font-bold">Racha</span>
          </div>
          <p className="mt-3 flex items-center gap-1 text-3xl font-extrabold tabular-nums">
            {streak} {streak === 1 ? 'día' : 'días'}
            {streak >= 3 && <Rays className="-mt-4 size-5" />}
          </p>
          <p className="mt-2 text-sm leading-snug text-ink-soft">{streak > 0 ? 'Estudiando sin parar. ¡No la rompas!' : 'Haz una sesión hoy para empezar.'}</p>
        </Card>
      </div>

      <Link to="/recordatorios" className="block">
        <Card tone="lilac" className="flex items-center gap-4 p-4 transition-colors hover:bg-lilac-200/70">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-brand">
            <BellRing className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.12em] text-ink-soft uppercase">
              {nextReminder ? `Próximo recordatorio · ${relativeTime(nextReminder.at, now)}` : 'Recordatorios'}
            </p>
            <p className="truncate text-lg font-extrabold">{nextReminder ? nextReminder.r.title : 'Programa tu primer aviso'}</p>
            <p className="truncate text-sm text-ink-soft">
              {nextReminder ? describeSchedule(nextReminder.r, now) : 'Tu Study Buddy te avisará a la hora que elijas.'}
            </p>
          </div>
          <ChevronRight className="size-6 shrink-0" strokeWidth={2.5} />
        </Card>
      </Link>

      {upcoming.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-extrabold tracking-tight">Próximas tareas</h2>
            <Link to="/tareas" className="flex items-center gap-1 text-sm font-bold text-brand hover:underline">
              Ver todas <ArrowRight className="size-4" />
            </Link>
          </div>
          <ul className="space-y-3">
            {upcoming.map((t) => (
              <li key={t.id}>
                <TaskCard
                  task={t}
                  subject={subjectName(t.subjectId)}
                  reminderTime={reminders.find((r) => r.taskId === t.id && r.enabled)?.time}
                  onToggle={() => toggleTask(t.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <TipOfTheDay />
    </div>
  )
}
