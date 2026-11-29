# Plan 161: Communication

Implements `docs/specs/161-communication.md` (approved 2026-11-29). Branch `feat/161-communication` (cut from `origin/master`; spec already committed there). No PR until the owner has hand-checked all three slices.

## Context

Managers cannot message anyone inside the platform: `/manage/communication` and `/manage/notifications` are "Coming soon" placeholders. The spec fixes the whole shape (tables, rules, endpoints, screens). This plan only says where each part goes, in what order, and who builds it. The nearest existing feature to copy is the photo gallery (spec 157), which has the same pair of surfaces: a manager controller under `/manage/clubs/{clubId}/...` and a held-player Hub controller under `/me/players/{playerKey}/...`.

## Corrections and additions to the spec (found while planning, to be written into the spec in step 0)

These do not change entities, API shapes or scope rules; they fix claims in the spec that the code does not support, plus the owner's new Hub menu decision (2026-11-29).

1. **Player picker.** The spec said `GET /manage/clubs/{clubId}/players?search=` exists. It does not: `PlayerController.list` returns an unpaged `List<PlayerDto>` filtered by `sectionId` and needs `PLAYERS_VIEW` (`controller/PlayerController.java:58`). Plan: the Player audience picker reuses that list (optionally narrowed by section) in a searchable `Autocomplete`, as other pickers do (`SquadPlayerPicker`). Every built-in role that has Send also has Players View. Rule 5 still re-checks on the server.
2. **Current season (spec rule on TEAM audience, decision 3).** The shared rule already exists: `SeasonResolution.currentSeasonId(seasons)` (`service/support/SeasonResolution.java`): the season containing today, else the most recently created, else null. Reuse it (principle: reuse before you write). A team message is refused only when the club has **no seasons at all** (empty audience, rule 2). The spec's mention of a "club time zone helper" is wrong: none exists (spec 152 is still open); `SeasonResolution` uses `LocalDate.now()`.
3. **Hub menu (new owner decision, 2026-11-29).** `hubNav.ts` is capped at seven top-level items by `hubNav.test.ts`. The owner decided:
   - **Media is removed as a top-level item; its children move into Club** as `club.gallery` and `club.social` (labels Gallery and Social Media). Club order becomes: Club info, Gallery, Social Media, Field Directory, Bookings, Other Services (Gallery and Social Media directly after Club info; confirm order at hand-check).
   - **Availability becomes Polls**: top-level `polls` ("Polls") with one child `polls.availability` ("Availability", carries the `openPolls` pill, which bubbles up to Polls). Room for more poll types later.
   - **A new top-level "Notifications" item** (leaf, id `notifications`) opens the messages page, with an unread pill. The spec called this item "Messages"; it is **Notifications** in the Hub menu and page header. The API paths and tables keep the name `messages` (they are the data). Note the manager side's header bell and spec 079 wording also say Notifications; that is consistent.
   - Result: Polls, Schedule, Results, Stats, Notifications, Club, Profile = seven. `account` stays route-only.
   - **Old links keep working.** Ids and paths change (`/availability` becomes `/polls/availability`, `/media/gallery` becomes `/club/gallery`, `/media/social` becomes `/club/social`), so add redirects from the three old paths (keeping query and hash, e.g. `#poll-p1`), and update every `hubPath(key, 'availability')` caller.
4. **Hub paging.** No existing Hub or manager list keeps its page number in the URL (the gallery and Results use Load More). The spec asks for Previous/Next with the page in the address, so build **one** shared `ServerPager` component used by both lists (story and component test required).
5. **Manager nav gate.** `managerNav.ts` gates Communication with `AVAILABILITY_MANAGE` today; change to `COMMUNICATION_VIEW`.

## Reuse (do not rewrite)

