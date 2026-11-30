import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/data/supabaseClient'

interface AuthState {
  /** False when Supabase isn't configured: the app runs locally without login. */
  enabled: boolean
  loading: boolean
  session: Session | null
  signIn: (email: string, password: string) => Promise<void>
  /** Returns true when the user must confirm their email before signing in. */
  signUp: (name: string, email: string, password: string) => Promise<boolean>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

const messages: Record<string, string> = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'Email not confirmed': 'Confirma tu correo antes de ingresar (revisa tu bandeja de entrada).',
  'User already registered': 'Ya existe una cuenta con ese correo.',
}
const translate = (msg: string) => messages[msg] ?? msg

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      enabled: !!supabase,
      loading,
      session,
      async signIn(email, password) {
        const { error } = await supabase!.auth.signInWithPassword({ email, password })
        if (error) throw new Error(translate(error.message))
      },
      async signUp(name, email, password) {
        const { data, error } = await supabase!.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL } })
        if (error) throw new Error(translate(error.message))
        return !data.session
      },
      async signOut() {
        await supabase?.auth.signOut()
      },
    }),
    [loading, session],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
