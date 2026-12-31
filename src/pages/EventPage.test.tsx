import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import App from '../App'
import { AuthContext, type AuthClient } from '../lib/auth'
import type { EventRound } from '../lib/eventProgress'
import { EventsApiContext, type EventDetails } from '../lib/eventsApi'
import { NOT_STARTED } from '../lib/roundTimer'
import { strings } from '../strings'
import { entrant, fakeEventsApi, makeDetails } from '../test/fakeEventsApi'

const t = strings.event
const four = [entrant('a', 'Ana'), entrant('b', 'Bo'), entrant('c', 'Cy'), entrant('d', 'Di')]

const round = (number: number, scores: (string | null)[], changes: Partial<EventRound> = {}): EventRound => {
  const pairs = number === 1 ? [['a', 'b'], ['c', 'd']] : [['a', 'c'], ['b', 'd']]
  return {
    id: `r${number}`,
    number,
    phase: 'swiss',
    timer: NOT_STARTED,
    matches: scores.map((score, i) => {
      const [player1Games, player2Games] = (score ?? '').split('-').map(Number)
      return {
        id: `r${number}m${i + 1}`,
        table: i + 1,
        player1: pairs[i][0],
        player2: pairs[i][1],
        score: score ? { player1Games, player2Games } : null,
        confirmed: score !== null,
      }
    }),
    ...changes,
  }
}

function open(event: Partial<EventDetails>, { userId = 'u1' } = {}) {
  const api = fakeEventsApi(makeDetails({ players: four, ...event }), {
    players: [
      { id: 'a', name: 'Ana', totalEvents: 3, recentEvents: 1 },
      { id: 'z', name: 'Zed', totalEvents: 1, recentEvents: 0 },
    ],
    formats: [],
    lastPlayerCount: null,
    running: [],
    finished: [],
  })
  render(
    <AuthContext.Provider value={{ client: {} as AuthClient, session: { user: { id: userId } } as Session, loading: false }}>
      <EventsApiContext.Provider value={api}>
        <MemoryRouter initialEntries={['/events/ev1']}>
          <App />
        </MemoryRouter>
      </EventsApiContext.Provider>
    </AuthContext.Provider>,
  )
  return { api, user: userEvent.setup() }
}

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()

/** Gives every open match in the round the same score. */
async function enterAll(user: UserEvent, score: string) {
  for (;;) {
    const next = screen.queryAllByRole('button', { name: /^Enter result for/ })[0]
    if (!next) return
    await user.click(next)
    await user.click(await button(new RegExp(`^${score} `)))
    await waitFor(() => expect(screen.queryByRole('group', { name: /^Score for/ })).not.toBeInTheDocument())
  }
}

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn()
})

