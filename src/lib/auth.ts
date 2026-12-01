import { createContext, useContext } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'

/** The parts of Supabase sign-in the app uses. Tests pass a fake with the same shape. */
export type AuthClient = Pick<
  SupabaseClient['auth'],
  'getSession' | 'onAuthStateChange' | 'signInWithOAuth' | 'signInWithOtp' | 'signOut'
>

export interface AuthState {
  /** Null when the online database isn't set up. */
  client: AuthClient | null
  session: Session | null
  /** True until the saved session (if any) has been loaded. */
  loading: boolean
}

export const AuthContext = createContext<AuthState>({ client: null, session: null, loading: false })

export function useAuth(): AuthState {
  return useContext(AuthContext)
}

/** A signed-in person with a real account (anonymous organizer sessions don't count). */
export function isSignedIn(session: Session | null): session is Session {
  return session !== null && !session.user.is_anonymous
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

/**
 * Where sign-in links and Google send people back to. It uses the address the app
 * is open at, so it works on the live site, on preview links, and locally.
 */
export function signInRedirectUrl(origin: string = window.location.origin): string {
  return `${origin}/profile`
}

/**
 * When a sign-in link fails (for example it expired), Supabase sends people back
 * with an error in the address. Returns true when that happened.
 */
export function hasSignInError(href: string): boolean {
  const url = new URL(href)
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  return url.searchParams.has('error_description') || hash.has('error_description')
}

/**
 * Read once when the app loads, because Supabase clears the address right after.
 * True when the app was opened from a sign-in link that didn't work.
 */
export const openedWithSignInError: boolean =
  typeof window !== 'undefined' && hasSignInError(window.location.href)
