import { BellOff, CalendarClock, ChevronRight, ListChecks, Check } from 'lucide-react'
import { useState } from 'react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Badge, Button, Card, Modal, Rays } from '@/components/ui'

const tip = {
  teaser: 'Empieza por solo cinco minutos. ¡Comenzar es la parte más difícil!',
  title: '¿Cómo vencer la procrastinación?',
  intro: 'Aplica pequeños cambios en tu rutina para mantener el enfoque y avanzar.',
  steps: [
    { icon: ListChecks, title: 'Divide tus tareas', text: 'Convierte actividades grandes en pasos pequeños.' },
    { icon: CalendarClock, title: 'Usa la técnica Pomodoro', text: 'Estudia 25 minutos, descansa 5 y repite.' },
    { icon: BellOff, title: 'Elimina distracciones', text: 'Silencia notificaciones y mantén tu espacio ordenado.' },
  ],
}

export function TipOfTheDay() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Card tone="lilac" className="group flex cursor-pointer items-center gap-4 p-4 transition-colors hover:bg-lilac-200/70" onClick={() => setOpen(true)}>
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white text-3xl">💡</div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1 text-lg font-extrabold">
            Tip de hoy <Rays className="-mt-3 size-5" />
          </h3>
          <p className="text-[15px] leading-snug text-ink-soft">{tip.teaser}</p>
        </div>
        <button aria-label="Ver tip completo" className="grid size-10 place-items-center rounded-full text-ink group-hover:translate-x-0.5 transition-transform">
          <ChevronRight className="size-6" strokeWidth={2.5} />
        </button>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} label="Tip de hoy">
        <div className="text-center">
          <Badge className="h-9 px-5 text-base">Tip de hoy</Badge>
          <h2 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight text-balance">{tip.title}</h2>
          <p className="mx-auto mt-2 max-w-xs text-ink-soft">{tip.intro}</p>
        </div>
        <ul className="mt-6 space-y-3">
          {tip.steps.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-4 rounded-2xl bg-lilac-100 p-3">
              <div className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-white text-brand">
                <Icon className="size-8" strokeWidth={2} />
                <Rays className="absolute -top-1.5 -right-1.5 size-5" />
              </div>
              <div>
                <p className="font-extrabold">{title}</p>
                <p className="text-[15px] leading-snug text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center justify-between gap-2">
          <Button onClick={() => setOpen(false)} icon={<Check className="order-last size-5" strokeWidth={3} />}>
            ¡Lo pondré en práctica!
          </Button>
          <BuddyMascot size={96} sparkles />
        </div>
      </Modal>
    </>
  )
}
