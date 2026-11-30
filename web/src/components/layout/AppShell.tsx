import clsx from 'clsx'
import { BarChart3, Bell, BellRing, Home, ListChecks, Play, User } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Logo } from '@/components/brand/BuddyMascot'
import { useAppStore } from '@/store/AppStore'
import { useFocusTimer } from '@/store/FocusTimer'
import { formatClock, isSameDay } from '@/lib/dates'
import { nextPendingOccurrence } from '@/lib/reminders'
import { useNow } from '@/features/reminders/useNow'

export const navItems = [
  { to: '/inicio', label: 'Inicio', icon: Home },
  { to: '/tareas', label: 'Tareas', icon: ListChecks },
  { to: '/estudiar', label: 'Estudiar', icon: Play, primary: true },
  { to: '/progreso', label: 'Progreso', icon: BarChart3 },
  { to: '/perfil', label: 'Perfil', icon: User },
] as const

export function AppShell() {
  const { profile } = useAppStore()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar />
      <div className="relative flex min-h-dvh flex-1 flex-col">
        <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-5 pt-[max(env(safe-area-inset-top),16px)] pb-3 sm:px-8">
            <div className="lg:invisible">
              <Logo compact />
            </div>
            <div className="flex items-center gap-3">
              <MiniTimer />
              <ReminderBell />
              <NavLink
                to="/perfil"
                aria-label="Perfil"
                className="grid size-12 place-items-center rounded-full bg-lilac-100 text-[15px] font-extrabold text-ink hover:bg-lilac-200"
              >
                {profile?.initials ?? '··'}
              </NavLink>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-2 pb-36 sm:px-8 lg:pb-16">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  )
}

/** Bell → Recordatorios. The dot means there is still a reminder due today. */
function ReminderBell() {
  const { reminders, deliveries } = useAppStore()
  const now = useNow()
  const pendingToday = reminders.some((r) => {
    const next = nextPendingOccurrence(r, deliveries, now)
    return next && isSameDay(next, now)
  })
  return (
    <NavLink
      to="/recordatorios"
      aria-label={pendingToday ? 'Recordatorios (tienes avisos hoy)' : 'Recordatorios'}
      className={({ isActive }) =>
        clsx('relative grid size-12 place-items-center rounded-full text-ink transition-colors', isActive ? 'bg-brand text-white' : 'bg-lilac-100 hover:bg-lilac-200')
      }
    >
      <Bell className="size-[22px]" strokeWidth={2.2} />
      {pendingToday && <span className="absolute top-2 right-2.5 size-2.5 rounded-full bg-sun ring-2 ring-lilac-100" />}
    </NavLink>
  )
}

/** Shows the running session in the header when the user is outside the Estudiar screen. */
function MiniTimer() {
  const { status, remainingSeconds, phase } = useFocusTimer()
  const { pathname } = useLocation()
  if (status === 'idle' || pathname === '/estudiar') return null
  return (
    <NavLink
      to="/estudiar"
      className="flex h-10 items-center gap-2 rounded-full bg-brand px-3.5 text-sm font-bold text-white tabular-nums shadow-cta"
    >
      <span className={clsx('size-2 rounded-full', status === 'running' ? 'animate-pulse bg-sun' : 'bg-white/60')} />
      {phase === 'break' ? 'Descanso ' : ''}
      {formatClock(remainingSeconds)}
    </NavLink>
  )
}

function BottomNav() {
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="pointer-events-none -mb-px block h-8 w-full text-lilac-100" aria-hidden>
        <path d="M0 40V22C80 4 140 0 200 10s130 20 200 2v28z" fill="currentColor" />
      </svg>
      <div className="bg-lilac-100 pb-[max(env(safe-area-inset-bottom),10px)]">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end bg-white/85 px-2 pt-2 pb-2 shadow-[0_-8px_30px_-12px_rgb(42_24_103/0.18)] sm:rounded-t-3xl">
          {navItems.map(({ to, label, icon: Icon, ...rest }) => (
            <li key={to} className="flex justify-center">
              <NavLink to={to} className="group flex flex-col items-center gap-1 outline-none">
                {({ isActive }) =>
                  'primary' in rest ? (
                    <>
                      <span className="-mt-9 grid size-16 place-items-center rounded-full bg-brand text-white shadow-cta ring-[6px] ring-white transition-transform group-active:scale-95">
                        <Icon className="size-7 translate-x-0.5" strokeWidth={2.6} />
                      </span>
                      <span className={clsx('text-[13px]', isActive ? 'font-extrabold text-brand' : 'font-medium text-ink-soft')}>{label}</span>
                    </>
                  ) : (
                    <span
                      className={clsx(
                        'flex flex-col items-center gap-1 rounded-2xl px-3.5 py-2 transition-colors',
                        isActive ? 'bg-lilac-100 text-ink' : 'text-ink-soft group-hover:text-ink',
                      )}
                    >
                      <Icon className="size-6" strokeWidth={isActive ? 2.6 : 2} />
                      <span className={clsx('text-[13px]', isActive ? 'font-extrabold' : 'font-medium')}>{label}</span>
                    </span>
                  )
                }
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-lilac-200/70 bg-white/60 px-5 py-6 lg:flex">
      <Logo />
      <nav aria-label="Principal" className="mt-10 flex flex-col gap-1.5">
        {[...navItems.slice(0, 4), { to: '/recordatorios', label: 'Recordatorios', icon: BellRing }, navItems[4]].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex h-12 items-center gap-3 rounded-2xl px-4 text-[15px] transition-colors',
                isActive ? 'bg-brand font-bold text-white shadow-cta' : 'font-semibold text-ink-soft hover:bg-lilac-100 hover:text-ink',
              )
            }
          >
            <Icon className="size-5" strokeWidth={2.3} />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
