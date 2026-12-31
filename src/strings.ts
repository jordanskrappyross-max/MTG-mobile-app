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

  privacy: {
    title: 'Privacy policy',
    updated: 'Last updated: December 31, 2026',
    intro: 'Upkeep MTG is a free app for running Magic events and Commander games with friends. This page explains what it stores about you and why.',
    sections: [
      {
        heading: 'What we store when you sign in',
        body: [
          'If you sign in with Google, we receive your name, email address and profile picture from Google. If you sign in with an email link, we receive only your email address.',
          'We use this to sign you in and to link you to your player name. We don’t get access to your Gmail, contacts, files or Google password.',
        ],
      },
      {
        heading: 'What we store when you play',
        body: [
          'The app stores what you and event organizers enter, such as player names, events, match results, Commander games and decks. Other people who are signed in can see player names and results.',
        ],
      },
      {
        heading: 'Who handles your information',
        body: [
          'Accounts and event data are stored with Supabase, our database provider. The app is delivered by Vercel, our hosting provider, which handles technical details such as your IP address.',
          'We don’t sell your information, show ads or use your information for advertising.',
        ],
      },
      {
        heading: 'What stays on your device',
        body: ['The app keeps you signed in, and works offline, by saving a small amount of data on your device. Signing out removes the sign-in data.'],
      },
      {
        heading: 'Deleting your information',
        body: [
          'We keep your account until you ask us to delete it. To ask for that, or to ask a question about this policy, write to the contact email shown when you tap the app’s name on the Google sign-in screen.',
          'After your account is deleted, match results may stay in the event history so that other players’ records remain correct.',
        ],
      },
    ],
  },
} as const
