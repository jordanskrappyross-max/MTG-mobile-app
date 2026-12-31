import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventDetails, EventsApi } from '../../lib/eventsApi'
import type { RoundTimer } from '../../lib/roundTimer'
import { readSaved, writeSaved } from '../../lib/storage'

export type EventProblem = 'load' | 'save' | 'refresh'

const LAST_EVENT_KEY = 'upkeep.lastEvent'

/** The copy of this event kept on the device, so its timer still opens offline. */
function savedCopy(eventId: string): EventDetails | null {
  const saved = readSaved<EventDetails>(LAST_EVENT_KEY)
  return saved?.id === eventId ? { ...saved, createdAt: new Date(saved.createdAt) } : null
}

/**
 * Loads an event, and reloads it after every change. The event is undefined until
 * it has loaded, and null when it doesn't exist.
 */
export function useEvent(api: EventsApi, eventId: string) {
  const [event, setEvent] = useState<EventDetails | null | undefined>(undefined)
  const [problem, setProblem] = useState<EventProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const active = useRef(true)
  // Only the newest load may change the screen: an older one can arrive last.
  const loadCount = useRef(0)

  const load = useCallback(async () => {
    const mine = ++loadCount.current
    const loaded = await api.loadEvent(eventId)
    if (active.current && mine === loadCount.current) setEvent(loaded)
  }, [api, eventId])

  const reload = useCallback(() => {
    load().then(
      () => active.current && setProblem(null),
      () => {
        if (!active.current) return
        setProblem((p) => p ?? 'load')
        setEvent((shown) => shown ?? savedCopy(eventId) ?? undefined)
      },
    )
  }, [load, eventId])

  useEffect(() => {
    if (event?.id === eventId) writeSaved(LAST_EVENT_KEY, event)
  }, [event, eventId])

  useEffect(() => {
    active.current = true
    reload()
    // A save reloads by itself when it's done.
    const refresh = () => {
      if (!saving.current) load().then(() => active.current && setProblem((p) => (p === 'save' ? p : null)), () => {})
    }
    // One change can touch many rows (a new round has a row per match), so wait a
    // moment and reload once.
    let soon: ReturnType<typeof setTimeout> | undefined
    const stopWatching = api.watchEvent(eventId, () => {
      clearTimeout(soon)
      soon = setTimeout(refresh, 300)
    })
    // Live updates stop while the app is in the background, so catch up on return.
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active.current = false
      clearTimeout(soon)
      stopWatching()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [api, eventId, load, reload])

  const save = useCallback(
    async (action: () => Promise<void>) => {
      if (saving.current) return false
      saving.current = true
      setBusy(true)
      setProblem(null)
      let saved = true
      try {
        await action()
      } catch {
        saved = false
      }
      // Reload even after a failure: it may have saved with only the answer lost.
      const refreshed = active.current ? await load().then(() => true, () => false) : true
      saving.current = false
      if (active.current) {
        setBusy(false)
        if (!saved) setProblem('save')
        else if (!refreshed) setProblem('refresh')
      }
      return saved
    },
    [load],
  )

  /** Shows a timer that was just saved, without waiting for a reload. */
  const showTimer = useCallback((roundId: string, timer: RoundTimer) => {
    loadCount.current++ // A load that is still on its way has the old timer.
    setEvent((shown) => shown && { ...shown, rounds: shown.rounds.map((r) => (r.id === roundId ? { ...r, timer } : r)) })
    load().catch(() => {})
  }, [load])

  return { event, problem, busy, save, reload, showTimer }
}
