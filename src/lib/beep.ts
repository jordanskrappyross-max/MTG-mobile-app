// Beeps are made with Web Audio, so there's no sound file to load and they work
// offline. Browsers only allow sound after the person has tapped something.
let audio: AudioContext | null = null
const listeners = new Set<() => void>()

export const isSoundOn = () => audio?.state === 'running'

export function onSoundChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Call this from a tap or key press. */
export function unlockSound(): void {
  if (typeof AudioContext === 'undefined') return
  if (!audio) {
    audio = new AudioContext()
    audio.onstatechange = () => listeners.forEach((listener) => listener())
  }
  if (audio.state !== 'running') audio.resume().catch(() => {})
}

/** Plays a few short beeps in a row. */
export function beep(count: number): void {
  if (!audio) return
  // Phones can pause sound while the app is in the background.
  if (audio.state !== 'running') audio.resume().catch(() => {})
  for (let i = 0; i < count; i++) {
    const start = audio.currentTime + 0.02 + i * 0.25
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.type = 'square'
    tone.frequency.value = 880
    // Quick fades keep the speaker from clicking.
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.5, start + 0.01)
    volume.gain.setValueAtTime(0.5, start + 0.15)
    volume.gain.linearRampToValueAtTime(0, start + 0.17)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + 0.18)
  }
}

/**
 * Works in Chrome on Android. Firefox on Android accepts this but has vibration
 * switched off, and iPhones don't have it at all, so never rely on it alone.
 */
export function vibrate(pattern: number | number[]): void {
  navigator.vibrate?.(pattern)
}
