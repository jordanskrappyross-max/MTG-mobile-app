import { useState, type FormEvent } from 'react'
import Screen from '../components/Screen'
import { isSignedIn, isValidEmail, openedWithSignInError, signInRedirectUrl, useAuth, type AuthClient } from '../lib/auth'
import { strings } from '../strings'

const t = strings.account

const bigButton =
  'flex min-h-12 w-full items-center justify-center rounded-2xl px-4 py-3 text-lg font-semibold disabled:opacity-60'

export default function Profile() {
  const { client, session, loading } = useAuth()

  return (
    <Screen title={strings.pages.profile}>
      {!client ? (
        <p className="text-amber-400">{t.notAvailable}</p>
      ) : loading ? (
        <p className="text-slate-400">{t.loading}</p>
      ) : isSignedIn(session) ? (
        <SignedIn client={client} email={session.user.email} />
      ) : (
        <SignIn client={client} />
      )}
    </Screen>
  )
}

function SignedIn({ client, email }: { client: AuthClient; email?: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl bg-slate-800/60 p-4">
        <p className="text-lg">{email ? t.signedInAs(email) : t.signedInNoEmail}</p>
        <p className="mt-2 text-slate-400">{t.recordsLater}</p>
      </section>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await client.signOut()
          setBusy(false)
        }}
        className={`${bigButton} bg-slate-800 text-slate-100 active:bg-slate-700`}
      >
        {t.signOut}
      </button>
    </div>
  )
}

function SignIn({ client }: { client: AuthClient }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(openedWithSignInError ? t.linkFailed : null)

  async function google() {
    setError(null)
    const { error: err } = await client.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: signInRedirectUrl() },
    })
    if (err) setError(t.googleFailed)
  }

  async function sendLink(e: FormEvent) {
    e.preventDefault()
    const address = email.trim()
    if (!isValidEmail(address)) {
      setError(t.invalidEmail)
      return
    }
    setError(null)
    setSending(true)
    const { error: err } = await client.signInWithOtp({
      email: address,
      options: { emailRedirectTo: signInRedirectUrl() },
    })
    setSending(false)
    if (err) setError(t.sendFailed)
    else setSentTo(address)
  }

  if (sentTo) {
    return (
      <section className="flex flex-col gap-4 rounded-2xl bg-slate-800/60 p-4">
        <h2 className="text-xl font-bold">{t.checkEmailTitle}</h2>
        <p>{t.checkEmail(sentTo)}</p>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className={`${bigButton} bg-slate-700 text-slate-100 active:bg-slate-600`}
        >
          {t.useDifferentEmail}
        </button>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-bold">{t.signInTitle}</h2>
        <p className="mt-1 text-slate-400">{t.signInIntro}</p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-950 p-3 text-rose-200">
          {error}
        </p>
      )}

      <button type="button" onClick={google} className={`${bigButton} bg-white text-slate-900 active:bg-slate-200`}>
        {t.google}
      </button>

      <div className="flex items-center gap-3 text-slate-500" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-700" />
        {t.or}
        <span className="h-px flex-1 bg-slate-700" />
      </div>

      <form onSubmit={sendLink} noValidate className="flex flex-col gap-3">
        <label htmlFor="email" className="text-slate-300">
          {t.emailLabel}
        </label>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-12 rounded-2xl bg-slate-800 px-4 py-3 text-lg text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={sending}
          className={`${bigButton} bg-indigo-600 text-white active:bg-indigo-700`}
        >
          {sending ? t.sending : t.sendLink}
        </button>
      </form>
    </div>
  )
}
