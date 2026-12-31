import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { beep, isSoundOn, onSoundChange, unlockSound, vibrate } from '../../lib/beep'
import { MAX_TIMER_MINUTES, TIMER_PRESETS } from '../../lib/eventDraft'
import type { EventRound } from '../../lib/eventProgress'
import {
  adjustTimer,
  formatClock,
  NOT_STARTED,
  pauseTimer,
  secondsLeft,
  startTimer,
  timerPhase,
  WARNING_SECONDS,
  type RoundTimer,
} from '../../lib/roundTimer'
import { warningBeepOn } from '../../lib/storage'
import { strings } from '../../strings'
import { Choice, Stepper } from '../controls'
import { card, plainButton, primaryButton } from '../styles'
import ConfirmButton from './ConfirmButton'
import type { EventView } from './eventView'
import { useRoundTimer } from './useRoundTimer'
import { useServerClock } from './useServerClock'
import { useWakeLock } from './useWakeLock'

const t = strings.timer
/** Coming back to a round that ended longer ago than this doesn't set off the beep. */
const STALE_ALARM_MS = 10 * 60_000

/** The round's clock. Everyone sees it; only the organizer gets the buttons. */
export default function TimerCard({
  view,
  round,
  onSaved,
}: {
  view: EventView
  round: EventRound
  onSaved: (roundId: string, timer: RoundTimer) => void
}) {
  const { api, event, isOrganizer, busy } = view
  const minutes = event.timerMinutes
  const { timer, setTimer, notShared } = useRoundTimer(api, round, onSaved)
  const clock = useServerClock(api)
  const [, tick] = useState(0)
  const now = clock()
  const phase = timerPhase(timer, now)
  const left = secondsLeft(timer, minutes, now)

  useEffect(() => {
    if (phase !== 'running') return
    const ticking = setInterval(() => tick((n) => n + 1), 200)
    return () => clearInterval(ticking)
  }, [phase])

  // The alarm only goes off on a phone that was watching when time ran out.
  const [watched, setWatched] = useState<number | null>(null)
  if (phase === 'running' && watched !== timer.endsAt) setWatched(timer.endsAt)
  const [stopped, setStopped] = useState<number | null>(null)
  const watchedToZero = watched !== null && (watched === timer.endsAt || wasCutShort(watched, timer, now))
  const alarm = phase === 'over' && watchedToZero && stopped !== timer.endsAt && now - timer.endsAt! < STALE_ALARM_MS

  useEffect(() => {
    if (!alarm) return
    const ring = () => {
      beep(3)
      vibrate([300, 100, 300])
    }
    ring()
    const ringing = setInterval(ring, 1500)
    return () => {
      clearInterval(ringing)
      vibrate(0)
    }
  }, [alarm])

  // Beeps once when the clock counts past 10 minutes, not when "−1 min" jumps past it.
  const lastLeft = useRef<number | null>(null)
  useEffect(() => {
    const before = lastLeft.current
    lastLeft.current = phase === 'running' ? left : null
    const passed = before !== null && before > WARNING_SECONDS && left <= WARNING_SECONDS && before - left <= 5
    if (passed && phase === 'running' && warningBeepOn()) {
      beep(2)
      vibrate(300)
    }
  }, [left, phase])

  const soundOn = useSyncExternalStore(onSoundChange, isSoundOn)
  useEffect(() => {
    document.addEventListener('click', unlockSound)
    document.addEventListener('keydown', unlockSound)
    return () => {
      document.removeEventListener('click', unlockSound)
      document.removeEventListener('keydown', unlockSound)
    }
  }, [])

  const staysAwake = useWakeLock(phase === 'running' || alarm)
  const change = (make: (now: number) => RoundTimer) => setTimer(make(clock()))

  return (
    <section aria-label={t.heading} className={`${card} flex flex-col gap-3`}>
      {alarm && (
        <button
          type="button"
          autoFocus
          onClick={() => setStopped(timer.endsAt)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-rose-700 p-6 text-center text-white"
        >
          <span role="alert" className="text-6xl font-bold">
            {t.timeUp}
          </span>
          <span className="text-2xl">{t.stopBeep}</span>
        </button>
      )}
      {phase === 'over' ? (
        <p className="py-3 text-center text-3xl font-bold text-amber-300">{t.extraTurns}</p>
      ) : (
        <p
          role="timer"
          className={`text-center text-7xl font-bold tabular-nums ${phase === 'running' ? 'text-slate-50' : 'text-slate-400'}`}
        >
          {formatClock(left)}
        </p>
      )}
      {phase === 'paused' && <p className="text-center text-slate-300">{t.paused}</p>}
      {phase === 'ready' && !isOrganizer && <p className="text-center text-slate-300">{t.notStarted}</p>}
      {phase === 'running' && (
        <p className={`text-center text-sm ${soundOn && staysAwake ? 'text-slate-400' : 'text-amber-300'}`}>
          {!soundOn ? t.tapForSound : !staysAwake ? t.screenMaySleep : t.keepOpen}
        </p>
      )}
      {notShared && <p className="text-center text-sm text-amber-300">{t.notShared}</p>}
      {isOrganizer && (
        <>
          <div className={phase === 'running' || phase === 'paused' ? 'grid grid-cols-[auto_1fr_auto] gap-2' : 'grid'}>
            {(phase === 'running' || phase === 'paused') && (
              <button
                type="button"
                className={`${plainButton} whitespace-nowrap`}
                disabled={phase === 'paused' && left <= 60}
                onClick={() => change((at) => adjustTimer(timer, minutes, at, -1))}
              >
                {t.lessMinute}
              </button>
            )}
            {phase === 'running' && (
              <button type="button" className={plainButton} onClick={() => change((at) => pauseTimer(timer, minutes, at))}>
                {t.pause}
              </button>
            )}
            {(phase === 'ready' || phase === 'paused') && (
              <button
                type="button"
                className={primaryButton}
                onClick={() => change((at) => startTimer(timer, minutes, at))}
              >
                {phase === 'ready' ? t.start : t.resume}
              </button>
            )}
            {phase !== 'ready' && (
              <button
                type="button"
                className={`${plainButton} whitespace-nowrap`}
                onClick={() => change((at) => adjustTimer(timer, minutes, at, 1))}
              >
                {t.moreMinute}
              </button>
            )}
          </div>
          {phase === 'ready' ? (
            <LengthPicker key={minutes} view={view} />
          ) : (
            <ConfirmButton
              key={phase}
              label={t.reset}
              question={t.resetQuestion}
              confirmLabel={t.resetConfirm}
              busy={busy}
              onConfirm={() => setTimer(NOT_STARTED)}
            />
          )}
        </>
      )}
    </section>
  )
}

/** True when a timer this phone watched was moved to zero with "−1 min". */
const wasCutShort = (watched: number, timer: RoundTimer, now: number) =>
  timer.endsAt !== null && timer.endsAt < watched && timer.endsAt <= now

const CUSTOM = 'custom'

/** Changes the round length, for this round and later ones. */
function LengthPicker({ view }: { view: EventView }) {
  const { api, event, save } = view
  const saved = event.timerMinutes
  const [custom, setCustom] = useState(!TIMER_PRESETS.includes(saved))
  const [typed, setTyped] = useState(saved)
  const use = (minutes: number) => save(() => api.setTimerMinutes(event.id, minutes))
  return (
    <>
      <Choice<number | typeof CUSTOM>
        label={t.minutes}
        value={custom ? CUSTOM : saved}
        options={[
          ...TIMER_PRESETS.map((m) => ({ value: m, label: strings.events.timerMinutes(m) })),
          { value: CUSTOM, label: strings.events.timerCustom },
        ]}
        onChange={(value) => {
          setCustom(value === CUSTOM)
          if (value !== CUSTOM && value !== saved) void use(value)
        }}
      />
      {custom && (
        <>
          <Stepper label={strings.events.timerCustomLabel} value={typed} min={1} max={MAX_TIMER_MINUTES} onChange={setTyped} />
          {typed !== saved && (
            <button type="button" className={plainButton} disabled={view.busy} onClick={() => use(typed)}>
              {t.useMinutes(typed)}
            </button>
          )}
        </>
      )}
    </>
  )
}
