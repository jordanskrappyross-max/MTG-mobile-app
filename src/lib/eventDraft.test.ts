import { beforeEach, describe, expect, it } from 'vitest'
import { seededRandom } from './engine/testHelpers'
import {
  buildStartRequest,
  byUsage,
  clearDraft,
  effectiveSetup,
  loadDraft,
  newDraft,
  sameName,
  saveDraft,
  type DraftPlayer,
  type EventDraft,
} from './eventDraft'

const people = (n: number): DraftPlayer[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, isNew: false }))
const draftWith = (changes: Partial<EventDraft>): EventDraft => ({ ...newDraft(), ...changes })
const seatName = (n: number) => `New player ${n}`

describe('byUsage', () => {
  it('ranks by total events plus half of the recent ones, then by name', () => {
    const items = [
      { name: 'Zoe', totalEvents: 0, recentEvents: 0 },
      { name: 'Old regular', totalEvents: 5, recentEvents: 0 },
      { name: 'New regular', totalEvents: 4, recentEvents: 4 },
      { name: 'Amy', totalEvents: 0, recentEvents: 0 },
    ]
    expect(byUsage(items).map((i) => i.name)).toEqual(['New regular', 'Old regular', 'Amy', 'Zoe'])
  })
})

describe('sameName', () => {
  it('ignores capitals and extra spaces, but not different letters', () => {
    expect(sameName(' MINSU  Kim', 'minsu kim ')).toBe(true)
    expect(sameName('민수'.normalize('NFD'), '민수')).toBe(true)
    expect(sameName('Minsu', 'Minsoo')).toBe(false)
  })
})

describe('effectiveSetup', () => {
  it('starts from the last event’s player count, or 8', () => {
    expect(effectiveSetup(newDraft(), null)).toMatchObject({ playerCount: 8, rounds: 3, maxRounds: 7 })
    expect(effectiveSetup(newDraft(), 5).playerCount).toBe(5)
    expect(effectiveSetup(draftWith({ playerCount: 6 }), 5).playerCount).toBe(6)
  })

  it('raises the count when more names are picked', () => {
    expect(effectiveSetup(draftWith({ playerCount: 4, players: people(6) }), null).playerCount).toBe(6)
  })

  it('caps rounds at players minus one, and remembers the choice', () => {
    const draft = draftWith({ playerCount: 3 })
    expect(effectiveSetup(draft, null).rounds).toBe(2)
    expect(effectiveSetup({ ...draft, playerCount: 4 }, null).rounds).toBe(3)
    expect(effectiveSetup(draftWith({ playerCount: 64, rounds: 63 }), null).rounds).toBe(20)
  })

  it('drops a top cut that is bigger than the event', () => {
    expect(effectiveSetup(draftWith({ topCut: 8, playerCount: 8 }), null).topCut).toBe(8)
    expect(effectiveSetup(draftWith({ topCut: 8, playerCount: 7 }), null).topCut).toBe(0)
  })

  it('only uses draft seating for Limited', () => {
    const draft = draftWith({ draftSeating: true, acrossTable: true })
    expect(effectiveSetup(draft, null)).toMatchObject({ draftSeating: true, acrossTable: true })
    expect(effectiveSetup({ ...draft, kind: 'constructed' }, null)).toMatchObject({ draftSeating: false, acrossTable: false })
  })
})

describe('buildStartRequest', () => {
  it('fills open seats with numbered placeholders', () => {
    const { players } = buildStartRequest(draftWith({ playerCount: 4, players: people(2) }), null, seatName)
    expect(players.map((p) => [p.name, p.is_new, p.is_placeholder, p.draft_seat])).toEqual([
      ['Player 1', false, false, null],
      ['Player 2', false, false, null],
      ['New player 3', true, true, null],
      ['New player 4', true, true, null],
    ])
    expect(new Set(players.map((p) => p.id)).size).toBe(4)
  })

  it('gives everyone a different random draft seat', () => {
    const draft = draftWith({ playerCount: 8, draftSeating: true })
    const seats = buildStartRequest(draft, null, seatName, seededRandom(1)).players.map((p) => p.draft_seat)
    expect(seats).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect([...seats].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('sends a saved format by id and a new one by name', () => {
    const saved = draftWith({ formatIds: { limited: 'f1', constructed: 'f2' } })
    expect(buildStartRequest(saved, null, seatName).event).toMatchObject({ format_id: 'f1', new_format: null })
    const added = { ...saved, newFormats: [{ id: 'f1', name: 'Friday Cube', kind: 'limited' as const }] }
    expect(buildStartRequest(added, null, seatName).event).toMatchObject({
      format_id: null,
      new_format: { name: 'Friday Cube', kind: 'limited' },
    })
  })
})

describe('saving the draft on the device', () => {
  beforeEach(() => localStorage.clear())

  it('comes back after the app closes, and is gone once cleared', () => {
    const draft = draftWith({ players: people(2), rounds: 4 })
    saveDraft(draft)
    expect(loadDraft()).toEqual(draft)
    clearDraft()
    expect(loadDraft().players).toEqual([])
  })

  it('starts fresh when the saved copy is damaged', () => {
    localStorage.setItem('upkeep.eventDraft.v1', '{oops')
    expect(loadDraft().rounds).toBe(3)
  })
})
