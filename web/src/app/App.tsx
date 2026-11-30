import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { BuddyMascot } from '@/components/brand/BuddyMascot'
import { AppShell } from '@/components/layout/AppShell'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ReminderSimulatorProvider } from '@/features/reminders/ReminderSimulator'
import { RemindersPage } from '@/features/reminders/RemindersPage'
import { ProgressPage } from '@/features/progress/ProgressPage'
import { StudyPage } from '@/features/study/StudyPage'
import { TasksPage } from '@/features/tasks/TasksPage'
import { ONBOARDED_KEY, WelcomePage } from '@/features/welcome/WelcomePage'
import { AppStoreProvider, useAppStore } from '@/store/AppStore'
import { FocusTimerProvider } from '@/store/FocusTimer'

export function App() {
  return (
    <AppStoreProvider>
      <FocusTimerProvider>
        <ReminderSimulatorProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ReminderSimulatorProvider>
      </FocusTimerProvider>
    </AppStoreProvider>
  )
}

function AppRoutes() {
  const { ready } = useAppStore()
  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <BuddyMascot size={96} mood="sleep" />
      </div>
    )
  }
  const onboarded = localStorage.getItem(ONBOARDED_KEY) === '1'
  return (
    <Routes>
      <Route path="/" element={onboarded ? <Navigate to="/inicio" replace /> : <WelcomePage />} />
      <Route path="/bienvenida" element={<WelcomePage />} />
      <Route element={<AppShell />}>
        <Route path="/inicio" element={<DashboardPage />} />
        <Route path="/tareas" element={<TasksPage />} />
        <Route path="/estudiar" element={<StudyPage />} />
        <Route path="/progreso" element={<ProgressPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route path="/recordatorios" element={<RemindersPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
