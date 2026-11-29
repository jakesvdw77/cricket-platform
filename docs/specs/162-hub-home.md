# 162: Player Hub Home (a dashboard as the default page)

**Depends on:** `119-login-account-journey.md` (held players, `MyPlayerAccess`, invitations and link requests), `121-player-hub-menu-and-fields.md` (`HUB_NAV`, the menu, the phone top bar and the footer Back), `135-player-hub-match-view.md` (`useMyPlayerMatches`, `MyMatchSummaryDto`, selection and availability fields), `145-player-hub-results.md` (the Hub results read, Show In Player Hub), `146-player-hub-scoreboard-ticker.md` (the footer ticker and its source functions, which this spec reuses and does not duplicate), `161-communication.md` (the Notifications group and the Polls group in `HUB_NAV`, the notification summary), `docs/standards/frontend.md`, `docs/standards/design-system.md`. Mockups: <https://claude.ai/artifact/Sdr45pD3UTjSp7snrABRkY> (source `hub-home-mockups.html`, kept in the session scratchpad; copy it to `docs/mockups/` when the spec is approved).
**Status:** draft. Owner decisions of 2026-11-29 are recorded inline as **Decided**; items marked **Proposed** need the owner's confirmation (listed again at the end).

## Problem & Goals

The Player Hub opens on a menu (phone) or straight into Polls (wide screen). A parent has to open pages one at a time to learn whether anything needs them: a poll to answer, a new notification, a result, who is in the team on Saturday. The scoreboard ticker hints at some of it, but it is ambient, and it cannot be tapped into a to-do list. This spec adds a **Home** dashboard as the Hub's default page: what needs attention first, then what is coming and what just happened, each card opening the page it summarises.

**Goals**
- **A. Home is the default Hub page** on every screen size, for the held player shown in the header (the existing profile switcher changes it).
- **B. Cards, attention first (v1):** Polls to answer, Notifications (unread), Invitations or link requests waiting; then Next match, Selected for the next match, Latest result.
- **C. The menu stays.** Wide screens keep the persistent side menu with Home as its first entry. On a phone, Home replaces the main menu as the landing page and the top bar gets a Home button and a Menu button.
- **D. A card with nothing to say is hidden**, and a quiet "All caught up" line shows when no attention card exists.
- **E. No backend change.** Home is composed in the browser from reads the Hub already makes, reusing the ticker's source functions, as spec 146 did.

## Non-goals

- **A photos card** (owner, 2026-11-29: leave photos out for now). The gallery stays under Club.
- **A "profile to complete" card and a "recent form" card.** Later; the card list is built so each is one entry.
- **Showing the batting position and report time on the Selected card.** `MyMatchSummaryDto.selection` only says `SELECTED`, `SELECTED_TWELFTH`, `NOT_SELECTED` or `NOT_ANNOUNCED`; the rest is not in any Hub read today. A later spec can add it with the data.
- **An aggregate backend endpoint.** The first version makes several existing reads in parallel. If the page feels slow on a real phone, a single `GET /me/players/{key}/home` is the follow-up.
- **Per-club or per-account configuration of cards**, a card order the user can change, and hiding individual cards.
- **Push notifications, sounds, badges on the browser tab or the app icon.**
- **A multi-player home** ("all my children on one page"). Home belongs to one player; the switcher changes it. `/account` (My Players) stays the place that lists every held player.
- **Changing the ticker, the header band, or any existing Hub page body.** Only navigation targets that point at the old landing change.

## User Stories

- As a **parent**, I open the Hub and see Home first, so that I learn at a glance whether anything needs me.
- As a **parent**, I see the polls I have to answer, with the one closing soonest and an Answer Now button, so that I do not miss a deadline.
- As a **parent**, I see how many notifications are unread and the newest one's subject, so that I know the club has written to me.
- As a **parent**, I see the next match with a countdown, the venue and my player's availability answer, so that I know what is coming and whether I have answered.
- As a **parent**, I see whether my player is in the team for the next match once it is announced, so that I know without opening the match page.
- As a **parent**, I see the latest result and how many new results there are since I last looked on this device, so that I can catch up.
- As a **parent with an invitation or link request waiting**, I see it on Home with the other attention items, so that I act on it.
- As a **parent on a phone**, I use a Menu button to reach the full menu, and a Home button to get back, so that I am never lost.
- As a **parent with nothing pending**, I see "All caught up", so that an empty page does not look broken.
- As a **parent of two players**, I switch player in the header and Home shows that player's cards.

## Rules

