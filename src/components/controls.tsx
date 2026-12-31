import { useId, useState } from 'react'
import { clamp } from '../lib/eventDraft'
import { strings } from '../strings'

/** ◀ number ▶. The number can also be typed. */
export function Stepper({
  label,
  value,
  min,
  max,
  hint,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  hint?: string
  onChange: (value: number) => void
}) {
  const id = useId()
  // While someone is typing, the box may be empty or out of range for a moment.
  const [typed, setTyped] = useState<string | null>(null)
  const arrow = 'min-h-12 min-w-12 rounded-xl bg-slate-700 text-xl active:bg-slate-600 disabled:opacity-40'

  function finishTyping() {
    if (typed) onChange(clamp(Number(typed), min, max))
    setTyped(null)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-slate-300">
          {label}
        </label>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" aria-label={strings.events.less(label)} disabled={value <= min} onClick={() => onChange(value - 1)} className={arrow}>
            ◀
          </button>
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={typed ?? value}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onBlur={finishTyping}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            className="min-h-12 w-14 rounded-xl bg-slate-900 text-center text-xl font-bold"
          />
          <button type="button" aria-label={strings.events.more(label)} disabled={value >= max} onClick={() => onChange(value + 1)} className={arrow}>
            ▶
          </button>
        </div>
      </div>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
    </div>
  )
}

/** Pick one of a few choices, shown side by side. */
export function Choice<T extends string | number>({
  label,
  hideLabel = false,
  value,
  options,
  hint,
  onChange,
}: {
  label: string
  hideLabel?: boolean
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  hint?: string
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 text-slate-300'}>{label}</legend>
      <div className="flex gap-1 rounded-2xl bg-slate-900 p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl px-1 text-center font-semibold text-slate-300 has-checked:bg-indigo-600 has-checked:text-white has-disabled:cursor-default has-disabled:opacity-40 has-focus-visible:outline-2 has-focus-visible:outline-indigo-300"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={o.value === value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
    </fieldset>
  )
}

/** An on/off switch. The whole row can be tapped. */
export function Switch({
  label,
  checked,
  hint,
  onChange,
}: {
  label: string
  checked: boolean
  hint?: string
  onChange: (checked: boolean) => void
}) {
  const hintId = useId()
  return (
    <div>
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
        <span className="text-slate-300">{label}</span>
        <input
          type="checkbox"
          role="switch"
          aria-describedby={hint ? hintId : undefined}
          className="peer sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          aria-hidden="true"
          className="relative h-8 w-14 shrink-0 rounded-full bg-slate-600 transition-colors after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-indigo-500 peer-checked:after:translate-x-6 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-300"
        />
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-slate-400">
          {hint}
        </p>
      )}
    </div>
  )
}
