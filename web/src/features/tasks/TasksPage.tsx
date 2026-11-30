import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Button, Card, PageTitle, SegmentedTabs, StatStrip } from '@/components/ui'
import type { Task } from '@/domain/types'
import { useAppStore } from '@/store/AppStore'
import { useFocusTimer } from '@/store/FocusTimer'
import { filterTasks, taskSummary, type TaskFilter } from '@/store/stats'
import { TipOfTheDay } from '@/features/tips/tips'
import { TaskCard } from './TaskCard'
import { TaskFormModal } from './TaskFormModal'

const filters: { value: TaskFilter; label: string }[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'todas', label: 'Todas' },
]

export function TasksPage() {
  const { tasks, reminders, subjectName, toggleTask, removeTask } = useAppStore()
  const { setTask, status } = useFocusTimer()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<TaskFilter>('hoy')
  const [editing, setEditing] = useState<Task | undefined>()
  const [formOpen, setFormOpen] = useState(false)

  const visible = useMemo(() => filterTasks(tasks, filter), [tasks, filter])
  const summary = taskSummary(visible)

  const openNew = () => {
    setEditing(undefined)
    setFormOpen(true)
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="Organiza tu semana"
        title="Mis tareas"
        sparkle
        action={
          <Button onClick={openNew} className="h-11 gap-1.5 px-4 text-sm min-[400px]:text-[15px] sm:h-12 sm:px-6" icon={<Plus className="size-5" strokeWidth={3} />}>
            Nueva tarea
          </Button>
        }
      />

      <div className="relative">
        <SegmentedTabs label="Filtrar tareas" value={filter} options={filters} onChange={setFilter} />
        <BuddyMascot size={110} sparkles className="pointer-events-none absolute -top-10 right-0 hidden min-[420px]:block" />
      </div>

      <StatStrip
        items={[
          { value: summary.pending, label: 'Pendientes' },
          { value: summary.completed, label: 'Completadas' },
          { value: summary.minutesLeft, label: 'Minutos restantes' },
        ]}
      />

      {visible.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <BuddyMascot size={88} mood="wink" />
          <p className="text-lg font-extrabold">¡Nada pendiente por aquí!</p>
          <p className="text-ink-soft">Añade una tarea o disfruta de tu tiempo libre.</p>
          <Button variant="soft" onClick={openNew} icon={<Plus className="size-4" strokeWidth={3} />}>
            Añadir tarea
          </Button>
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((t) => (
            <li key={t.id}>
              <TaskCard
                task={t}
                subject={subjectName(t.subjectId)}
                reminderTime={reminders.find((r) => r.taskId === t.id && r.enabled)?.time}
                onToggle={() => toggleTask(t.id)}
                onEdit={() => {
                  setEditing(t)
                  setFormOpen(true)
                }}
                onDelete={() => removeTask(t.id)}
                onStudy={
                  status === 'idle'
                    ? () => {
                        setTask(t.id)
                        navigate('/estudiar')
                      }
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}

      <TipOfTheDay />

      <TaskFormModal open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  )
}
