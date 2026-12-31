import { useState } from 'react'
import { strings } from '../../strings'
import { card, dangerButton, plainButton, primaryButton } from '../styles'

/** A button that asks "are you sure?" before it does anything. */
export default function ConfirmButton({
  label,
  question,
  confirmLabel,
  cancelLabel = strings.event.cancel,
  main = false,
  danger = false,
  busy,
  onConfirm,
}: {
  label: string
  question: string
  confirmLabel: string
  cancelLabel?: string
  /** The most likely next thing to do, so it stands out. */
  main?: boolean
  danger?: boolean
  busy: boolean
  onConfirm: () => void
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button type="button" className={`${main ? primaryButton : plainButton} w-full`} disabled={busy} onClick={() => setAsking(true)}>
        {label}
      </button>
    )
  }
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <p>{question}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={plainButton} disabled={busy} onClick={() => setAsking(false)}>
          {cancelLabel}
        </button>
        <button type="button" className={danger ? dangerButton : primaryButton} disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </section>
  )
}