- `AccessService.sectionIdsFor`, `.can`, `.assertCan`, `.sectionAndDescendantIds` (`config/AccessService.java`); the section-scoped list pattern in `TeamServiceImpl.listByClub`.
- `MyPlayerAccess.resolve(authentication, playerKey)` for all Hub endpoints (club comes from the held player, never the request), and the `noStore(...)` response helper in `MePlayerGalleryController`.
- `SeasonResolution.currentSeasonId`, `PlayerSectionRepository.findBySectionIdIn`, `TeamSquadMemberRepository.findByTeamIdAndSeasonId`, `PlayerProfileRepository` (active players by club).
- `Page`/`Pageable` for both lists (backend standard); `Permission` enum pattern (`AVAILABILITY_MANAGE` and `AVAILABILITY_VIEW` is the model); `064-access-roles.sql` role ids for seeding (1 Manager, 2 Coordinator, 3 Team Manager, 4 Scorer, 5 Viewer, `00000000-0000-4000-a000-00000000000N`).
- UI: `ListToolbar`, `RecordCard`, `RecordFormScreen`, `ConfirmDialog`, shared compact `Button`, `CompactToggleGroup`, `SectionTreeSelect`, `HubPageHeader`, the `openPolls` pill mechanism in `hubNav.ts`.

## Steps

Working rules from the owner: **build first, tests only after the owner has checked function** (no vitest or `tsc` after UI edits until told); never run Maven in `backend/` (it crashes the IntelliJ-run app): verify compilation in an rsync'd scratch copy; regenerate `openapi.yaml` by hand.

### Step 0: Spec update (me, now)
Write corrections 1 to 5 into `docs/specs/161-communication.md` (UI Requirements, Rules, Acceptance 14) and note the Hub menu change in spec 121's nav description if it names Media or Availability. Commit.

### Slice 1: Backend and permissions (`backend-builder`)
1. `db/changelog/v1/073-communication.sql` exactly as in the spec (tables, check constraint, three indexes) **plus** the role seeding: Manager, Coordinator, Team Manager get `COMMUNICATION_VIEW` and `COMMUNICATION_SEND`; Viewer gets View only; Scorer none (rows for the implied View stored with Send, as 064 does). Register in `db.changelog-master.xml` after `072`.
2. `domain/Permission.java`: `COMMUNICATION_VIEW`, `COMMUNICATION_SEND` (section reach, Send implies View).
3. `domain/Message.java`, `MessageRecipient.java` (composite id), `MessageAudienceType.java`.
4. `repository/MessageRepository.java`, `MessageRecipientRepository.java`: custom queries for the manager list (rule 6), Hub list (all/unread), unread count, read, read-all, "read by N of M" counts (batched, not per row).
5. `service/support/MessageAudienceResolver.java` (club, section with descendants, team via `SeasonResolution`, player; active players only).
6. `service/MessageService` + `impl/MessageServiceImpl` (list, get, audiences, send, delete; rules 3, 5, 6, 7); `service/MyMessageService` + `impl/MyMessageServiceImpl` (Hub list, summary, read, read-all; rule 8, by `MyPlayerAccess`).
7. DTOs `MessageSummaryDto`, `MessageDto`, `SendMessageRequest`, `MessageAudiencesDto`, `MyMessageDto`, `MyMessagesSummaryDto`; `mapper/MessageMapper` (MapStruct) for manager DTOs; Hub DTOs hand-built in one private method (allowed by backend.md).
8. `exception/MessageAudienceEmptyException` (extends `ValidationException`), `MessageNotFoundException` (extends `NotFoundException`); `GlobalExceptionHandler` needs no new mapping.
9. `controller/MessageController` (`/api/v1/manage/clubs/{clubId}/messages...`, `@PreAuthorize` with `COMMUNICATION_VIEW`/`SEND`) and `controller/MePlayerMessagesController` (`/api/v1/me/players/{playerKey}/messages...`, no `@PreAuthorize`, service resolves access).
10. `backend/openapi/openapi.yaml`: add the new paths and schemas by hand, following the gallery entries.
11. Compile-check in the scratch copy (`mvnw -o compile`), not in the live checkout.

