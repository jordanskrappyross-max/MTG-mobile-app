import { describe, expect, it } from 'vitest'
import type { MatchResult } from './engine'
import { pairKey, seededRandom } from './engine/testHelpers'
import {
  canAddPlayers,
  canUndoPairings,
  canUndrop,
  editNotice,
  nextStep,
  possibleScores,
  standingsOf,
  winnersOf,
  type EventState,
  type NewRound,
} from './eventProgress'
import { NOT_STARTED } from './roundTimer'

function makeEvent(playerCount: number, changes: Partial<EventState> = {}): EventState {
  return {
    status: 'running',
    plannedRounds: 3,
    topCutSize: 0,
    acrossTable: false,
    lateEntries: true,
    players: Array.from({ length: playerCount }, (_, i) => ({
      id: `p${i + 1}`,
      name: `Player ${i + 1}`,
      userId: null,
      draftSeat: i + 1,
      joinedRound: 1,
      droppedAfterRound: null,
    })),
    rounds: [],
    ...changes,
  }
}

/** What the database does when a round is saved. */
const withRound = (event: EventState, round: NewRound): EventState => ({
  ...event,
  rounds: [...event.rounds, { ...round, timer: NOT_STARTED, matches: round.matches.map((m) => ({ ...m, score: null, confirmed: false })) }],
})

/** Fills in the latest round. `score` picks each result; the first match is number 0. */
function play(event: EventState, score: (match: number) => MatchResult, confirmed = true): EventState {
  const rounds = event.rounds.map((r, i) =>
    i < event.rounds.length - 1
      ? r
      : { ...r, matches: r.matches.map((m, j) => (m.player2 === null ? m : { ...m, score: score(j), confirmed })) },
  )
  return { ...event, rounds }
}

const win: MatchResult = { player1Games: 2, player2Games: 0 }
const loss: MatchResult = { player1Games: 0, player2Games: 2 }

function pair(event: EventState, random?: () => number): EventState {
  const step = nextStep(event, random)
  if (step.kind !== 'round') throw new Error(`Expected a round, got ${step.kind}`)
  return withRound(event, step.round)
}

describe('moving an event along', () => {
  it('waits for every result to be confirmed, but not for byes', () => {
    let event = pair(makeEvent(5))
    expect(event.rounds[0].matches.filter((m) => m.player2 === null)).toHaveLength(1)
    expect(nextStep(event)).toEqual({ kind: 'results' })
    event = play(event, () => win, false)
    expect(nextStep(event)).toEqual({ kind: 'results' })
    expect(standingsOf(event).filter((s) => s.matchPoints > 0)).toHaveLength(1) // only the bye
    event = play(event, () => win)
    expect(nextStep(event).kind).toBe('round')
  })

  it('pairs across the draft table in round 1 only', () => {
    const event = pair(makeEvent(6, { acrossTable: true }))
    expect(event.rounds[0].matches.map((m) => [m.player1, m.player2])).toEqual([['p1', 'p4'], ['p2', 'p5'], ['p3', 'p6']])
    const second = pair(play(event, () => win))
    expect(second.rounds[1].number).toBe(2)
    const keys = second.rounds.flatMap((r) => r.matches.map((m) => pairKey(m.player1, m.player2!)))
    expect(new Set(keys).size).toBe(6)
  })

  it('leaves early drops out of across-the-table pairings and seats late names last', () => {
    const event = makeEvent(6, { acrossTable: true })
    event.players[1].droppedAfterRound = 0
    event.players[0].draftSeat = null
    expect(pair(event).rounds[0].matches.map((m) => [m.player1, m.player2]).flat()).toEqual(expect.not.arrayContaining(['p2']))
    event.players[2].droppedAfterRound = 0
    expect(pair(event).rounds[0].matches.map((m) => [m.player1, m.player2])).toEqual([['p4', 'p6'], ['p5', 'p1']])
  })

  it('ends after the last round when there is no top cut', () => {
    let event = makeEvent(4, { plannedRounds: 1 })
    event = play(pair(event), () => win)
    expect(nextStep(event)).toEqual({ kind: 'done' })
    expect(winnersOf(event)).toEqual([]) // not until the organizer ends it
    expect(winnersOf({ ...event, status: 'finished' })).toHaveLength(2) // tied on everything
  })

  it('seeds the top cut from the standings and plays it down to a champion', () => {
    const random = seededRandom(7)
    let event = makeEvent(9, { topCutSize: 8 })
    for (let i = 0; i < 3; i++) event = play(pair(event, random), (m) => (m % 3 === 0 ? loss : win))
    const seeds = standingsOf(event).map((s) => s.playerId)
    event = pair(event)
    expect(event.rounds[3]).toMatchObject({ number: 4, phase: 'top_cut' })
    expect(event.rounds[3].matches[0]).toMatchObject({ table: 1, player1: seeds[0], player2: seeds[7] })
    expect(canAddPlayers(event)).toBe(false)
    event = pair(play(event, () => win))
    event = pair(play(event, () => win))
    expect(event.rounds[5].matches).toHaveLength(1)
    expect(winnersOf(event)).toEqual([])
    event = play(event, () => loss)
    expect(nextStep(event)).toEqual({ kind: 'done' })
    expect(winnersOf(event)).toEqual([event.rounds[5].matches[0].player2])
    expect(standingsOf(event).map((s) => s.playerId)).toEqual(seeds)
  })

  it('explains why it is stuck, and offers the top cut if that is possible', () => {
    let event = play(pair(makeEvent(4, { topCutSize: 4 })), () => win)
    const [a] = event.rounds[0].matches
    // Only two people stay, and they've already met.
    event.players = event.players.map((p) => ([a.player1, a.player2].includes(p.id) ? p : { ...p, droppedAfterRound: 1 }))
    expect(nextStep(event)).toEqual({ kind: 'blocked', reason: 'only_rematches_left', topCut: null })
    event = { ...event, plannedRounds: 1 }
    expect(nextStep(event)).toEqual({ kind: 'blocked', reason: 'top_cut_too_small', topCut: null })

    // Four players, three rounds already played: a fourth would need a rematch.
    let full = makeEvent(4, { topCutSize: 4 })
    for (let i = 0; i < 3; i++) full = play(pair(full), () => win)
    const step = nextStep({ ...full, plannedRounds: 4 })
    expect(step).toMatchObject({ kind: 'blocked', reason: 'round_limit_reached', topCut: { number: 4, phase: 'top_cut' } })
  })
})

