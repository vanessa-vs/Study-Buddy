import { BookOpen, ListChecks, Sparkles, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Button, Field, inputClass, Modal, PillToggle, Switch } from '@/components/ui'
import { REMINDER_MESSAGE_MAX, type IsoWeekday, type NewReminder, type Reminder, type ReminderKind, type ReminderSchedule } from '@/domain/types'
import { defaultMessage, toDateKey, weekdayOptions } from '@/lib/reminders'
import { useAppStore } from '@/store/AppStore'
import { RobotScreen } from './RobotScreen'
import { useReminderSimulator } from './ReminderSimulator'

export interface ReminderDraft {
  kind?: ReminderKind
  subjectId?: string
  taskId?: string
  time?: string
}

export function ReminderFormModal({ open, onClose, reminder, draft }: { open: boolean; onClose: () => void; reminder?: Reminder; draft?: ReminderDraft }) {
  return (
    <Modal open={open} onClose={onClose} label={reminder ? 'Editar recordatorio' : 'Nuevo recordatorio'}>
      {open && <ReminderForm key={reminder?.id ?? 'new'} reminder={reminder} draft={draft} onDone={onClose} />}
    </Modal>
  )
}

const kinds: { value: ReminderKind; label: string; icon: ReactNode }[] = [
  { value: 'study', label: 'Estudio', icon: <BookOpen className="size-4" /> },
  { value: 'task', label: 'Tarea', icon: <ListChecks className="size-4" /> },
  { value: 'custom', label: 'Otro', icon: <Sparkles className="size-4" /> },
]

const presets: { label: string; days: IsoWeekday[] }[] = [
  { label: 'Lun a vie', days: [1, 2, 3, 4, 5] },
  { label: 'Todos los días', days: [1, 2, 3, 4, 5, 6, 7] },
  { label: 'Fin de semana', days: [6, 7] },
]

function nextRoundTime() {
  const d = new Date()
  d.setHours(d.getHours() + 1, 0, 0, 0)
  return `${String(d.getHours()).padStart(2, '0')}:00`
}

