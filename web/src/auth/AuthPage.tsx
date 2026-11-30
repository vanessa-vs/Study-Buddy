import { ArrowLeft, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { Button, Field, inputClass } from '@/components/ui'
import { useAuth } from './AuthProvider'

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)
  const isSignup = mode === 'signup'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (isSignup) {
        const needsConfirmation = await signUp(name.trim(), email.trim(), password)
        if (needsConfirmation) {
          setCheckEmail(true)
          return
        }
      } else {
        await signIn(email.trim(), password)
      }
      navigate('/inicio', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-10">
      <div className="relative z-10 w-full max-w-sm animate-pop-in">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" /> Volver
        </Link>
        <div className="flex flex-col items-center text-center">
          <BuddyMascot size={110} sparkles mood={checkEmail ? 'wink' : 'happy'} />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">
            {checkEmail ? '¡Revisa tu correo!' : isSignup ? 'Crea tu cuenta' : '¡Hola de nuevo!'}
          </h1>
          <p className="mt-1 text-ink-soft">
            {checkEmail
              ? `Te enviamos un enlace a ${email} para confirmar tu cuenta.`
              : isSignup
                ? 'Tu Study Buddy te espera.'
                : 'Ingresa para seguir avanzando.'}
          </p>
        </div>

        {checkEmail ? (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl bg-white p-6 text-center shadow-card">
            <MailCheck className="size-10 text-brand" />
            <p className="text-sm text-ink-soft">Después de confirmar, vuelve aquí e ingresa con tu correo y contraseña.</p>
            <Button block onClick={() => navigate('/ingresar')}>
              Ir a ingresar
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            {isSignup && (
              <Field label="¿Cómo te llamas?">
                <input className={inputClass} autoComplete="given-name" required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            <Field label="Correo">
              <input type="email" className={inputClass} autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Contraseña">
              <input
                type="password"
                className={inputClass}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">
                {error}
              </p>
            )}
            <Button type="submit" block size="lg" disabled={busy}>
              {busy ? 'Un momento…' : isSignup ? 'Crear cuenta' : 'Ingresar'}
            </Button>
            <p className="text-center text-sm text-ink-soft">
              {isSignup ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? '}
              <Link to={isSignup ? '/ingresar' : '/registro'} className="font-bold text-brand hover:underline">
                {isSignup ? 'Ingresa' : 'Regístrate'}
              </Link>
            </p>
          </form>
        )}
      </div>
      <svg viewBox="0 0 400 160" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-40 w-full" aria-hidden>
        <path d="M0 60c60-20 120-10 190 40s140 30 210-30v90H0z" fill="var(--color-lilac-100)" />
      </svg>
    </div>
  )
}
