import { describe, expect, it } from 'vitest'
import { hasSignInError, isValidEmail, signInRedirectUrl } from './auth'

describe('isValidEmail', () => {
  it('accepts normal addresses, ignoring spaces around them', () => {
    expect(isValidEmail('a@b.co')).toBe(true)
    expect(isValidEmail('  jordan.ross@gmail.com ')).toBe(true)
  })

  it('rejects things that are not addresses', () => {
    for (const bad of ['', 'abc', 'a@b', '@b.co', 'a b@c.co']) expect(isValidEmail(bad)).toBe(false)
  })
})

describe('signInRedirectUrl', () => {
  it('returns to the profile screen on whatever site the app is open at', () => {
    expect(signInRedirectUrl('https://mtg-mobile-app.vercel.app')).toBe('https://mtg-mobile-app.vercel.app/profile')
  })
})

describe('hasSignInError', () => {
  it('spots a failed sign-in link in the address', () => {
    expect(hasSignInError('https://x.app/profile#error=access_denied&error_description=Email+link+is+invalid')).toBe(true)
    expect(hasSignInError('https://x.app/profile?error=x&error_description=y')).toBe(true)
  })

  it('ignores normal addresses', () => {
    expect(hasSignInError('https://x.app/profile')).toBe(false)
    expect(hasSignInError('https://x.app/profile#access_token=abc')).toBe(false)
  })
})
