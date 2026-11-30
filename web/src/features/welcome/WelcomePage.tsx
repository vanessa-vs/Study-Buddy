import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { useAuth } from '@/auth/AuthProvider'
import { Button, Eyebrow } from '@/components/ui'

export const ONBOARDED_KEY = 'study-buddy:onboarded'

export function WelcomePage() {
  const navigate = useNavigate()
  const { enabled: withAccounts } = useAuth()
  // With Supabase: go to sign-up / sign-in. Local mode: straight into the app.
  const enter = (target: '/registro' | '/ingresar') => {
    if (withAccounts) return navigate(target)
    localStorage.setItem(ONBOARDED_KEY, '1')
    navigate('/inicio', { replace: true })
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 pb-40 text-center">
      <div className="relative z-10 flex w-full max-w-md animate-pop-in flex-col items-center">
        <BuddyMascot size={220} title="Study Buddy" />
        <div className="-mt-1 font-brand leading-[0.85] font-bold">
          <div className="text-[76px] text-ink">STUDY</div>
          <div className="text-[64px] tracking-[0.06em] text-sun">BUDDY</div>
        </div>
        <Eyebrow className="mt-5 tracking-[0.32em] text-brand">Tu compañero de estudio</Eyebrow>
        <h1 className="mt-8 text-[40px] leading-[1.05] font-extrabold tracking-tight">
          Pequeños pasos,
          <br />
          <span className="text-brand-soft">grandes logros.</span>
        </h1>
        <p className="mt-4 text-[17px] text-ink-soft">Organiza tus tareas, concéntrate mejor y construye hábitos que sí duran.</p>
        <Button size="lg" block className="mt-8" onClick={() => enter('/registro')} icon={<ArrowRight className="order-last size-5" strokeWidth={2.6} />}>
          Comenzar ahora
        </Button>
        <Button variant="link" className="mt-3" onClick={() => enter('/ingresar')}>
          Ya tengo una cuenta
        </Button>
      </div>
      <svg viewBox="0 0 400 160" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-48 w-full" aria-hidden>
        <path d="M0 60c60-20 120-10 190 40s140 30 210-30v90H0z" fill="var(--color-lilac-100)" />
        <path d="M0 110c90-50 170-10 230 20s120 10 170-30v60H0z" fill="var(--color-lilac-200)" opacity=".7" />
      </svg>
    </div>
  )
}
