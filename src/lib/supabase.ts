import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface SupabaseEnv {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

/** Returns the URL and key if both are present, otherwise null. */
export function readSupabaseConfig(env: SupabaseEnv): { url: string; anonKey: string } | null {
  const url = env.VITE_SUPABASE_URL?.trim()
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) return null
  return { url, anonKey }
}

const config = readSupabaseConfig(import.meta.env)

/**
 * The shared Supabase client, or null when the env vars are missing.
 * The app must keep working without it (the life tracker and timer work offline).
 */
export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.anonKey)
  : null

export const isSupabaseConfigured = supabase !== null