1. **Default page.** The bare player address (`/account/players/:key`) goes to Home on every layout. Today it redirects a wide screen to Polls and shows the main menu on a phone; both change (see Legacy targets). Home is `/account/players/:key/home`.
2. **Home in the menu.** `HUB_NAV` gets a first item `{ id: 'home', label: 'Home' }`, a leaf with no pill (its cards carry the attention). **Decided (owner, 2026-11-29):** Home is the first entry. This makes **eight** top-level items (Home, Polls, Schedule, Results, Stats, Notifications, Club, Profile; Account stays route-only), so the pinned limit of seven in `hubNav.test.ts` and the header comment in `hubNav.ts` (spec 121) are raised to eight **in the same change**. **Proposed:** the alternative is to make Home route-only like Account and reach it only through the phone's Home button and a wide screen's brand or player header; the owner asked for it as the first entry, so that is what is specified.
3. **Cards and order (fixed).** Attention cards first, in this order, each with a gold left edge: **Polls**, **Notifications**, **Invitations**. Then **Next Match**, **Selected**, **Latest Result**. Each card is a single link to its page (the whole card), plus at most one button inside it (Answer Now, Answer). The card kinds are an array of small builder functions, so a later kind (photos, profile, form) is one function and one registry entry.
4. **Polls card.** Shown when the player has at least one open availability poll (`useMyPlayerPolls(key)`, polls the player can still answer). Chip "N to answer"; the title is the poll that closes soonest (`scheduledCloseAt`; a poll with no close time sorts last), the small line is its close time ("Closes Fri 17:00") and, when there are more, "N more". The Answer Now button and the card open Polls, Availability, on that poll (`#poll-<id>`, as the ticker's poll link does).
5. **Notifications card.** Shown when `useMyMessagesSummary(key).unreadCount > 0`. Chip "N unread"; the title is the subject of the newest unread message (read from `useMyMessages(key, { scope: 'recent', page: 0, size: 5 })`: the first unread row, else not shown), the small line is the audience and the date as on the Notifications rows. Opens Notifications, Recent.
6. **Invitations card.** Shown only when the account has pending items: `useMyInvitations()` entries and `useMyLinkRequests()` with status `PENDING` (the same counts the menu pills use in `MyPlayerPage`). Chip "N waiting"; the title says what it is ("Invitation to link a player" or "Link request"), and it opens Account, Invitations (`/account/invitations`) or the link requests page, whichever holds more. These are **account** items, not the player's: they are the same on every held player's Home.
7. **Next Match card.** The earliest `UPCOMING` match in `useMyPlayerMatches(key).upcoming` that is `mine` and in the future: the countdown label as the ticker words it (`countdownLabel`, "in 6 days", "starts in 3h 10m"), "Home v Away", date, time and venue, and the player's availability: a chip "Sam is available", "Sam is unavailable", "Sam is unsure", or "No answer yet" with an **Answer** button when `availability.pollOpen` and there is no answer. Opens the Hub match page. Not shown when there is no such match.
8. **Selected card.** Shown only for that same next match and only once its team is announced (`selection !== 'NOT_ANNOUNCED'`): `SELECTED` says "Sam is in the XI", `SELECTED_TWELFTH` "Sam is 12th man", `NOT_SELECTED` "Sam is not in the team this time" (calm wording, no red). The chip says "Team announced". Opens the Hub match page. No batting position or report time in v1 (Non-goals).
9. **Latest Result card.** The newest published result the Hub already shows (`useMyPlayerResults`, which is already Show In Player Hub only): the one-line `resultLine` and the two scores, opening the Hub result page. A chip "N new" counts the results whose match date is after the last visit on this device (rule 11); no chip when zero. Not shown when there are no results.
10. **Hidden and empty.** A card whose condition is not met is not rendered. If none of the three attention cards is rendered, a quiet line "All caught up" is shown above the other cards (muted text, no card). If nothing at all would render (a brand new player), Home shows the empty state "Nothing to show yet" with the line "Polls, matches and results will appear here."
11. **Since the last visit.** Kept per player per device in `localStorage` under `hub:home:lastVisit:<playerKey>` (an ISO instant), like the ticker preference (`hub:ticker`) and the other `hub:` flags: it is never sent to the server and never crosses devices. Home reads it when it mounts and holds that value for the whole visit as the "since" anchor, then writes "now" when it unmounts or the page is hidden. A missing, unreadable or corrupt value means "no anchor": no "N new" chip is shown (never a number that counts everything). The Hub results row (`GET /me/players/{key}/results`) carries `matchDate` and **no published time**, so v1 counts by **match date** (results whose match day is after the anchor day). A result entered days after an old match is therefore not counted as new; adding a `publishedAt` to that read is the small follow-up that fixes it (Rollout Notes).
12. **Names.** Hub copy never says "you"; the player's first name is used ("Sam is available"). Full names appear only inside the Hub, as for other Hub pages.
13. **One player.** Every card reads the player in the address (`:key`); changing player in the header re-points them.

## Data Model Changes

None. No table, no migration, no entity. The only new stored value is the per-device `localStorage` key of rule 11.

## API Contract

No new endpoint and no change to any endpoint. Home calls, in parallel, reads the Hub already makes for the held player (all authorised only through `MyPlayerAccess`, `404` for a key not held, `403` suspended):

| Existing read | Used for |
|---|---|
| `GET /me/players/{key}/polls` (`useMyPlayerPolls`) | Polls card |
| `GET /me/players/{key}/messages/summary` and `GET /me/players/{key}/messages?scope=recent&size=5` (spec 161) | Notifications card |
| `GET /me/invitations`, `GET /me/link-requests` (`useMyInvitations`, `useMyLinkRequests`) | Invitations card (account level) |
| `GET /me/players/{key}/matches` (`useMyPlayerMatches`) | Next Match and Selected cards |
| `GET /me/players/{key}/results` (`useMyPlayerResults`; rows carry `matchDate` and `resultLine`) | Latest Result card |

Each card owns its own query and its own loading and error state, so a failing read hides or errors **that card only**; Home never shows a page-level error because one source failed. Reads reuse the cache keys the other Hub pages and the ticker already use, so opening Home after another page costs nothing extra and the ticker and Home never fetch the same data twice.

## UI Requirements

Composed from the Hub's existing parts (`docs/standards/design-system.md`, the Hub's dark console styling and `HubPageHeader`); no new library.

