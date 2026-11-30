import clsx from 'clsx'
import { useState, type FormEvent } from 'react'
import { BellRing } from 'lucide-react'
import { Button, Field, inputClass, Modal } from '@/components/ui'
import type { NewTask, Priority, Task } from '@/domain/types'
import { useAppStore } from '@/store/AppStore'
import { priorityMeta } from './TaskCard'

const reminderOffsets = [
  { value: 'none', label: 'Sin recordatorio' },
  { value: '0', label: 'A la hora de la tarea' },
  { value: '15', label: '15 min antes' },
  { value: '30', label: '30 min antes' },
  { value: '60', label: '1 hora antes' },
  { value: '1440', label: '1 día antes' },
]

function toLocalInput(iso: string) {
  const d = new Date(iso)
  const off = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - off).toISOString().slice(0, 16)
}

function defaultDue() {
  const d = new Date()
  d.setHours(d.getHours() + 2, 0, 0, 0)
  return d.toISOString()
}

export function TaskFormModal({ open, onClose, task }: { open: boolean; onClose: () => void; task?: Task }) {
  return (
    <Modal open={open} onClose={onClose} label={task ? 'Editar tarea' : 'Nueva tarea'}>
      {/* key remounts the form so it resets each time it opens */}
      {open && <TaskForm key={task?.id ?? 'new'} task={task} onDone={onClose} />}
    </Modal>
  )
}

function TaskForm({ task, onDone }: { task?: Task; onDone: () => void }) {
  const { subjects, reminders, addTask, updateTask, setTaskReminder } = useAppStore()
  const linked = task ? reminders.find((r) => r.taskId === task.id) : undefined
  const [reminderOffset, setReminderOffset] = useState<string>(
    !linked ? 'none' : linked.offsetMinutes === undefined ? 'keep' : String(linked.offsetMinutes),
  )
  const [title, setTitle] = useState(task?.title ?? '')
  const [subjectId, setSubjectId] = useState(task?.subjectId ?? subjects[0]?.id ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'media')
  const [due, setDue] = useState(toLocalInput(task?.dueAt ?? defaultDue()))
  const [minutes, setMinutes] = useState(task?.estimatedMinutes ?? 25)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const data: NewTask = { title: title.trim(), subjectId, priority, dueAt: new Date(due).toISOString(), estimatedMinutes: minutes }
    const saved = task ? await updateTask(task.id, data) : await addTask(data)
    // 'keep' = reminder with a custom time set from Recordatorios; leave it untouched.
    if (reminderOffset !== 'keep') await setTaskReminder(saved, reminderOffset === 'none' ? null : Number(reminderOffset))
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <h2 className="pr-12 text-2xl font-extrabold tracking-tight">{task ? 'Editar tarea' : 'Nueva tarea'}</h2>
      <Field label="¿Qué tienes que hacer?">
        <input autoFocus required className={inputClass} placeholder="Ej. Resumen del capítulo 5" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Materia">
          <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Duración (min)">
          <input type="number" min={5} max={480} step={5} className={inputClass} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Fecha y hora">
        <input type="datetime-local" required className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold text-ink-soft">Prioridad</legend>
        <div className="flex gap-2">
          {(Object.keys(priorityMeta) as Priority[]).map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={priority === p}
              onClick={() => setPriority(p)}
              className={clsx(
                'flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 text-sm font-bold transition-colors',
                priority === p ? 'border-brand bg-lilac-100 text-ink' : 'border-lilac-200 bg-white text-ink-soft hover:border-lilac-300',
              )}
            >
              <span className={clsx('size-2.5 rounded-full', priorityMeta[p].dot)} />
              {priorityMeta[p].label}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Recordatorio en el robot">
        <div className="relative">
          <BellRing className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand" />
          <select className={`${inputClass} pl-12`} value={reminderOffset} onChange={(e) => setReminderOffset(e.target.value)}>
            {linked && linked.offsetMinutes === undefined && <option value="keep">Personalizado ({linked.time})</option>}
            {reminderOffsets.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Button type="submit" block size="lg" disabled={!title.trim()}>
        {task ? 'Guardar cambios' : 'Añadir tarea'}
      </Button>
    </form>
  )
}
