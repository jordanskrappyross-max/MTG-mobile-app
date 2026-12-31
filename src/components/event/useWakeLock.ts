import { useEffect, useState } from 'react'

/** Keeps the screen on while `wanted`. Gives back false if the device won't do it. */
export function useWakeLock(wanted: boolean): boolean {
  const [refused, setRefused] = useState(false)

  useEffect(() => {
    if (!wanted) return
    let active = true
    let lock: WakeLockSentinel | null = null

    async function request() {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (!active) return void next.release()
        lock = next
        setRefused(false)
      } catch {
        // Not supported, or refused (for example by battery saver).
        if (active && document.visibilityState === 'visible') setRefused(true)
      }
    }

    void request()
    // The browser lets go whenever the app is hidden, so ask again on return.
    document.addEventListener('visibilitychange', request)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => {})
    }
  }, [wanted])

  return !refused
}
