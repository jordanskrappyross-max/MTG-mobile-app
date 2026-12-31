import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import App from '../App'
import { AuthContext, type AuthClient } from '../lib/auth'
import { EventsApiContext, type SetupData } from '../lib/eventsApi'
import { strings } from '../strings'
import { entrant, fakeEventsApi, makeDetails } from '../test/fakeEventsApi'

const t = strings.events
const p = strings.picker
const e = strings.event

const session = { user: { id: 'u1', email: 'jordan@example.com', is_anonymous: false } } as unknown as Session

const setupData: SetupData = {
  players: [
    { id: 'jae', name: 'Jae', totalEvents: 1, recentEvents: 1 },
    { id: 'minsu', name: 'Minsu', totalEvents: 6, recentEvents: 2 },
  ],
  formats: [
    { id: 'modern', name: 'Modern', kind: 'constructed', totalEvents: 0, recentEvents: 0 },
    { id: 'cube', name: 'Cube', kind: 'limited', totalEvents: 0, recentEvents: 0 },
    { id: 'draft', name: 'Booster Draft', kind: 'limited', totalEvents: 2, recentEvents: 0 },
    { id: 'chaos', name: 'Chaos Draft', kind: 'limited', totalEvents: 3, recentEvents: 0 },
  ],
  lastPlayerCount: 4,
  running: [],
  finished: [],
}

const details = makeDetails({
  id: 'ev1',
  formatName: 'Cube',
  createdAt: new Date(2026, 10, 20),
  topCutSize: 4,
  draftSeating: true,
  players: [entrant('jae', 'Jae', { draftSeat: 2 }), entrant('minsu', 'Minsu', { draftSeat: 1 })],
})

const fakeApi = () => fakeEventsApi(details, setupData)

function renderAt(path: string, api = fakeApi(), who: Session | null = session) {
  render(
    <AuthContext.Provider value={{ client: {} as AuthClient, session: who, loading: false }}>
      <EventsApiContext.Provider value={api}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </EventsApiContext.Provider>
    </AuthContext.Provider>,
  )
  return { api, user: userEvent.setup() }
}

const roster = () => within(screen.getByRole('list', { name: t.roster })).getAllByRole('listitem').map((li) => li.textContent)

beforeEach(() => localStorage.clear())

