# 163: Announce team, batting line-up or alphabetical on the Player Hub

**Status:** draft, 2026-11-30. Requested by the owner: "I want the ability when I announce a team to say if the batting line-up should be shown on the players view or just alphabetical order. In some cases this will cause issues as parents can get upset."
**Depends on:** `040` (announce team, `MatchSide.announced`), `076` (team selection, the announce dialog, batting order), `135` (Hub match page, `HubMatchSide`, `MyMatchSideDto`), `144` (team sheet order for shares), `121` (Hub).

## Problem & Goals
The Hub match page lists an announced XI in batting order, numbered 1 to 11 (`HubMatchSide`). Parents read the numbers as a ranking of their children and complain. A manager needs to announce the team without exposing the batting order.

**Goals**
- When announcing, the manager chooses **Show Batting Order** or **Alphabetical** for that side; it can be changed later without un-announcing.
- On the Hub, an alphabetical side shows no numbers and no batting order, and the server never sends the order, so it cannot be recovered from the response.

## Non-goals
No change to how the batting order is picked or stored (Team Selection and the manager views still use it). Shared team sheets and posters keep their own per-share Order toggle (`144`); this spec only sets that toggle's default (see Behaviour). Not per viewer: the choice belongs to the side. No notification when it changes.

## User Stories
- As a manager announcing a team, I choose whether parents see the batting line-up or an alphabetical list, so the order does not upset anyone.
- As a manager, I can switch an announced side between the two without un-announcing it.
- As a parent or player in the Hub, an alphabetical team shows names A to Z with no numbers.
- As a manager, I still see the batting order everywhere in the manager app.

## Data Model Changes
`backend/src/main/resources/db/changelog/v1/074-match-side-lineup-order.sql`: `match_side` gains `show_batting_order BOOLEAN NOT NULL DEFAULT true` (existing sides keep today's behaviour). `MatchSide` gains `showBattingOrder`.

## API Contract
| Endpoint | Access | Purpose |
|---|---|---|
| `POST .../matches/{matchId}/sides/{sideId}/announce` (040) | as today | Gains an optional body `{ "showBattingOrder": true\|false }`; absent keeps the current value. |
| `PUT .../sides/{sideId}/lineup-order` | as today (`MatchSideController`) | Body `{ "showBattingOrder": boolean }`. Does not un-announce and does not touch the XI. 404 if the side is not on the match. |
| `GET .../sides` (029) | as today | `MatchSideDto` gains `showBattingOrder`. |
| `GET /api/v1/me/players/{key}/matches/{id}` (135) | as today | `MyMatchSideDto` gains `showBattingOrder`; when false `players` is sorted by surname, then first name (real name, case and accent insensitive, junior initials do not change the sort), the twelfth man last, and nothing in the payload reveals position. `openapi.yaml` updated by hand. |

Editing the XI still un-announces (040). Whether the flag resets on un-announce: it does not; it is the side's setting.

## UI Requirements
- **Announce dialog** (`AnnounceTeamDialog`): a compact two-way switch `CompactToggleGroup` "Batting Order | Alphabetical" labelled "Shown To Players", default Batting Order (or the side's current value), sent with the announce call.
- **Change later:** the same switch on the announced side's card in Team Selection, saved immediately via `lineup-order`, with a short confirmation snackbar.
- **Hub `HubMatchSide`:** if `showBattingOrder` is false, render the list without the number column; the captain, keeper and 12th man markers stay. Hub copy follows the no "you", first names rule.
- **Shares (144):** the share dialog's Order toggle defaults to this side's setting (still changeable per share), so an alphabetical side is not shared as a batting order by accident.

## Test Plan
- **Unit (backend):** `MyMatchServiceImpl` alphabetical sort (surname then first name, accents, junior initials, twelfth last), flag false sends sorted list, flag true unchanged; `MatchSideServiceImpl` announce with and without the body, `lineup-order` does not un-announce.
- **Integration:** `MatchSideControllerIntegrationTest` for both endpoints and the permission rows; Hub read with the flag false returns no batting order; migration default true.
- **UI:** `AnnounceTeamDialog` sends the choice, `HubMatchSide` hides numbers, the card switch calls `lineup-order`, the share default follows the side.
- **Not run:** Playwright; the visual check is the owner's.

## Acceptance Criteria
1. Announcing offers Batting Order or Alphabetical; the default is Batting Order.
2. With Alphabetical the Hub shows A to Z by surname with no numbers, and the API response carries no batting order.
3. The choice can be changed after announcing without un-announcing.
4. Manager screens still show the batting order.
5. Existing announced sides keep showing the batting order.

## Open questions (defaults in brackets, used unless the owner says otherwise)
1. Per side (not per match): each team is chosen separately [yes].
2. Should the share dialog default follow the side's setting [yes].
3. Should the Hub also hide the order for the opposition side [yes, the flag is per side so it applies to whichever side it is set on].

## Rollout Notes
Migration 074 (additive, default true). Backend, UI and `openapi.yaml` in one PR. Update `docs/roadmap.md` and the `144` note about its default in the same PR.
