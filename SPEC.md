# MTG Tournament App — Spec & Build Plan

Nov 19, 2026 · @Jordan Ross

## Overview

Upkeep MTG ("Upkeep" for short; placeholder icon: an hourglass) is a phone-first app for running Magic tournaments and Commander games with friends. One organizer can run everything from a single phone, and the data lives online so every player can see their records from anywhere.

- **Organizer** creates events and pods, enters results, runs the timer, and sees standings.
- **Players** can optionally link an account to their name. Linked players get their pairings sent to their phone, can submit their own deck details, and can check their records.
- **Two event types:** Swiss events (best of 3, with an optional top cut) and Commander pods (best of 1, with a life tracker).
- **Ground rules:** Deck info stays hidden until the event ends, then everyone can see all of it. All stats can be filtered by format. Results are the only thing tracked: no prizes and no fees.

## App layout and home screens

The app opens to three large buttons: **Events**, **Life Tracker, and Cards**. Each one leads to its own home screen.

- Top-bar buttons on the launch screen: Profile (which also holds the leaderboards) and Settings.
- If an event or life-tracker game is in progress, a "Resume" banner sits above the three buttons.

**Events home**

1. **Limited / Constructed toggle** at the top.
2. **Format dropdown** under it. It shows only formats of the toggled type, ordered by how often and how recently each one has been used. "+ Add format" at the bottom saves a new format (such as a cube name) to that type.
3. **Player count** with ◀ ▶ arrows, or type a number. It defaults to the last event's count.
4. **Players button** next to the count. It opens a picker screen:
   - "+ New player" to type a name.
   - Frequent players below, ordered by how often and how recently they've played. Tap to select.
   - "Save" returns to Events home.
5. **Roster list** on Events home shows the chosen names. Any open seats show as "New player 5," "New player 6," and so on. If more names are picked than the count, the count goes up automatically.
6. **Tap a name** in the roster to show that player's QR code for account linking.
7. **Event options** (see below), then a **Start event** button at the bottom.

**Event options** (main ones shown, the rest under "More options")

| Option | Default | Notes |
| --- | --- | --- |
| Rounds | 3 | ◀ ▶ to add rounds; capped at players − 1 |
| Top cut | Off | Off, top 4, or top 8 |
| Round timer preset | 50 min | 45, 50, 55, or custom |
| Table numbers | Off |  |
| Draft seating | Off | Limited only. Shows a random seat order before the draft. |
| Round 1 pairing | Random | Limited with draft seating on: option to pair players across the draft table |
| Event name | Format + date | e.g. "Cube Night · Nov 20"; editable |
| Match length (More options) | Best of 3 | Best of 1 available |
| Player self-reporting (More options) | On | Linked players can report their own results; the organizer confirms |
| Late entries (More options) | Allowed |  |

Also under More options: **Open decklists** (default off). When it's on, everyone can see all submitted deck photos, names, and lists during the event.

If no format or name is set, the event is labeled by date alone, like "Untitled · Nov 24."

**Life Tracker home**

- Two buttons: **1v1** and **Commander**.
- **1v1:** 20 life per player, with a change log listing every life change. Quick taps in a row merge into one entry, like "−5." It also opens from a player's pairing screen during an event, with both names filled in, and has a button back to the pairing screen to report the result.
- **Commander:** 4 players by default, 40 life.
  - The first time it's opened, it asks "Enter players" or "Proceed to game," with a "Save preference" box checked by default. The choice can be changed later in Settings.
  - A menu button in the center of the board opens: add player, remove player (up to 8 players), names, commanders, brackets, starting life, and reset.
  - Each player's commander art becomes the background of their life panel. Scryfall's rules require the artist name and copyright on the same screen when using art crops, so each panel shows a small credit line.
  - Commander names are public information and are never hidden.
  - The design takes inspiration from Lotus but copies nothing.
- Each Commander game is saved as its own game; there's no night-long event structure. Tournament structures for cEDH can come later.

**Cards home** is a later phase (see Cards and trade).

## Players and accounts

When you start a new event or Commander game, you see a list of your usual players to tap, with no autocomplete.

**Player picker**

- The list is ranked by how often each person has been picked, with a slight bonus for recent picks. Proposed score: total events plus 0.5 × events in the last 90 days. The weighting can be tuned later.
- Tapping a name moves it into "Playing tonight." Tapping it again removes it.
- Below the list is a textbox for adding a new player. It warns you if the name exactly matches an existing player, ignoring capitalization.
- **Open seats: if fewer names are picked than the player count, the rest show as "New player 5"** and so on. This works for both Swiss events and Commander.

