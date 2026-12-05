# 165: Scorer (assigned to a match), a mobile-first view in the Player Hub

**Depends on:** `164-team-manager.md` (**branch `feat/164-team-manager`, PR #184 open, not yet merged**; this spec reuses its pieces by name and cannot be built until 164 is on `master`, or is built on that branch), `001-tenancy-identity-model.md` (`Person`, club isolation), `016` (`provisionAccount`, bridge by verified email), `029` (`MatchSide`), `035` (reach), `040`/`076` (team selection, announce), `119` (profiles and the chooser, `POST /api/v1/me/activate`), `135` (Hub match view, `MyMatchDto`), `148` (Hub settings on the club profile), `150-managers-and-access-grants.md` (`Permission`, invitations, `InvitationLimiter`), `153` (the sheet), `163` (`showBattingOrder`), `docs/standards/page-anatomy.md`. Later place a native scoring role would extend: `100` to `104` (match results, scorecard, import) and `135` (the LiveScore seam).
**Status:** built 2026-12-05 on `feat/165-scorer-role`; the rules below are Decided (owner, 2026-12-05). Originally drafted pending owner review. Drafted 2026-12-05 from the owner's brief of the same day. The owner answered the open questions on 2026-12-05 and all of those are now **Decided** Rules (14, 15, 1, 4, 12, 13, 19 and the no-printing Non-goal). What remains marked **Proposed** or in Open questions are design choices the owner has not yet confirmed.

## Problem & Goals

Many clubs score a match in an **external** application (CricClubs, Stumps) and need someone, often a parent or a volunteer, to set the match up there: both teams, the players, the shirt numbers, who captains and who keeps, the overs and the rules. Today that person must be phoned or sent a screenshot, or is given a manager login that shows far more than they need. Spec 164 solved the same problem for a team manager (a narrow, time-limited, phone-first view in the Player Hub); a scorer needs the same kind of access, but tied to a **match** rather than a team, and with **no contact numbers, no plans and no notes**.

Spec 150 already has a built-in grant role called **Scorer** ("enters results on the day": Players View, Teams View, Matches View, Results Edit, Stats View). That is a `/manage` grant for people who capture results in this application. **This spec is a different thing** (an assignment to one match, no `/manage` access, no permission) and the naming clash is handled in Terminology and Open question 4.

**Goals**
- A person can be assigned as Scorer of a single **match**, one or several people per match.
- A **mobile-first Scorer view inside the Player Hub** shows the assigned matches and, per match, the match information, the **playing conditions** and **both teams** with their line-ups, shirt numbers and captain and wicketkeeper markers, and a **Show Team** button (spec 164 Rule 21). Nothing else.
- **No contact information, no batting plan or bowling plan, no notes** are ever sent to a scorer.
- Access **ends by itself** a set period after the scheduled match start (the club's existing hours setting), enforced by the server on every request.
- The assignment is made with the **same Assign dialog, person picker, invitation flow and rate limit** as spec 164, and shows on the match strips.

## Non-goals

- **Scoring in this application.** **Decided (owner, 2026-12-05):** there is **no in-app scoring now and none is in scope**. The scorer reads the team information here and keys it into the **external** application. Nothing in this spec reads from, writes to or links to a scoring application beyond the existing match scoring and streaming links (Rule 12).
- **A native scoring role later.** The in-app scorecard (specs `100` to `104`) and the LiveScore seam (spec `135`) are the later place a native scoring role would extend (a scorer who enters the ball by ball record here). That is a separate spec; this one does not create a seam for it, a table for it or a permission for it.
- **Printing the team sheet.** **Decided (owner, 2026-12-05):** the scorer has the Show Team button only. No Print Team Sheet, no PDF of the line-up, no squad page.
- **Contact numbers, email, date of birth, address, medical details, photos, parent contacts, person ids.** Never part of this view (Rule 6).
- **The batting plan, the bowling plan and the assignment notes** of spec 164 (Rules 16 and 17). Never part of this view.
- **A standing scorer** (for a team, a season or a league). The assignment is to one match only; a club that scores every match uses a manager grant or assigns several matches. A bulk "assign to every match" is later.
- **Editing the line-up, the side, results or availability.** The one exception is the match's scoring and streaming links (Rule 12).
- **Changes to spec 150.** No new role, permission, grant or scope, and the existing Scorer role is untouched.
- **A second access-hours setting.** The scorer shares the club's existing one (Rule 4).
- **A new weather source, push or SMS notification of an assignment.** The existing invitation and "access given" emails are the only messages.
- **Opposition players the club does not hold.** For a match against another club the system holds no opposition line-up (Open question 1), and this spec does not add a way to enter one.

## Terminology (binding on UI copy)

- **Scorer** (in the Hub view, the strip and the Assign dialog the label is **Match Scorer** until the owner decides Open question 4): a person assigned to **one match** to set it up in an external scoring application.
- **Assignment**: the record linking a person and a match (`scorer_assignment`). Not a `RoleAssignment`, not a spec 150 grant and not a `team_manager_assignment`.
- **Scorer grant**: the spec 150 built-in role named Scorer. Unrelated to an assignment except that one person may hold both (Rule 3).
- **Show Team**: spec 164 Rule 21's large batting-order page, reused.

## Rules (**Decided** unless marked Proposed)

1. **Assigned to a match, not a team; several scorers allowed (Decided, owner brief and 2026-12-05).** An assignment names one match of the club. **Several scorers per match are allowed.** The same person twice on the same match is a 409 naming the existing assignment.
2. **Two questions kept apart (as 164 Rule 1).** An assignment answers "which match may this person set up", and drives the Scorer view in the Hub. It gives **no `/manage` access and no `Permission`**. A scorer has no `/manage` access at all.
3. **Roles stack.** A scorer who is also a club manager, a section manager, a Scorer grant holder or a team manager keeps every one of those rights and sees each view under its own rules; the Scorer view is simply one more reason to see a match. Holding a Scorer assignment never narrows or widens another route.
4. **Active window, shared hours setting (Decided, owner, 2026-12-05; reuses 164 Rule 3 for kind MATCH).** Evaluated by the server at request time, never stored as an expiry: from creation until the **scheduled start of the match plus the club's access hours**. The scorer **shares the one existing setting**, `club_profile.team_manager_access_hours` (default 24, 1 to 168); the Club Profile label is updated to cover both (**Team Manager And Scorer Access (Hours After Match)**). A reschedule moves the window. A **cancelled match** (`match.active = false`) ends the access at once. Computed by calling the existing `TeamManagerWindow.evaluate(MATCH, ...)`, not a copy.
5. **What a scorer sees: only the assigned match, only inside the window.** The match (both sides' names and logos, date, time, venue, directions, league and season), the **playing conditions**, the weather forecast, the scoring and streaming links, and **each announced side's line-up** (name, batting order, shirt number, captain and wicketkeeper markers; Rules 14 and 15 and Open question 1). Nothing of any other match, any squad outside the sides, any other team. The comparison table below is binding.
6. **Privacy (binding).**
   - No email, phone, date of birth, address, medical detail, person id or parent or guardian contact of any player appears in **any** scorer response or log line. The scorer DTOs have **no contact fields at all**, so a mapping mistake cannot leak one (a test asserts the exact JSON key set and the absence of any key matching `phone`, `email`, `contact`, `dateOfBirth`, `address`, `medical`, `personId`).
   - Names are **full names** (the scorer types them into another system; owner brief). The initials rule of spec 114 applies to shares, not to this view. Junior names are shown because the scorer is a signed-in, assigned person inside the Hub (the owner's rule for the logged-in Hub); they never appear in an export or a public page.
   - **Logs carry ids and counts only** (assign, remove, a match read): never a name, number or email.
   - Every scorer response is `Cache-Control: private, no-store`.
   - **Access ends server side on every request** (Rule 4); a hidden button is never the control. A cancelled match ends access at once.
   - **A scorer sees only the matches assigned to them and only inside the window.** Another match, or one with no assignment, is a 404; after the window or on a cancelled match it is a 403 `SCORER_ACCESS_ENDED`.
7. **Error code (Proposed, Open question 5).** An assigned scorer outside the window gets **403 with the code `SCORER_ACCESS_ENDED`**, a new `ScorerAccessEndedException` that follows `TeamManagerAccessEndedException` (extends `RuntimeException` directly, mapped in `GlobalExceptionHandler`, added to the exception table in `docs/standards/backend.md` in the same PR). Reusing `TEAM_MANAGER_ACCESS_ENDED` was rejected because the client would have to read the URL to choose its words ("Access to this match has ended" is shared, but the link back goes to a different list) and because a later change to one role's ended behaviour must not touch the other.
8. **Who can assign (Proposed, Open question 6).** `SELECTION_MANAGE` **or** `MATCHES_EDIT`, held through the section of **either** of the match's teams (the reach rule of spec 035: a caller who can reach a side's section may assign; wrong club is 404, no reach is 403). Assigning grants no permission, so spec 150's hold-what-you-give rule has nothing to compare. Anyone who could assign can remove; a person may remove their own scorer assignment, since a scorer holds no permission and cannot lock anyone out (owner decision 2026-12-05; differs from spec 164). Removing ends access at once.
9. **Anyone can be assigned** by email and name, an existing `Person` or a new one (`findOrCreatePerson`, the same call 164 uses, linking by email and never overwriting a name). An account that does not exist gets **one invitation** through spec 150's mechanism and **the shared `InvitationLimiter`** (the one counter that already counts access grants and team manager assignments together, 20 per club per day; a scorer assignment is counted too, no second limiter). An existing account gets the short "access given" email naming the match and when access ends. A suspended person cannot be assigned (409). A Keycloak failure keeps the assignment with `invitationFailed: true`, as in 164.
10. **The picker is 164's, with a wider reach (Proposed).** The Assign dialog offers **Find A Club Manager Or Someone Used Before**: type to filter by name or email, two groups (**Club Managers**; **Assigned Before**, here people this club has assigned as team managers **or scorers**, most recent first, at most 30), name and email only, no suspended people, one row per person. Reach is scoped as 164's `recentPeople`: a club-wide caller sees club-wide grant holders; a section-scoped caller sees only grant holders and previously assigned people within **either of the match's teams' sections** and the sections they can reach. The picker never widens who the caller can see.
11. **Audit.** Assign, remove, each match read and each link save write one INFO line with ids and counts only.
12. **The scorer may edit the scoring and streaming links (Decided, owner, 2026-12-05).** The scorer can set or clear the match's `scoringUrl` and `streamingUrl` from the match page, exactly as 164 Rule 20 (https only, 1024 characters, blank clears, authorised by the same active assignment as the read, nothing else on the match is editable). The reason is the same: the links are the match-day tools and a scorer who has just set the match up is the natural person to paste the live scoring link. The Hub match DTO is untouched.
13. **Show Team (Decided).** The match page header has a **Show Team** button, the same as 164 Rule 21: a page of its own, `/account/scorer/matches/{matchId}/show`, with a simple Back, showing the side **in batting order** (twelfth man last) in large type, each row sharing the screen height equally, shirt number and the C and W/K markers, no buttons beyond Back. A scorer sees two sides, so the page offers a **side switch** (a `CompactToggleGroup` with the two team names) that shows one side at a time; the default is our team (the first side) in a derby. It reads the match the page already loaded, fetches nothing and stores nothing. It is the **only** team output: there is no printing (Non-goals).
14. **Only announced sides are shown (Decided, owner, 2026-12-05).** A scorer sees a side's line-up **only when that side is announced**; an unannounced side shows **Team not announced yet** and no names, no numbers and no markers (the server sends none, so they cannot be recovered from the response). The announced line-up is always in batting order for a scorer (the same reason as 164 Rule 7: the scoring application needs the order; `showBattingOrder = false` governs parents' Hub pages only).
15. **Shirt numbers and the captain and wicketkeeper markers are shown (Decided, owner, 2026-12-05).** A scorer sees each player's shirt number (match squad number, then season squad number, then standing number, the precedence 164 uses) and the **C** and **W/K** markers, on the match page and on Show Team. The markers carry no call button and no contact (Rule 6).
16. **Playing conditions (reuse).** The match page carries the playing conditions of the match's league and season exactly as 164 Rule 19 (fact tiles, View Full Document, Download PDF, Download Summary, the empty-state wording, a Playing Conditions header button that jumps to the card). The conditions are public league rules, add no personal data and no access rule of their own.
17. **Weather (reuse).** As 164 Rule 18: the Hub's `useMatchWeather`, `WeatherBadge` and Match Brief panel, computed in the browser from the field's coordinates, nothing stored, nothing shown out of range.
18. **Names in copy.** No "you" in copy (the viewer may be a parent or a volunteer), first names only where a sentence needs one.
19. **Where a scorer is assigned (Decided, owner, 2026-12-05).** **Assign Scorer** is an item in the match row menu on **Matches** and on **Team Selection**, and in the Manage menu on the **match view page**. The Matches and Team Selection cards and the Select Team page show a **Scorer** line in the strip beside the Team Manager line (every scorer named, comma-separated, with the label "Scorers" when there are several (owner, 2026-12-05), an en dash when nobody; ended assignments still show).

## What a scorer sees against what a team manager sees (binding)

| Item | Scorer (this spec) | On-the-day team manager (164) |
|---|---|---|
| Assigned to | One match, either side | One match, one of our teams |
| Other matches | None | None (a standing manager sees the team's season) |
| Match info (date, time, venue, directions, league, season) | Yes | Yes |
| Playing conditions (tiles, document, summary) | Yes | Yes |
| Weather forecast | Yes | Yes |
| Scoring and streaming links, read and set | Yes (Rule 12) | Yes (Rule 20) |
| Our line-up in batting order, shirt numbers, C and W/K markers | Yes, announced only (Rules 14 and 15) | Yes (also when not announced) |
| The other side's line-up | Yes where the club holds one and it is announced (a derby); otherwise the team name only (Open question 1) | No |
| Captain and Wicketkeeper card with call buttons | **No** (markers only, no call) | Yes |
| Contact names and phone numbers, parent or guardian numbers | **No** | Yes |
| Email, date of birth, address, medical, person id | No | No |
| Bowling plan | **No** | Yes |
| Batting plan (selection order guidance) | **No** | Not applicable |
| Notes from the club | **No** | Yes |
| Squad page | **No** | Standing only |
| Print Team Sheet | **No** | Yes (Selected Side) |
| Show Team | Yes (both sides) | Yes (our side) |
| `/manage` access | **No** | No |
| Window | Match start plus the club's hours (the same setting) | Match start plus the club's hours |

## User Stories

- As a **club manager or selector**, I can assign a person as Scorer of one match, even someone without an account, so that the match can be set up in the scoring application without sharing a manager login.
- As a **club manager**, I can assign more than one scorer to a match, so that a second person can cover if the first is late.
- As a **Scorer (often a volunteer or a parent)**, I open the Hub on my phone and see the match, the playing conditions and both teams' line-ups with shirt numbers and the captain and wicketkeeper, so that I can set the match up in CricClubs or Stumps.
- As a **Scorer**, I tap Show Team to see a side in large type in batting order, so that I can read it out or copy it across without squinting at a small screen.
- As a **Scorer**, I can set or clear the scoring and streaming links, so that the link I have just created is on the match for everyone.
- As a **club manager**, I know a scorer never sees a phone number, a plan or the club's notes, so that I can give the access to a volunteer.
- As a **club manager**, I see who is assigned as Scorer on a match and can remove them, so that nobody keeps access they should not have.
- As a **club manager who is also a scorer**, I keep my normal `/manage` rules and have a link to the same phone view.
- As a **parent with no role on the match**, nothing changes.

## Data Model Changes

Latest applied migration is `076-match-side-bowling-plan.sql` (the master changelog's last include), so the next is `backend/src/main/resources/db/changelog/v1/077-scorer-assignment.sql`, included in `db.changelog-master.xml` after `076`. Never edit an applied migration.

**Decision (Proposed, Open question 2): a separate table, not a new kind on `team_manager_assignment`.** Reusing 164's table with a `SCORER` kind and a nullable `team_id` was rejected because:
- `team_id` is `NOT NULL` and `ck_tma_scope` ties each kind to exactly one scope column; a team-less row means relaxing the CHECK for one kind and the column, weakening the integrity every Team Manager row relies on.
- `ux_tma_scope` is `(person_id, team_id, kind, COALESCE(season_id, league_season_id, match_id))`; with a null `team_id` the unique index no longer prevents a duplicate (Postgres treats nulls as distinct), so it would have to be rebuilt as two partial indexes.
- Every existing read (`TeamManagerAccess.covers` uses `a.getTeamId().equals(...)`, `TeamManagerStrips`, `recentPeople`, the squad and standing reads) would need to filter the new kind out. One missed filter would hand a scorer a team manager's contacts, plans and notes, which is exactly the privacy failure this spec forbids. A separate table makes that impossible by construction.
- The two roles differ in what they carry (no notes, no team, no standing scope).

The cost is a second small repository and one more union in the invitation and picker code, accepted for the isolation.

```sql
CREATE TABLE scorer_assignment (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id              UUID        NOT NULL REFERENCES club(id),
    match_id             UUID        NOT NULL REFERENCES match(id) ON DELETE CASCADE,
    person_id            UUID        NOT NULL REFERENCES person(id),
    granted_by_person_id UUID REFERENCES person(id),
    invitation_sent_at   TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ux_scorer_person_match UNIQUE (person_id, match_id)
);
CREATE INDEX ix_scorer_match  ON scorer_assignment (match_id);
CREATE INDEX ix_scorer_person ON scorer_assignment (person_id);
CREATE INDEX ix_scorer_club   ON scorer_assignment (club_id, created_at DESC);
```

`granted_by_person_id` is the brief's `granted_by`, named as 164 names it. No `team_id`, no notes column. `club_id` is checked equal to the match's club in the service. Deleting a match removes its assignments (cascade, as 164's MATCH rows).

No change to `club_profile` (Rule 4: the scorer shares `team_manager_access_hours`). `ProfileKind` gains `SCORER`: a person with at least one **active** scorer assignment gets one clubless **Match Scorer** card (landing `/account/scorer`), resolved in `ProfileResolver` beside the Team Manager card. `Person`, `RoleAssignmentRole` and spec 150's tables are not touched.

## API Contract

Manager side, under `/api/v1/manage/clubs/{clubId}`. The controller annotation is only the entry gate (`@access.hasAnyGrant`); the real check is in the service through `AccessService` with reach through both sides' sections (Rule 8). `openapi.yaml` is regenerated by hand.

| Endpoint | Needs | Purpose |
|---|---|---|
| `GET /matches/{matchId}/scorers` | `SELECTION_VIEW` or `MATCHES_VIEW` through either side's section | Assignments for the match (name, "Invited" flag, active-until). No email, no phone. |
| `POST /matches/{matchId}/scorers` | `SELECTION_MANAGE` or `MATCHES_EDIT`, with reach (Rule 8) | Body `{ email, firstName, lastName }`. Finds or creates the `Person`, invites or notifies (Rule 9), saves. 400 invalid, 403 permission or reach, 404 match not in the club, 409 duplicate or suspended, 429 limit. A Keycloak failure keeps the assignment with `invitationFailed: true`. |
| `DELETE /scorers/{assignmentId}` | as `POST`, with reach | Remove. 404 another club's. |
| `GET /team-managers/recent-people` (164) | as 164 | Extended (Rule 10): `Assigned Before` also draws on `scorer_assignment`, with the reach rule widened to either side of the match when a `matchId` query parameter is sent. Same `TeamManagerPersonDto` (name and email only, the one manager-side exception to the no-email rule, because the assigner types that email anyway). |
| `GET /matches/{matchId}` and Team Selection reads (existing) | as today | The match and side DTOs gain `scorers: [{ name, activeUntil }]` for the strip (Rule 19), loaded in one batched call per page (a `ScorerStrips` helper mirroring `TeamManagerStrips`, fixed statement count). |
| `GET /club-profile/hub-settings` and `PUT` (148, 164) | `CLUB_SETUP_EDIT` | Unchanged; the existing `teamManagerAccessHours` is relabelled in the UI (Rule 4). |

Person side, under `/api/v1/me/scorer`. Authorised only by an **active** scorer assignment for the caller's `Person`, resolved from the session by a new `ScorerAccess` component (a sibling of `TeamManagerAccess`, calling `TeamManagerWindow.evaluate`), never from a client-supplied person. Not under a held-player key.

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /api/v1/me/activate` (119) | authenticated | Gains `scorer: { active: boolean }` and a `SCORER` profile, as 164 added `teamManager`. No ids. |
| `GET /api/v1/me/scorer/matches` | an active assignment | The caller's matches inside the window, soonest first, each with the two team names and logos, date, time, venue and `accessEndsAt`. No players. |
| `GET /api/v1/me/scorer/matches/{matchId}` | active assignment for that match | The match; both sides (`ScorerSideDto`: team name, logo, `announced`, `lineup`: position, full name, shirt number, `captain`, `wicketkeeper`, `twelfthMan`; `lineup` is empty for an unannounced side, Rule 14); the **playing conditions** (the same `TeamManagerPlayingConditionsDto` shape, read through the same league playing-conditions logic); the field location fields for weather and directions; `scoringUrl` and `streamingUrl`; and `accessEndsAt`. **No contact, plan or notes fields exist in the DTOs.** 404 if not assigned, 403 `SCORER_ACCESS_ENDED` after the window or on a cancelled match. |
| `PUT /api/v1/me/scorer/matches/{matchId}/links` | active assignment for that match | Body `{ scoringUrl, streamingUrl }` (blank clears, https only, 1024 characters), the shared `HttpsLink` validation (Rule 12). Returns the match DTO. Same 404 and 403 as the read. |

All responses are `Cache-Control: private, no-store`, built by hand in one private method per response using `ServerClock` (the `My*` read-service exception in `docs/standards/backend.md`). The `me/**` namespace is used for the same reason as 164 (`/manage` URL access is for club grants). Nothing is cached across requests. The service reuses 164's loaders (the side and line-up reading, the shirt number precedence, the playing conditions mapping, `HttpsLink`) through shared support code rather than copies; where 164's code is private to `TeamManagerMatchServiceImpl` the plan extracts it into a `service.support` helper first (the "shared logic lives in one place" rule), without changing 164's behaviour.

## UI Requirements

**Mobile-first at 375 px.** One column, no horizontal scroll, 44 px touch targets, full-screen dialogs on a phone. Every button is the shared compact `Button` and every switch a `CompactToggleGroup`; no raw MUI `Button`, no `fullWidth` on a desktop, Title Case labels, no em dashes. Composed from the Player Hub's dark console parts and 164's Team Manager pieces; no new library. A short mockup (`docs/mockups/scorer-round1-mockup.html`: match list, match page, Show Team, ended state, Assign dialog, strip) is made before building, as 164 did.

**Hub: Scorer view** (a page tree of its own at `/account/scorer/*`, beside `/account/team-manager/*`, registered in `ui/src/App.tsx`). **Recommendation, extend-or-new (Open question 3):** a **separate** page tree rather than extending the Team Manager view, because the data shape differs (two sides, no contacts, no plans) and a shared page with conditional hiding would put contact fields one prop away from a scorer. It reuses the presentational pieces below and the key-less Hub shell and `/account` profile card pattern 164 established.
- **Entry.** A `SCORER` profile card on the `/account` chooser ("Match Scorer", landing `/account/scorer`), the account menu entry and a Home card (spec 162) for the next match, each shown only while an assignment is active. A person whose only profile is Scorer opens straight to it (119's one-card rule). `ui/src/utils/activeProfile.ts` `activeProfileKey` gains a branch before the generic `/account` one: `/account/scorer` and `/account/scorer/...` return `'SCORER:'` (the same pattern as `'TEAM_MANAGER:'`). `HUB_NAV` stays unchanged.
- **My Matches.** One column of match cards (both team names and logos, date, time, venue, "Access ends Sun 17:00", the Hub's `WeatherBadge` `tone="dark"`). Today first, then upcoming, then recent inside the window. Empty: "No matches to set up" with no link. Reuses the structure of `TeamManagerMatchesPage` and `TeamManagerMatchCard`, with the scorer's own summary DTO.
- **Match page.** Header with the match and a round Get Directions button, a **Playing Conditions** outlined button and a **Show Team** outlined button (no Print Team Sheet; the header has no filled button because the page has no primary action). Then: the collapsible **Weather Forecast** panel (reused), the **Playing Conditions** card (reuse `TeamManagerPlayingConditionsCard`, which is data-driven by the conditions DTO), the **Teams** section with one card per side (reuse `LineupRow` in a mode that takes no contact data: name, order number, shirt, C, W/K, 12th; no call button), a "Team not announced yet" chip and no rows when a side is not announced, and the **Scoring And Streaming** card (reuse `TeamManagerLinksCard`, the two https fields, Save Links, Open Scoring and Open Stream once saved). On a wide screen the two sides sit side by side (two columns) with the match card; on a phone they stack.
- **Show Team.** `/account/scorer/matches/{matchId}/show`, reuse `TeamManagerShowTeamPage`'s layout (large type, equal-height rows, markers, Back in the header and "Back to Match" in the footer), with a two-option side switch (Rule 13); an unannounced side shows "Team not announced yet". Reads the loaded match, no request.
- **Ended state.** "Access to this match has ended" (403 `SCORER_ACCESS_ENDED`) with a link back to My Matches; the list no longer shows the match (reuse `TeamManagerStates`).
- **Reuse list (exactly).** From 164, unchanged or with a prop added: the key-less Hub shell and the `/account` profile card pattern (`ProfileResolver` card, `ProfileKind`, `activeProfile.ts`); `TeamManagerWindow`; the `InvitationLimiter`; the invitation and "access given" email path of `TeamManagerAssignmentServiceImpl`; the Assign dialog and picker (`AssignTeamManagerDialog`, `TeamManagerPersonDto`, `recentPeople` reach logic); the `teamManagerStrip.ts` reading (extended with a Scorer line); `LineupRow`; `TeamManagerShowTeamPage`; `TeamManagerPlayingConditionsCard`; `TeamManagerLinksCard`; `TeamManagerStates`; `HttpsLink`; `useMatchWeather`, `WeatherBadge` and the Match Brief panel. Genuinely new: `scorer_assignment` and its repository, `ScorerAccess`, `ScorerAssignmentService`, `ScorerMatchService`, `ScorerStrips`, the scorer DTOs, `ScorerAccessEndedException`, the `SCORER` profile kind and card, and the `pages/view/scorer/*` pages.

**Manager side (`/manage`).**
- **Where a scorer is assigned (Rule 19).** **Assign Scorer** in the match row kebab on Matches and Team Selection, and on the match view page's Manage menu (page-anatomy section 8: actions first, Share last). It opens the Assign dialog (the 164 dialog in a scorer mode: a person picker, email, first and last name, helper "Access ends 24 hours after the match" with the club's value, a list of who is already assigned with a kebab **Remove**; no notes field, no season or league picker). The dialog warns that a scorer can read both teams' players' names and shirt numbers, and no contact details.
- **Strips.** A **Scorer** line beside the Team Manager line on the Matches and Team Selection cards and the Select Team page: the name, "and 1 more" for several, an en dash when nobody; clicking opens the Assign dialog. Ended assignments still show (a past match keeps its scorer).
- **Club Profile, Hub settings.** The existing hours field is relabelled **Team Manager And Scorer Access (Hours After Match)** (Rule 4).
- Hidden, not disabled, without the permission (`me/access.permissions`). The page-anatomy section 0 checklist is run before the owner sees any manager screen: order, one filled button, compact `Button` and `CompactToggleGroup`, Title Case, no em dashes, `returnTo` on every referenced record, empty states.

## Test Plan

Per `docs/standards/testing.md`; the project rule is that tests run after the owner has checked function, targeted per step, full suite once at the end.

- **Migration (integration):** `077` applies to a database holding `075` and `076` data; the unique `(person_id, match_id)` constraint refuses a duplicate; deleting a match cascades its assignments; the FK to `club` and `person`.
- **Unit (backend):**
  - **Window** (`ScorerAccess` over `TeamManagerWindow`): match start plus hours as a table (a Johannesburg and a London club, a reschedule moves the window, changing the club hours applies to existing assignments, the one shared setting moves both roles), a cancelled match ends access at once.
  - **Access:** `requireForMatch` 404 when not assigned, 403 `SCORER_ACCESS_ENDED` after the window, a suspended caller refused, another club's match 404; a team manager assignment or a Scorer grant does **not** open the scorer read.
  - **Assign rules (8 to 10):** permission (`SELECTION_MANAGE` or `MATCHES_EDIT`) through either side's section, reach (no reach 403, wrong club 404), duplicate 409, suspended 409, several scorers on one match allowed, shared `InvitationLimiter` counted with grants and team managers, Keycloak failure keeps the assignment.
  - **Picker reach:** a club-wide caller, a section-scoped caller whose section is the home side, the away side and neither; people assigned as scorers appear in Assigned Before.
- **Service and integration (Testcontainers):** a scorer reads their match (200), another match (404), after the window (403 `SCORER_ACCESS_ENDED`), an unrelated person (404); both sides returned for a derby and the opposition name only otherwise; **an unannounced side returns no names, numbers or markers (Rule 14)**; an announced side returns shirt numbers and the C and W/K markers (Rule 15); the batting order is sent whatever `showBattingOrder` says; the links `PUT` writes only the two links and refuses http and over-long links; deleting a match removes its assignments; wrong-club and wrong-section ids; the `ProfileResolver` card appears only while an assignment is active.
- **Privacy tests (binding):** the response of `GET /me/scorer/matches/{matchId}` and `/matches` is asserted against the **exact JSON key set** (a golden set of keys, so a new field fails the test), and against the absence of any key containing `phone`, `email`, `contact`, `dateOfBirth`, `address`, `medical`, `personId`, `parent`, `bowlingPlan`, `battingPlan` or `notes`; a junior player in a side shows no parent field; the log output of assign, remove and a read contains ids and counts only (no name, no number); every response carries `Cache-Control: private, no-store`.
- **Permission matrix (spec 150's):** rows for each new manager endpoint (list, assign, remove): `MANAGER` and `COORDINATOR` allowed in reach, Team Manager grant and Scorer grant per the Permission each carries, Viewer and an assignment-only person refused, section reach respected; a scorer assignment holder calling any `/manage` endpoint gets 403; the matrix fails if a row is missing.
- **Contract:** OpenAPI diff updated for the new endpoints, the `scorers` strip field and the `scorer` flag on activate.
- **Frontend (Vitest and Testing Library):** match list states and the empty state; match page rows, shirt numbers, markers, "Team not announced yet", the two-side layout; the absence of any call link, `tel:` href or Print Team Sheet anywhere in the scorer view; Show Team with the side switch and Back; the links card save and clear; the ended state; the Assign dialog in scorer mode (picker filter, groups, remove, no notes field); the Assign Scorer menu items on Matches, Team Selection and the match page; the strip text with a Scorer line; the `SCORER` card and `activeProfileKey` returning `'SCORER:'`; hidden buttons without permission; the page-anatomy guard test still passes (no raw MUI `Button`).
- **Storybook:** a story for the scorer's side card (reusing `LineupRow` without contact data, announced and unannounced) and the scorer match card; the stories for reused components stay unchanged.
- **Playwright:** one golden path at 375 px: a manager assigns a stand-in as Scorer of a match, the scorer signs in, sees both teams, opens Show Team and sees the batting order, finds no phone link, and a test clock past the window gets the ended state. Needs a second account; recorded for the smoke set like 164's deferred path, added only if the owner wants it.

## Acceptance Criteria

1. A club manager or a person with `SELECTION_MANAGE` or `MATCHES_EDIT` through a side's section can assign one or more scorers to a match, and an unknown email receives exactly one invitation, counted by the shared `InvitationLimiter`.
2. The scorer opens the Hub on a phone, sees only the assigned match, its info, the playing conditions, the weather and each announced side's line-up with shirt numbers and captain and wicketkeeper markers.
3. **No scorer response, screen or log line contains a phone number, email, date of birth, address, medical detail, person id or parent or guardian contact, and none contains a bowling plan, batting plan or notes**; the exact-key-set test proves it.
4. The scorer sees full player names, both sides of a derby, the other side's name only where the club holds no line-up, and "Team not announced yet" (with no names, numbers or markers in the response) for an unannounced side.
5. The match page has a Show Team button that opens the large batting-order page with a Back and a side switch; there is no Print Team Sheet, no squad page and no call button anywhere in the scorer view.
6. The scorer can set and clear the scoring and streaming links (https only), and nothing else on the match is editable by them.
7. Twenty-four hours after the scheduled start (or the club's own value, the same setting the team manager uses) every read of the match returns 403 `SCORER_ACCESS_ENDED`, the match leaves the list and the client shows the ended state; a cancelled match ends access at once; changing the club's hours changes the result on the next request.
8. A scorer cannot read any other match, any squad, any team manager endpoint or any `/manage` endpoint; each refusal is a server 403 or 404, not a hidden button; a person with only a team manager assignment or a Scorer grant cannot read the scorer endpoints.
9. A club manager who is also a scorer keeps normal `/manage` rules and reaches the scorer view; a scorer who is also a team manager sees each view under its own rules.
10. Assign Scorer is available in the match row menu on Matches and Team Selection and on the match view page; the cards and the Select Team page show a Scorer line (every scorer named, "Scorers" when several, an en dash when none), and the strips load in a fixed number of statements per page.
11. Duplicates and suspended people are refused; spec 164's picker offers club managers and people used before, scoped to the reach of either side's section.
12. Assign, remove, match reads and link saves each write one INFO line with ids and counts only; every scorer response is `Cache-Control: private, no-store`.
13. No spec 150 table, grant or permission changes, no `team_manager_assignment` row or constraint changes, and no existing endpoint changes shape except the additive `scorers` strip field and the `scorer` flag on activate.
14. The Scorer screens have no horizontal scroll at 375 px; the manager screens pass the page-anatomy section 0 checklist; every button is the shared compact `Button`.

## Open questions (defaults in brackets, used unless the owner says otherwise)

Decided by the owner on 2026-12-05 and now Rules, so no longer open: only announced sides are shown (Rule 14); shirt numbers and the captain and wicketkeeper markers are shown (Rule 15); the scorer may edit the scoring and streaming links (Rule 12); the scorer shares the club's access hours setting (Rule 4); where a scorer is assigned and the strip line (Rule 19); several scorers per match (Rule 1); no team sheet printing, Show Team only (Rule 13 and Non-goals). What remains are design choices the owner has not confirmed.

1. **Both sides shown** [yes]. Fact to confirm: the system holds a line-up only for the club's **own** teams, so for a match against another club the scorer would see the opposition team **name only** (no opposition players exist to show), and both full line-ups only for a derby between two of the club's teams. The scorer then types the opposition players in from what the opposition sends. If the owner expects opposition players here, that is a new capability (entering an opposition line-up) outside this spec.
2. **Separate `scorer_assignment` table versus a new kind on `team_manager_assignment`** [separate table, for the reasons in Data Model Changes; recommended strongly because a shared table puts a scorer one missed filter away from contact data].
3. **Separate Scorer page tree versus extending the Team Manager view** [separate tree at `/account/scorer/*` reusing the presentational components; extending would put contact fields one prop away from a scorer].
4. **Naming clash with spec 150's Scorer grant** [the assignment is labelled **Match Scorer** in the card, dialog and strips, the grant keeps "Scorer"; the alternative is renaming the grant role, which touches spec 150 and is not proposed here].
5. **Error code** [new `SCORER_ACCESS_ENDED`, Rule 7; the alternative is reusing `TEAM_MANAGER_ACCESS_ENDED`].
6. **Who can assign** [`SELECTION_MANAGE` or `MATCHES_EDIT` through either side's section, reach as 164's `recentPeople`].

## Rollout Notes

Sliced so each can be hand-checked on the Irene club; nothing is visible without an assignment, so no feature flag. Built after 164 is merged (or on top of its branch):

1. **Slice A, backend:** migration `077`, entity and repository, `ScorerAccess`, `ScorerAccessEndedException` (and its row in `docs/standards/backend.md`), the manager endpoints, the `me/scorer` reads and links `PUT`, the `scorer` flag and `SCORER` profile on activate, the `recent-people` extension, `ScorerStrips`, `openapi.yaml` by hand. Extraction of any shared 164 helper (lineup reading, playing conditions mapping) happens first with 164's tests unchanged.
2. **Slice B, manager screens:** the Assign dialog scorer mode, Assign Scorer menu items, the Scorer strip line, the hours field relabel.
3. **Slice C, the Hub view:** the `SCORER` card, My Matches, match page, Show Team with the side switch, links card, ended state, Home card.
4. **Tests, standards review and stories** after the owner has checked function (project rule).

Update `docs/roadmap.md` (a new "Scorer role" row, closed on merge, and the deferred items: a native in-app scoring role extending specs `100` to `104` and `135`, a standing or bulk scorer assignment, opposition line-up entry, printing for a scorer) and `docs/architecture.md` (a new relationship: Person, Match, scorer assignment, beside the Team Manager one) in the same PR as slice A. Production: one additive migration, **nothing to Keycloak or the realm**; SMTP already works.

## Build amendments (owner decisions during the build, 2026-12-05)

- **Several scorers are named in full** on the strips ("Scorers: A, B"), not "and 1 more"; adding a second scorer never replaces the first.
- **A scorer may remove their own assignment** (Rule 8 revised; differs from 164 Rule 12, which was lifted the same day). A scorer holds no permission, so nobody is locked out. The Assign dialog tags the caller's own row **You**.
- **The Match Scorer console draws no menu** (one section, My Matches). The Team Manager console draws a menu only when the person also has Squad, and then it starts unpinned on the icon rail.
- **On a wide screen the scoring and streaming links sit under the Match card on the right** (team manager page); the scorer page already has them on the right.
- **Line-up rows:** on the team manager page the phone button replaces the shirt number at the right of the row (Show Team carries the numbers) and is 34 px with tighter rows, an owner exception to the 44 px touch target; the scorer's rows keep the shirt number, right-aligned and bold.
- **A new player who finds the batting order full becomes the 12th man automatically** (when the side allows one and none is chosen), and the 12th man area accepts a dragged player (Team Selection, owner, 2026-12-05; a second request after the apply, so the side's captain and keeper are re-sent from the freshly read side).
- **Printed team sheets:** the Bowl column is left out and Bat Pos is filled from the batting order (see 153 and 164 amendments).
- **No round-1 mockup was drawn**; the pages follow the 164 pages.