describe('running an event', () => {
  it('goes from round 1 through the top cut to a winner', async () => {
    const { api, user } = open({ plannedRounds: 2, topCutSize: 4, tableNumbers: true })
    await user.click(await button(t.pairRound(1)))
    expect(await screen.findByRole('heading', { name: t.swissRound(1, 2) })).toBeInTheDocument()
    expect(screen.getByText(t.table(2))).toBeInTheDocument()
    expect(screen.getByText(t.resultsLeft(2))).toBeInTheDocument()
    noButton(t.pairRound(2))
    await enterAll(user, '2–0')
    await user.click(await button(t.pairRound(2)))
    await screen.findByRole('heading', { name: t.swissRound(2, 2) })
    await enterAll(user, '2–1')

    await user.click(await button(t.startTopCut(4)))
    await screen.findByRole('heading', { name: 'Semifinals' })
    await user.click(screen.getAllByRole('button', { name: /^Enter result for/ })[0])
    noButton(/Draw/)
    await user.click(screen.getByRole('button', { name: t.cancel }))
    await enterAll(user, '2–0')
    noButton(t.endEarly)
    await user.click(await button(t.pairTopCut(1)))
    await screen.findByRole('heading', { name: 'Final' })
    await enterAll(user, '0–2')
    expect(await screen.findByText(/won the event/)).toBeInTheDocument()

    await user.click(await button(t.end))
    expect(api.finishEvent).not.toHaveBeenCalled()
    await user.click(await button(t.endConfirm))
    expect(await screen.findByText(t.finished)).toBeInTheDocument()
    noButton(t.end)
  })

  it('shows the standings in order, with records and tiebreakers', async () => {
    const { user } = open({ rounds: [round(1, ['2-0', '1-1'])] })
    await user.click(await button(t.showStandings))
    const rows = screen.getAllByRole('row').filter((r) => within(r).queryByRole('rowheader'))
    expect(rows.map((r) => r.textContent)).toEqual([
      `1Ana3${t.recordValue(1, 0, 0)}`,
      expect.stringContaining(`1${t.recordValue(0, 0, 1)}`),
      expect.stringContaining(`1${t.recordValue(0, 0, 1)}`),
      `4Bo0${t.recordValue(0, 1, 0)}`,
    ])
    expect(screen.getByText(t.tiebreakers(0.33, 1, 0.33))).toBeInTheDocument()
    expect(screen.getByText(t.standingsAfter(1))).toBeInTheDocument()
  })

  it('sends the same pairings again after a failed save', async () => {
    const { api, user } = open({})
    api.saveRound.mockRejectedValueOnce(new Error('offline'))
    // Reloading can fail too when the connection is down.
    await button(t.pairRound(1))
    api.loadEvent.mockRejectedValueOnce(new Error('offline'))
    await user.click(await button(t.pairRound(1)))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.saveFailed)
    await user.click(await button(t.pairRound(1)))
    await screen.findByRole('heading', { name: t.swissRound(1, 3) })
    expect(api.saveRound.mock.calls[1]).toEqual(api.saveRound.mock.calls[0])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('undoes pairings until a result is in', async () => {
    const { api, user } = open({ rounds: [round(1, [null, null])] })
    await user.click(await button(t.undo))
    await user.click(await button(t.undoConfirm))
    expect(api.undoRound).toHaveBeenCalledWith('r1')
    await user.click(await button(t.pairRound(1)))
    await user.click((await screen.findAllByRole('button', { name: /^Enter result for/ }))[0])
    await user.click(await button(/^2–0 /))
    await waitFor(() => noButton(t.undo))
    // Clearing a slip brings it back.
    await user.click(await button(/^Change result for/))
    await user.click(await button(t.clearResult))
    expect(await button(t.undo)).toBeInTheDocument()
  })

  it('warns before changing a result once the next round has results', async () => {
    const { api, user } = open({ rounds: [round(1, ['2-0', '2-0']), round(2, ['2-0', null])] })
    await user.click(await button(t.previousRound))
    await user.click(await button(t.changeResultFor('Ana', 'Bo')))
    expect(screen.getByRole('alert')).toHaveTextContent(t.editLateWarning)
    noButton(t.clearResult)
    await user.click(await button(/^0–2 Bo wins/))
    expect(api.setResult).toHaveBeenCalledWith('r1m1', { player1Games: 0, player2Games: 2 })
    expect(await screen.findByText('0–2')).toBeInTheDocument()
  })

  it('says why the next round can’t be paired, and lets the event end', async () => {
    const { user } = open({ players: four.slice(0, 2), rounds: [round(1, ['2-0'])] })
    expect(await screen.findByText(t.blocked.round_limit_reached)).toBeInTheDocument()
    await user.click(await button(t.endEarly))
    await user.click(await button(t.endConfirm))
    expect(await screen.findByText(t.winner(['Ana']))).toBeInTheDocument()
  })
})

describe('drops and late entries', () => {
  it('drops a player and brings them back', async () => {
    const { api, user } = open({ rounds: [round(1, ['2-0', '2-0'])] })
    await user.click(await screen.findByRole('radio', { name: t.tabPlayers }))
    await user.click(await button(t.dropPlayer('Bo')))
    expect(await screen.findByText(t.droppedAfter(1))).toBeInTheDocument()
    expect(api.setDropped).toHaveBeenCalledWith('ev1', 'b', 1)
    await user.click(await button(t.undropPlayer('Bo')))
    await waitFor(() => expect(screen.queryByText(t.droppedAfter(1))).not.toBeInTheDocument())
  })

  it('adds a usual player late, and warns about names already in the event', async () => {
    const { api, user } = open({ rounds: [round(1, ['2-0', '2-0'])] })
    await user.click(await screen.findByRole('radio', { name: t.tabPlayers }))
    await user.click(await button(t.addPlayer))
    expect(await button(strings.picker.pick('Zed'))).toBeEnabled()
    noButton(strings.picker.pick('Ana'))
    await user.type(screen.getByLabelText(strings.picker.newPlayer), 'ana{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(strings.picker.alreadyPlaying('Ana'))
    await user.click(await button(strings.picker.pick('Zed')))
    expect(await screen.findByText(t.joinedLate(2))).toBeInTheDocument()
    expect(api.addLatePlayer).toHaveBeenCalledWith('ev1', { id: 'z', name: 'Zed', isNew: false })
  })

  it('has no late entry when that is off', async () => {
    const { user } = open({ lateEntries: false, rounds: [round(1, ['2-0', '2-0'])] })
    await user.click(await screen.findByRole('radio', { name: t.tabPlayers }))
    noButton(t.addPlayer)
  })
})

describe('players reporting', () => {
  const linked = [entrant('a', 'Ana', { userId: 'ana' }), ...four.slice(1)]

  it('lets a linked player report only their own match, and nothing else', async () => {
    const { api, user } = open({ players: linked, rounds: [round(1, [null, null])] }, { userId: 'ana' })
    await user.click(await button(t.reportResult))
    await user.click(await button(/^2–1 Ana wins/))
    expect(await screen.findByText(t.reportedWaiting)).toBeInTheDocument()
    expect(api.reportResult).toHaveBeenCalledWith('r1m1', { player1Games: 2, player2Games: 1 })
    noButton(t.undo)
    noButton(/^Enter result/)
    await user.click(screen.getByRole('radio', { name: t.tabPlayers }))
    noButton(/^Drop/)
    noButton(t.delete)
  })

  it('waits for the organizer to confirm, one by one or all at once', async () => {
    const reported = round(1, ['2-1', '0-2'])
    reported.matches.forEach((m) => (m.confirmed = false))
    const { api, user } = open({ rounds: [reported] })
    expect(await button(t.confirmFor('Ana', 'Bo'))).toBeInTheDocument()
    noButton(t.pairRound(2))
    await user.click(await button(t.confirmAll(2)))
    expect(await button(t.pairRound(2))).toBeInTheDocument()
    expect(api.confirmReports.mock.calls[0][0].map((m) => m.id)).toEqual(['r1m1', 'r1m2'])
  })
})