describe('Events home', () => {
  it('asks people to sign in first', () => {
    const { api } = renderAt('/events', fakeApi(), null)
    expect(screen.getByRole('link', { name: t.signIn })).toHaveAttribute('href', '/profile')
    expect(api.loadSetup).not.toHaveBeenCalled()
  })

  it('offers another try when loading fails', async () => {
    const api = fakeApi()
    api.loadSetup.mockRejectedValueOnce(new Error('offline'))
    const { user } = renderAt('/events', api)
    expect(await screen.findByRole('alert')).toHaveTextContent(t.loadFailed)
    await user.click(screen.getByRole('button', { name: t.tryAgain }))
    expect(await screen.findByLabelText(t.format)).toBeInTheDocument()
  })

  it('lists formats of the chosen type, most used first', async () => {
    const { user } = renderAt('/events')
    const options = () => within(screen.getByLabelText(t.format)).getAllByRole('option').map((o) => o.textContent)
    await screen.findByLabelText(t.format)
    expect(options()).toEqual([t.noFormat, 'Chaos Draft', 'Booster Draft', 'Cube', t.addFormat])
    await user.click(screen.getByRole('radio', { name: t.constructed }))
    expect(options()).toEqual([t.noFormat, 'Modern', t.addFormat])
    expect(screen.queryByRole('switch', { name: t.draftSeating })).not.toBeInTheDocument()
  })

  it('starts with the last player count, and caps rounds and top cut', async () => {
    const { user } = renderAt('/events')
    const count = await screen.findByRole('textbox', { name: t.playerCount })
    expect(count).toHaveValue('4')
    expect(screen.getByRole('radio', { name: t.topCutSize(8) })).toBeDisabled()
    expect(screen.getByRole('button', { name: t.more(t.rounds) })).toBeDisabled()
    await user.clear(count)
    await user.type(count, '9{Enter}')
    expect(count).toHaveValue('9')
    expect(roster()).toHaveLength(9)
    expect(screen.getByRole('radio', { name: t.topCutSize(8) })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: t.more(t.rounds) }))
    expect(screen.getByRole('textbox', { name: t.rounds })).toHaveValue('4')
  })

  it('goes back to the automatic name when the box is emptied', async () => {
    const { user } = renderAt('/events')
    const name = await screen.findByLabelText(t.eventName)
    await user.selectOptions(screen.getByLabelText(t.format), 'cube')
    expect(name).toHaveValue(t.autoName('Cube', new Date()))
    await user.clear(name)
    expect(name).toHaveValue('')
    await user.tab()
    expect(name).toHaveValue(t.autoName('Cube', new Date()))
  })

  it('sets up a whole event and starts it once', async () => {
    const { api, user } = renderAt('/events')
    await user.selectOptions(await screen.findByLabelText(t.format), t.addFormat)
    await user.type(screen.getByLabelText(t.newFormatName), 'Friday Cube')
    await user.click(screen.getByRole('button', { name: t.saveFormat }))
    expect(screen.getByLabelText(t.format)).toHaveDisplayValue('Friday Cube')

    await user.click(screen.getByRole('link', { name: t.choosePlayers }))
    await user.click(screen.getByRole('button', { name: p.pick('Jae') }))
    await user.type(screen.getByLabelText(p.newPlayer), 'Dana{Enter}')
    await user.click(screen.getByRole('button', { name: p.save }))
    expect(roster()).toEqual(['1Jae', '2Dana', `3${t.openSeat(3)}`, `4${t.openSeat(4)}`])

    await user.click(screen.getByRole('switch', { name: t.draftSeating }))
    await user.click(screen.getByRole('radio', { name: t.roundOneAcross }))
    await user.click(screen.getByRole('radio', { name: t.timerCustom }))
    const minutes = screen.getByRole('textbox', { name: t.timerCustomLabel })
    await user.clear(minutes)
    await user.type(minutes, '40')
    await user.dblClick(screen.getByRole('button', { name: t.start }))

    expect(await screen.findByRole('heading', { name: e.seatsHeading })).toBeInTheDocument()
    expect(api.startEvent).toHaveBeenCalledTimes(1)
    const request = api.startEvent.mock.calls[0][0]
    expect(request.event).toMatchObject({
      new_format: { name: 'Friday Cube', kind: 'limited' },
      name: null,
      planned_rounds: 3,
      round_timer_minutes: 40,
      draft_seating: true,
      cross_pair_round_one: true,
    })
    expect(api.loadEvent).toHaveBeenCalledWith(request.event.id)

    // The next event starts from a clean slate.
    await user.click(screen.getByRole('link', { name: new RegExp(strings.nav.back) }))
    expect(await screen.findByLabelText(t.format)).toHaveDisplayValue(t.noFormat)
    expect(roster()[0]).toBe(`1${t.openSeat(1)}`)
  })

  it('keeps every choice when starting fails', async () => {
    const api = fakeApi()
    api.startEvent.mockRejectedValueOnce(new Error('offline'))
    const { user } = renderAt('/events', api)
    await user.selectOptions(await screen.findByLabelText(t.format), 'cube')
    await user.click(screen.getByRole('button', { name: t.start }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.startFailed)
    expect(screen.getByLabelText(t.format)).toHaveDisplayValue('Cube')
    await user.click(screen.getByRole('button', { name: t.start }))
    expect(await screen.findByRole('heading', { name: e.seatsHeading })).toBeInTheDocument()
    const ids = api.startEvent.mock.calls.map(([request]) => request.event.id)
    expect(ids[0]).toBe(ids[1])
  })

  it('links to events that are running or recently finished', async () => {
    const api = fakeApi()
    api.loadSetup.mockResolvedValueOnce({ ...setupData, running: [details], finished: [{ ...details, id: 'ev0', name: 'Old one' }] })
    renderAt('/events', api)
    expect(await screen.findByRole('link', { name: /Cube · Nov 20/ })).toHaveAttribute('href', '/events/ev1')
    expect(screen.getByRole('link', { name: /Old one/ })).toHaveAttribute('href', '/events/ev0')
  })
})

