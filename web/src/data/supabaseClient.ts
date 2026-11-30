import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * Supabase client, or null when the env vars are missing.
 * Without Supabase the app falls back to local mode (localStorage, no login).
 */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
