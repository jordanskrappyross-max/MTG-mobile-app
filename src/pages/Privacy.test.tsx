import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import App from '../App'
import { strings } from '../strings'

const t = strings.privacy

it('opens the privacy policy from settings', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <App />
    </MemoryRouter>,
  )
  await user.click(screen.getByRole('link', { name: t.title }))
  expect(screen.getByRole('heading', { level: 1, name: t.title })).toBeInTheDocument()
  for (const section of t.sections) {
    expect(screen.getByRole('heading', { name: section.heading })).toBeInTheDocument()
  }
})