### Slice 2: Manager UI (`frontend-builder`)
1. `auth/permissions.tsx`: add the two keys. `pages/manage/access/accessGrantFormat.ts`: `PERMISSION_GROUPS`, `ROW_LABELS`, `ROW_KEYS` rows for Communication (Roles grid).
2. `api/messageApi.ts`: types mirroring the DTOs, keys `['managed-club', clubId, 'messages', ...]`.
3. New shared `components/ServerPager/` (component, story, test later, `index.ts`): Previous, "Page n of m", Next, "a to b of N"; page in the URL.
4. `pages/manage/communication/CommunicationPage.tsx` (list per spec UI), `MessageDialog` (view), `ComposeMessagePage.tsx` (`RecordFormScreen`, `/manage/communication/new`); delete through `ConfirmDialog`.
5. `App.tsx`: replace the `communication` placeholder with the real routes; remove the `notifications` route. `ManagerShell.tsx`: `notificationsTo="/manage/communication"`; `managerNav.ts`: gate on `COMMUNICATION_VIEW`.
6. Edit `docs/specs/079-manager-shell-and-overview.md` (lines 55 and 111) so Notifications points at Communication; add the two roadmap items to `docs/roadmap.md`.
7. Run the page-anatomy section 0 checklist on both screens before showing the owner.

### Slice 3: Hub UI (`frontend-builder`)
1. `hubNav.ts`: restructure `HUB_NAV` as in correction 3 (Polls with the Availability child, Notifications leaf with a new pill source `unreadMessages`, Media removed, Club gains Gallery and Social Media); extend `HubPillSource`/`HubPillCounts`, `bubblePill` label ("n unread"); update the `fallback` at the `availability` lookup (~line 199) and the "Back to menu" target (~line 298); update the header comment.
2. `MyPlayerPage.tsx`: new section branches for `polls.availability`, `notifications`, `club.gallery`, `club.social`; supply `unreadMessages` from the summary query in `counts`; redirects for the three legacy paths; update the `hubPath(key, 'availability')` callers (`MyPlayerPage.tsx`, `HubMatchRow.tsx`, `hubNav.ts`) and the ticker routes (`tickerRoute.ts`, `tickerItems`) to the new path.
3. `pages/view/myPlayers/HubNotifications.tsx`: All/Unread toggle, Mark All Read, expand-to-read rows, `ServerPager`, empty states. Hub copy rule: no "you".
4. Hub phone Menu sheet picks the new items up from `HUB_NAV` automatically; check it.

### After the owner has checked each slice
`test-writer` adds the tiers in the spec's Test Plan (unit, Testcontainers integration with no ambient transaction, permission-matrix rows in `PermissionMatrixIntegrationTest` and `AccessServicePermissionsTest`, controller paging tests, Vitest, story, one Playwright golden path); update the existing nav tests that pin the old Hub menu (`hubNav.test.ts`, `HubMenu.test.tsx`, `hubBack.test.ts`, `MyPlayerPage.test.tsx`, `MyPlayerPage.back.test.tsx`, `HubMatchRow.test.tsx`, `tickerRoute.test.ts`, `tickerItems.test.ts`). Then `standards-reviewer`, one full backend and UI run (UI: `npx tsc -p tsconfig.app.json --noEmit` and `npm run lint`, after `nvm use 22.12.0`), then the PR.

## Verification

- Backend: scratch-copy compile after slice 1; after tests, `LayeringRulesTest` and the architecture package, the new integration tests, and the full suite once at the end.
- Hand-check (owner) per slice against the real app on dev: slice 1 via an API client or the manager UI once slice 2 exists; slice 2 as a manager (club-wide and a section-only grant: audience options differ, a club message is visible but not deletable by the section manager); slice 3 as a parent and as a player with their own login: unread dot, open marks read, Mark All Read, All/Unread, paging past 20 messages, and the old `/availability` and `/media/...` links redirecting.
- Golden path: manager sends a section message, the parent opens it in Notifications, the manager list then shows "Read by 1 of N".

## Risks to watch

- The Hub id and path renames touch many tests and links; the redirects and the full Hub test run at the end are the safety net.
- `ServerPager` is new shared UI: it needs the story and component test before the PR.
- Seeding permissions into built-in roles is the first migration to do this (064 seeded everything); confirm with the permission matrix test that existing grants are unaffected.
