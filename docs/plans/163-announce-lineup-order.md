# Plan 163: Announce team, batting line-up or alphabetical on the Player Hub

Implements `docs/specs/163-announce-lineup-order.md` (draft, committed on `feat/163-announce-lineup-order`, owner's defaults pending approval). Backend, UI and `openapi.yaml` in one PR. Per the standing rules: build first, owner hand-check, then tests, standards review, one full run.

## Context

Parents read the numbers 1 to 11 on the Hub match page (`HubMatchSide`) as a ranking. A manager needs to announce a side without exposing the batting order. The flag lives on `match_side`, defaults to showing the order (existing sides unchanged), and when it is off the server sends the Hub list already sorted A to Z, so the order cannot be recovered from the response.

## Flagged back to the human (the spec is silent or ambiguous; plan picks the default, nothing is quietly reinterpreted)

1. **Manager overview read.** The announce dialog and the card switch run off `TeamSelectionSide` (`api/teamSelectionApi.ts`, built by `TeamSelectionServiceImpl` into `TeamSelectionSideDto`), not `MatchSideDto`. The spec lists only `MatchSideDto` and `MyMatchSideDto`. Plan adds `showBattingOrder` to `TeamSelectionSideDto` too (additive, same name), and its `openapi.yaml` schema.
2. **Where "the card switch" goes.** The only existing un-announce action is in `useMatchSidePanel.ts` (the Select Team page). Plan puts the switch there, beside Unannounce, and in the announce dialog. The Matches and Batting Order overview cards get no switch (they open the same dialog to announce). Say if you want it on those cards too.
3. **Share default precedence.** Spec: the Order toggle "defaults to this side's setting". The share dialog already remembers the manager's last choice (`shareChoices.ts`). Plan: a side set to Alphabetical forces Alphabetical when the dialog opens for that side (so a remembered Batting Order cannot leak it); a side set to Batting Order leaves the remembered choice alone. Still changeable per share.
4. **Request body.** `announce` has no body today. Plan adds an optional body (`@RequestBody(required = false)`), so existing callers and tests keep working. `lineup-order` is a `PUT` with `{showBattingOrder}`, no un-announce, SELECTION_MANAGE like the other side endpoints, and it requires nothing about announced state (a manager can pre-set it).

## Reuse

- Backend: `MatchSideServiceImpl.findMatchOrThrowForClub`, `assertCanAdministerMatch`, `findSideOrThrowForMatch`, `toDto` (the shape `announce` and `unannounce` already use), `PlayerDisplayName.of/isJunior`, `MyMatchServiceImpl.sideDto` and `displayName`, `ReorderMatchSidePlayersRequest` as the request-record pattern.
- UI: `CompactToggleGroup` (as in `MatchContentControls.tsx`), `useAnnounceSide`/`announceWithRoles`/`AnnounceTeamDialog`, `useMatchSidePanel`'s mutation pattern and `invalidateTeamSelection`, the Hub `HubMatchSide`, `MatchLineupOrder` in `utils/share/matchShareFormats.ts`.

## Steps

### Backend (`backend-builder`)
1. `073` is the last migration, so add `074-match-side-lineup-order.sql` (`ALTER TABLE match_side ADD COLUMN show_batting_order BOOLEAN NOT NULL DEFAULT true`) plus the changelog entry. Add `showBattingOrder` (default true) to `domain/MatchSide`.
2. DTOs: `MatchSideDto`, `TeamSelectionSideDto`, `MyMatchSideDto` gain `boolean showBattingOrder`; new request records `AnnounceMatchSideRequest(Boolean showBattingOrder)` and `LineupOrderRequest(@NotNull Boolean showBattingOrder)`. Update every constructor call (mapper `MatchSideMapper`, `TeamSelectionServiceImpl` ~line 292, `MyMatchServiceImpl.sideDto`).
3. `MatchSideService(+Impl)`: `announce(..., AnnounceMatchSideRequest)` (null body or null field keeps the value; sets it before saving) and `setLineupOrder(...)` (no un-announce, returns `toDto`). `MatchSideController`: optional body on `announce`, new `PUT .../sides/{sideId}/lineup-order`. The side's XI edits and `unannounce` leave the flag alone (spec).
4. `MyMatchServiceImpl.sideDto`: when `!side.isShowBattingOrder()` sort rows by real surname then first name (accent and case insensitive; junior initials do not change the sort; a small `service/support/LineupAlphabetical` comparator so it is unit-testable), twelfth man last, and send `showBattingOrder`. The batting order is never in this payload.
5. `backend/openapi/openapi.yaml` by hand: the three schemas, the optional announce body, the new `lineup-order` path. Roadmap row and the `144` default note in `docs/roadmap.md` and `docs/specs/144-team-sheet-order.md`.

### Frontend (`frontend-builder`)
6. `api/matchSideApi.ts` (`showBattingOrder` on `MatchSide`, `announceMatchSide(..., showBattingOrder?)`, `setLineupOrder`), `api/teamSelectionApi.ts` (`TeamSelectionSide.showBattingOrder`), `api/myPlayersApi.ts` (`MyMatchSideDto.showBattingOrder`).
7. `AnnounceTeamDialog` gets the "Shown To Players" `CompactToggleGroup` ("Batting Order | Alphabetical", default from the side) and returns it in `AnnounceRoleChoices` (or a sibling field); `announceWithRoles` and `useAnnounceSide` pass it through.
8. A small `LineupOrderSwitch` in `pages/manage/teamSelection/`, used in `useMatchSidePanel`'s announced state; saves immediately via `setLineupOrder`, invalidates team selection, snackbar "Lineup Order Updated".
9. `HubMatchSide.tsx`: hide the number column when `showBattingOrder === false` (markers stay; keep the list `ol` semantics).
10. Share default (flag 3): in `ShareMatchDialog.tsx` derive the initial `lineupOrder` from the chosen side's `showBattingOrder` (the match sides already carry it via `MatchSideDto`/`TeamSheetSide`; extend that type if needed).

### Tests, after the owner's hand-check (`test-writer`)
- Backend unit: `LineupAlphabeticalTest` (surname then first name, accents, junior initials, twelfth last, single name), `MyMatchServiceImplTest` (flag false sorted and no order, true unchanged), `MatchSideServiceImplTest` (announce with and without body, `setLineupOrder` keeps announced and the XI, edits and unannounce keep the flag).
- Backend integration: `MatchSideControllerIntegrationTest` (both endpoints, 404, permission), a Hub read with the flag false, migration default true; `PermissionMatrixIntegrationTest` row for `lineup-order`; OpenAPI contract diff.
- UI: `AnnounceTeamDialog` sends the choice, `HubMatchSide` without numbers, `LineupOrderSwitch` calls the API, `ShareMatchDialog` default (alphabetical side forces it, batting side keeps the remembered choice); existing fixtures gain the field.
- Not run: Playwright (owner's visual check).

## Verification (owner hand-check, real app)
- Select Team: announce with Alphabetical; the Hub match page lists A to Z with no numbers, markers (C, WK, 12th) intact; network response has no position data.
- Switch to Batting Order from the panel without un-announcing: the Hub shows the numbers.
- Manager screens still show the batting order; an old announced side still shows numbers.
- Share dialog opens on Alphabetical for an alphabetical side.
- Run: `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, targeted backend and UI tests per step, one full run at the end, then the standards review and the PR (migration 074 deploys with a backup first).

## Risks
- Every `MatchSideDto`/`MyMatchSideDto`/`TeamSelectionSideDto` constructor call and test fixture changes; the compiler finds them.
- Leaking order is the whole point: a test must assert the Hub payload is sorted and carries no position, not only that the UI hides numbers.
