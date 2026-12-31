// Every piece of on-screen text lives here, so the app can be translated later
// (Korean localization is planned). Never hard-code UI text in components.
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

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

  events: {
    loading: 'Loading…',
    notAvailable: 'Events need the online database, which isn’t set up yet.',
    signInNeeded: 'Sign in first, so your events and players are saved.',
    signIn: 'Go to sign in',
    loadFailed: 'Your players and formats couldn’t be loaded. Check your connection and try again.',
    tryAgain: 'Try again',

    /** Used when the organizer doesn't type a name, like "Cube Night · Nov 20". */
    autoName: (format: string | null, date: Date) => `${format ?? 'Untitled'} · ${shortDate.format(date)}`,
    openSeat: (seat: number) => `New player ${seat}`,

    inProgress: 'In progress',
    kindLabel: 'Type of event',
    limited: 'Limited',
    constructed: 'Constructed',
    format: 'Format',
    noFormat: 'No format chosen',
    addFormat: '+ Add format',
    newFormatName: 'New format name',
    newFormatPlaceholder: 'Friday Cube',
    saveFormat: 'Save format',
    cancel: 'Cancel',

    playerCount: 'Number of players',
    choosePlayers: 'Choose players',
    roster: 'Players',

    options: 'Event options',
    eventName: 'Event name',
    rounds: 'Rounds',
    roundsLimit: (max: number) => `The most rounds for this many players is ${max}.`,
    topCut: 'Top cut',
    topCutOff: 'Off',
    topCutSize: (size: number) => `Top ${size}`,
    topCutHint: 'A top cut needs at least that many players.',
    timer: 'Round timer',
    timerMinutes: (minutes: number) => `${minutes} min`,
    timerCustom: 'Custom',
    timerCustomLabel: 'Minutes per round',
    tableNumbers: 'Table numbers',
    draftSeating: 'Draft seating',
    draftSeatingHint: 'Shows a random seat order before the draft.',
    roundOne: 'Round 1 pairing',
    roundOneRandom: 'Random',
    roundOneAcross: 'Across the table',
    moreOptions: 'More options',
    matchLength: 'Match length',
    bestOf: (games: number) => `Best of ${games}`,
    selfReporting: 'Players report results',
    selfReportingHint: 'Players with a linked account can send in their own results. You confirm them.',
    lateEntries: 'Allow late entries',
    openDecklists: 'Open decklists',
    openDecklistsHint: 'Everyone can see submitted decks during the event. This can’t be changed after you start.',

    start: 'Start event',
    starting: 'Starting…',
    startFailed: 'The event couldn’t be started. Check your connection and try again. Nothing you chose is lost.',

    less: (label: string) => `${label}: one less`,
    more: (label: string) => `${label}: one more`,
  },

  picker: {
    title: 'Choose players',
    playingTonight: (count: number) => `Playing tonight (${count})`,
    nobodyYet: 'Nobody yet. Tap a name below, or add a new player.',
    newPlayer: 'New player',
    newPlayerPlaceholder: 'Type a name',
    add: 'Add',
    usualPlayers: 'Your players',
    noPlayersYet: 'People you add will be listed here next time.',
    everyonePicked: 'Everyone on your list is playing.',
    remove: (name: string) => `Remove ${name}`,
    pick: (name: string) => `Add ${name}`,
    alreadyPlaying: (name: string) => `${name} is already playing tonight.`,
    alreadyExists: (name: string) => `You already have a player named ${name}. Is this the same person?`,
    samePerson: (name: string) => `Yes, add ${name}`,
    differentPerson: 'No, add a new player',
    save: 'Save',
  },

  event: {
    title: 'Event',
    loadFailed: 'This event couldn’t be loaded. Check your connection and try again.',
    notFound: 'This event doesn’t exist any more.',
    playersHeading: (count: number) => `Players (${count})`,
    seatsHeading: 'Draft seats',
    seatsHint: 'Sit in this order around the table. The last seat is next to seat 1.',
    pairingsLater: 'The event is saved. Pairings, results and standings are added in the next update.',
    summaryRounds: (rounds: number) => (rounds === 1 ? '1 round' : `${rounds} rounds`),
    summaryTopCut: (size: number) => (size === 0 ? 'No top cut' : `Top ${size} cut`),
    delete: 'Delete event',
    deleteQuestion: 'Delete this event for good? Your players stay on your list.',
    deleteConfirm: 'Yes, delete it',
    deleteCancel: 'Keep it',
    deleteFailed: 'The event couldn’t be deleted. Check your connection and try again.',
  },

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
