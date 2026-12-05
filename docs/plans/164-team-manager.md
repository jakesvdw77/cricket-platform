# Plan 164: Team Manager (standing and on the day), a mobile-first view in the Player Hub

Implements `docs/specs/164-team-manager.md` (approved 2026-12-05) with mockup `docs/mockups/team-manager-round1-mockup.html`. Written after reading the spec, `CLAUDE.md`, `docs/standards/*`, every spec in its Depends-on line and the code. After approval this file is copied verbatim to `docs/plans/164-team-manager.md`.

## Context

A team needs a person looking after it for a season, a league or tournament, or one match. Today the cards show "Team Manager: -", spec 150's Team Manager role says nothing about which team, and a parent standing in on the day has no phone-friendly view. The spec fixes the model (a separate `team_manager_assignment`, not a spec 150 grant), the rules (active window, contacts, line-up always in batting order, notes, bowling plan, weather, playing conditions) and the API. This plan only decides the order, the files and which builder does what. Nothing here changes an entity, an API shape or a rule the spec fixed; where the code disagrees with the spec's wording, it is listed under **Flags** for the owner, with a recommended default.

Working rules carried from memory and `CLAUDE.md`: build first, tests only when the owner says so (so test steps below are queued, not run per step); never build under the live backend (verify in an rsync'd scratch copy, regenerate `openapi.yaml` by hand); `nvm use 22.12.0` before any `ui/` command; never hit the work npm registry; UI type check is `npx tsc -p tsconfig.app.json --noEmit`; Conventional Commits; one branch for 164 off master (the current branch `feat/163-announce-lineup-order` is spec 163's).

## Flags: where the code differs from the spec's wording (owner to confirm or change; defaults are what the plan builds)

1. **Spec 152 (club time zone) is not built** (no `club.time_zone`, no `match.time_zone`, no clock helper; `ServerClock` uses the server zone, pinned to Africa/Johannesburg in production). Default: the active window is zone-free, `match.getMatchDate()` (an `Instant`, `NOT NULL`) plus the club's hours, compared with `ServerClock.now()`. The "no date yet stays open" case cannot happen and is dropped. "Access ends Sun 09:00" is formatted in the browser zone like every other Hub time today. When 152 lands only the formatting moves.
2. **Hub settings path.** The spec says `/club-profile/hub-settings`; the real endpoint is `GET/PUT /api/v1/manage/clubs/{clubId}/hub-settings` (`ClubHubSettingsController`, `CLUB_SETUP_EDIT`). Built there. Spec text to be corrected.
3. **The Assign "dialog" is not a `RecordFormScreen`** (that is a routed page). Default: a MUI `Dialog`, full screen on a phone, following `pages/manage/access/AddPersonDialog.tsx`.
4. **"Auto-filled and locked for a known person" has no backing lookup.** The Access screen's Add dialog has none either, and a by-email person lookup over the global `Person` table is a privacy surface. Default: no lock; the server links by email and never overwrites (`PersonService.findOrCreatePerson`), and the result says whether an account already existed (as `AddAccessGrantResult` does). Spec text to be adjusted.
5. **Invitation limit.** Spec 150's 20 per club per day counts only `role_assignment.invitation_sent_at`. Default: extract one `InvitationLimiter` (`service/support`) summing grants and assignments, used by both services, so "the same limit" is true.
6. **`MyPlayingConditionsDto` has no league name, season label or `uploadedAt`.** Default: a new `TeamManagerPlayingConditionsDto { leagueName, seasonLabel, uploadedAt, conditions: MyPlayingConditionsDto }`; the Hub DTO is untouched.
7. **`HUB_NAV` is pinned at eight top-level items** (`hubNav.test.ts`). Default: no ninth item. The Team Manager view is its own page (`/account/team-manager`, no player key) reached from a new `TEAM_MANAGER` profile card, from an account-menu action for a person who holds a player and an assignment, and from a Home card. The spec's "item in HUB_NAV" becomes that.
8. **Shirt number** is not in any Hub DTO. Default precedence (as spec 153): match squad number, then season squad number, then the player's standing number.
9. **Poster header extras** (affiliation, league host, sponsors, tournament dates) are left off the team manager's printed sheet in this build: it carries team and league name and logos, opposition, date, time and venue. Say if you want the extras added (a larger DTO).
10. **Leagues with no `league_season` row** cannot take a LEAGUE assignment (the column references `league_season`). The Assign dialog hides League for such a team.
11. **Abandoned and postponed matches are not stored states.** Only cancelled (`match.active = false`) ends access at once.
12. **Junior contacts (spec open question 6):** `PlayerProfile.phone` as the main number, `altContactName` and `altContactPhone` as the second. Checked against the dev database in slice A before the Hub screen is built.

