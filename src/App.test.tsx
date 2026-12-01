import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'
import { strings } from './strings'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('launch screen', () => {
  it('shows the three main buttons plus Profile and Settings', () => {
    renderAt('/')
    for (const label of [strings.launch.events, strings.launch.lifeTracker, strings.launch.cards]) {
      expect(screen.getByRole('link', { name: new RegExp(label) })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: new RegExp(strings.nav.profile) })).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('link', { name: new RegExp(strings.nav.settings) })).toHaveAttribute('href', '/settings')
  })

  it('opens Events and comes back', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(screen.getByRole('link', { name: new RegExp(strings.launch.events) }))
    expect(screen.getByRole('heading', { name: strings.pages.events })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: new RegExp(strings.nav.back) }))
    expect(screen.getByRole('heading', { name: strings.appName })).toBeInTheDocument()
  })

  it('shows a not-found screen for unknown paths', () => {
    renderAt('/nope')
    expect(screen.getByRole('heading', { name: strings.notFound.title })).toBeInTheDocument()
  })
})
