# Plan 165: Scorer (assigned to a match), a mobile-first view in the Player Hub

Implements `docs/specs/165-scorer-role.md` (draft, owner answers folded in 2026-12-05). Written after reading the spec, `CLAUDE.md`, the standards, spec 164 and the 164 code as built. After approval this file is copied verbatim to `docs/plans/165-scorer-role.md`.

## Context

Clubs score in an external app (CricClubs, Stumps) and need someone to set the match up there. Spec 164 gave a team manager a narrow, time-limited Hub view. A scorer needs the same kind of access tied to a **match**, with **no contacts, no plans, no notes**, and both sides' announced line-ups. The spec fixes the model (own `scorer_assignment` table, shared hours setting, `SCORER_ACCESS_ENDED`, separate `/account/scorer/*` tree, DTOs with no contact fields). This plan only decides order, files and agents.

Working rules carried over: build first, tests only on the owner's word; never run mvn in `backend/` (scratch copy, `KEYCLOAK_ISSUER_URI=http://localhost:8180/realms/cricketlegend`, DB `cricketlegend_platform_164` copy); hand-edit `backend/openapi/openapi.yaml`; `nvm use 22.12.0` for `ui/`; targeted tests per step, one full run at the end; compact shared `Button` only; UK spelling, no em dashes; Conventional Commits.

