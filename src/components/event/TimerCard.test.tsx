import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import App from '../../App'
import { AuthContext, type AuthClient } from '../../lib/auth'
import * as sound from '../../lib/beep'
import { EventsApiContext, type EventDetails } from '../../lib/eventsApi'
import { NOT_STARTED, type RoundTimer } from '../../lib/roundTimer'
import { setWarningBeep } from '../../lib/storage'
import { strings } from '../../strings'
import { entrant, fakeEventsApi, makeDetails } from '../../test/fakeEventsApi'

const t = strings.timer
const rounds = (timer: RoundTimer, done = false): EventDetails['rounds'] => [
  {
    id: 'r1',
    number: 1,
    phase: 'swiss',
    timer,
    matches: [{ id: 'm1', table: 1, player1: 'a', player2: 'b', score: done ? { player1Games: 2, player2Games: 0 } : null, confirmed: done }],
  },
]
const endsIn = (seconds: number): RoundTimer => ({ endsAt: Date.now() + seconds * 1000, remaining: null })

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const click = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }))
  await wait(0)
}
const shown = () => screen.getByRole('timer').textContent

function show(api: ReturnType<typeof fakeEventsApi>, userId = 'u1') {
  return render(
    <AuthContext.Provider value={{ client: {} as AuthClient, session: { user: { id: userId } } as Session, loading: false }}>
      <EventsApiContext.Provider value={api}>
        <MemoryRouter initialEntries={['/events/ev1']}>
          <App />
        </MemoryRouter>
      </EventsApiContext.Provider>
    </AuthContext.Provider>,
  )
}
async function open(timer: RoundTimer, { userId = 'u1', done = false } = {}) {
  const api = fakeEventsApi(makeDetails({ players: [entrant('a', 'Ana'), entrant('b', 'Bo')], rounds: rounds(timer, done) }))
  const page = show(api, userId)
  await wait(0)
  return { api, page }
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.spyOn(sound, 'beep').mockImplementation(() => {})
  vi.spyOn(sound, 'vibrate').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('the round timer', () => {
  it('starts, pauses, adjusts and resets', async () => {
    const { api } = await open(NOT_STARTED)
    expect(shown()).toBe('50:00')
    await click(t.start)
    await wait(60_000)
    expect(shown()).toBe('49:00')
    await click(t.moreMinute)
    expect(shown()).toBe('50:00')
    await click(t.lessMinute)
    await click(t.pause)
    await wait(30_000)
    expect(shown()).toBe('49:00')
    expect(api.setTimer).toHaveBeenLastCalledWith('r1', { endsAt: null, remaining: 49 * 60 })
    await click(t.resume)
    await wait(1000)
    expect(shown()).toBe('48:59')
    await click(t.reset)
    await click(t.resetConfirm)
    expect(shown()).toBe('50:00')
    expect(api.setTimer).toHaveBeenLastCalledWith('r1', NOT_STARTED)
  })

  it('beeps at zero until it’s tapped, then says 5 extra turns', async () => {
    await open(endsIn(2))
    await wait(1900)
    expect(sound.beep).not.toHaveBeenCalled()
    await wait(300)
    expect(screen.getByRole('alert')).toHaveTextContent(t.timeUp)
    expect(sound.beep).toHaveBeenCalledTimes(1)
    await wait(3000)
    expect(sound.beep).toHaveBeenCalledTimes(3)
    expect(sound.vibrate).toHaveBeenCalled()
    await click(`${t.timeUp}${t.stopBeep}`)
    await wait(5000)
    expect(sound.beep).toHaveBeenCalledTimes(3)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText(t.extraTurns)).toBeInTheDocument()
  })

  it('beeps when the last minute is taken away', async () => {
    await open(endsIn(30))
    await click(t.lessMinute)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('stays quiet when time ran out before the app was opened', async () => {
    await open(endsIn(-60))
    await wait(3000)
    expect(sound.beep).not.toHaveBeenCalled()
    expect(screen.getByText(t.extraTurns)).toBeInTheDocument()
  })

  it('gives one warning at 10 minutes, unless it’s turned off', async () => {
    const { page } = await open(endsIn(601))
    await wait(5000)
    expect(sound.beep).toHaveBeenCalledTimes(1)
    page.unmount()
    setWarningBeep(false)
    await open(endsIn(601))
    await wait(5000)
    expect(sound.beep).toHaveBeenCalledTimes(1)
  })

  it('follows changes made on another phone, without giving players buttons', async () => {
    const { api } = await open(NOT_STARTED, { userId: 'someone' })
    expect(screen.getByText(t.notStarted)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.start })).not.toBeInTheDocument()
    act(() => api.changeElsewhere({ rounds: rounds(endsIn(120)) }))
    await wait(1000)
    expect(shown()).toBe('1:59')
    expect(screen.queryByRole('button', { name: t.pause })).not.toBeInTheDocument()
    act(() => api.changeElsewhere({ rounds: rounds({ endsAt: null, remaining: 100 }) }))
    await wait(1000)
    expect(shown()).toBe('1:40')
  })

  it('shows the right time on a phone with a wrong clock', async () => {
    const api = fakeEventsApi(makeDetails({ players: [entrant('a', 'Ana'), entrant('b', 'Bo')], rounds: rounds(endsIn(600)) }))
    api.serverTime.mockImplementation(async () => Date.now() + 120_000)
    show(api)
    await wait(200)
    expect(shown()).toBe('8:00')
  })

  it('works offline, survives closing the app, and saves when the connection is back', async () => {
    const { api, page } = await open(NOT_STARTED)
    api.setTimer.mockRejectedValue(new Error('offline'))
    api.loadEvent.mockRejectedValue(new Error('offline'))
    await click(t.start)
    await wait(60_000)
    expect(shown()).toBe('49:00')
    expect(screen.getByText(t.notShared)).toBeInTheDocument()

    page.unmount()
    show(api)
    await wait(60_000)
    expect(shown()).toBe('48:00')

    api.setTimer.mockReset()
    act(() => void window.dispatchEvent(new Event('online')))
    await wait(0)
    expect(api.setTimer).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(t.notShared)).not.toBeInTheDocument()
    expect(shown()).toBe('48:00')
  })

  it('changes the round length for this round and later ones', async () => {
    const { api } = await open(NOT_STARTED)
    fireEvent.click(screen.getByRole('radio', { name: '55 min' }))
    await wait(0)
    expect(shown()).toBe('55:00')
    fireEvent.click(screen.getByRole('radio', { name: strings.events.timerCustom }))
    const box = screen.getByLabelText(strings.events.timerCustomLabel)
    fireEvent.change(box, { target: { value: '1' } })
    fireEvent.blur(box)
    await click(t.useMinutes(1))
    expect(shown()).toBe('1:00')
    expect(api.setTimerMinutes).toHaveBeenLastCalledWith('ev1', 1)
  })

  it('goes away once every result is in', async () => {
    await open(endsIn(600), { done: true })
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })
})
