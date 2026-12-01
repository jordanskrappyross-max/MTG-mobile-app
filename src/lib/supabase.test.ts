import { describe, expect, it } from 'vitest'
import { readSupabaseConfig } from './supabase'

describe('readSupabaseConfig', () => {
  it('returns the URL and key when both are set', () => {
    expect(
      readSupabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'abc' }),
    ).toEqual({ url: 'https://x.supabase.co', anonKey: 'abc' })
  })

  it('returns null when the key is missing or blank', () => {
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull()
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: '  ' })).toBeNull()
  })
})