**Player profiles**

- A profile is just a name until someone links an account to it.
- Deck photos, names, colors, and decklist links are stored with the event and the match they were played in. That way they show up both in event history and in a player's record against each opponent.

**Account linking**

- On a player's profile, the organizer taps "Invite to link" to get a QR code or a 6-character code.
- The friend opens the app on their own phone, signs in with Google, Apple, or an email link, and enters the code. The account is then tied to that player name for good, including all past history.
- Once linked, a player can see their records anywhere, submit their own deck details, and get notified when pairings go up.

**Notifications**

- When a round is paired, each linked player gets a message like: "Round 2 · vs Minsu," with the table number added when table numbers are on.
- Commander pods get a similar message: "Pod 2 · with Minsu, Jae, Dana."
- The same message also appears inside the app, in case notifications are off.

**Who can organize, and what gets saved**

- Anyone can organize an event, with no account needed. (Technically: Supabase anonymous sign-in, which can later be upgraded to a full account without losing data.)
- If anyone in the event has a linked account (a player or the organizer), the event is saved permanently.
- If nobody does, the results are kept for 1 week. At the end of the event the app says: "Results will be saved for 1 week without a linked account."
- Placeholder seats ("New player 5") can be claimed by linking an account within 1 week. After that, the event is locked with those seats left unnamed.

## Swiss events (constructed and limited)

Swiss events follow standard MTG tournament rules: best of 3, 3 points for a win and 1 for a draw, and the official tiebreakers.

**Setup**

Setup happens on the Events home screen; see App layout and home screens for the flow and the full options table.

**Pairings**

- Round 1 is random.
- Later rounds pair players with equal points, from the top of the standings down. Rematches are never allowed: every opponent at an event must be new. Pairing someone up or down a point group is allowed, but the engine picks the arrangement with the fewest of those.
- With an odd number of players, the bye goes to the lowest-ranked player who hasn't had one yet. A bye counts as a 2-0 match win.
- If no pairing without rematches exists (only possible with a very small group playing many rounds), the app stops and tells the organizer instead of pairing a rematch. Adding rounds beyond players minus one is blocked.
- Top cut is single elimination seeded by standings (1 vs 8, 2 vs 7, and so on). Top-cut matches can't end in a draw.

**Results**

- Results are entered by tapping a game score: 2-0, 2-1, 1-2, 0-2, 1-1, or 0-0 (a draw). Intentional draws are allowed.
- Players see their pairing on their phone with two buttons: Life tracker (opens the 1v1 tracker) and Report result. The life tracker has a button back to the pairing screen to report. The organizer must confirm every reported result and can change any result. A "Confirm all" button confirms every reported result in the round at once.

**Standings (shown after every round)**

1. Match points
2. Opponents' match-win %, with each opponent floored at 33%
3. Game-win %, floored at 33%
4. Opponents' game-win %, floored at 33%

Byes count for the player who got them but are left out of their opponents' percentages. Dropped players stay in the tiebreaker math for anyone who played them.

**Drops and late entries**

- **Drop:** the organizer removes a player before the next round is paired. Their record stays, and they are left out of future pairings.
- **Late entry:** the player gets an automatic 0-2 loss for each round already completed, then is paired normally from the next round. By default, late-entry losses and byes count only within their own event. A settings checkbox, "Include late-entry losses and byes in lifetime records," adds them to profiles, opponent records, and the leaderboard.

**Edit and undo**

- A result can be edited freely until any result from the next round has been entered.
- After that, the organizer can still edit, but sees a warning: standings recalculate, and pairings that already exist are kept as they are.
- "Undo pairings" is available until the first result of that round has been entered.

## Timer

The round timer has three preset buttons (45, 50, and 55 minutes) plus custom entry. It beeps when time runs out.

- Controls: start, pause, reset, and +1 or −1 minute adjustments.
- At 0:00 it plays a repeating beep until someone taps to dismiss it, then shows "TIME — 5 extra turns."
- It vibrates on Android. iPhone browsers don't allow web apps to vibrate, so iPhones get sound only.
- It keeps the screen awake while the timer runs.
- The timer is saved online, so it survives the app being closed or the phone locking. Linked players see the same clock on their own phones.
- Optional warning beep at 10 minutes left (on or off in settings).
- Implementation note: iPhones only let a web page play sound after the user taps something. Tapping Start counts, so the sound gets enabled at that moment.

