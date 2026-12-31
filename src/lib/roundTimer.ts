/**
 * A round's timer. Running: `endsAt` is set. Paused: `remaining` is set.
 * Neither: it hasn't started, so the event's usual round length is left.
 */
export interface RoundTimer {
  /** Milliseconds, on the database's clock. */
  endsAt: number | null
  /** Seconds. */
  remaining: number | null
}

export const NOT_STARTED: RoundTimer = { endsAt: null, remaining: null }
export const WARNING_SECONDS = 10 * 60
const MAX_SECONDS = 24 * 60 * 60

/** Whole seconds left, rounded up so that 0 means time is really up. */
export function secondsLeft(timer: RoundTimer, minutes: number, now: number): number {
  if (timer.endsAt !== null) return Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
  return timer.remaining ?? minutes * 60
}

export type TimerPhase = 'ready' | 'running' | 'paused' | 'over'

export function timerPhase(timer: RoundTimer, now: number): TimerPhase {
  if (timer.endsAt !== null) return timer.endsAt > now ? 'running' : 'over'
  return timer.remaining === null ? 'ready' : 'paused'
}

/** Starts it, or carries on after a pause. */
export const startTimer = (timer: RoundTimer, minutes: number, now: number): RoundTimer =>
  timer.endsAt !== null ? timer : { endsAt: now + secondsLeft(timer, minutes, now) * 1000, remaining: null }

export const pauseTimer = (timer: RoundTimer, minutes: number, now: number): RoundTimer => ({
  endsAt: null,
  remaining: secondsLeft(timer, minutes, now),
})

/** Adds or takes away minutes. A timer that already ran out starts again from zero. */
export function adjustTimer(timer: RoundTimer, minutes: number, now: number, change: number): RoundTimer {
  if (timer.endsAt !== null) return { endsAt: Math.max(now, Math.max(now, timer.endsAt) + change * 60_000), remaining: null }
  return { endsAt: null, remaining: Math.min(MAX_SECONDS, Math.max(0, secondsLeft(timer, minutes, now) + change * 60)) }
}

/** Like "49:07". Long rounds keep counting in minutes, like "75:00". */
export const formatClock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
