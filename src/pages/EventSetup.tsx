import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import Screen from '../components/Screen'
import { card, errorBox, plainButton, primaryButton } from '../components/styles'
import { isSignedIn, useAuth } from '../lib/auth'
import { loadDraft, saveDraft, type EventDraft } from '../lib/eventDraft'
import { useEventsApi, type EventsApi, type SetupData } from '../lib/eventsApi'
import type { EventSetupState } from '../lib/eventSetup'
import { strings } from '../strings'

const t = strings.events

/** Loads what Events home and the player picker need, and holds the event being set up. */
export default function EventSetup() {
  const api = useEventsApi()
  const { session, loading } = useAuth()

  if (!api) return <Message text={t.notAvailable} />
  if (loading) return <Message text={t.loading} />
  if (!isSignedIn(session)) {
    return (
      <Screen title={strings.pages.events}>
        <section className={`${card} flex flex-col gap-4`}>
          <p>{t.signInNeeded}</p>
          <Link to="/profile" className={primaryButton}>
            {t.signIn}
          </Link>
        </section>
      </Screen>
    )
  }
  return <LoadedSetup key={session.user.id} api={api} userId={session.user.id} />
}

function LoadedSetup({ api, userId }: { api: EventsApi; userId: string }) {
  const [data, setData] = useState<SetupData | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState<EventDraft>(loadDraft)

  useEffect(() => {
    let active = true
    api.loadSetup(userId).then(
      (loaded) => active && setData(loaded),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [api, userId, attempt])

  const update = useCallback((changes: Partial<EventDraft>) => {
    setDraft((current) => {
      const next = { ...current, ...changes }
      saveDraft(next)
      return next
    })
  }, [])

  if (failed) {
    return (
      <Screen title={strings.pages.events}>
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
            {t.tryAgain}
          </button>
        </div>
      </Screen>
    )
  }
  if (!data) return <Message text={t.loading} />
  return <Outlet context={{ api, data, draft, update } satisfies EventSetupState} />
}

function Message({ text }: { text: string }) {
  return (
    <Screen title={strings.pages.events}>
      <p className="text-slate-400">{text}</p>
    </Screen>
  )
}