## Deck info

Deck details can be added at any time, but no one sees anyone else's until the event ends. Then everything is revealed at once.

**Fields (all optional):** deck name, colors (W/U/B/R/G tap toggles, plus colorless), one or more photos, and a decklist link (Moxfield, Archidekt, or any URL).

**Who can add**

- A linked player can add their own deck at any point during the event.
- Only a player can add their own deck info. The organizer can add theirs too, if they're also playing. After the event ends, the organizer can upload deck photos and info for anyone.

**Hidden until the end**

- During the event, a person sees only what they submitted themselves. Everyone else just sees "Deck submitted ✓." This applies to the organizer too, unless Open decklists was turned on at setup.
- The hiding is enforced by the database's access rules, not just hidden on screen. That way nobody can peek by poking at the app.

**When the event ends**

- A prompt asks for the winner's deck photo. It's required, but "Remind me later" is allowed, and the event stays marked "Missing winner photo" until it's added.
- Then a second prompt asks everyone else for theirs (optional).
- A "Deck reveal" screen shows every deck, sorted by final standings.
- From then on, deck info is visible to everyone, always. It shows on the event page, on player profiles, and under each match in a player's opponent records.
- Photos are shrunk on the phone before upload (about 1600 px, roughly 300 KB each) so storage stays cheap and uploads are fast.

## Commander pods

Commander is a secondary mode built in later phases: one game, 4 players by default (up to 8), a shared life tracker, and the winner gets recorded.

**Setup**

- Starting a game works as described under Life Tracker home.
- One setup is one table. Random first player and seat order are available. Splitting a large group into several pods is a later option.
- Per player: commander name (a second one for partner commanders), bracket (1–5, the official Commander Brackets), and an optional decklist link. No photos and no deck names. Commander names are always public.

**Life tracker (one phone in the middle of the table)**

- The screen is split into one rotated panel per seat, so each player reads their own life the right way up.
- Starts at 40 life, with tap and hold to adjust.
- Tracks commander damage from each opponent (21 from one commander knocks you out), poison counters (10 knocks you out), and commander tax.
- When a player is knocked out, the app records the order they went out in. The last player standing is the winner.
- Undo for the last life change, in case someone taps by mistake.

**Recording**

- Each game records the winner and the order players were knocked out.
- Records show games played, wins, and win %, filterable by commander and bracket.
- Against specific opponents, it shows games played together and who won those games.

## Profiles, records, and leaderboard

Each player's profile shows their overall record with a format filter at the top, plus their record against every opponent they've played.

**Profile page**

- Format filter: All, any single format (including each cube by name), or Commander.
- Summary: match record (wins, losses, draws), game record, match-win %, event wins, top-cut appearances, and events played.
- Event history: date, format, final place, and the deck played (shown as a thumbnail).

**Record vs. opponents**

- A list of everyone this player has faced, with the record against each, like "Minsu 5-2-1." It's sorted by most-played opponent first.
- Tap an opponent to expand it and see each match: date, event, score, your deck (name, colors, photo, link), and their deck.
- The format filter applies here too.

**Leaderboard (available from launch)**

- Sort by event wins (default), match-win %, or matches played.
- Filter by format and by date range: all time, this year, or the last 90 days.
- A player needs at least 6 matches to show up in the percentage rankings, so one lucky 3-0 doesn't top the board.
- Commander has its own leaderboard tab: wins and win %.

## Cards and trade (later phase)

The Cards area handles card lookup and trades. It's built after the Events and Commander core, and everything in it must stay free, because Scryfall's terms forbid paywalling its data.

**Lookup**

- Search by name or with Scryfall's search syntax.
- Card page: image, every printing, oracle text, legality by format, Scryfall's rulings, and prices.

**Price sources** (the user picks a default in settings)

| Source | Currency | Comes from | Notes |
| --- | --- | --- | --- |
| TCGplayer | USD | Scryfall | Updated daily |
| Cardmarket | EUR | Scryfall | Updated daily |
| Cardhoarder | MTGO tix | Scryfall | Digital prices |
| Card Kingdom | USD | MTGJSON (daily files) | Retail and buylist prices |
| Cardsphere | USD | MTGJSON (daily files) | Bonus source, also free |
| Hareruya | JPY | No official API | Only by scraping their site; leave out unless Hareruya gives permission |

**Trade tool**

