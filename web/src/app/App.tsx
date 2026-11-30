import { useMemo } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthPage } from '@/auth/AuthPage'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui'
import { localRepositories } from '@/data/localRepositories'
import { supabase } from '@/data/supabaseClient'
import { createSupabaseRepositories } from '@/data/supabaseRepositories'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ProgressPage } from '@/features/progress/ProgressPage'
import { ReminderSimulatorProvider } from '@/features/reminders/ReminderSimulator'
import { RemindersPage } from '@/features/reminders/RemindersPage'
import { StudyPage } from '@/features/study/StudyPage'
import { TasksPage } from '@/features/tasks/TasksPage'
import { ONBOARDED_KEY, WelcomePage } from '@/features/welcome/WelcomePage'
import { AppStoreProvider, useAppStore } from '@/store/AppStore'
import { FocusTimerProvider } from '@/store/FocusTimer'

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Root />
      </BrowserRouter>
    </AuthProvider>
  )
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <BuddyMascot size={96} mood="sleep" />
    </div>
  )
}

function Root() {
  const auth = useAuth()
  const userId = auth.session?.user.id

  // Supabase repositories are scoped to the signed-in user; local mode uses localStorage.
  const repos = useMemo(() => (supabase && userId ? createSupabaseRepositories(supabase, userId) : localRepositories), [userId])

  if (auth.loading) return <Splash />

  if (auth.enabled && !auth.session) {
    return (
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route path="/ingresar" element={<AuthPage mode="login" />} />
        <Route path="/registro" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    )
  }

  return (
    // key: a different user gets a fresh store.
    <AppStoreProvider key={userId ?? 'local'} repos={repos}>
      <FocusTimerProvider>
        <ReminderSimulatorProvider>
          <AppRoutes />
        </ReminderSimulatorProvider>
      </FocusTimerProvider>
    </AppStoreProvider>
  )
}

function AppRoutes() {
  const { ready, error } = useAppStore()
  const auth = useAuth()
  if (error) return <LoadError message={error} />
  if (!ready) return <Splash />

  const showWelcome = !auth.enabled && localStorage.getItem(ONBOARDED_KEY) !== '1'
  return (
    <Routes>
      <Route path="/" element={showWelcome ? <WelcomePage /> : <Navigate to="/inicio" replace />} />
      <Route element={<AppShell />}>
        <Route path="/inicio" element={<DashboardPage />} />
        <Route path="/tareas" element={<TasksPage />} />
        <Route path="/estudiar" element={<StudyPage />} />
        <Route path="/progreso" element={<ProgressPage />} />
        <Route path="/recordatorios" element={<RemindersPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/inicio" replace />} />
    </Routes>
  )
}

function LoadError({ message }: { message: string }) {
  const { signOut } = useAuth()
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <BuddyMascot size={96} mood="sleep" />
        <h1 className="text-2xl font-extrabold">No pudimos cargar tus datos</h1>
        <p className="text-ink-soft">Revisa tu conexión. Si acabas de crear el proyecto, comprueba que la base de datos esté configurada.</p>
        <code className="rounded-xl bg-lilac-100 px-3 py-2 text-xs break-all text-ink-soft">{message}</code>
        <div className="mt-2 flex gap-2">
          <Button onClick={() => location.reload()}>Reintentar</Button>
          <Button variant="soft" onClick={signOut}>
            Cerrar sesión
          </Button>
        </div>
      </div>
    </div>
  )
}
