import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Choice, Stepper, Switch } from '../components/controls'
import Screen from '../components/Screen'
import { card, errorBox, plainButton, primaryButton, textInput } from '../components/styles'
import {
  MAX_PLAYERS,
  MAX_TIMER_MINUTES,
  MIN_PLAYERS,
  NAME_MAX,
  TIMER_PRESETS,
  buildStartRequest,
  byUsage,
  clearDraft,
  effectiveSetup,
  sameName,
  type EventKind,
  type TopCutSize,
} from '../lib/eventDraft'
import { useEventSetup } from '../lib/eventSetup'
import type { EventHeading } from '../lib/eventsApi'
import { strings } from '../strings'

const t = strings.events
const CUSTOM = 'custom'

/** Set up a new event, or go back to one that's running. */
export default function EventsHome() {
  const { api, data, draft, update } = useEventSetup()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [startFailed, setStartFailed] = useState(false)
  const busy = useRef(false)
  const [today] = useState(() => new Date())

  const setup = effectiveSetup(draft, data.lastPlayerCount)
  const formats = [...draft.newFormats, ...byUsage(data.formats)].filter((f) => f.kind === draft.kind)
  const format = formats.find((f) => f.id === draft.formatIds[draft.kind])
  const autoName = t.autoName(format?.name ?? null, today)

  async function start() {
    if (busy.current) return
    busy.current = true
    setStarting(true)
    setStartFailed(false)
    try {
      await api.startEvent(buildStartRequest(draft, data.lastPlayerCount, t.openSeat))
      clearDraft()
      navigate(`/events/${draft.eventId}`)
    } catch {
      setStartFailed(true)
      setStarting(false)
    } finally {
      busy.current = false
    }
  }

  return (
    <Screen title={strings.pages.events}>
      <div className="flex flex-col gap-5">
        <EventLinks heading={t.inProgress} events={data.running} className="bg-emerald-800 active:bg-emerald-900" />

        <Choice<EventKind>
          label={t.kindLabel}
          hideLabel
          value={draft.kind}
          options={[
            { value: 'limited', label: t.limited },
            { value: 'constructed', label: t.constructed },
          ]}
          onChange={(kind) => update({ kind })}
        />

        {/* The key closes a half-typed new format when the toggle changes. */}
        <FormatPicker key={draft.kind} formats={formats} />

        <section className={`${card} flex flex-col gap-4`}>
          <Stepper
            label={t.playerCount}
            value={setup.playerCount}
            min={Math.max(MIN_PLAYERS, draft.players.length)}
            max={MAX_PLAYERS}
            onChange={(playerCount) => update({ playerCount })}
          />
          <Link to="/events/players" className={primaryButton}>
            {t.choosePlayers}
          </Link>
          <ol aria-label={t.roster} className="divide-y divide-slate-700/60">
            {Array.from({ length: setup.playerCount }, (_, i) => {
              const player = draft.players[i]
              return (
                <li key={player?.id ?? `seat-${i}`} className="flex gap-3 py-2">
                  <span aria-hidden="true" className="w-6 shrink-0 text-right text-slate-500">
                    {i + 1}
                  </span>
                  <span className={player ? 'min-w-0 break-words' : 'text-slate-400 italic'}>
                    {player?.name ?? t.openSeat(i + 1)}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-labelledby="options" className={`${card} flex flex-col gap-5`}>
          <h2 id="options" className="text-lg font-bold">
            {t.options}
          </h2>
          <div>
            <label htmlFor="event-name" className="mb-2 block text-slate-300">
              {t.eventName}
            </label>
            <input
              id="event-name"
              autoComplete="off"
              maxLength={NAME_MAX.event}
              value={draft.name ?? autoName}
              onChange={(e) => update({ name: e.target.value })}
              onBlur={() => {
                const typed = draft.name?.trim()
                if (!typed || typed === autoName) update({ name: null })
              }}
              className={textInput}
            />
          </div>
          <Stepper
            label={t.rounds}
            value={setup.rounds}
            min={1}
            max={setup.maxRounds}
            hint={setup.rounds === setup.maxRounds ? t.roundsLimit(setup.maxRounds) : undefined}
            onChange={(rounds) => update({ rounds })}
          />
          <Choice<TopCutSize>
            label={t.topCut}
            value={setup.topCut}
            options={[
              { value: 0, label: t.topCutOff },
              { value: 4, label: t.topCutSize(4), disabled: setup.playerCount < 4 },
              { value: 8, label: t.topCutSize(8), disabled: setup.playerCount < 8 },
            ]}
            hint={setup.playerCount < 8 ? t.topCutHint : undefined}
            onChange={(topCut) => update({ topCut })}
          />
          <TimerPicker />
          <Switch label={t.tableNumbers} checked={draft.tableNumbers} onChange={(tableNumbers) => update({ tableNumbers })} />
          {draft.kind === 'limited' && (
            <Switch
              label={t.draftSeating}
              hint={t.draftSeatingHint}
              checked={draft.draftSeating}
              onChange={(draftSeating) => update({ draftSeating })}
            />
          )}
          {setup.draftSeating && (
            <Choice
              label={t.roundOne}
              value={draft.acrossTable ? 'across' : 'random'}
              options={[
                { value: 'random', label: t.roundOneRandom },
                { value: 'across', label: t.roundOneAcross },
              ]}
              onChange={(v) => update({ acrossTable: v === 'across' })}
            />
          )}
          <details className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
              {t.moreOptions}
              <span aria-hidden="true" className="group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="flex flex-col gap-5 pt-3">
              <Choice<1 | 3>
                label={t.matchLength}
                value={draft.bestOf}
                options={[
                  { value: 3, label: t.bestOf(3) },
                  { value: 1, label: t.bestOf(1) },
                ]}
                onChange={(bestOf) => update({ bestOf })}
              />
              <Switch
                label={t.selfReporting}
                hint={t.selfReportingHint}
                checked={draft.selfReporting}
                onChange={(selfReporting) => update({ selfReporting })}
              />
              <Switch label={t.lateEntries} checked={draft.lateEntries} onChange={(lateEntries) => update({ lateEntries })} />
              <Switch
                label={t.openDecklists}
                hint={t.openDecklistsHint}
                checked={draft.openDecklists}
                onChange={(openDecklists) => update({ openDecklists })}
              />
            </div>
          </details>
        </section>

        {startFailed && (
          <p role="alert" className={errorBox}>
            {t.startFailed}
          </p>
        )}
        <button type="button" disabled={starting} onClick={start} className={`${primaryButton} min-h-16 text-xl`}>
          {starting ? t.starting : t.start}
        </button>

        <EventLinks heading={t.finished} events={data.finished} className="bg-slate-800 active:bg-slate-700" />
      </div>
    </Screen>
  )
}

function EventLinks({ heading, events, className }: { heading: string; events: EventHeading[]; className: string }) {
  const id = useId()
  if (events.length === 0) return null
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-lg font-bold">
        {heading}
      </h2>
      <ul className="flex flex-col gap-2">
        {events.map((e) => (
          <li key={e.id}>
            <Link
              to={`/events/${e.id}`}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 py-3 font-semibold ${className}`}
            >
              <span className="truncate">{e.name ?? t.autoName(e.formatName, e.createdAt)}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const ADD_FORMAT = 'add'

function FormatPicker({ formats }: { formats: { id: string; name: string }[] }) {
  const { draft, update } = useEventSetup()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  const choose = (id: string | null) => update({ formatIds: { ...draft.formatIds, [draft.kind]: id } })

  function save(e: FormEvent) {
    e.preventDefault()
    const typed = name.trim()
    if (!typed) return
    const existing = formats.find((f) => sameName(f.name, typed))
    if (existing) {
      choose(existing.id)
    } else {
      const added = { id: crypto.randomUUID(), name: typed, kind: draft.kind }
      update({
        newFormats: [...draft.newFormats, added],
        formatIds: { ...draft.formatIds, [draft.kind]: added.id },
      })
    }
    setAdding(false)
    setName('')
  }

  return (
    <section className={card}>
      <label htmlFor="format" className="mb-2 block text-slate-300">
        {t.format}
      </label>
      <select
        id="format"
        value={adding ? ADD_FORMAT : (draft.formatIds[draft.kind] ?? '')}
        onChange={(e) => {
          setAdding(e.target.value === ADD_FORMAT)
          if (e.target.value !== ADD_FORMAT) choose(e.target.value || null)
        }}
        className={textInput}
      >
        <option value="">{t.noFormat}</option>
        {formats.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
        <option value={ADD_FORMAT}>{t.addFormat}</option>
      </select>
      {adding && (
        <form onSubmit={save} className="mt-4 flex flex-col gap-3">
          <label htmlFor="new-format" className="text-slate-300">
            {t.newFormatName}
          </label>
          <input
            id="new-format"
            autoFocus
            autoComplete="off"
            maxLength={NAME_MAX.format}
            placeholder={t.newFormatPlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={textInput}
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={plainButton} onClick={() => setAdding(false)}>
              {t.cancel}
            </button>
            <button type="submit" disabled={!name.trim()} className={primaryButton}>
              {t.saveFormat}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function TimerPicker() {
  const { draft, update } = useEventSetup()
  const [custom, setCustom] = useState(!TIMER_PRESETS.includes(draft.timerMinutes))
  return (
    <div className="flex flex-col gap-3">
      <Choice<number | typeof CUSTOM>
        label={t.timer}
        value={custom ? CUSTOM : draft.timerMinutes}
        options={[
          ...TIMER_PRESETS.map((m) => ({ value: m, label: t.timerMinutes(m) })),
          { value: CUSTOM, label: t.timerCustom },
        ]}
        onChange={(v) => {
          setCustom(v === CUSTOM)
          if (typeof v === 'number') update({ timerMinutes: v })
        }}
      />
      {custom && (
        <Stepper
          label={t.timerCustomLabel}
          value={draft.timerMinutes}
          min={1}
          max={MAX_TIMER_MINUTES}
          onChange={(timerMinutes) => update({ timerMinutes })}
        />
      )}
    </div>
  )
}
