/** Reads something saved on this device. Null if it's missing, broken or blocked. */
export function readSaved<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

/** Saves something on this device. Null removes it. Private browsing may refuse; that's fine. */
export function writeSaved(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // The app works without it.
  }
}

const WARNING_KEY = 'upkeep.warningBeep'
/** The beep at 10 minutes left. On unless it was turned off on this device. */
export const warningBeepOn = () => readSaved<boolean>(WARNING_KEY) ?? true
export const setWarningBeep = (on: boolean) => writeSaved(WARNING_KEY, on)