- Two sides, "Mine" and "Theirs." Add cards by search, then pick printing, foil or non-foil, and condition.
- Running totals for each side, plus the difference, in the chosen price source.
- Condition pricing: real prices for each condition, never estimated as a percentage of near-mint. See Condition prices below.
- Option to switch price source mid-trade and see the totals update.
- Saved trades history (optional).

**Condition prices**

Every card page and trade line shows a price for each condition (NM, LP, MP, HP, DMG), taken from real listings or sales. The free sources above (Scryfall, MTGJSON) only cover near-mint, so condition prices come from these:

| Source | What it gives | Access | Cost |
| --- | --- | --- | --- |
| CardTrader API | Live marketplace listings with condition, price, and Scryfall ID | Official API; free token with a CardTrader account; marketplace calls limited to 1 per second | Free |
| JustTCG / TCGFast | TCGplayer prices broken out by condition (NM through DMG) | Third-party APIs with API keys | Free tiers (TCGFast: 200 requests/day), paid plans above that |
| TCGplayer API | Prices by condition (SKU level) | Closed to new developers | n/a |
| Card Kingdom, Hareruya | Prices by condition on their websites | No official API; scraping only, which likely breaks their terms | Not used |

**How the app uses them**

- A small server function (Supabase Edge Function) fetches condition prices when a card is looked up, then caches them for 24 hours. The friend group's usage should fit inside free tiers.
- Condition names are normalized: CardTrader's "Slightly Played" counts as LP, and so on.
- For each condition, show the lowest current listing (CardTrader) and the TCGplayer market price (JustTCG/TCGFast) side by side, labeled by source.
- If a condition has no data, show "No LP data" instead of guessing.
- In a trade, either side can type a manual price for any card, marked as "manual."
- Check the third-party APIs' terms before building, since they resell TCGplayer data and could change or disappear.

**Condition price source setting**

- Settings has a condition-price source picker: **CardTrader** (default) or **TCGplayer** (through JustTCG or TCGFast). Card pages and trades show the chosen source; the other can be shown with a tap.
- **Card Kingdom (experimental):** an optional third choice using a scraper. It's built as a separate, swappable piece, so if it breaks, only that source shows "Card Kingdom unavailable" and the rest of the app is unaffected. Off by default.
- Before building the scraper, email Card Kingdom to ask about an official data feed or their affiliate program. Scraping likely breaks their terms, and they may block it.

## Side features and later additions

| Feature | When | Notes |
| --- | --- | --- |
| Big-screen mode | After the core is done | Pairings, standings, and the timer laid out for a TV or tablet. Open a link on the TV's browser. |
| Backup and export | After the core is done | Download all data as CSV/JSON. The online database is the main copy. |
| Seasons | Later | Leaderboard periods with a champion for each season. |
| Korean localization | Later | Keep all on-screen text in one strings file from day one so translating is easy. |

## Tech stack and data model

The recommendation is a web app that installs to the home screen (a PWA) on top of Supabase. That gives you one codebase for iPhone and Android, no app-store fees or review, and online data, sign-in, photo storage, and live updates out of the box.

&#91;embedded content: architecture · 3 kinds of client, 1 app, 1 backend\]

The organizer's phone, players' phones, and a TV all open the same app. Supabase holds the data and pushes live updates and pairing alerts back out.

- **Frontend:** React + TypeScript + Vite, styled with Tailwind, built as a PWA (installable, works offline for the timer and life tracker).
- **Backend:** Supabase. It includes a Postgres database, sign-in, file storage, and live updates (Realtime), plus database access rules (row-level security) that keep deck info hidden until the event ends.
- **Push notifications:** standard web push. On iPhone this only works once the app has been added to the home screen (iOS 16.4 or later). The in-app message is the fallback.
- **Hosting:** Vercel or Netlify. The free tiers of both, plus Supabase's free tier, should comfortably cover a friend group. Check their current limits when you sign up.
- **Alternative:** if web push on iPhone proves too unreliable, wrap the same app as a native app with Capacitor later. You don't need to rewrite anything.

**Main data tables**

| Table | What it holds |
| --- | --- |
| groups | Your playgroup. Allows more groups or organizers later. |
| players | Display name, linked account (optional), date created |
| formats | Name, type (constructed / limited / cube / commander), custom flag |
| events | Format, type (Swiss / Commander), best-of, planned rounds, top-cut size, status, dates |
| event\_players | Who played, joined-at round (for late entry), dropped-after round, final place |
| rounds | Event, round number, phase (Swiss / top cut), timer end time, status |
| matches | Round, table number, both players, games won by each, draws, bye flag, reported/confirmed |
| decks | Event, player, name, colors, photo paths, list URL, commander name(s), bracket, submitted by |
| pods / pod\_seats | Commander pod, seat order, knockout order, winner |
| link\_codes / push\_subscriptions | Account-linking codes and notification devices |

