import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Choice } from '../components/controls'
import type { EventView } from '../components/event/eventView'
import PlayersTab from '../components/event/PlayersTab'
import RoundsTab from '../components/event/RoundsTab'
import StandingsTab from '../components/event/StandingsTab'
import TimerCard from '../components/event/TimerCard'
import { useEvent } from '../components/event/useEvent'
import Screen from '../components/Screen'
import { errorBox, plainButton } from '../components/styles'
import { useAuth } from '../lib/auth'
import { isRoundDone, latestRound, winnersOf } from '../lib/eventProgress'
import { useEventsApi, type EventsApi } from '../lib/eventsApi'
import type { RoundTimer } from '../lib/roundTimer'
import { strings } from '../strings'

const t = strings.event

/** A started event: its rounds, standings and players. */
export default function EventPage() {
  const { eventId = '' } = useParams()
  const api = useEventsApi()
  const { session, loading } = useAuth()

  if (!api) return <Message text={strings.events.notAvailable} />
  if (loading) return <Message text={strings.events.loading} />
  if (!session) return <Message text={strings.events.signInNeeded} />
  return <LoadedEvent key={eventId} api={api} eventId={eventId} userId={session.user.id} />
}

function LoadedEvent({ api, eventId, userId }: { api: EventsApi; eventId: string; userId: string }) {
  const { event, problem, busy, save, reload, showTimer } = useEvent(api, eventId)

  const view = useMemo((): EventView | null => {
    if (!event) return null
    const names = new Map(event.players.map((p) => [p.id, p.name]))
    return {
      api,
      event,
      userId,
      isOrganizer: event.organizerId === userId,
      busy,
      save,
      nameOf: (id) => names.get(id) ?? '',
    }
  }, [api, event, userId, busy, save])

  if (event === undefined && problem) {
    return (
      <Screen title={t.title} backTo="/events">
        <ProblemBox text={t.loadFailed} onRetry={reload} />
      </Screen>
    )
  }
  if (event === undefined) return <Message text={strings.events.loading} />
  if (!event || !view) return <Message text={t.notFound} />
  return (
    <Screen title={event.name ?? strings.events.autoName(event.formatName, event.createdAt)} backTo="/events">
      {problem && (
        <div className="sticky top-2 z-10 mb-4">
          <ProblemBox
            text={problem === 'save' ? t.saveFailed : problem === 'refresh' ? t.refreshFailed : t.loadFailed}
            onRetry={problem === 'save' ? undefined : reload}
          />
        </div>
      )}
      <EventTabs view={view} onTimerSaved={showTimer} />
    </Screen>
  )
}

type Tab = 'rounds' | 'standings' | 'players'

function EventTabs({ view, onTimerSaved }: { view: EventView; onTimerSaved: (roundId: string, timer: RoundTimer) => void }) {
  const { event, nameOf } = view
  const [tab, setTab] = useState<Tab>('rounds')
  const winners = winnersOf(event)
  const round = latestRound(event)
  const summary = [
    t.summaryRounds(event.plannedRounds),
    strings.events.bestOf(event.bestOf),
    t.summaryTopCut(event.topCutSize),
    strings.events.timerMinutes(event.timerMinutes),
  ]

  return (
    <div className="flex flex-col gap-5">
      {(winners.length > 0 || event.status === 'finished') && (
        <section className="rounded-2xl bg-emerald-900 p-4 text-emerald-50">
          {winners.length > 0 && <p className="break-words text-xl font-bold">{t.winner(winners.map(nameOf))}</p>}
          {event.status === 'finished' && <p>{t.finished}</p>}
        </section>
      )}
      {event.rounds.length === 0 && (
        <ul className="flex flex-wrap gap-2 text-slate-300">
          {summary.map((item) => (
            <li key={item} className="rounded-full bg-slate-800 px-3 py-1">
              {item}
            </li>
          ))}
        </ul>
      )}
      {/* Above the tabs, so the beep works whichever one is open. */}
      {round && event.status === 'running' && !isRoundDone(round) && (
        <TimerCard key={round.id} view={view} round={round} onSaved={onTimerSaved} />
      )}
      <Choice<Tab>
        label={t.tabs}
        hideLabel
        value={tab}
        options={[
          { value: 'rounds', label: t.tabRounds },
          { value: 'standings', label: t.tabStandings },
          { value: 'players', label: t.tabPlayers },
        ]}
        onChange={setTab}
      />
      {tab === 'rounds' && (
        <RoundsTab
          view={view}
          onShowStandings={() => {
            setTab('standings')
            window.scrollTo({ top: 0 })
          }}
        />
      )}
      {tab === 'standings' && <StandingsTab view={view} />}
      {tab === 'players' && <PlayersTab view={view} />}
    </div>
  )
}

function ProblemBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p role="alert" className={errorBox}>
        {text}
      </p>
      {onRetry && (
        <button type="button" className={plainButton} onClick={onRetry}>
          {strings.events.tryAgain}
        </button>
      )}
    </div>
  )
}

function Message({ text }: { text: string }) {
  return (
    <Screen title={t.title} backTo="/events">
      <p className="text-slate-400">{text}</p>
    </Screen>
  )
}
