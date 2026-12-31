import { useOutletContext } from 'react-router-dom'
import type { EventDraft } from './eventDraft'
import type { EventsApi, SetupData } from './eventsApi'

/** What Events home and the player picker share while an event is being set up. */
export interface EventSetupState {
  api: EventsApi
  data: SetupData
  draft: EventDraft
  update: (changes: Partial<EventDraft>) => void
}

export function useEventSetup(): EventSetupState {
  return useOutletContext<EventSetupState>()
}