function ReminderForm({ reminder, draft, onDone }: { reminder?: Reminder; draft?: ReminderDraft; onDone: () => void }) {
  const { subjects, tasks, subjectName, addReminder, updateReminder, removeReminder } = useAppStore()
  const pendingTasks = tasks.filter((t) => !t.completed)
  const simulator = useReminderSimulator()

  const [kind, setKind] = useState<ReminderKind>(reminder?.kind ?? draft?.kind ?? 'study')
  const [subjectId, setSubjectId] = useState(reminder?.subjectId ?? draft?.subjectId ?? subjects[0]?.id ?? '')
  const [taskId, setTaskId] = useState(reminder?.taskId ?? draft?.taskId ?? pendingTasks[0]?.id ?? '')
  const [customTitle, setCustomTitle] = useState(reminder?.kind === 'custom' ? reminder.title : '')
  const [time, setTime] = useState(reminder?.time ?? draft?.time ?? nextRoundTime())
  const [repeat, setRepeat] = useState<'once' | 'weekly'>(reminder?.schedule.type ?? 'weekly')
  const [date, setDate] = useState(reminder?.schedule.type === 'once' ? reminder.schedule.date : toDateKey(new Date()))
  const [days, setDays] = useState<IsoWeekday[]>(reminder?.schedule.type === 'weekly' ? reminder.schedule.days : [1, 2, 3, 4, 5])
  const [sound, setSound] = useState(reminder?.sound ?? true)
  // Until the user edits the message, it follows the selected subject/task.
  const [customMessage, setCustomMessage] = useState<string | null>(reminder ? reminder.message : null)

  const task = tasks.find((t) => t.id === taskId)
  const autoMessage = defaultMessage(kind, kind === 'study' ? subjectName(subjectId) : undefined, task?.title)
  const message = customMessage ?? autoMessage
  const title = kind === 'study' ? `Sesión de ${subjectName(subjectId)}` : kind === 'task' ? (task?.title ?? 'Tarea') : customTitle.trim()

  const valid = !!time && !!message.trim() && !!title && (repeat === 'once' ? !!date : days.length > 0) && (kind !== 'task' || !!task)

  const toggleDay = (d: IsoWeekday) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const schedule: ReminderSchedule = repeat === 'once' ? { type: 'once', date } : { type: 'weekly', days }
    const data: NewReminder = {
      kind,
      title,
      message: message.trim(),
      subjectId: kind === 'task' ? task?.subjectId : kind === 'study' ? subjectId : undefined,
      taskId: kind === 'task' ? taskId : undefined,
      offsetMinutes: undefined,
      time,
      schedule,
      sound,
      enabled: reminder?.enabled ?? true,
    }
    if (reminder) await updateReminder(reminder.id, data)
    else await addReminder(data)
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <h2 className="pr-12 text-2xl font-extrabold tracking-tight">{reminder ? 'Editar recordatorio' : 'Nuevo recordatorio'}</h2>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold text-ink-soft">¿De qué quieres que te avise?</legend>
        <div className="grid grid-cols-3 gap-2">
          {kinds.map((k) => (
            <PillToggle key={k.value} active={kind === k.value} onClick={() => setKind(k.value)}>
              {k.icon}
              {k.label}
            </PillToggle>
          ))}
        </div>
      </fieldset>

      {kind === 'study' && (
        <Field label="Materia">
          <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {kind === 'task' &&
        (pendingTasks.length ? (
          <Field label="Tarea">
            <select className={inputClass} value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              {pendingTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="rounded-2xl bg-lilac-100 p-4 text-sm text-ink-soft">No tienes tareas pendientes. Crea una en la sección Tareas.</p>
        ))}
      {kind === 'custom' && (
        <Field label="Nombre">
          <input className={inputClass} placeholder="Ej. Tomar agua y estirar" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} required />
        </Field>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Hora">
          <input type="time" required className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        <Field label="Repetir">
          <select className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value as 'once' | 'weekly')}>
            <option value="weekly">Cada semana</option>
            <option value="once">Una sola vez</option>
          </select>
        </Field>
      </div>

      {repeat === 'once' ? (
        <Field label="Fecha">
          <input type="date" required className={inputClass} value={date} min={toDateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
        </Field>
      ) : (
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold text-ink-soft">Días</legend>
          <div className="grid grid-cols-7 gap-1.5">
            {weekdayOptions.map((d) => (
              <PillToggle key={d.value} active={days.includes(d.value)} onClick={() => toggleDay(d.value)} label={d.long} className="h-10 px-0">
                {d.short}
              </PillToggle>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setDays(p.days)}
                className="rounded-full bg-lilac-100 px-3 py-1 text-xs font-bold text-ink-soft hover:bg-lilac-200 hover:text-ink"
              >
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <Field label="Mensaje en la pantalla del robot">
        <input
          className={inputClass}
          maxLength={REMINDER_MESSAGE_MAX}
          value={message}
          onChange={(e) => setCustomMessage(e.target.value)}
        />
      </Field>
      <div className="-mt-3 flex justify-between text-xs text-ink-soft">
        {customMessage !== null && customMessage !== autoMessage ? (
          <button type="button" className="font-bold text-brand hover:underline" onClick={() => setCustomMessage(null)}>
            Usar mensaje sugerido
          </button>
        ) : (
          <span>Se genera solo; puedes editarlo.</span>
        )}
        <span className="tabular-nums">
          {message.length}/{REMINDER_MESSAGE_MAX}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4">
        <div>
          <p className="font-bold">Sonar el buzzer</p>
          <p className="text-sm text-ink-soft">El robot emitirá un sonido al avisarte.</p>
        </div>
        <Switch checked={sound} onChange={setSound} label="Sonar el buzzer" />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-sm font-bold text-ink-soft">Vista previa en el robot</p>
          <button
            type="button"
            className="text-sm font-bold text-brand hover:underline disabled:opacity-40"
            disabled={!message.trim()}
            onClick={() => simulator.test({ message, sound, time, title })}
          >
            Probar aviso
          </button>
        </div>
        <RobotScreen message={message} time={time} sound={sound} />
      </div>

      <div className="flex gap-3">
        {reminder && (
          <Button
            type="button"
            variant="soft"
            size="lg"
            className="text-danger-ink hover:bg-danger-soft"
            aria-label="Eliminar recordatorio"
            onClick={async () => {
              await removeReminder(reminder.id)
              onDone()
            }}
          >
            <Trash2 className="size-5" />
          </Button>
        )}
        <Button type="submit" block size="lg" disabled={!valid}>
          {reminder ? 'Guardar cambios' : 'Programar recordatorio'}
        </Button>
      </div>
    </form>
  )
}
