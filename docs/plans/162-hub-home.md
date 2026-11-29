# Plan 162: Player Hub Home

Implements `docs/specs/162-hub-home.md` (approved 2026-11-29, defaults accepted). All work is in `ui/src` (no backend, no migration, no OpenAPI). Stays on branch `feat/161-communication`, because Home builds on 161's Polls and Notifications menu restructure and the owner wants one place to review; it ships in the same PR as 161. Tests only after the owner's hand-check (standing rule: no vitest, `tsc` or lint until told).

## Context

The Hub opens on a phone menu (phone) or straight into Polls (wide). Spec 162 makes a Home dashboard the default page: attention cards first (Polls, Notifications, Invitations), then Next Match, Selected, Latest Result; the menu stays; phone gets a Home and a Menu button. The nav, Back and redirect logic is concentrated in `pages/view/myPlayers/hubNav.ts` and `pages/view/MyPlayerPage.tsx`; the card data comes from hooks the ticker already uses, so the cache is shared and nothing new is fetched.

## Findings that shape the plan (flagged, not reinterpreted)

1. **`from` collision.** Match pages already use `?from=league:<id>|matches` (`parseFrom` in `matchFormat.ts`), and result pages use `origin`/`scope`. Home links use `?from=home` (spec). Resolution: `hubBack` gets a Home rule **first** (before the match and result rules, every layout): `from === 'home'` returns `{ label: 'Back to Home', target: hubPath(key,'home') }`; `parseFrom('home')` must return undefined without error.
2. **Left top-bar slot on Home with several players.** The spec says the left slot is Back where a page has one, otherwise Home. On the Home page of an account with several players, "Back to players" is that Back (it used to hang off the menu root), so the Home button shows on Home only when there is no Back (a single player). On the new `/menu` screen the left slot is the Home button (the players list stays reachable from Home's Back).
3. **Icon clash.** `AccountShell` already shows a house icon "Club Home" at the right for managers (`backTo && small`). The Hub's Home button (left) uses a filled house icon plus the label "Home" so the two read differently; check visually at hand-check.
4. **Stale tests.** `hubNav.test.ts` still expects `availability` and `media` and three pill counts (already red after 161), and `hubBack.test.ts` expects wide Back targets that no longer match the code (`/results`). They are updated in the test pass, together with the ones this spec changes.
5. **Wide "Back to menu" target.** `hubBack` returns `hubPath(key,'results')` as the wide landing; it becomes `home`. The `resolveRoute` fallback (`polls`) becomes `home`.

## Reuse (extract once, never copy)

- Ticker sources: `pollsSource.ts` (`answered`, nearest-close sort, the poll link built by hand), `upcomingSource.ts` (`startOf`), `resultsSource.ts` (`dayOf`, newest row), `sourceUtils.ts` (`spanText`, `dayOf`, `weekday`), `matchFormat.ts` (`matchPath`, `countdownLabel`, `answerLabel`, `selectionLabel`), `resultsFormat.ts` (`resultPath`), `leagueFormat.ts` (`localDate`, `timeLabel`), `notificationPath.ts` (`listPath`).
- Hooks: `useMyPlayerPolls`, `useMyPlayerMatches`, `useMyPlayerResults(key, {}, ...)` (the ticker's `{}` scope, so the cache is shared; use `data.pages[0].rows`), `useMyMessagesSummary`, `useMyMessages(key, {scope:'recent',page:0,size:5})`, `useMyInvitations`, `useMyLinkRequests`, `useMyPlayer` (name, club, group).
- UI: `HubPageHeader`, `HubPlayerCard` (the phone greeting row), `hubStyle.ts` (`HUB`, `hubOutlineButton`), `resultCardStyle.ts` (`cardSx`, `kickerSx`, `bigSx`), `TICKER_TONES`, the `Skeleton` and `Alert` + Retry patterns from `HubResults.tsx` / `HubMatches.tsx`, the shared compact `Button`, `PhoneBackSlotContext` (`pages/view/phoneBackSlot.ts`).

## Steps (one slice, `frontend-builder`, three commits worth of work)

### Step 1: Shared helpers and the pure card logic
1. Extract from the ticker sources into shared helpers (ticker behaviour unchanged, existing ticker tests keep passing): `pollPath(playerKey, pollId)` and `openPollsByClose(polls, now)` (soonest first, no close time last; `answered` moves here) in a new `myPlayers/pollsFormat.ts`; `startOf(row)` and `nextUpcomingMatch(upcoming, now)` (mine, `UPCOMING`, future, earliest; no 7-day window) in a new `myPlayers/matchStart.ts`; `pollsSource` and `upcomingSource` import them.
2. `myPlayers/homeLastVisit.ts`: `readLastVisit(playerKey)` / `writeLastVisit(playerKey)` for `hub:home:lastVisit:<playerKey>` (ISO instant, try/catch like `hubPreferences.ts`, corrupt or unavailable means no anchor), and `countNewResults(rows, anchor)` by **match date** (`dayOf(matchDate)` after the anchor day; no anchor returns 0).
3. `myPlayers/homeCards/`: `homeTypes.ts` (a card view-model: `id`, `tone` attention|quiet, `kind`, `chip`, `headline`, `detail`, `to`, `action?`, plus per-source state), one pure builder per card (`pollsCard`, `notificationsCard`, `invitationsCard`, `nextMatchCard`, `selectedCard`, `latestResultCard`) with the spec's rules 4 to 9 and wording (first name, no "you", "Sam is not in the team this time"), and `buildHomeCards(input)` that orders attention first, hides cards with nothing to say, and returns the "All caught up" / empty flags (rule 10). Every `to` appends `?from=home` (hash kept for the poll link).

### Step 2: Home page and navigation
4. `myPlayers/HubHome.tsx` (+ `homeCards/HomeCard.tsx`, presentational): calls the hooks above (same keys as the ticker), holds the last-visit anchor for the whole visit (read on mount into state, written on unmount and `pagehide`), renders `HubPageHeader title="Home"`, on a phone the `HubPlayerCard` greeting row, the card grid (`repeat(auto-fit, minmax(250px, 1fr))`, gap 12, max three per row), attention cards with a 4 px gold edge, quiet cards flat, one skeleton line per pending card, a muted "Could not load" + Retry per failed card, the "All caught up" line and the empty state. No Menu button, no greeting on wide.
5. `hubNav.ts`: add `{ id: 'home', label: 'Home' }` as the first `HUB_NAV` item (leaf, no pill); add a route-only `menu` item (`inMenu: false`); `resolveRoute` fallback becomes `home` and `menu` resolves with `root: true` so the existing phone-menu code keeps working; `hubBack`: the Home rule first (finding 1), the phone non-root "Back to menu" target becomes `hubPath(key,'menu')`, the wide "Back to menu" target becomes `home`, the root phone case keeps `Back to players` when several players; header comment "at most seven" becomes "eight".
6. `MyPlayerPage.tsx`: the bare address redirects to `home` on **every** layout (replacing the wide-only redirect to `polls`); `/menu` on a wide screen redirects to `home`; `phoneMenuScreen` stays `phone && route.root` (now meaning `/menu`); new panel branch `section.id === 'home'` renders `HubHome`; `selectedId` is `home` on Home; pass `from` into `hubBack` (already read from the search params).
7. Phone top bar: a small `HubPhoneBarButtons` (rendered by `MyPlayerPage`) portals the **Home** button into the left slot when the page has no Back (finding 2) and a **Menu** button into a new right slot (`PhoneMenuSlotContext` next to `phoneBackSlot.ts`, rendered in `AccountShell` beside the existing right-hand buttons, phone only). Menu navigates to `hubPath(key,'menu')` and is absent on the menu screen itself; Home navigates to `hubPath(key,'home')` and shows `aria-current="page"` on Home. Accessible names "Home" and "Menu", compact 44 px touch targets (finding 3 for the icon).

### Step 3: Legacy-target sweep
8. Grep and fix every assumption about the old landing: the `Back to menu` copy and targets in `hubNav.ts`; `tickerRoute.ts` (`routeKey` for `home` and `menu`); links built with a bare `hubPath(key)` or `playerPath(key)` (`MyPlayersPage.tsx`, `PostLoginRedirect.tsx`, `ProfileChooserPage.tsx`, `utils/activeProfile`) which now land on Home through the bare-address redirect (confirm each, no change expected); the stories that build hub links (`HubTicker`, `HubFooter`).

## After the owner's hand-check (`test-writer`, then review)

- Update the stale and affected tests: `hubNav.test.ts` (eight items, `home` first and a leaf, no pill, `menu` route-only, the stale 161 expectations), `hubBack.test.ts` (Home rule, new targets), `MyPlayerPage.test.tsx` and `MyPlayerPage.back.test.tsx` (bare address shows Home, `/menu` on phone, one Back), `tickerRoute.test.ts`, `HubMenu.test.tsx`, `MyPlayersPage.test.tsx`, `test/tickerFixtures.ts` if needed, plus the 161 tests already listed in plan 161.
- New: Vitest for each card builder and `buildHomeCards` (rules 4 to 11, ordering, hiding, "All caught up", empty state), `homeLastVisit` (storage failure, corrupt value, by match date), `HubHome` with full, attention-only and empty fixtures and a failing source, the phone Home and Menu buttons, a Storybook story for an attention card and a quiet card, one Playwright path (land on Home, open the Polls card, Back returns Home; on a phone Menu then Home).
- Then `standards-reviewer`, a type check and lint (`nvm use 22.12.0`; `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`), one full UI run, rebase on `origin/master`, then the PR for 161 and 162 together.

## Verification (owner hand-check, real app)

- Open the Hub on a wide screen: it lands on Home, the menu column's first row is Home (selected, no pill), no greeting duplicate, no Menu button.
- On a phone width: the bare address shows Home; top bar shows Home (or Back to players with several players) and a Menu button; Menu opens the full menu; Home returns; a card opened from Home shows "Back to Home".
- With an open poll, an unread notification and a pending invitation: three gold-edged cards in that order; with none: "All caught up". Answer a poll or read the notification: the card disappears without a reload.
- Next Match shows countdown, venue and the availability answer; the Selected card only after the team is announced; Latest Result shows "N new" after leaving Home and coming back on a later day.
- Old links still work: `/availability` redirects (from 161), a ticker item lands on the right page, the account page's player card lands on Home.

## Risks

- Back and redirect changes touch many tests and links; the final full Hub test run and the Back rule order (Home first) are the safety net.
- The top-bar slots live in `AccountShell`, shared with non-Hub account pages: the new right slot renders only when a Hub page fills it.
- A shared cache means Home must use the ticker's exact query keys (`{}` results scope, same polls and matches options); a differing option would double-fetch.
