import type { EventDetails, EventsApi } from '../../lib/eventsApi'
import type { EventRound } from '../../lib/eventProgress'
import { strings } from '../../strings'

/** What each part of the event page needs. */
export interface EventView {
  api: EventsApi
  event: EventDetails
  userId: string
  isOrganizer: boolean
  /** True while something is being saved. Buttons are off until it's done. */
  busy: boolean
  /** Saves something, then reloads the event. Gives back false if it didn't save. */
  save: (action: () => Promise<void>) => Promise<boolean>
  nameOf: (playerId: string) => string
}

export function roundTitle(event: EventDetails, round: Pick<EventRound, 'phase' | 'number'> & { matches: unknown[] }): string {
  return round.phase === 'swiss'
    ? strings.event.swissRound(round.number, event.plannedRounds)
    : strings.event.topCutRound(round.matches.length)
}
