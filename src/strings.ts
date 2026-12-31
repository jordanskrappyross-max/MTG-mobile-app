// Every piece of on-screen text lives here, so the app can be translated later
// (Korean localization is planned). Never hard-code UI text in components.
export const strings = {
  appName: 'Upkeep MTG',
  appTagline: 'Magic events and Commander games with friends',

  nav: {
    back: 'Back',
    profile: 'Profile',
    settings: 'Settings',
  },

  launch: {
    events: 'Events',
    eventsHint: 'Swiss tournaments',
    lifeTracker: 'Life Tracker',
    lifeTrackerHint: '1v1 and Commander',
    cards: 'Cards',
    cardsHint: 'Lookup and trades',
  },

  pages: {
    events: 'Events',
    lifeTracker: 'Life Tracker',
    cards: 'Cards',
    profile: 'Profile',
    settings: 'Settings',
  },

  comingSoon: 'Coming soon. This screen is built in a later phase.',

  settings: {
    databaseLabel: 'Online database',
    databaseConnected: 'Set up',
    databaseMissing: 'Not set up yet (missing Supabase key)',
    versionLabel: 'Version',
  },

  account: {
    loading: 'Loading…',
    notAvailable: 'Signing in needs the online database, which isn’t set up yet.',
    signInTitle: 'Sign in',
    signInIntro: 'Sign in to keep your records and link your player name. You don’t need an account for the life tracker.',
    google: 'Continue with Google',
    or: 'or',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    sendLink: 'Email me a sign-in link',
    sending: 'Sending…',
    invalidEmail: 'That doesn’t look like an email address.',
    sendFailed: 'The sign-in link couldn’t be sent. Check your connection and try again in a minute.',
    googleFailed: 'Google sign-in couldn’t start. Check your connection and try again.',
    checkEmailTitle: 'Check your email',
    checkEmail: (email: string) => `We sent a sign-in link to ${email}. Open it on this phone to finish signing in.`,
    useDifferentEmail: 'Use a different email',
    linkFailed: 'That sign-in link didn’t work. It may have expired or already been used. Please try again.',
    signedInAs: (email: string) => `Signed in as ${email}`,
    signedInNoEmail: 'You’re signed in.',
    recordsLater: 'Your records and stats will show up here in a later update.',
    signOut: 'Sign out',
  },

  notFound: {
    title: 'Page not found',
    goHome: 'Go to the home screen',
  },
} as const