describe('what the organizer may change', () => {
  const played = play(pair(makeEvent(4)), () => win)
  const paired = pair(played)

  it('undoes only the latest pairings, before any result or report', () => {
    expect(canUndoPairings(paired, paired.rounds[1])).toBe(true)
    expect(canUndoPairings(paired, paired.rounds[0])).toBe(false)
    const reported = play(paired, () => win, false)
    expect(canUndoPairings(reported, reported.rounds[1])).toBe(false)
  })

  it('warns about edits once later rounds exist', () => {
    expect(editNotice(played, played.rounds[0])).toBe('none')
    expect(editNotice(paired, paired.rounds[0])).toBe('next_round_paired')
    const later = play(paired, () => win)
    expect(editNotice(later, later.rounds[0])).toBe('next_round_has_results')
    expect(editNotice(later, later.rounds[1])).toBe('none')
  })

  it('brings back a dropped player until a round is paired without them', () => {
    const dropped = { ...played, players: played.players.map((p, i) => (i ? p : { ...p, droppedAfterRound: 1 })) }
    expect(canUndrop(dropped, dropped.players[0])).toBe(true)
    expect(canUndrop(pair(dropped), dropped.players[0])).toBe(false)
  })

  it('stops late entries when they are off, or when no Swiss round is left', () => {
    expect(canAddPlayers(played)).toBe(true)
    expect(canAddPlayers({ ...played, lateEntries: false })).toBe(false)
    expect(canAddPlayers(makeEvent(4, { lateEntries: false }))).toBe(true)
    expect(canAddPlayers({ ...played, plannedRounds: 1 })).toBe(false)
  })

  it('offers only scores that can happen', () => {
    const list = (bestOf: 1 | 3, phase: 'swiss' | 'top_cut') =>
      possibleScores(bestOf, phase).map((s) => `${s.player1Games}-${s.player2Games}`)
    expect(list(3, 'swiss')).toEqual(['2-0', '2-1', '1-1', '0-2', '1-2', '0-0'])
    expect(list(3, 'top_cut')).toEqual(['2-0', '2-1', '0-2', '1-2'])
    expect(list(1, 'swiss')).toEqual(['1-0', '0-1', '0-0'])
    expect(list(1, 'top_cut')).toEqual(['1-0', '0-1'])
  })
})
