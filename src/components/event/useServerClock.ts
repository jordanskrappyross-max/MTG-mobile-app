import { useCallback, useEffect, useState } from 'react'
import type { EventsApi } from '../../lib/eventsApi'

/** Gives back a clock that agrees with the database, even if this phone's is wrong. */
export function useServerClock(api: EventsApi): () => number {
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    let active = true
    async function compare() {
      const asked = Date.now()
      try {
        const server = await api.serverTime()
        // The answer is about half a round trip old when it arrives.
        const halfway = (asked + Date.now()) / 2
        if (active) setOffset(server - halfway)
      } catch {
        // Offline: this phone's own clock is close enough.
      }
    }
    void compare()
    window.addEventListener('online', compare)
    return () => {
      active = false
      window.removeEventListener('online', compare)
    }
  }, [api])

  return useCallback(() => Date.now() + offset, [offset])
}
