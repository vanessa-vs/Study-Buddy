import clsx from 'clsx'
import { BellOff, BookOpen, Check, CheckCheck, Clock, ListChecks, Plus, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Badge, Button, Card, PageTitle, SegmentedTabs, Switch } from '@/components/ui'
import type { DeliveryStatus, Reminder, ReminderKind } from '@/domain/types'
import { describeSchedule, nextPendingOccurrence, relativeTime } from '@/lib/reminders'
import { useAppStore } from '@/store/AppStore'
import { ReminderFormModal } from './ReminderFormModal'
import { RobotScreen } from './RobotScreen'
import { useNow } from './useNow'

const kindIcon: Record<ReminderKind, ReactNode> = {
  study: <BookOpen className="size-6" />,
  task: <ListChecks className="size-6" />,
  custom: <Sparkles className="size-6" />,
}

type View = 'programados' | 'historial'

export function RemindersPage() {
  const { reminders, deliveries } = useAppStore()
  const now = useNow()
  const [view, setView] = useState<View>('programados')
  const [editing, setEditing] = useState<Reminder | undefined>()
  const [formOpen, setFormOpen] = useState(false)

  const upcoming = useMemo(
    () =>
      reminders
        .map((r) => ({ r, next: nextPendingOccurrence(r, deliveries, now) }))
        .sort((a, b) => {
          // Active ones by next firing first, then paused/finished ones.
          if (a.next && b.next) return a.next.getTime() - b.next.getTime()
          if (a.next) return -1
          if (b.next) return 1
          return a.r.title.localeCompare(b.r.title)
        }),
    [reminders, deliveries, now],
  )
  const next = upcoming.find((x) => x.next)

  const open = (r?: Reminder) => {
    setEditing(r)
    setFormOpen(true)
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="Tu robot te avisa"
        title="Recordatorios"
        action={
          <Button onClick={() => open()} className="h-11 gap-1.5 px-4 text-sm min-[400px]:text-[15px] sm:h-12 sm:px-6" icon={<Plus className="size-5" strokeWidth={3} />}>
            Nuevo
          </Button>
        }
      />

      {next ? (
        <Card tone="brand" className="relative overflow-hidden p-5 sm:p-6">
          <div className="absolute -top-20 -right-16 size-64 rounded-full bg-white/10" aria-hidden />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-sm font-bold tracking-[0.12em] text-white/80 uppercase">Próximo aviso · {relativeTime(next.next!, now)}</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight">{next.r.title}</h2>
              <p className="mt-0.5 text-white/80">{describeSchedule(next.r, now)}</p>
            </div>
            <RobotScreen message={next.r.message} time={next.r.time} sound={next.r.sound} className="sm:w-60 sm:shrink-0" />
          </div>
        </Card>
      ) : (
        <Card tone="lilac" className="flex items-center gap-4 p-5">
          <BuddyMascot size={72} mood="sleep" />
          <p className="text-ink-soft">No hay avisos próximos. Programa uno y tu Study Buddy te lo recordará.</p>
        </Card>
      )}

      <SegmentedTabs<View>
        label="Vista"
        value={view}
        onChange={setView}
        options={[
          { value: 'programados', label: 'Programados' },
          { value: 'historial', label: 'Historial' },
        ]}
      />

      {view === 'programados' ? (
        reminders.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <BuddyMascot size={88} mood="wink" />
            <p className="text-lg font-extrabold">Aún no tienes recordatorios</p>
            <p className="text-ink-soft">Por ejemplo: «¡Es hora de estudiar! Matemáticas» a las 16:00.</p>
            <Button variant="soft" onClick={() => open()} icon={<Plus className="size-4" strokeWidth={3} />}>
              Crear recordatorio
            </Button>
          </Card>
        ) : (
          <ul className="space-y-3">
            {upcoming.map(({ r, next }) => (
              <li key={r.id}>
                <ReminderCard reminder={r} next={next} now={now} onOpen={() => open(r)} />
              </li>
            ))}
          </ul>
        )
      ) : (
        <History />
      )}

      <ReminderFormModal open={formOpen} onClose={() => setFormOpen(false)} reminder={editing} />
    </div>
  )
}

function ReminderCard({ reminder: r, next, now, onOpen }: { reminder: Reminder; next: Date | null; now: Date; onOpen: () => void }) {
  const { updateReminder, subjectName } = useAppStore()
  const finished = r.enabled && !next
  return (
    <Card className={clsx('flex items-center gap-4 p-4 transition-opacity', !r.enabled && 'opacity-60')}>
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-4 text-left" aria-label={`Editar ${r.title}`}>
        <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-lilac-100 text-brand">{kindIcon[r.kind]}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {r.subjectId && <Badge className="h-6 px-2.5 text-[11px] tracking-wide uppercase">{subjectName(r.subjectId)}</Badge>}
            {r.sound ? <Volume2 className="size-4 text-ink-soft" aria-label="Con sonido" /> : <VolumeX className="size-4 text-ink-soft" aria-label="Sin sonido" />}
          </div>
          <p className="mt-0.5 truncate text-[17px] font-extrabold tracking-tight">{r.title}</p>
          <p className="flex items-center gap-1.5 text-sm text-ink-soft">
            <Clock className="size-4 shrink-0" strokeWidth={2.2} />
            <span className="truncate">
              {describeSchedule(r, now)}
              {next && r.enabled && <span className="font-bold text-brand"> · {relativeTime(next, now)}</span>}
              {finished && ' · ya pasó'}
            </span>
          </p>
        </div>
      </button>
      <Switch checked={r.enabled} onChange={(enabled) => updateReminder(r.id, { enabled })} label={`${r.enabled ? 'Desactivar' : 'Activar'} ${r.title}`} />
    </Card>
  )
}

const statusMeta: Record<DeliveryStatus, { label: string; tone: 'mint' | 'lilac' | 'sun' | 'danger'; icon: ReactNode }> = {
  pending: { label: 'Pendiente', tone: 'lilac', icon: <Clock className="size-3.5" /> },
  delivered: { label: 'Entregado', tone: 'sun', icon: <Check className="size-3.5" /> },
  seen: { label: 'Visto', tone: 'mint', icon: <CheckCheck className="size-3.5" /> },
  missed: { label: 'Perdido', tone: 'danger', icon: <X className="size-3.5" /> },
}

function History() {
  const { deliveries, reminders } = useAppStore()
  const items = [...deliveries].sort((a, b) => b.scheduledFor.localeCompare(a.scheduledFor)).slice(0, 30)
  if (items.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <BellOff className="size-8 text-ink-soft" />
        <p className="font-extrabold">Todavía no se ha enviado ningún aviso</p>
        <p className="text-sm text-ink-soft">Aquí verás cuándo llegó cada recordatorio y si lo viste.</p>
      </Card>
    )
  }
  return (
    <Card className="divide-y divide-lilac-100">
      {items.map((d) => {
        const r = reminders.find((x) => x.id === d.reminderId)
        const m = statusMeta[d.status]
        const when = new Date(d.scheduledFor)
        return (
          <div key={d.id} className="flex items-center gap-3 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{r?.title ?? 'Recordatorio eliminado'}</p>
              <p className="text-sm text-ink-soft">
                {when.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')} ·{' '}
                {when.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })} · {d.channel === 'robot' ? 'Robot' : 'Web (simulado)'}
              </p>
            </div>
            <Badge tone={m.tone} className="gap-1">
              {m.icon}
              {m.label}
            </Badge>
          </div>
        )
      })}
    </Card>
  )
}

