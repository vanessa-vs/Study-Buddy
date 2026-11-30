import clsx from 'clsx'
import { BellRing, Clock, MoreHorizontal, Pencil, Play, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Badge, Card, CheckCircle } from '@/components/ui'
import type { Priority, Task } from '@/domain/types'
import { formatDue } from '@/lib/dates'

export const priorityMeta: Record<Priority, { label: string; dot: string; tone: 'danger' | 'sun' | 'lilac' }> = {
  alta: { label: 'Alta', dot: 'bg-danger', tone: 'danger' },
  media: { label: 'Media', dot: 'bg-sun', tone: 'sun' },
  baja: { label: 'Baja', dot: 'bg-lilac-300', tone: 'lilac' },
}

interface TaskCardProps {
  task: Task
  subject: string
  onToggle: () => void
  onEdit?: () => void
  onDelete?: () => void
  onStudy?: () => void
  /** "HH:mm" of the linked robot reminder, if any. */
  reminderTime?: string
}

export function TaskCard({ task, subject, onToggle, onEdit, onDelete, onStudy, reminderTime }: TaskCardProps) {
  const p = priorityMeta[task.priority]
  const statusBadge = task.completed ? <Badge tone="mint">Completada</Badge> : <Badge tone={p.tone}>{p.label}</Badge>
  return (
    <Card className="flex items-center gap-3 py-4 pr-2 pl-4 sm:gap-4 sm:pr-3 sm:pl-6">
      <CheckCircle checked={task.completed} onChange={onToggle} label={`Marcar "${task.title}" como ${task.completed ? 'pendiente' : 'completada'}`} />
      <span className={clsx('size-2.5 shrink-0 rounded-full', task.completed ? 'bg-mint' : p.dot)} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
        <Badge className="mb-1 h-6 px-2.5 text-[11px] tracking-wide uppercase">{subject}</Badge>
        <span className="sm:hidden">{statusBadge}</span>
        </div>
        <h3
          className={clsx(
            'text-[17px] leading-snug font-extrabold tracking-tight text-pretty transition-colors sm:text-lg',
            task.completed && 'text-ink-soft line-through decoration-2',
          )}
        >
          {task.title}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm whitespace-nowrap text-ink-soft">
          <Clock className="size-4 shrink-0" strokeWidth={2.2} />
          {formatDue(task.dueAt)} · {task.estimatedMinutes} min
          {reminderTime && !task.completed && (
            <span className="ml-1 inline-flex items-center gap-1 font-semibold text-brand" title="Recordatorio en el robot">
              <BellRing className="size-3.5" strokeWidth={2.5} />
              {reminderTime}
            </span>
          )}
        </p>
      </div>
      <span className="hidden sm:block">{statusBadge}</span>
      {(onEdit || onDelete || onStudy) && <TaskMenu task={task} onEdit={onEdit} onDelete={onDelete} onStudy={onStudy} />}
    </Card>
  )
}

function TaskMenu({ task, onEdit, onDelete, onStudy }: Pick<TaskCardProps, 'task' | 'onEdit' | 'onDelete' | 'onStudy'>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const item = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-lilac-100'
  return (
    <div ref={ref} className="relative">
      <button
        aria-label={`Opciones de "${task.title}"`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-lilac-100 hover:text-ink"
      >
        <MoreHorizontal className="size-5" strokeWidth={2.5} />
      </button>
      {open && (
        <div role="menu" className="absolute top-11 right-0 z-20 w-48 origin-top-right animate-pop-in rounded-2xl bg-white p-1.5 shadow-pop">
          {onStudy && !task.completed && (
            <button role="menuitem" className={item} onClick={() => (setOpen(false), onStudy())}>
              <Play className="size-4 text-brand" /> Estudiar ahora
            </button>
          )}
          {onEdit && (
            <button role="menuitem" className={item} onClick={() => (setOpen(false), onEdit())}>
              <Pencil className="size-4 text-brand" /> Editar
            </button>
          )}
          {onDelete && (
            <button role="menuitem" className={clsx(item, 'text-danger-ink hover:bg-danger-soft')} onClick={() => (setOpen(false), onDelete())}>
              <Trash2 className="size-4" /> Eliminar
            </button>
          )}
        </div>
      )}
    </div>
  )
}