**Branching:** branch `feat/165-scorer-role` already exists and sits on `feat/164-team-manager` (PR #184 open, base `feat/163-announce-lineup-order`, PR #183 open). Build here; retarget the PR as the stack merges.

## Flags for the owner (defaults are what the plan builds)

1. **Opposition side needs one extra field.** `ScorerSideDto` as the spec lists it (`teamName, logo, announced, lineup`) cannot tell "not announced yet" from "the club holds no line-up for this team" (a match against another club). Showing "Team not announced yet" for an opposition the club will never hold would mislead. Default: add one boolean, `lineupOnRecord` (false for an opposition team with no `MatchSide`), so the UI shows only the team name and "No line-up held for this team". Additive; nothing else in the spec changes. This also confirms spec Open question 1 (no opposition line-up entry): **please confirm before slice C.**
2. **Shared pieces are extracted, not copied** (spec: "shared support code rather than copies"). 164's `buildLineup`, shirt precedence, playing conditions mapping and `validLink` are private to `TeamManagerMatchServiceImpl`. They are moved into `service.support` first, behaviour unchanged, 164's tests as the guard.
3. **Assign dialog: extract, do not add a "scorer mode".** A mode prop on `AssignTeamManagerDialog` would put scope, notes and kind conditionals around a scorer. Instead the person picker, email and name fields and the outcome message are extracted into shared components and a small `AssignScorerDialog` composes them. Same behaviour the spec describes.
4. **`InvitationLimiter` and `TeamManagerAssignmentServiceImpl.recentPeople` gain a dependency** on the scorer repository. Their constructors change, so existing tests that build them are updated.
5. **Open questions 2 to 6** (table, page tree, naming, error code, who can assign) are built as the spec's defaults; none is contradicted by the code.

## Reuse (do not rebuild)

Backend: `TeamManagerWindow.evaluate` (MATCH kind), `TeamManagerAccess` (pattern; `caller()` person resolution, `best`), `TeamManagerStrips` (pattern), `InvitationLimiter`, `PersonService.findOrCreatePerson`, `KeycloakProvisioningService.provisionAccount`, `TeamManagerEmailService` (pattern) and `email/team-manager-assigned.html`, `TeamManagerAccessEndedException` and its `GlobalExceptionHandler` mapping (pattern), `HttpsLink`, `MyFieldService.describe`, `MyLeagueMapper.toConditions`, `ProfileResolver`, `AccessService.sectionIdsFor` and `assertCan`, `ServerClock`.

Frontend: `TeamManagerPage` shell pattern, `TeamManagerMatchesPage` and `TeamManagerMatchCard` structure, `LineupRow`, `TeamManagerShowTeamPage` layout, `TeamManagerPlayingConditionsCard`, `TeamManagerLinksCard`, `TeamManagerStates`, `HubWeatherBadge`/`HubWeatherPanel`/`HubDirectionsButton`, `HubPageHeader`, `CompactToggleGroup`, `teamManagerStrip.ts`, `TeamManagerCell`, `activeProfile.ts`, the `AssignTeamManagerDialog` picker.

## Slice A0: extraction, no behaviour change (backend-builder)

1. New `service/support/SideLineupLoader` (`@Component`): loads a side's rows, shirt precedence (match squad, season squad, standing), captain, keeper, twelfth, in batting order, returning an internal `LoadedPlayer(profile, person, shirt, battingPosition, role, twelfth, captain, keeper)`. **It never builds contacts**; `TeamManagerMatchServiceImpl` maps `LoadedPlayer` to `TeamManagerPlayerDto` adding `TeamManagerContacts.of(...)`, the scorer maps it to a DTO with no contact fields. This makes a scorer contact leak impossible by construction.
2. New `service/support/PlayingConditionsReader` (or a static helper beside `MyLeagueMapper`): the `conditionsFor` mapping to `TeamManagerPlayingConditionsDto`.
3. `HttpsLink.validateForWrite(value, field)` for blank-clears, https-only; `TeamManagerMatchServiceImpl.validLink` calls it.
4. 164's existing tests run unchanged and must stay green (targeted: `TeamManagerMatchServiceIntegrationTest`, `MeTeamManagerIntegrationTest`).

## Slice A: backend (backend-builder)

1. **Migration `077-scorer-assignment.sql`** + include line in `db.changelog-master.xml` (use the `new-migration` skill): table, unique `(person_id, match_id)`, indexes, cascade from match, exactly as the spec.
2. **Domain and repository:** `domain/ScorerAssignment`, `ScorerAssignmentRepository` (by person, by match, by match ids, duplicate, `countInvitationsSince`, club ordered by created desc).
3. **`ScorerAccess`** (`service/support`): resolves the person from `Authentication` (suspended 403), `requireForMatch` (404 not assigned or other club, 403 `ScorerAccessEndedException`), `activeFor(personId)`, evaluation via `TeamManagerWindow.evaluate(MATCH, ...)` with the club's `team_manager_access_hours`. `ScorerAccessEndedException` (extends `RuntimeException`, code `SCORER_ACCESS_ENDED`) mapped in `GlobalExceptionHandler`; row added to the exception table in `docs/standards/backend.md`.
4. **Manager side:** `ScorerAssignmentService` + `Impl`, `ScorerAssignmentController` (`GET/POST /matches/{matchId}/scorers`, `DELETE /scorers/{assignmentId}`), DTOs (`AddScorerRequest`, `ScorerAssignmentDto` with no email or phone, result with `invitationFailed`), mapper. Entry gate `@access.hasAnyGrant`; the service asserts `SELECTION_MANAGE` or `MATCHES_EDIT` through **either side's section** (a `canAnyOf(sections)` helper). 404 other club, 409 duplicate, suspended, own removal. `ScorerEmailService` + `email/scorer-assigned.html` (after-commit, never throws). Shared `InvitationLimiter` extended to count scorer invitations.
5. **`recent-people` extension:** optional `matchId` query parameter widens reach to both sides' sections; "Assigned Before" also draws on `scorer_assignment`; reach scoping rules from 164's `recentPeople` unchanged.
6. **Strips:** `ScorerStrips` (batched, fixed statement count, ended assignments included) feeding `scorers: [{name, activeUntil}]` on `MatchDto` and `TeamSelectionSideDto` (update `MatchDto.withTeamManagers` siblings, `MatchMapper`, `MatchServiceImpl.toDtos`, `TeamSelectionServiceImpl`).
7. **Person side:** `MeScorerController` (`/api/v1/me/scorer`: `GET /matches`, `GET /matches/{matchId}`, `PUT /matches/{matchId}/links`), `ScorerMatchService` + `Impl` (hand-built `My*`-style DTOs, `Cache-Control: private, no-store`): `ScorerMatchSummaryDto`, `ScorerMatchDto`, `ScorerSideDto` (+ `lineupOnRecord`, Flag 1), `ScorerPlayerDto` (full name, shirt, batting position, `captain`, `wicketkeeper`, `twelfthMan`; **no contact, role-plan or notes fields**). Unannounced side: empty lineup. Line-up always in batting order. Links `PUT` validates both before setting either.
8. **Profiles:** `ProfileKind.SCORER`; `ProfileResolver` adds the "Match Scorer" card (clubless, landing `/account/scorer`) beside Team Manager; `MeAccessDto.scorer {active}` through `MeServiceImpl`.
9. **INFO audit lines** (ids and counts only) for assign, remove, read, link save.
10. **`backend/openapi/openapi.yaml`** by hand: all new paths, schemas, the `scorers` strip field, the `scorer` flag, the 403 `SCORER_ACCESS_ENDED` responses.

Order inside A: 1, 2, 3, 4 and 7 (core), 8, 5, 6, 9, 10.

## Slice B: manager screens (frontend-builder)

1. `api/scorerAssignmentApi.ts` (list, add, remove, hooks, keys, invalidation; model `teamManagerAssignmentApi.ts`); `scorers` added to `matchApi.ts` and `teamSelectionApi.ts` types; `useTeamManagerRecentPeople` takes an optional `matchId`.
2. Extract from `AssignTeamManagerDialog`: `PersonPickerFields` (the type-to-filter Autocomplete, email, first and last name) and the shared outcome message; the existing dialog uses them (its tests stay green). New `components/AssignScorerDialog/` (tsx, test, story, index): picker fields, helper "Access ends N hours after the match" with the club's hours, already-assigned list with kebab Remove (`ConfirmDialog`), warning that a scorer reads both teams' names and shirt numbers and no contact details.
3. Entries (hidden without permission): **Assign Scorer** in `MatchRowMenu` (Matches), `sideMenuItems` (Team Selection) and the Manage menu on `MatchDetailPage` (page-anatomy section 8). A shared `useAssignScorerDialog` hook beside `useAssignManagerDialog`.
4. **Strips:** a Scorer line next to the Team Manager line on `MatchCard`, `SelectionMatchCard`, `SelectTeamPage` and the `MatchTeamCard`/match view; a Scorer column is **not** added to the lists (spec asks only for strips). `utils/scorerStrip.ts` (or extend `teamManagerStrip.ts` with a shared formatter).
5. Club Profile: relabel the hours field **Team Manager And Scorer Access (Hours After Match)** (`TeamManagerAccessHoursField`).
6. Run the page-anatomy section 0 checklist before showing the owner.

## Slice C: the Hub Scorer view (frontend-builder)

1. **Types and chooser:** `meApi.ts` (`ProfileKind` `SCORER`, `MeAccess.scorer`), `utils/activeProfile.ts` (`/account/scorer` and below return `'SCORER:'`, before the generic `/account`), `ProfileSwitcher` label, route `/account/scorer/*` in `App.tsx`, account menu entry. `HUB_NAV` unchanged (guard test).
2. `api/scorerApi.ts` (keys `['me','scorer',...]`, `isScorerEnded(error)` for `SCORER_ACCESS_ENDED`, `useScorerMatches`, `useScorerMatch`, `useUpdateScorerLinks`).
3. `pages/view/scorer/`: `ScorerPage` (key-less `HubFrame` shell, menu My Matches), `ScorerMatchesPage`, `ScorerMatchCard` (both teams, date, time, venue, "Access ends ...", `HubWeatherBadge`), `ScorerMatchPage` (header: Show Team and Playing Conditions outlined, Get Directions on the date row as in 164; weather panel; playing conditions card; **Teams** section with `ScorerSideCard` per side; `TeamManagerLinksCard`), `ScorerShowTeamPage` (reuses the extracted Show Team rows, plus the side `CompactToggleGroup`), ended and empty states.
4. **Small generalisations (tested):** `LineupRow` gains a prop that omits the contact lines (default unchanged); `TeamManagerLinksCard` takes its save mutation as a prop (the team manager caller passes `useUpdateTeamManagerLinks`); `TeamManagerShowTeamPage`'s row list becomes a presentational `ShowTeamRows` used by both pages.
5. Home card for the next match (least essential, built last).
6. Hub copy: no "you"; full names.

## Docs (same PR)

`docs/roadmap.md` row "Scorer role" (deferred: native scoring role extending 100 to 104 and 135, standing or bulk assignment, opposition line-up entry, scorer printing); `docs/architecture.md` Mermaid (Person, Match, `SCORER_ASSIGNMENT`); `docs/standards/backend.md` exception row and a short "Scorer (spec 165)" note (no contact fields by construction); `docs/mockups/scorer-round1-mockup.html` before slice C, as 164 did.

## Order, branches and agents

Slices in order A0, A, B, C, each its own commit. `backend-builder`: A0 and A. `frontend-builder`: B and C (B can start once A's DTO shapes are in `openapi.yaml`). Owner hand-checks on the Irene copy after each slice. Then, on the owner's word: `test-writer` (backend: migration, `ScorerAccess` window and access tables, assignment service rules including reach and limiter, picker reach, `ScorerMatchServiceIntegrationTest` with the exact JSON key set and key absence list, permission matrix rows, `ProfileResolverTest`/`MeServiceImplTest`/`InvitationLimiter` updates; UI: pages, dialog, strips, `activeProfileKey`, absence of any `tel:` link or Print Team Sheet, stories for `ScorerSideCard`, `ScorerMatchCard`, `AssignScorerDialog`), then `standards-reviewer`, one full backend and UI run, `/review`, PR.

## Verification

- **Owner function check first (no automatic tests):** scratch backend from a copy, sign in as a club manager, assign a stand-in as Match Scorer (new and existing email, picked from the picker), sign in as that person at 375 px: My Matches, match page (both sides, shirt numbers, C and W/K, playing conditions, weather, links edit), an unannounced side shows "Team not announced yet", no phone icon or number anywhere, Show Team with the side switch and Back; move the club hours to 1 or the match into the past for the 403 ended state.
- **Then, targeted tests per slice** (queued above), `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint` (read the error count, not only the tail), the page-anatomy guard test, one full backend and UI run, standards review.
- **Not run:** Playwright golden path (needs a second account; stays deferred as in 164), a real CricClubs or Stumps session.
