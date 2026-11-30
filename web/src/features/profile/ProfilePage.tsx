import { Bluetooth, LogOut, Minus, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Badge, Button, Card, Eyebrow, PageTitle } from '@/components/ui'
import { resetLocalData } from '@/data/localRepositories'
import { robot } from '@/device/RobotConnection'
import type { UserProfile } from '@/domain/types'
import { useAppStore } from '@/store/AppStore'

export function ProfilePage() {
  const { profile, updateProfile } = useAppStore()
  const auth = useAuth()
  if (!profile) return null

  const stepper = (key: keyof Pick<UserProfile, 'focusMinutes' | 'breakMinutes' | 'weeklyGoalMinutes'>, step: number, min: number, max: number) => ({
    value: profile[key],
    dec: () => updateProfile({ [key]: Math.max(min, profile[key] - step) }),
    inc: () => updateProfile({ [key]: Math.min(max, profile[key] + step) }),
  })

  return (
    <div className="space-y-5">
      <PageTitle eyebrow="Tu espacio" title="Perfil" />

      <Card className="flex items-center gap-4 p-5">
        <div className="grid size-16 place-items-center rounded-full bg-lilac-100 text-2xl font-extrabold">{profile.initials}</div>
        <div className="flex-1">
          <NameInput name={profile.name} onSave={(name) => updateProfile({ name, initials: name.slice(0, 2).toUpperCase() })} />
          <p className="truncate text-sm text-ink-soft">{auth.session?.user.email ?? 'Modo local (sin cuenta)'}</p>
        </div>
      </Card>

      <section>
        <h2 className="mb-3 text-xl font-extrabold tracking-tight">Sesiones de estudio</h2>
        <Card className="divide-y divide-lilac-100">
          <Stepper label="Tiempo de enfoque" unit="min" {...stepper('focusMinutes', 5, 5, 90)} />
          <Stepper label="Descanso" unit="min" {...stepper('breakMinutes', 1, 1, 30)} />
          <Stepper label="Meta semanal" unit="min" {...stepper('weeklyGoalMinutes', 30, 30, 2400)} />
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-extrabold tracking-tight">Mi robot</h2>
        <Card tone="lilac" className="flex items-center gap-4 p-5">
          <BuddyMascot size={80} mood="sleep" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-lg font-extrabold">Study Buddy físico</p>
              <Badge tone="sun">Próximamente</Badge>
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              Pronto podrás conectar tu robot para que te acompañe en cada sesión.
            </p>
          </div>
          <Button variant="soft" size="sm" disabled icon={<Bluetooth className="size-4" />} aria-label={`Conectar robot (estado: ${robot.status})`}>
            Conectar
          </Button>
        </Card>
      </section>

      {auth.enabled ? (
        <Button variant="soft" icon={<LogOut className="size-4" />} onClick={auth.signOut}>
          Cerrar sesión
        </Button>
      ) : (
      <section>
        <Eyebrow className="mb-2">Datos</Eyebrow>
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw className="size-4" />}
          onClick={() => {
            if (confirm('¿Restablecer los datos de ejemplo? Se borrarán tus cambios locales.')) {
              resetLocalData()
              location.reload()
            }
          }}
        >
          Restablecer datos de ejemplo
        </Button>
      </section>
      )}
    </div>
  )
}

/** Saves on blur / Enter instead of on every keystroke. */
function NameInput({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name)
  const commit = () => {
    const trimmed = value.trim()
    if (!trimmed) return setValue(name)
    if (trimmed !== name) onSave(trimmed)
  }
  return (
    <>
      <label className="sr-only" htmlFor="name">
        Nombre
      </label>
      <input
        id="name"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-full rounded-lg bg-transparent text-2xl font-extrabold outline-none focus:bg-lilac-50"
      />
    </>
  )
}

function Stepper({ label, value, unit, dec, inc }: { label: string; value: number; unit: string; dec: () => void; inc: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <span className="font-bold">{label}</span>
      <div className="flex items-center gap-3">
        <button onClick={dec} aria-label={`Reducir ${label}`} className="grid size-9 place-items-center rounded-full bg-lilac-100 hover:bg-lilac-200">
          <Minus className="size-4" strokeWidth={3} />
        </button>
        <span className="w-20 text-center font-extrabold tabular-nums">
          {value} {unit}
        </span>
        <button onClick={inc} aria-label={`Aumentar ${label}`} className="grid size-9 place-items-center rounded-full bg-lilac-100 hover:bg-lilac-200">
          <Plus className="size-4" strokeWidth={3} />
        </button>
      </div>
    </div>
  )
}
