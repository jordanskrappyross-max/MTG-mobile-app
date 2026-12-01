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

  notFound: {
    title: 'Page not found',
    goHome: 'Go to the home screen',
  },
} as const