- **Wide screens (the persistent menu stays).** The menu column's first row is **Home**, selected when on Home. The player header already shows the name and club in that column, so **Home does not repeat a greeting** (**Proposed**). The content is a card grid: `repeat(auto-fit, minmax(250px, 1fr))`, 12 px gap, never more than three cards in a row, the ticker stays at the bottom. Attention cards have a 4 px gold left edge and a slightly lighter fill; the others are the quiet flat card. **No Menu button on a wide screen** (the menu is always visible; **Decided**).
- **Phone.** The bare address shows Home, one column of cards. A greeting row at the top shows the player's name and "club · section" as in the mockup (the phone has no menu column header). The top bar's slots: the left slot holds Back where a page has one (unchanged), otherwise the **Home** button (a house icon with the label, the current page shown as selected); the right slot holds a **Menu** button on every phone page except the menu screen itself. **Decided (owner, 2026-11-29): the top bar gets a Home button on the left and a Menu button on the right.** The Menu button opens the main menu screen, which keeps its current look and moves from the bare address to `/account/players/:key/menu` (new route-only section `menu`).
- **Back from a card.** A card links with `?from=home`; the destination page's Back reads it and says "Back to Home" and returns there (the Hub's existing `from` handling, as match pages use for their origin). Without `from`, Back behaves as today ("Back to menu" on a phone, the rail on wide). **Proposed.**
- **Card anatomy.** A small uppercase kind label with a chip at the right (count or state), a large display-face headline, one muted detail line, and at most one compact button. Colour carries meaning only through the existing Hub tokens (win, live, next, message, gold); never a bare red for "not selected".
- **Loading and error.** Each card shows a one-line skeleton while its read is pending; Home as a whole shows its skeleton cards only on the very first load of an empty cache. A card whose read fails shows a muted "Could not load" with a Retry link, so the other cards are unaffected.
- **Motion and access.** Cards are links with the Hub's focus ring; no animation beyond the existing hover tint; `prefers-reduced-motion` respected. The phone's Home and Menu buttons have accessible names "Home" and "Menu".
- **Shared pieces.** The card builder functions are pure and live beside the ticker sources (`ui/src/pages/view/myPlayers/homeCards/`), taking the same `TickerContext`-style inputs (matches, polls, results, now, playerKey) and reusing `countdownLabel`, `matchPath`, `resultPath`, `localDate` and `timeLabel` from the ticker and match formatters. A function the ticker already has (the poll with the nearest close, the next match) is **extracted once** and used by both, never copied.

### Legacy targets updated in the same change
- `MyPlayerPage`: the bare-address redirect (`!phone && !rawSection` to `polls`) and the phone's main-menu-at-bare-address behaviour are replaced by "bare address shows Home"; the main menu screen moves to `/menu`.
- `hubNav.ts`: the route fallback (`polls`) and the "Back to menu" targets (the `Back to menu` rule near `isParent`) now resolve to Home or `/menu` as above; the header comment and the seven-item limit become eight.
- Anything that built `hubPath(key)` for "the Hub landing" (login redirects, the account page's player links, the ticker's links that assumed the menu) is checked and points to Home.

## Test Plan

Per `docs/standards/testing.md`. All logic is pure, so most weight is Unit; there is no backend change.