## Reuse (do not rebuild)

Backend: `AccessService` (`config/`) `can`, `assertCan`, `canInSection`, `hasAnyGrant`, `resolveCurrentPersonId`; `PersonService.findOrCreatePerson`; `KeycloakProvisioningService.provisionAccount`; `EmailService` and Thymeleaf templates; `MyFieldService.describe`; `MyLeagueMapper.toConditions` and `LeaguePlayingConditionsRepository.findByLeagueIdAndSeasonId`; `PlayerDisplayName.isJunior`; `ProfileResolver`; `ClubHubSettingsServiceImpl`; `EmailNotVerifiedException` plus `GlobalExceptionHandler` as the 403-with-code model; `AccessGrantServiceImpl.assertWithinInvitationLimit` (to extract).

Frontend: `HubFrame`, `HubPageHeader`, `HubFooterButton`, `HubWeatherBadge`, `HubWeatherPanel`, `HubDirectionsButton`, `HubVenueLine`, `useMatchWeather`, `FactTile`, `HubLeagueConditions` (prop change), `describeBallsPerOver`, `describeFreeHit`, `resolvePlayingConditionsPayload`, `generatePlayingConditionsSummaryPdf` (the one-page summary, route A), `triggerDownload`, `generateTeamSheetPdf`, `TeamSheetPosterPreview`, `teamSheetFileName`, `clubInfoFormat.ts` `tel:` builder, `CompactToggleGroup tone="dark"`, `Button`/`compactButtonSx`, `useReorderableRows` and `PlayerRowMenu` (bowling plan), `AddPersonDialog` and `accessGrantsApi.ts` patterns, `ConfirmDialog`, `routeApi` test helpers.

## Slice A: backend core (backend-builder)

Order inside the slice:

