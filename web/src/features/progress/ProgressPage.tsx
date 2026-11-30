import clsx from 'clsx'
import { ArrowDown, ArrowUp, Check, ChevronDown, Clock, Sparkles, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Badge, Card, Eyebrow, PageTitle, Rays, StatTile } from '@/components/ui'
import { formatDuration, weekdayLetters } from '@/lib/dates'
import { useAppStore } from '@/store/AppStore'
import { progressStats, streakDays, type Range } from '@/store/stats'
import { latestAchievement } from './achievements'

export function ProgressPage() {
  const { tasks, sessions, profile } = useAppStore()
  const [range, setRange] = useState<Range>('semana')
  const stats = useMemo(() => progressStats(tasks, sessions, range), [tasks, sessions, range])
  const achievement = latestAchievement(tasks, sessions, streakDays(sessions))

  return (
    <div className="space-y-4">
      <PageTitle
        title="Progreso"
        action={
          <label className="relative">
            <span className="sr-only">Periodo</span>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as Range)}
              className="h-11 cursor-pointer appearance-none rounded-full bg-lilac-100 pr-10 pl-5 text-[15px] font-bold outline-none hover:bg-lilac-200"
            >
              <option value="semana">Esta semana</option>
              <option value="mes">Este mes</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2" strokeWidth={2.5} />
          </label>
        }
      />

      <Card tone="brand" className="relative overflow-hidden p-6 sm:p-7">
        <div className="absolute top-1/2 -right-10 size-64 -translate-y-1/2 rounded-full bg-white/10" aria-hidden />
        <div className="absolute top-1/2 -right-2 size-44 -translate-y-1/2 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold tracking-[0.12em] text-white/85 uppercase sm:text-sm">Tiempo de concentración</p>
            <p className="mt-2 text-[44px] leading-none font-extrabold tracking-tight whitespace-nowrap tabular-nums sm:text-5xl">{formatDuration(stats.focusMinutes)}</p>
            {stats.delta !== null && (
              <p className="mt-2 flex items-center gap-1 text-[15px] font-bold text-sun">
                {stats.delta >= 0 ? <ArrowUp className="size-4" strokeWidth={3} /> : <ArrowDown className="size-4" strokeWidth={3} />}
                {Math.abs(stats.delta)}% vs. {range === 'semana' ? 'semana' : 'mes'} anterior
              </p>
            )}
          </div>
          <div className="shrink-0 rounded-full bg-white p-2">
            <BuddyMascot size={84} sparkles className="sm:hidden" />
            <BuddyMascot size={110} sparkles className="hidden sm:block" />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <StatTile icon={<Check className="size-5" strokeWidth={3} />} value={`${stats.completedRate}%`} label="Tareas completadas" />
        <StatTile icon={<Clock className="size-5" strokeWidth={2.5} />} value={stats.sessionsCount} label="Sesiones realizadas" />
        <StatTile icon={<Sparkles className="size-5" strokeWidth={2.5} />} iconTone="sun" value={stats.points} label="Puntos ganados" />
      </div>

      <WeeklyChart data={stats.weekly} goalMinutes={profile?.weeklyGoalMinutes ?? 300} />

      {achievement && (
        <Card tone="sun" className="flex items-center gap-4 p-5">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-sun text-ink">
            <Star className="size-7 fill-current" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.12em] text-ink-soft uppercase">Nuevo logro</p>
            <p className="flex items-center gap-1 text-lg font-extrabold">
              {achievement.title} <Rays className="-mt-3 size-5" />
            </p>
            <p className="text-sm text-ink-soft">{achievement.description}</p>
          </div>
          <span className="shrink-0 rounded-full bg-white px-4 py-2 font-extrabold">+{achievement.points} pts</span>
        </Card>
      )}
    </div>
  )
}

function WeeklyChart({ data, goalMinutes }: { data: { day: Date; minutes: number; isToday: boolean }[]; goalMinutes: number }) {
  const max = Math.max(...data.map((d) => d.minutes), 1)
  const best = data.reduce((a, b) => (b.minutes > a.minutes ? b : a))
  const [hover, setHover] = useState<number | null>(null)
  const goalHours = Math.round((goalMinutes / 60) * 10) / 10

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow className="text-[12px] tracking-[0.14em]">Ritmo semanal</Eyebrow>
          <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight">Minutos de enfoque</h2>
        </div>
        <Badge className="h-9 px-4 text-sm">Meta: {goalHours} h</Badge>
      </div>
      <div className="mt-6 grid h-48 grid-cols-7 items-end gap-2.5 sm:gap-4" role="list" aria-label="Minutos de enfoque por día">
        {data.map((d, i) => (
          <div
            key={i}
            role="listitem"
            aria-label={`${weekdayLetters[i]}: ${d.minutes} minutos`}
            className="relative flex h-full flex-col items-center justify-end"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && (
              <span className="absolute -top-2 z-10 -translate-y-full rounded-lg bg-ink px-2 py-1 text-xs font-bold whitespace-nowrap text-white">
                {d.minutes} min
              </span>
            )}
            <div
              className={clsx(
                'w-full rounded-xl transition-[height,background-color] duration-500 ease-out',
                d === best && d.minutes > 0 ? 'bg-brand' : 'bg-lilac-200 hover:bg-lilac-300',
              )}
              style={{ height: `${Math.max(6, (d.minutes / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-2.5 text-center sm:gap-4">
        {weekdayLetters.map((l, i) => (
          <span key={l} className={clsx('text-sm font-bold', data[i].isToday ? 'text-brand' : 'text-ink-soft')}>
            {l}
          </span>
        ))}
      </div>
    </Card>
  )
}