- **Unit (Vitest), the card builders (`homeCards/*`):** each card's show/hide rule; the order (attention first, fixed order); the soonest-closing poll with and without close times; "N more"; the newest-unread subject; the invitation and link-request counts and which page wins; the next match choice (skips live, past and not-mine); every availability wording; every selection wording; the "All caught up" line (no attention cards) and the empty state (nothing at all); the since-last-visit count (anchor missing, corrupt, before and after the anchor, by match date); a failed source hides only its card.
- **Unit:** `readLastVisit` / `writeLastVisit` (storage unavailable, corrupt value); `hubNav` (eight top-level items, `home` first and a leaf, no pill, the old seven-item test replaced); the bare-address redirect and the `/menu` route; the Back rule with and without `?from=home`.
- **Component (Testing Library + Storybook):** `HubHome` with a full set of fixtures (every card), with only attention cards, with nothing; a failing source (Retry link); a story for the attention card and a quiet card; the phone top bar's Home and Menu buttons (labels, `aria-current`, the Menu button hidden on the menu screen); a card link carries `?from=home`.
- **Contract / Integration:** none (no backend change). The existing `MyPlayerAccess` tests already cover the reads.
- **Page-anatomy guard:** `pageAnatomyGuard.test.ts` stays green (compact buttons only, no raw MUI `Button`).
- **End-to-end (Playwright, one golden path, mobile and desktop viewport):** a parent signs in and lands on Home; the Polls card shows one open poll; tapping it opens Polls, Availability; Back returns to Home; on a phone the Menu button opens the menu and Home returns.

## Acceptance Criteria

1. Opening `/account/players/:key` (any layout) shows Home for that player; the old redirects to Polls (wide) and to the main menu (phone) are gone.
2. The Hub menu lists Home first, then Polls, Schedule, Results, Stats, Notifications, Club, Profile (eight top-level items); Home is selected on the Home page and shows no pill.
3. With an open poll, an unread notification and a pending invitation, Home shows those three attention cards first, each with a gold edge, in that order; with none of them it shows "All caught up".
4. The Polls card names the poll that closes soonest and opens Polls, Availability on that poll; the Answer Now button does the same.
5. The Notifications card shows the unread count and the newest unread subject and opens Notifications, Recent; once the messages are read the card disappears without a reload.
6. The Next Match card shows the countdown, teams, date, time, venue and the player's availability answer ("No answer yet" with an Answer button when a poll is open and unanswered); it is absent when no future match of the player exists.
7. The Selected card appears only after the team is announced and says whether Sam is in the XI, 12th man, or not in the team, in neutral wording.
8. The Latest Result card shows the newest result the Hub already shows; "N new" counts results whose match day is after the last visit on this device and is absent when there is no stored visit.
9. A card whose read fails shows "Could not load" with Retry and does not affect the other cards; no read failure produces a page-level error.
10. Home makes no request the ticker or another Hub page does not already share through the cache; no new endpoint exists.
11. Wide screens show the menu column with Home first and no Menu button; a phone shows Home with a Home button (left, or Back where a page has one) and a Menu button (right) on every page except the menu screen, which lives at `/account/players/:key/menu`.
12. A card opened from Home has "Back to Home" and returns to Home; opened any other way, Back behaves as before.
13. Hub copy on Home contains no "you"; the page passes the page-anatomy guard and the Hub's accessibility checks (focus ring, link names, reduced motion).

## Rollout Notes

One slice, all in `ui/`; no migration, no flag. It sits on top of spec 161's Hub menu restructure (Polls and Notifications groups), so it ships **after, or in the same branch as, 161**. Build order: (1) extract the shared source helpers the ticker and Home both need; (2) the pure card builders and the last-visit helper; (3) `HubHome` and the nav and route changes (Home in `HUB_NAV`, bare address, `/menu`, the phone top bar, the Back rule); (4) the legacy-target sweep. Tests follow the owner's hand-check, as on 161. Add to `docs/roadmap.md`: a photos card, a profile-to-complete card, a recent-form card, the batting position and report time on the Selected card, a `publishedAt` on the Hub results read so "new results" counts by publish time, and an aggregate `home` endpoint if the page is slow.

**Questions for the owner (answers change the build, not the shape):**
1. **Eight menu items.** Raise the pinned limit from seven to eight so Home is the first row (specified). The alternative is a route-only Home reached by the Home button and the player header.
2. **Back from a card goes to Home** (`?from=home`, rule above), instead of to the menu. OK?
3. **No greeting on wide screens**, because the menu column's player header already shows the name and club. The phone shows a greeting row. OK?
4. **"N new" results** counts by match date, because the Hub results read has no published time (an old match entered late would not count). Acceptable for v1, or should a `publishedAt` be added to that read in the same change (a small backend change)?
5. **Selected card wording** for "not selected" is "Sam is not in the team this time". OK, or should the card be hidden when the player is not selected?