1. **Migration `075-team-manager-assignment.sql`** (+ include line in `db.changelog-master.xml`): table, scope CHECK, unique index, indexes, `notes`, and `club_profile.team_manager_access_hours` (default 24, CHECK 1 to 168). Season FK to `season(id)`, league season FK to `league_season(id)`. Use the `new-migration` skill.
2. **Domain:** `domain/TeamManagerAssignment`, `domain/TeamManagerKind` (SEASON, LEAGUE, MATCH); `ClubProfile.teamManagerAccessHours`; `ProfileKind.TEAM_MANAGER`. Repository `TeamManagerAssignmentRepository`: by person, by team, by match ids (one query for list strips), duplicate lookup, `countInvitationsSince(clubId, since)`.
3. **Pure rule class** `service/support/TeamManagerWindow` (active window per Rule 3: season and league end dates, match start plus hours, cancelled ends it, standing with no end date stays) so it is unit-testable without Spring.
4. **`TeamManagerAccess`** (`service/support`): resolves the Person from `Authentication` (as `MyPlayerAccess` does), loads assignments, returns the active ones, throws `TeamManagerAccessEndedException` (403 with `code: TEAM_MANAGER_ACCESS_ENDED`, handled in `GlobalExceptionHandler`; add a row to the exception table in `docs/standards/backend.md`). 404 for a match with no assignment; suspended person 403.
5. **`InvitationLimiter`** extraction from `AccessGrantServiceImpl` (behaviour unchanged for grants; counts both sources).
6. **Manager side:** `TeamManagerAssignmentService` + `Impl`, `TeamManagerAssignmentController` (`/api/v1/manage/clubs/{clubId}/...` per the spec's table), DTOs (`AddTeamManagerRequest`, `TeamManagerAssignmentDto` without email or phone, `TeamManagerNotesDto`, `UpdateTeamManagerNotesRequest`), mapper, notes validation (10 bullets, 200 characters, blank lines dropped). Permissions: `SELECTION_MANAGE` for MATCH, `TEAMS_EDIT` for SEASON and LEAGUE, `SELECTION_VIEW` for the list, reach through `canInSection`; the controller guard is `@access.hasAnyGrant(...)` where the kind decides, with the service asserting the exact permission (needed so `LinkedAccountCannotReachManagerSurfaceIntegrationTest` still sees a real `@PreAuthorize`). One INFO line with ids only per assign, remove, and contact read.
7. **Invite and notify:** `TeamManagerEmailService` + `Impl` and a Thymeleaf template (existing account: team, match, when access ends, link to `/account/team-manager`); no-account path through `KeycloakProvisioningService.provisionAccount`, `invitationFailed` kept as in `AccessGrantServiceImpl`.
8. **Strips:** `MatchDto` and `TeamSelectionSideDto` gain `teamManagers[{name, kind, activeUntil}]` (update `MatchDto.withPlayingArea`, `withResultStatus`, `withDeletable` and `MatchMapper`, `TeamSelectionServiceImpl`); lists use the one by-match-ids query, no N+1.
9. **Hub settings:** `ClubHubSettingsDto`, `ClubHubSettingsServiceImpl.toDto/put` (range check), `ClubProfile`.
10. **Person side:** `MeTeamManagerController` (`/api/v1/me/team-manager`: `/matches`, `/matches/{matchId}`, `/teams/{teamId}/squad`) and `TeamManagerMatchService` + `Impl` (hand-built DTOs like the other `My*` read services): `TeamManagerMatchSummaryDto` (with `phase`, `kind`, `accessEndsAt`), `TeamManagerMatchDto` (match, our side chosen by assignment `team_id`, field fields via `MyFieldService`, captain and keeper, notes, `TeamManagerPlayingConditionsDto`, weather inputs), `TeamManagerPlayerDto` (first and last name, shirt, batting position, role markers, contacts by Rule 8, no email or date of birth), `TeamManagerSquadDto`. The side is shown unannounced too and in batting order whatever `showBattingOrder` says (Rule 7).
11. **Profiles:** `ProfileResolver` adds the `TEAM_MANAGER` card (new constructor argument, landing `/account/team-manager`), `MeAccessDto.teamManager {active}` in `MeServiceImpl.toAccessDto`.
12. **`backend/openapi/openapi.yaml`:** all new paths and the additive fields, by hand.

Queued for `test-writer` once the owner has checked function: `TeamManagerWindowTest` (table), `TeamManagerAssignmentServiceImplTest`, `TeamManagerMatchServiceImplTest` (contacts, junior rule, order despite `showBattingOrder=false`, no email or date of birth in the payload, ended 403, cancelled), `ProfileResolverTest` and `MeServiceImplTest` updates, `ClubHubSettings*` tests (positional constructor changes), `TeamManagerAssignmentControllerIntegrationTest` (POST cannot sit in the matrix table, per its own comment), `MeTeamManagerIntegrationTest` (exact JSON key set, as `MePlayerStatsContractIntegrationTest`), `TeamManagerMigrationTest`, `PermissionMatrixIntegrationTest` rows (list GET with `SELECTION_VIEW`; the kind-dependent routes in their own test), an `InvitationLimiter` test, and a repository test for each custom query.

## Slice B: manager screens (frontend-builder)

1. `api/teamManagerAssignmentApi.ts` (functions, keys, hooks, invalidation; model `accessGrantsApi.ts`); `teamManagers` added to `matchApi.ts` and `teamSelectionApi.ts` types.
2. `components/AssignTeamManagerDialog` (component folder: tsx, test, story, index): `CompactToggleGroup` Whole Season | League | This Match Only, pickers, email and names, Notes bullet editor, helper with the club's hours, already-assigned list with a kebab Remove (`ConfirmDialog`), outcome snackbar. Entries: `utils/teamMenuItems.tsx` (`onAssignManager`, `requires: 'TEAMS_EDIT'`) and `TeamDetailPage.tsx`; the match menu; `SelectTeamPage.tsx` ("Assign On The Day Manager").
3. Strips: `CardTimeStrip` usage in `MatchCard.tsx`, `SelectionMatchCard.tsx`, `SelectTeamPage.tsx` show the names (and "Name (On The Day)"), "-" when none, a compact Assign `action`.
4. Club Profile: `HubSettings` type and `hubSettingsApi.ts` gain `teamManagerAccessHours`; a small numeric field beside `HubSettingsCard` in `ClubOverviewPage.tsx` (saves on blur through the same PUT, 1 to 168).
5. Run the page-anatomy section 0 checklist before showing the owner.

## Slice C: the Hub Team Manager view (frontend-builder)

1. **Types and chooser:** `meApi.ts` (`ProfileKind`, `Profile.landing`, `MeAccess.teamManager`), `utils/activeProfile.ts` (`/account/team-manager` branch before `/account`), `useProfileSwitch`/`ProfileSwitcher`, route in `App.tsx`, the account-menu action for a person with a held player and an assignment.
2. `api/teamManagerApi.ts` (keys `['me','team-manager',...]`, an `isTeamManagerEnded(error)` helper for the 403 code).
3. `pages/view/teamManager/`: `TeamManagerPage` (a `HubFrame` shell, its own small menu My Matches and Squad, key-less phone bar buttons), `TeamManagerMatchesPage`, `TeamManagerMatchPage`, plus components `TeamManagerMatchCard`, `CaptainKeeperCard`, `LineupRow` (shirt, markers, 44 px call button using the existing `tel:` builder, "No number on file"), `TeamManagerNotesCard`, `TeamManagerPlayingConditionsCard`, the ended and empty states. Hub copy: no "you", full names.
4. Generalise (small, tested): `HubLeagueConditions` takes `conditions` and an `emptyText` (existing league tab passes the same values as today); `HubWeatherBadge`/`HubWeatherPanel` accept a match-shaped input that does not need `playerKey`; `generatePlayingConditionsSummaryPdf` payload built through `resolvePlayingConditionsPayload` with a loosened parameter type.
5. Playing Conditions: View Full Document (https only, new tab), Download PDF (fetch to blob then `triggerDownload`, falling back to opening the URL when the file host blocks it; checked on a device), Download Summary (one-page PDF). Header Playing Conditions button jumps to the card.
6. Home card for the next managed match (new `HomeCardKind`, builder, `HOME_KICKERS`, source on `HomeInput`); least essential, built last in the slice.

## Slice D: print and squad (frontend-builder)

1. `utils/teamManagerSheet.ts` (pure): Hub DTO to `TeamSheetSpec` (`selectedSide: true`, players in order, twelfth last, shirt, markers) and squad DTO to Blank and Whole Squad specs.
2. `TeamManagerSheetDialog`: thin dialog (not the manager-coupled `TeamSheetDialog`) using `generateTeamSheetPdf` (poster style), `TeamSheetPosterPreview`, Download and Print; on-the-day managers get Selected Side only.
3. Squad page for standing managers: squad with contacts, season notes, Print Team Sheet, one conditions card per league.

## Slice E: bowling plan (backend-builder, then frontend-builder)

1. Migration `076-match-side-bowling-plan.sql`; entity and repository; `MatchSideService` gains get and put plan (XI-only check, 11 rows, no duplicate, overs 1 to 50, note 80), drop a row when a player leaves the XI; endpoints beside `MatchSideController` (`SELECTION_VIEW` GET, `SELECTION_MANAGE` PUT) with matrix rows; plan added to `TeamManagerMatchDto`; `openapi.yaml`.
2. `components/BowlingPlanCard` (`useReorderableRows`, `PlayerRowMenu`, Overs and Note fields, Save, Clear Plan) on `SelectTeamPage.tsx`; read-only Bowling Plan card on the Hub match page.

## Docs (same PRs)

Roadmap row for 164 (status per slice); `docs/architecture.md` Mermaid (Person, Team, Match and the assignment); spec 164 amended for Flags 2, 3, 4, 7, 9 once confirmed; `docs/standards/backend.md` exception row; page-anatomy only if the owner decides something new.

## Order, branches and agents

One branch `feat/164-team-manager` off master, slices committed in order A, B, C, D, E (each a coherent commit, Conventional Commits). `backend-builder` owns A and the backend half of E; `frontend-builder` owns B, C, D and the UI half of E; `test-writer` runs after the owner approves function per slice; `standards-reviewer` and `/review` before the PR. Slices B and C both depend on A's `openapi.yaml` shapes, so A lands first; C and D can overlap only after A.

## Verification

- **Owner function check first (no automatic tests, per the standing rule):** run the backend from an rsync'd scratch copy, never under the live app; sign in as a club manager, assign an on-the-day manager (new email and an existing one), then sign in as that person at 375 px: My Matches, the match page (captain and keeper, playing conditions with the three buttons, weather within six days, line-up in batting order even with the side set to Alphabetical, call links, notes, bowling plan), Print Team Sheet, then move the club hours to 1 and a match start into the past to see the 403 ended state and the list emptying.
- **Then, on the owner's word, targeted tests per slice** (the queued list above), one full backend and UI run at the end, `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, the page-anatomy guard test, and the standards review.
- **Not run:** Playwright golden path (needs a second account; added to the smoke set only if the owner wants it), a real-printer check of the sheet, the Open-Meteo forecast on a physical phone.