describe('player picker', () => {
  it('lists usual players by how often they play, and moves them when tapped', async () => {
    const { user } = renderAt('/events/players')
    await screen.findByRole('heading', { name: p.usualPlayers })
    const list = () => screen.queryAllByRole('button', { name: /^Add (Minsu|Jae)$/ }).map((b) => b.getAttribute('aria-label'))
    expect(list()).toEqual([p.pick('Minsu'), p.pick('Jae')])
    await user.click(screen.getByRole('button', { name: p.pick('Minsu') }))
    expect(screen.getByRole('heading', { name: p.playingTonight(1) })).toBeInTheDocument()
    expect(list()).toEqual([p.pick('Jae')])
    await user.click(screen.getByRole('button', { name: p.remove('Minsu') }))
    expect(list()).toEqual([p.pick('Minsu'), p.pick('Jae')])
  })

  it('warns about a name that already exists, whatever the capitals', async () => {
    const { user } = renderAt('/events/players')
    const box = await screen.findByLabelText(p.newPlayer)
    await user.type(box, 'mINSU{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(p.alreadyExists('Minsu'))
    await user.click(screen.getByRole('button', { name: p.samePerson('Minsu') }))
    expect(screen.getByRole('button', { name: p.remove('Minsu') })).toBeInTheDocument()

    await user.type(box, 'Minsu{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(p.alreadyPlaying('Minsu'))
    await user.click(screen.getByRole('button', { name: p.differentPerson }))
    expect(screen.getAllByRole('button', { name: p.remove('Minsu') })).toHaveLength(2)
  })

  it('raises the player count when more people are picked than there are seats', async () => {
    const { user } = renderAt('/events/players')
    const box = await screen.findByLabelText(p.newPlayer)
    for (const name of ['A', 'B', 'C', 'D', 'E']) await user.type(box, `${name}{Enter}`)
    await user.click(screen.getByRole('button', { name: p.save }))
    expect(roster()).toEqual(['1A', '2B', '3C', '4D', '5E'])
    expect(screen.getByRole('button', { name: t.less(t.playerCount) })).toBeDisabled()
  })
})

describe('event page', () => {
  it('shows the draft seats in order', async () => {
    renderAt('/events/ev1')
    const seats = (await screen.findByRole('heading', { name: e.seatsHeading })).closest('section')!
    expect(within(seats).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1Minsu', '2Jae'])
  })

  it('deletes only after a second tap', async () => {
    const { api, user } = renderAt('/events/ev1')
    await user.click(await screen.findByRole('radio', { name: e.tabPlayers }))
    await user.click(screen.getByRole('button', { name: e.delete }))
    expect(api.deleteEvent).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: e.deleteConfirm }))
    expect(api.deleteEvent).toHaveBeenCalledWith('ev1')
    expect(await screen.findByRole('button', { name: t.start })).toBeInTheDocument()
  })

  it('hides delete from everyone but the organizer', async () => {
    const api = fakeApi()
    api.loadEvent.mockResolvedValueOnce({ ...details, organizerId: 'someone-else' })
    const { user } = renderAt('/events/ev1', api)
    await user.click(await screen.findByRole('radio', { name: e.tabPlayers }))
    expect(screen.getByText('Minsu')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: e.delete })).not.toBeInTheDocument()
  })

  it('says so when the event is gone', async () => {
    const api = fakeApi()
    api.loadEvent.mockResolvedValueOnce(null)
    renderAt('/events/ev1', api)
    expect(await screen.findByText(e.notFound)).toBeInTheDocument()
  })
})
