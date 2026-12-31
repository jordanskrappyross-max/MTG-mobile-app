import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventRound } from '../../lib/eventProgress'
import type { EventsApi } from '../../lib/eventsApi'
import type { RoundTimer } from '../../lib/roundTimer'
import { readSaved, writeSaved } from '../../lib/storage'

const UNSENT_KEY = 'upkeep.unsentTimer'
const RETRY_MS = 10_000

interface Unsent {
  roundId: string
  timer: RoundTimer
}

/**
 * The round's timer, and a way to change it. A change shows on this phone at once,
 * even offline, and is sent again until it's saved online. The unsent change is kept
 * on the device, so closing the app doesn't lose it.
 */
export function useRoundTimer(api: EventsApi, round: EventRound, onSaved: (roundId: string, timer: RoundTimer) => void) {
  const [unsent, setUnsent] = useState<Unsent | null>(() => {
    const saved = readSaved<Unsent>(UNSENT_KEY)
    return saved?.roundId === round.id ? saved : null
  })
  const [failing, setFailing] = useState(false)
  const newest = useRef(unsent)
  const sending = useRef(false)

  const send = useCallback(async () => {
    if (sending.current) return
    sending.current = true
    try {
      // Another change can be made while one is being sent.
      while (newest.current) {
        const change = newest.current
        await api.setTimer(change.roundId, change.timer)
        if (newest.current !== change) continue
        newest.current = null
        writeSaved(UNSENT_KEY, null)
        onSaved(change.roundId, change.timer)
        setUnsent(null)
      }
      setFailing(false)
    } catch {
      setFailing(true)
    } finally {
      sending.current = false
    }
  }, [api, onSaved])

  const setTimer = useCallback(
    (timer: RoundTimer) => {
      const change = { roundId: round.id, timer }
      newest.current = change
      writeSaved(UNSENT_KEY, change)
      setUnsent(change)
      void send()
    },
    [round.id, send],
  )

  const waiting = unsent !== null
  useEffect(() => {
    if (!waiting) return
    // Also sends a change that was left over from last time.
    const first = setTimeout(send, 0)
    const retry = setInterval(send, RETRY_MS)
    window.addEventListener('online', send)
    return () => {
      clearTimeout(first)
      clearInterval(retry)
      window.removeEventListener('online', send)
    }
  }, [waiting, send])

  return { timer: unsent?.timer ?? round.timer, setTimer, notShared: waiting && failing }
}
