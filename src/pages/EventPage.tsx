import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Screen from '../components/Screen'
import { card, dangerButton, errorBox, plainButton } from '../components/styles'
import { useAuth } from '../lib/auth'
import { useEventsApi, type EventDetails, type EventsApi } from '../lib/eventsApi'
import { strings } from '../strings'

const t = strings.event

/** A started event. Phase 5 adds the rounds here. */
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
  const [event, setEvent] = useState<EventDetails | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.loadEvent(eventId).then(
      (loaded) => active && setEvent(loaded),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [api, eventId, attempt])

  if (failed) {
    return (
      <Screen title={t.title} backTo="/events">
        <div className="flex flex-col gap-4">
          <p role="alert" className={errorBox}>
            {t.loadFailed}
          </p>
          <button
            type="button"
            className={plainButton}
            onClick={() => {
              setFailed(false)
              setAttempt((n) => n + 1)
            }}
          >
            {strings.events.tryAgain}
          </button>
        </div>
      </Screen>
    )
  }
  if (event === undefined) return <Message text={strings.events.loading} />
  if (event === null) return <Message text={t.notFound} />

  const summary = [
    t.summaryRounds(event.plannedRounds),
    strings.events.bestOf(event.bestOf),
    t.summaryTopCut(event.topCutSize),
    strings.events.timerMinutes(event.timerMinutes),
  ]
  const players = [...event.players].sort((a, b) =>
    event.draftSeating ? (a.draftSeat ?? Infinity) - (b.draftSeat ?? Infinity) : a.name.localeCompare(b.name, undefined, { numeric: true }),
  )

  return (
    <Screen title={event.name ?? strings.events.autoName(event.formatName, event.createdAt)} backTo="/events">
      <div className="flex flex-col gap-5">
        <ul className="flex flex-wrap gap-2 text-slate-300">
          {summary.map((item) => (
            <li key={item} className="rounded-full bg-slate-800 px-3 py-1">
              {item}
            </li>
          ))}
        </ul>
        <p className="rounded-2xl bg-indigo-950 p-4 text-indigo-100">{t.pairingsLater}</p>
        <section aria-labelledby="players" className={card}>
          <h2 id="players" className="text-lg font-bold">
            {event.draftSeating ? t.seatsHeading : t.playersHeading(players.length)}
          </h2>
          {event.draftSeating && <p className="text-sm text-slate-400">{t.seatsHint}</p>}
          <ol className="mt-2 divide-y divide-slate-700/60">
            {players.map((p, i) => (
              <li key={p.id} className="flex gap-3 py-2 text-lg">
                <span className="w-6 shrink-0 text-right text-slate-500">{i + 1}</span>
                <span className="min-w-0 break-words">{p.name}</span>
              </li>
            ))}
          </ol>
        </section>
        {event.organizerId === userId && <DeleteEvent api={api} eventId={eventId} />}
      </div>
    </Screen>
  )
}

function DeleteEvent({ api, eventId }: { api: EventsApi; eventId: string }) {
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!asking) {
    return (
      <button type="button" className={plainButton} onClick={() => setAsking(true)}>
        {t.delete}
      </button>
    )
  }
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <p>{t.deleteQuestion}</p>
      {failed && (
        <p role="alert" className={errorBox}>
          {t.deleteFailed}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={plainButton} disabled={busy} onClick={() => setAsking(false)}>
          {t.deleteCancel}
        </button>
        <button
          type="button"
          className={dangerButton}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setFailed(false)
            try {
              await api.deleteEvent(eventId)
              navigate('/events', { replace: true })
            } catch {
              setFailed(true)
              setBusy(false)
            }
          }}
        >
          {t.deleteConfirm}
        </button>
      </div>
    </section>
  )
}

function Message({ text }: { text: string }) {
  return (
    <Screen title={t.title} backTo="/events">
      <p className="text-slate-400">{text}</p>
    </Screen>
  )
}
