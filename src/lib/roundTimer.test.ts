import { describe, expect, it } from 'vitest'
import { adjustTimer, formatClock, NOT_STARTED, pauseTimer, secondsLeft, startTimer, timerPhase } from './roundTimer'

const now = 1_000_000
const running = (seconds: number) => ({ endsAt: now + seconds * 1000, remaining: null })

describe('round timer', () => {
  it('starts with the full round length', () => {
    expect(timerPhase(NOT_STARTED, now)).toBe('ready')
    expect(secondsLeft(NOT_STARTED, 50, now)).toBe(3000)
    expect(startTimer(NOT_STARTED, 50, now)).toEqual(running(3000))
  })

  it('pauses and carries on with the same time left', () => {
    const paused = pauseTimer(running(90), 50, now)
    expect(paused).toEqual({ endsAt: null, remaining: 90 })
    expect(timerPhase(paused, now)).toBe('paused')
    expect(startTimer(paused, 50, now + 60_000)).toEqual({ endsAt: now + 150_000, remaining: null })
  })

  it('doesn’t restart a running timer', () => {
    expect(startTimer(running(90), 50, now)).toEqual(running(90))
  })

  it('reaches zero only when time is up', () => {
    expect(secondsLeft(running(1), 50, now + 999)).toBe(1)
    expect(timerPhase(running(1), now + 999)).toBe('running')
    expect(secondsLeft(running(1), 50, now + 1000)).toBe(0)
    expect(timerPhase(running(1), now + 1000)).toBe('over')
  })

  it('adds and takes away minutes in every state', () => {
    expect(adjustTimer(NOT_STARTED, 50, now, 1).remaining).toBe(3060)
    expect(adjustTimer({ endsAt: null, remaining: 30 }, 50, now, -1).remaining).toBe(0)
    expect(adjustTimer(running(90), 50, now, -1)).toEqual(running(30))
    expect(timerPhase(adjustTimer(running(30), 50, now, -1), now)).toBe('over')
    // Time ran out 5 minutes ago: one more minute means a minute from now.
    expect(adjustTimer(running(-300), 50, now, 1)).toEqual(running(60))
  })

  it('formats the clock', () => {
    expect([0, 9, 600, 4500].map(formatClock)).toEqual(['0:00', '0:09', '10:00', '75:00'])
  })
})
