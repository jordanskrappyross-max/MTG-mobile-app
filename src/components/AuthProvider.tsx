import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthClient } from '../lib/auth'
import { supabase } from '../lib/supabase'

/** Keeps track of who is signed in and shares it with every screen. */
export default function AuthProvider({
  client = supabase?.auth ?? null,
  children,
}: {
  client?: AuthClient | null
  children: ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(client !== null)

  useEffect(() => {
    if (!client) return
    let active = true
    client
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session)
      })
      .catch(() => {
        // Offline or a bad saved session: treat as signed out.
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    const { data } = client.onAuthStateChange((_event, next) => {
      setSession(next)
      setLoading(false)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client])

  return <AuthContext.Provider value={{ client, session, loading }}>{children}</AuthContext.Provider>
}
