import { Check, Copy, Link2, Unlink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Badge, Button, Card, Modal } from '@/components/ui'
import type { Device } from '@/domain/types'
import { useAppStore } from '@/store/AppStore'

/** Base URL the robot calls (Supabase Edge Function). */
export const DEVICE_API_URL = `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1/device-api`

const ONLINE_WINDOW_MS = 3 * 60_000

function status(d: Device, now: number) {
  if (!d.lastSeenAt) return { label: 'Esperando primera conexión', tone: 'sun' as const, online: false }
  const ago = now - new Date(d.lastSeenAt).getTime()
  if (ago < ONLINE_WINDOW_MS) return { label: 'Conectado', tone: 'mint' as const, online: true }
  const mins = Math.round(ago / 60_000)
  const label = mins < 60 ? `Visto hace ${mins} min` : mins < 1440 ? `Visto hace ${Math.round(mins / 60)} h` : `Visto hace ${Math.round(mins / 1440)} d`
  return { label, tone: 'lilac' as const, online: false }
}

export function RobotSection() {
  const { devices, devicesSupported, linkDevice, unlinkDevice, refreshDevices } = useAppStore()
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Keep "Conectado / visto hace…" fresh while the page is open.
  useEffect(() => {
    if (!devicesSupported) return
    const id = window.setInterval(() => {
      refreshDevices().catch(() => {})
      setNow(Date.now())
    }, 30_000)
    return () => window.clearInterval(id)
  }, [devicesSupported, refreshDevices])

  const link = async () => {
    setBusy(true)
    setError(null)
    try {
      setToken(await linkDevice('Study Buddy'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo vincular el robot.')
    } finally {
      setBusy(false)
    }
  }

  if (!devicesSupported) {
    return (
      <Card tone="lilac" className="flex items-center gap-4 p-5">
        <BuddyMascot size={80} mood="sleep" />
        <p className="text-sm text-ink-soft">Para vincular tu robot necesitas iniciar sesión con una cuenta.</p>
      </Card>
    )
  }

  return (
    <>
      {devices.length === 0 ? (
        <Card tone="lilac" className="flex flex-wrap items-center gap-4 p-5">
          <BuddyMascot size={80} mood="sleep" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold">Vincula tu Study Buddy</p>
            <p className="mt-1 text-sm text-ink-soft">Genera una clave para tu ESP32. Con ella, el robot leerá tus recordatorios y te avisará con su pantalla y su buzzer.</p>
          </div>
          <Button onClick={link} disabled={busy} icon={<Link2 className="size-4" />}>
            {busy ? 'Creando…' : 'Vincular robot'}
          </Button>
        </Card>
      ) : (
        <ul className="space-y-3">
          {devices.map((d) => {
            const st = status(d, now)
            return (
              <li key={d.id}>
                <Card tone="lilac" className="flex flex-wrap items-center gap-4 p-5">
                  <BuddyMascot size={72} mood={st.online ? 'happy' : 'sleep'} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-lg font-extrabold">{d.name}</p>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    <p className="mt-1 truncate font-mono text-xs text-ink-soft">ID {d.id}</p>
                  </div>
                  <Button
                    variant="soft"
                    size="sm"
                    icon={<Unlink className="size-4" />}
                    onClick={() => {
                      if (confirm('¿Desvincular este robot? Su clave dejará de funcionar y tendrás que generar una nueva.')) unlinkDevice(d.id)
                    }}
                  >
                    Desvincular
                  </Button>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {error && <p className="mt-2 text-sm font-semibold text-danger-ink">{error}</p>}
      <TokenModal token={token} onClose={() => setToken(null)} />
    </>
  )
}

function TokenModal({ token, onClose }: { token: string | null; onClose: () => void }) {
  return (
    <Modal open={!!token} onClose={onClose} label="Clave del robot">
      <h2 className="pr-12 text-2xl font-extrabold tracking-tight">¡Robot vinculado!</h2>
      <p className="mt-2 text-ink-soft">Copia estos datos en el archivo <code className="font-mono text-ink">config.h</code> del firmware.</p>
      <p className="mt-3 rounded-2xl bg-sun-soft px-4 py-3 text-sm font-semibold text-sun-ink">
        La clave solo se muestra ahora. Si la pierdes, desvincula el robot y genera otra.
      </p>
      <CopyField label="DEVICE_TOKEN" value={token ?? ''} />
      <CopyField label="API_URL" value={DEVICE_API_URL} />
      <Button block size="lg" className="mt-6" onClick={onClose}>
        Listo, ya la copié
      </Button>
    </Modal>
  )
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="mt-4">
      <p className="mb-1.5 font-mono text-xs font-bold text-ink-soft">{label}</p>
      <div className="flex items-center gap-2 rounded-2xl border-2 border-lilac-200 bg-white p-2 pl-3">
        <code className="min-w-0 flex-1 font-mono text-xs break-all">{value}</code>
        <button
          type="button"
          aria-label={`Copiar ${label}`}
          onClick={async () => {
            await navigator.clipboard.writeText(value)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-lilac-100 text-ink hover:bg-lilac-200"
        >
          {copied ? <Check className="size-4 text-mint-ink" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  )
}
