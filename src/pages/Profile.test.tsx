import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import App from '../App'
import AuthProvider from '../components/AuthProvider'
import type { AuthClient } from '../lib/auth'
import { strings } from '../strings'

const t = strings.account

function fakeClient(session: Session | null = null) {
  let listener: ((event: string, s: Session | null) => void) | null = null
  const client = {
    getSession: vi.fn(async () => ({ data: { session }, error: null })),
    onAuthStateChange: vi.fn((cb: (event: string, s: Session | null) => void) => {
      listener = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    signInWithOAuth: vi.fn(async () => ({ data: {}, error: null })),
    signInWithOtp: vi.fn(async () => ({ data: {}, error: null })),
    signOut: vi.fn(async () => {
      listener?.('SIGNED_OUT', null)
      return { error: null }
    }),
  }
  return client
}

function renderProfile(client: ReturnType<typeof fakeClient> | null) {
  return render(
    <AuthProvider client={client as unknown as AuthClient | null}>
      <MemoryRouter initialEntries={['/profile']}>
        <App />
      </MemoryRouter>
    </AuthProvider>,
  )
}

const session = { user: { id: 'u1', email: 'jordan@example.com', is_anonymous: false } } as unknown as Session

describe('profile sign-in', () => {
  it('explains that sign-in needs the online database when it is not set up', () => {
    renderProfile(null)
    expect(screen.getByText(t.notAvailable)).toBeInTheDocument()
  })

  it('sends an email sign-in link that comes back to the profile screen', async () => {
    const user = userEvent.setup()
    const client = fakeClient()
    renderProfile(client)
    await user.type(await screen.findByLabelText(t.emailLabel), ' friend@example.com ')
    await user.click(screen.getByRole('button', { name: t.sendLink }))
    expect(client.signInWithOtp).toHaveBeenCalledWith({
      email: 'friend@example.com',
      options: { emailRedirectTo: `${window.location.origin}/profile` },
    })
    expect(await screen.findByText(t.checkEmail('friend@example.com'))).toBeInTheDocument()
  })

  it('refuses an address that is not an email', async () => {
    const user = userEvent.setup()
    const client = fakeClient()
    renderProfile(client)
    await user.type(await screen.findByLabelText(t.emailLabel), 'not-an-email')
    await user.click(screen.getByRole('button', { name: t.sendLink }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.invalidEmail)
    expect(client.signInWithOtp).not.toHaveBeenCalled()
  })

  it('shows a friendly message when the email cannot be sent', async () => {
    const user = userEvent.setup()
    const client = fakeClient()
    client.signInWithOtp.mockResolvedValueOnce({ data: {}, error: new Error('rate limit') } as never)
    renderProfile(client)
    await user.type(await screen.findByLabelText(t.emailLabel), 'friend@example.com')
    await user.click(screen.getByRole('button', { name: t.sendLink }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.sendFailed)
  })

  it('starts Google sign-in', async () => {
    const user = userEvent.setup()
    const client = fakeClient()
    renderProfile(client)
    await user.click(await screen.findByRole('button', { name: t.google }))
    expect(client.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/profile` },
    })
  })

  it('shows who is signed in, and signs out', async () => {
    const user = userEvent.setup()
    const client = fakeClient(session)
    renderProfile(client)
    expect(await screen.findByText(t.signedInAs('jordan@example.com'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: t.signOut }))
    expect(client.signOut).toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('button', { name: t.google })).toBeInTheDocument())
  })

  it('treats an anonymous organizer session as signed out', async () => {
    const anon = { user: { id: 'a1', is_anonymous: true } } as unknown as Session
    renderProfile(fakeClient(anon))
    expect(await screen.findByRole('button', { name: t.google })).toBeInTheDocument()
  })
})
