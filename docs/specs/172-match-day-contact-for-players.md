# 172: Match-day contact for the player

**Depends on:** `164-team-manager.md` (team manager assignments, the access window, the number dialog with a Call button), `121-player-hub-menu-and-fields.md` and `135` (the Hub Schedule and match page), `171-player-access-levels-and-followers.md` (a player's own login and its switches; the `schedule` switch), `docs/standards/backend.md`, `docs/standards/frontend.md`.
**Status:** decided 2026-12-07 (owner: "yes, use those defaults"); small spec, written so the privacy decisions are on record before the build. Original brief 2026-12-07, found while the owner reviewed the player view before recording the tutorials.

## Problem & Goals

A player who is running late, or has a problem on the way to a match, has no way to reach the person in charge on the day. The team manager (spec 164) has the players' numbers, but the player has no number for the team manager. Parents and juniors end up searching WhatsApp groups.

**Goals:** a selected player, and the people who act for them, can call the team manager of that match, only around the match, and only when they ask for the number.

## Non-goals

- Messaging or any in-app chat; this is a phone number and a Call button.
- The scorer's number, the club manager's number or any other official's (the scorer has no player-facing role).
- A club-provided number or a switchboard (a possible later alternative if volunteers object).
- Followers: a follower never sees a team manager's number (they hold stats and results only, spec 171).

## Rules (all decided 2026-12-07)

1. **Who sees it:** a player who is **selected in the announced side** of that match, through every login that can see that match: the main contact, other contacts, the adult player and **a junior's own login** (the person most likely to be late). Not a player who is not selected, and never a follower. A login whose `schedule` switch (spec 171) is off does not see the match, so does not see the number.
2. **Which number:** the phone of the **team manager assigned to that match** (an on-the-day assignment for the match, or a standing assignment for the team, season or league that is active for it). If several managers are assigned, each is shown with their first name. A manager with **no phone on record** is not shown, and when nobody has a number the card is absent (no empty state, no hint that someone is missing).
3. **When:** from **18:00 on the evening before the match** until the **end of the team manager's access window** for that match (match start plus the club's hours, spec 164 rule 3, the same `TeamManagerWindow`). Outside the window the number is not in any response. A cancelled match shows nothing. The evening cut-off uses the **server clock** until spec 152 (club time zone) is built; only `ServerClock.eveningBefore` changes then.
4. **How:** on the Hub match page a card **Match-Day Contact** shows the manager's **first name and role** ("Priya, Team Manager") and a **Show Number** button; tapping it opens the number dialog the team manager's own screen uses, with a **Call** button (`tel:`). The number is **never in the list, a card, a share, a print or a log**, and it is only sent when asked for: a separate read, `GET /me/players/{key}/matches/{matchId}/match-day-contact/{managerId}`, so a screen that only lists the match never carries a number.
5. **Notice to the manager:** the assign dialog and the invitation email for a team manager say "Selected players and their contacts can call you on match day, from the evening before until your access ends." A manager can ask the club to remove their number from their account (the existing Details page); there is no opt-out switch in this spec.
6. **Audit:** the read writes one INFO line with ids only (caller, match, manager), never the number. No separate rate limit (the read is behind sign-in, the held-player check and the window); add one if abuse appears.

## User Stories

- As a selected player running late, I can open the match, tap Show Number and call the team manager.
- As a parent, I can do the same from my own login for my child's match, from the evening before until the match access ends.
- As a team manager, I know families can call me on the day and only then.
- As the club, I know a number is never shown outside the match window and never to followers.

## Data Model Changes

None. The number is `Person.phone` of the assigned manager (spec 164 assignments already point at a `Person`); the window is computed by `TeamManagerWindow`; the zone is the server's until spec 152 is built.

## API Contract

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /me/players/{key}/matches/{matchId}` (existing) | held player with `schedule` | gains `matchDayContacts: [{managerId, firstName, role}]`, present only in the window and only for a selected player, never a number |
| `GET /me/players/{key}/matches/{matchId}/match-day-contact/{managerId}` | same, and the player selected, and in the window | `{firstName, phone}`; 404 outside the window, for a player not selected, or a manager without a phone; `Cache-Control: private, no-store` |

## UI Requirements

Hub match page (phone first, Hub dark style, shared compact `Button`): a **Match-Day Contact** card near the top of the match page with the manager's first name and role and a Show Number button; the dialog shows the number with Call and Close (reuse the team manager phone dialog component); copy uses first names, no "you" for others. The card is absent when there is nothing to show.

## Test Plan

Backend: the window (before 18:00 the evening before, inside, after the access window, cancelled match), the visibility rules (selected only, a junior's own login, a contact, a follower refused, `schedule` switch off refused, unannounced side), no number in the match detail or any list, the number read returns 404 for the wrong player or manager, a manager without a phone is not listed, the audit line has no number. Frontend: the card shows or hides, Show Number opens the dialog with a `tel:` link, copy rules.

## Acceptance Criteria

1. A selected player and each of their logins (including a junior's own login) see the Match-Day Contact card for that match only between 18:00 the evening before and the end of the team manager's access window.
2. The number is returned only by the separate read, never in the match detail, a list, a share or a print.
3. A follower, a player who is not selected, or a login with the `schedule` switch off never receives a name or a number.
4. A manager with no phone is not offered; nobody assigned means no card.
5. The assign dialog and the invitation email tell the manager that selected players and their contacts can call on match day.

## Tutorials

Covered by the player guides (the Hub match page) once recorded; the team manager guide (P01-style, `docs/tutorials/01-team-manager-guide.md`) gains one sentence about the notice. Known gap until built.

## Rollout Notes

Ships with the spec 171 branch (small, additive, no migration). The notice wording is the only text that must reach existing team managers: it is added to the assign dialog and the invitation email going forward, and existing active assignments are not re-notified.
