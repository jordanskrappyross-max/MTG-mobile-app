import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventDetails, EventsApi } from '../../lib/eventsApi'

export type EventProblem = 'load' | 'save' | 'refresh'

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
      () => active.current && setProblem((p) => p ?? 'load'),
    )
  }, [load])

  useEffect(() => {
    active.current = true
    reload()
    // Coming back to the app shows what changed on other phones meanwhile.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !saving.current) load().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active.current = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, reload])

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

  return { event, problem, busy, save, reload }
}