Standings and records are always recalculated from the match results, never stored separately. That way an edited result fixes every stat automatically.

## Open questions

No open questions right now. New ones get added here as they come up.

Recently settled: the Commander player cap is 8, and the public name is "Upkeep MTG," which also keeps it clear of UpKeep, the maintenance-software company.

## Claude Code build plan

The build runs in 12 phases. Each phase is one Claude Code session that ends in something working and a git commit. The core (phases 0–8) is a usable Swiss event app. Commander and the extras come after.

**How to run each phase**

- Start each session in plan mode (Shift+Tab). Paste the phase prompt, review the plan Claude Code gives back, then let it build.
- Keep this spec in the repo as `SPEC.md`, exported from this doc as Markdown. Every prompt points at it.
- At the end of each phase, test it on your phone, then commit. Don't start the next phase until this one works.

**Phases**

0. **Setup (you, about 30 minutes).** Install Node.js (LTS), Git, and Claude Code. Create free Supabase and Vercel accounts and an empty GitHub repo. Put `SPEC.md` in the repo.
   - Prompt: "Read SPEC.md. Create a CLAUDE.md with project conventions: React + TypeScript + Vite + Tailwind PWA, Supabase backend, all UI strings in one strings file, mobile-first, Vitest for tests. Don't write app code yet."
1. **Skeleton and deploy.** "Scaffold the app per CLAUDE.md with routing, a launch screen with three big buttons (Events, Life Tracker, Cards) and Profile and Settings buttons, a Supabase client, and an installable PWA manifest. Deploy it to Vercel and confirm it installs on a phone home screen."
2. **Database and sign-in.** "Write Supabase migrations for the data model in SPEC.md, including row-level security. Deck rows must be readable only by their submitter until the event's status is finished. Seed default formats. Add sign-in with Google, Apple, and email magic link."
3. **Pairing and standings engine (the most important phase).** "Build a pure TypeScript module with no UI for Swiss pairings, byes, top cut, drops, late entries (0-2 auto-losses), and standings with MP, OMW%, GW%, and OGW% (33% floors, byes excluded from opponent stats). Write thorough Vitest tests first, including odd player counts, a strict no-rematch rule with the fewest pair-ups and pair-downs, and drop scenarios."
4. **Players and event setup.** "Build the player picker ranked by frequency plus recency, the add-new textbox with duplicate warning, open-seat placeholders, the Limited/Constructed toggle, the format dropdown with + Add format, a 3-round Swiss default with add-rounds, an optional top 4 or top 8 cut, and the table-number and draft-seating toggles."
5. **Running rounds.** "Build the round screen: pairings (with table numbers if they're turned on), tap-to-enter scores, standings after each round, drop and late entry, edit and undo rules, and top cut. Use the engine from phase 3 for all of it."
6. **Timer.** "Build the round timer per SPEC.md: 45/50/55 presets plus custom, a server-stored end time synced through Realtime, a repeating beep and Android vibration, a 5-extra-turns banner, and a screen wake lock."
7. **Deck info.** "Build deck submission (name, colors, photos compressed on the phone, list link), the 'Submitted ✓' status for others, the end-of-event winner photo prompt, and the Deck reveal screen."
8. **Profiles and leaderboard.** "Build player profiles with a format filter, summary stats, event history, and expandable records against each opponent with deck info. Add the leaderboard with sorting, filters, and a 6-match minimum for % rankings."
   - Then do a test night: run a fake 7-player event with friends' names before the real one.
9. **Account linking and push.** "Build the invite code/QR linking flow and web push subscription. Add a Supabase Edge Function that notifies linked players when a round is paired, with an in-app message fallback."
10. **Commander.** "Build the Life Tracker per SPEC.md: the 1v1 tracker with a change log (also opened from event pairings), and Commander games with the first-open prompt, add/remove players, commander names and brackets, the rotated multi-seat life tracker with commander damage, poison, and tax, plus knockout order and Commander records."
11. **Extras.** "Build big-screen mode (pairings, standings, timer for a TV) and CSV/JSON export."

If something breaks, give Claude Code the exact error message or describe what happened on your phone. Ask it to write a failing test first, then fix it.
