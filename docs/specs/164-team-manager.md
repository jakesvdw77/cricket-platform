# 164: Team Manager (standing and on the day), a mobile-first view in the Player Hub

**Depends on:** `001-tenancy-identity-model.md` (`Person`, club isolation), `016-keycloak-account-provisioning.md` (`provisionAccount`, bridge by verified email), `029` (team squad by season, `MatchSide`), `040`/`076` (team selection, announce, batting order), `119-login-account-journey.md` (profiles and the chooser, held players, `MeAccessDto`), `121`/`162` (Hub shell, `HUB_NAV`, Home), `135` (Hub match view), `137`/`142` (the "Team Manager" placeholder strips), `148` (Hub settings on the club profile), `150-managers-and-access-grants.md` (roles, `Permission`, invitations, the invitation rate limit), `152-club-time-zone.md` (the clock helper, `match.time_zone`), `153-printable-team-sheet.md` (the sheet and its Selected Side layout), `163-announce-lineup-order.md` (`showBattingOrder`), `docs/standards/page-anatomy.md`.
**Status:** approved by the owner 2026-12-05 (the open questions keep their defaults); mockup next, then `/plan-feature`. Drafted 2026-12-05. Requested by the owner. Closes the roadmap backlog row "Team Manager" (2026-11-05). Decisions made by the owner on 2026-12-05 are marked **Decided**; my own proposals are marked **Proposed** and need a yes or no.

## Problem & Goals

A team needs someone looking after it: for a whole season, for a league or tournament, or for a single match. Today the Matches and Team Selection cards show "Team Manager: -" as a placeholder, spec 150 has a built-in Team Manager role that says nothing about which team the person looks after, and nothing helps the person standing in on the day. That person is often a parent. They need to see who is playing and in what order, phone the players' contacts, and print the team sheet, from a phone, and for that match only. They must not see anything else about the club's players, and the access must end by itself.

**Goals**
- A person can be assigned to a **team** for a **season**, a **league or tournament**, or a **single match** (an **on-the-day manager**).
- A dedicated, **mobile-first Team Manager view inside the Player Hub** shows the assigned matches, the **batting line-up**, the players' **phone numbers** and a **Print Team Sheet** button.
- Access of an on-the-day manager **ends by itself** a set period after the scheduled match: **24 hours by default, editable per club**, enforced by the server on every request.
- One permission model. Club managers who also manage a team keep their normal `/manage` rules and get a link to the same view.
- The assignment shows on the Matches and Team Selection cards, replacing the "-" placeholder.
- The **captain and wicketkeeper** are named at the top of the match page, each with a call button.
- The selector can give the team manager an optional **bowling plan** for the match (a proposed order of bowlers), because a stand-in may not know the players.
- The club manager can attach **notes** (bullet points of guidance) when assigning, shown to the team manager on the match page.
- The team manager sees the **weather forecast** for the match hours, the same forecast the Player Hub already shows.
- The team manager can **view and download the playing conditions** of the match's league and season (**very important**, owner 2026-12-05): the key rules on the page, the full PDF document, and the one-page summary.

## Non-goals

- **Editing anything as a team manager from this view** (the line-up, the side, results, availability). **Decided 2026-12-05:** a stand-in who could edit would see other player information; editing is deferred. Season managers who need to edit use the spec 150 Team Manager role on `/manage`, unchanged. **One exception, decided 2026-12-05 (Rule 20): the match's scoring and streaming links.**
- **Messaging the team** from the view (WhatsApp links, Communication 161) and **live scoring** from it. Later.
- **Medical aid, date of birth, email, address, photos of other players, other teams, the opposition's players.** Never part of this view.
- **A new role or permission in spec 150.** The assignment is a separate, narrower record (see Rules 1 and 2). Spec 150's grant model, unique index and visibility rules are not touched, which keeps its "no `TEAM` scope" decision intact.
- **A player who is also the team manager** getting special handling beyond holding both access routes. They are an ordinary person with two reasons to see the team.
- **The bowling plan as a live tool.** It is a proposal written before the match. It is not a record of who bowled (the scorecard keeps that), is not updated by the match situation, does not limit overs, and is not editable by the team manager. It is never shown to players or parents. Putting it on the printed team sheet is later.
- **A new weather source, a weather key, alerts, radar or push warnings.** The view reuses the free no-key forecast of specs 131, 133 and 135 and stores nothing.
- **Rich notes.** Notes are plain bullet text, no formatting, links or attachments.
- **Push or SMS notification** of an assignment. The invitation and "you have been given access" emails (spec 150's) are the only messages.

## Terminology (binding on UI copy)

- **Team Manager**: a person assigned to a team for a **season** or a **league or tournament** (a **standing** assignment).
- **On-The-Day Manager**: a person assigned to a team for **one match** only. The UI says "On The Day" in labels and "Team Manager" in the view's title for both.
- **Assignment**: the record linking person, team and scope. Not a `RoleAssignment`, not a spec 150 grant.
- **Manager (club)**: a person with a spec 150 grant. Unrelated to an assignment except where Rule 2 joins them.

## Rules (**Decided** unless marked Proposed)

1. **Two questions kept apart (Proposed, owner to confirm).** An **assignment** answers "which team does this person look after, and for when", and drives the Team Manager view in the Hub. A **spec 150 grant** answers "what may this person edit in `/manage`". An assignment gives **no `/manage` access and no permission**. A person who needs both has both. This is why no `TEAM` scope is added to spec 150.
2. **Normal club rules for club managers.** A person who holds a spec 150 grant covering the team (for example Team Manager or Coordinator on its section) sees the same data under `PLAYERS_VIEW`, `SELECTION_VIEW` and `MATCHES_VIEW` as today, with no time limit. They also get the **Team Manager view** in the Hub for any team they hold an assignment on, so they can use it from a phone.
3. **Active window of an assignment** (evaluated by the server at request time, from the club clock of spec 152, never stored as an expiry date):
   - **Season:** from creation until the season's saved end date, else until removed (Proposed).
   - **League or tournament:** from creation until the league season's saved end date, else until removed (Proposed).
   - **Match (on the day):** from creation until the **scheduled start of the match plus the club's access window**. Default 24 hours, editable per club (1 to 168). Reschedule the match and the window moves with it. A cancelled match ends the access at once. A match with no date yet stays open until a date is set.
4. **Expired means refused by the API**, not just hidden. After the window the match leaves the person's view and every read of it returns 403 `TEAM_MANAGER_ACCESS_ENDED`. The assignment row stays for the record (it is not deleted by expiry); a manager can remove it.
5. **What an on-the-day manager sees: only the assigned match.** The match (opposition, date, time, venue, directions), **our side's batting line-up in order** (the XI and the twelfth man), the **captain and the wicketkeeper named and callable at the top of the page**, each player's **shirt number**, the **contact numbers of the players in that side**, the **bowling plan**, the **club's notes** (Rules 16 and 17) the **weather forecast** for the match hours (Rule 18) and the **playing conditions** (Rule 19). Nothing of the squad outside the side, no other match, no other team.
6. **What a standing Team Manager sees:** the same for every match of the team in the season or league, plus the **whole squad** of that team with contact numbers, and may print the whole-squad and selected-side sheets.
7. **The line-up is always in batting order for a team manager.** Spec 163's `showBattingOrder = false` hides the order from parents only; it never applies to a team manager, who needs the order to run the game. The side is shown even before it is announced, marked **Not announced yet** (the manager sees the working side; the Hub's player pages are unchanged). When no side is saved yet the view says so and shows no numbers (nothing to expose).
8. **Phone numbers (Decided).** For a junior player (under 18 from date of birth, the rule spec 119 Decision 16 already uses; no date of birth counts as an adult) the numbers are the **parent or guardian's**: the contact name and number held on the player's profile (`PlayerProfile.phone`, and `altContactName` with `altContactPhone`). For an adult the player's own number. The view shows contact name, number and a **tap to call** link. A missing number says "No number on file". Email, date of birth, address and medical details are never sent.
9. **Who can assign.** An on-the-day assignment needs `SELECTION_MANAGE` on the team's section (the person who selects the team, a club manager, a Coordinator or a Team Manager grant holder). A **season or league** assignment needs `TEAMS_EDIT` on the team's section. Assigning grants no permission, so spec 150's hold-what-you-give rule has nothing to compare. The reach rule holds: the section must be inside the assigner's reach (`035`); wrong club is 404, wrong section 403.
10. **Anyone can be assigned** (Decided): by email and name, an existing person or a new one. An account that does not exist gets one invitation using spec 150's mechanism and **its 20-invitations-per-club-per-day limit**; an existing account gets a short email naming the team, the match and when access ends. A suspended person cannot be assigned (409).
11. **No duplicates.** The same person on the same team for the same scope (season, league season or match) twice is 409 naming the existing assignment.
12. **Removal.** Anyone who could assign can remove, from the same screens. A person may remove their own assignment (owner decision 2026-12-05: it grants no permission, so nobody is locked out). Removing ends access at once.
13. **Teams are the club's own.** An assignment names one of **our** teams. A match between two of the club's teams names which side.
14. **Audit.** Assign, remove and each read of a contact list write one INFO log line with ids only (never numbers or names), so access to contact numbers can be traced.
15. **Names (Hub rule).** Full names appear inside the logged-in Hub (owner rule). No "you" in copy, first names only where a sentence needs one. Printed sheets keep spec 153's full names.
16. **Bowling plan (Decided 2026-12-05 as an optional section; the detail is Proposed).** The selector or a club manager may give a side an optional **bowling plan**: an ordered list of up to 11 rows, each a player **from that side's XI** (not the twelfth man), an optional **planned overs** (1 to 50) and an optional short **note** (up to 80 characters, for example "Opens, pace"). It is a suggestion for the team manager and carries no rule: a bowler may be left out or bowl more, and the same player appears once. Written by anyone with `SELECTION_MANAGE` on the team's section, read with `SELECTION_VIEW` and by every team manager of that match (both kinds, within their window). It is never sent to a player, a parent or a Hub player page. Removing a player from the XI drops that row; un-announcing or re-announcing does not touch the plan. No plan means the card is simply absent.
17. **Notes for the team manager (Decided 2026-12-05; the limits are Proposed).** When assigning, the club manager or selector may add **notes**: bullet points, one per line, **up to 10 bullets of 200 characters**, plain text. They belong to the assignment, so a match assignment's notes are about that match and a season assignment's about the season. They can be edited or cleared later by anyone who could assign. They are shown only to the assigned person (on the match page and the squad page) and to people who can assign, never in a list, a strip or a log, and they go with the access when it ends. The dialog warns that a team manager can read them.
18. **Weather (Decided 2026-12-05).** The team manager sees the forecast for the match hours, exactly as the Player Hub shows it (spec 135's Match Brief: a range badge and a Weather Forecast panel with the plain-language lines). It is computed in the browser from the free Open-Meteo forecast at the field's location (stored coordinates, then map URL, then town, spec 133's chain), only for **today and the next six days**, and nothing is stored or sent to our server. Outside that range, with no usable location, or when the request fails, **nothing is shown** (no badge, panel, placeholder or error), exactly as the Hub does (spec 135 section 2a); spec 137's "Not available" wording belongs to the manager cards only. It is **not rebuilt**: the view uses the Hub's existing `useMatchWeather`, `WeatherBadge` (`tone="dark"`) and the Match Brief panel, and any new Hub look is a change to those shared pieces. Only the field's coordinates leave the browser; no name, team or person. The forecast is a read of public data, so it adds no access rule of its own: it shows wherever the match page shows, and goes with the match when access ends.
19. **Playing conditions (Decided 2026-12-05, marked very important by the owner).** The match page carries the **playing conditions of the match's league and season**, built from what the Hub already shows: spec 123's Playing conditions tab as **fact tiles** (overs per innings, powerplay, maximum overs per bowler, **balls per over and free hit** from spec 124, fielding notes, points, bonus rule, playing XI size and ages from 055), plus the uploaded **full document**. Three actions, all reused: **View Full Document** (opens the PDF in a new tab, https only, as the Hub's Open PDF does), **Download PDF** (the same file, saved to the phone), and **Download Summary** (the one-page captain summary PDF that spec 052 and 122 already build in the browser from the structured fields). The card is placed high on the page, with a **Playing Conditions** button in the page header that jumps to it. It is never hidden when empty: a league with no conditions says "No playing conditions have been set for this league", and a friendly with no league says "This match has no league". The conditions are the league's public rules, the same a parent reads, so they add **no new access rule and no personal data**; they are visible while the match page is, and a file already downloaded stays on the phone (that is the point: it is there at the ground without a signal). A standing manager also gets the card for each league their team plays in on the Squad page.
20. **Scoring and streaming links (Decided 2026-12-05, owner).** The scoring page and the live stream are usually opened when the match starts, so the team manager can set or clear **both links** on the match page (a Scoring And Streaming card with two https fields, Save Links, and Open Scoring / Open Stream once saved). It is the only edit a team manager has and it touches nothing else on the match: `PUT /api/v1/me/team-manager/matches/{matchId}/links` takes `{scoringUrl, streamingUrl}` (blank clears, https only, 1024 characters), is authorised by the same active assignment as the read (404 when not assigned, 403 `TEAM_MANAGER_ACCESS_ENDED` after the window or on a cancelled match) and writes one INFO line with ids only. The links are the same ones the club sets on the match and parents already see, so this adds no personal data. The Hub match DTO is untouched; the team manager's own match DTO gains `scoringUrl` and `streamingUrl`.

21. **Show Team (Decided 2026-12-05, owner).** A team manager often shows the side on the phone to the scorer, so the match page header has a **Show Team** button (outlined, beside Playing Conditions) that opens a page of its own, `/account/team-manager/matches/{matchId}/show`, inside the Team Manager view with a simple Back (header button and footer "Back to Match"): our team, the opposition and the time, then the side **in batting order** (twelfth man last) in large type, each row sharing the screen height equally, with the shirt number and the C and W/K markers, and **no phone numbers or buttons**. It reads the match the page already loaded, fetches nothing and stores nothing. Back returns to the match page.

22. **Pick a person used before (Decided 2026-12-05, owner).** The Assign dialog offers a **Find A Club Manager Or Someone Used Before** type-to-filter picker (matches name or email) above Email, First Name and Last Name, in two groups: **Club Managers** (people holding a club-level or section manager role in this club, because a club manager is often also the team manager) and **Assigned Before** (people this club has assigned as team managers, most recent first, at most 30). Name and email only, no suspended people, one row per person. So the same person is chosen, not retyped. Choosing fills the three fields; typing a new person still works, and the server still links by email. `GET /api/v1/manage/clubs/{clubId}/team-managers/recent-people` (Select Team or Edit Team). It supersedes the earlier "no lookup" default: the picker is limited to people already assigned in this club, so it is not a search of everyone on the platform. A club manager who is assigned keeps their normal `/manage` rules and also gets the Team Manager view (Rule 2).


## User Stories

- As a **club manager or the person selecting the team**, I can assign a stand-in as the on-the-day manager of one match, even someone without an account, so that the game is run when the usual manager is away.
- As a **club manager**, I can assign a person as Team Manager of a team for the season or a league or tournament, so that the Team Selection and Matches cards show who looks after the team.
- As an **on-the-day manager (often a parent)**, I open the Hub on my phone and see the match, the batting line-up in order and each player's contact, so that I can run the side and phone a parent who is late.
- As an **on-the-day manager**, I can print the team sheet from my phone, so that I can hand it to the umpire and the opposition captain.
- As an **on-the-day manager**, I see only my match and only its players, and the access ends 24 hours after the match, so that nothing else about the club is exposed.
- As a **standing Team Manager**, I also see the whole squad's contacts and every match of the team in the season or league.
- As a **club manager who is also a team manager**, I keep my normal `/manage` rules and have a link to the same phone view.
- As a **club manager**, I can set how long on-the-day access lasts after a match (default 24 hours), so that the club decides how long a stand-in needs it.
- As a **club manager**, I can see and remove who is assigned to a team or match, so that nobody keeps access they should not have.
- As an **on-the-day or standing manager**, I can view the playing conditions of the match's league on the page and download the full PDF and the one-page summary to my phone, so that I have the rules with me at the ground and can settle a question on the day.
- As an **on-the-day or standing manager**, I see the weather forecast for the match hours, so that I can tell the team what to bring and whether play may be delayed.
- As an **on-the-day manager**, I see the captain and the wicketkeeper first, each with a call button, so that I know who to talk to on the field.
- As a **selector or club manager**, I can give a side an optional bowling plan (bowlers in a suggested order, with overs and a short note), so that a stand-in who does not know the players has a starting point.
- As a **club manager**, I can write bullet-point notes when I assign a team manager (where to meet, the toss, the umpires, anything the stand-in should know), and change them later.
- As an **on-the-day or standing manager**, I read the club's notes and the bowling plan on the match page, so that I have guidance without phoning the club.
- As a **parent** with no team role, nothing changes: the line-up order I see is still governed by spec 163.

## Data Model Changes

Migration after `074`: `backend/src/main/resources/db/changelog/v1/075-team-manager-assignment.sql` (never edit an applied migration).

```sql
CREATE TABLE team_manager_assignment (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id               UUID        NOT NULL REFERENCES club(id),
    person_id             UUID        NOT NULL REFERENCES person(id),
    team_id               UUID        NOT NULL REFERENCES team(id),
    kind                  VARCHAR(10) NOT NULL,           -- SEASON | LEAGUE | MATCH
    season_id             UUID,                           -- kind SEASON: the season the squad model uses (029)
    league_season_id      UUID,                           -- kind LEAGUE: the league season (also tournaments)
    match_id              UUID REFERENCES match(id) ON DELETE CASCADE,  -- kind MATCH
    granted_by_person_id  UUID REFERENCES person(id),
    invitation_sent_at    TIMESTAMPTZ,
    notes                 TEXT,                           -- bullet points, one per line, null when none (Rule 17)
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_tma_scope CHECK (
        (kind = 'SEASON' AND season_id IS NOT NULL AND league_season_id IS NULL AND match_id IS NULL) OR
        (kind = 'LEAGUE' AND league_season_id IS NOT NULL AND season_id IS NULL AND match_id IS NULL) OR
        (kind = 'MATCH'  AND match_id IS NOT NULL AND season_id IS NULL AND league_season_id IS NULL))
);
CREATE UNIQUE INDEX ux_tma_scope ON team_manager_assignment
  (person_id, team_id, kind, COALESCE(season_id, league_season_id, match_id));
CREATE INDEX ix_tma_person ON team_manager_assignment (person_id);
CREATE INDEX ix_tma_team   ON team_manager_assignment (team_id);
```

The plan confirms the exact season and league-season table names and key types (the three scope columns above name what is needed, not final foreign keys).

```sql
ALTER TABLE club_profile ADD COLUMN team_manager_access_hours INTEGER NOT NULL DEFAULT 24
    CONSTRAINT ck_club_tm_hours CHECK (team_manager_access_hours BETWEEN 1 AND 168);
```

Written only by `ClubHubSettingsService` (spec 148's pattern).

**Bowling plan, its own migration `076-match-side-bowling-plan.sql`** (so the core feature can ship first):

```sql
CREATE TABLE match_side_bowling_plan (
    match_side_id  UUID    NOT NULL REFERENCES match_side(id) ON DELETE CASCADE,
    position       INTEGER NOT NULL CHECK (position BETWEEN 1 AND 11),
    player_id      UUID    NOT NULL REFERENCES player_profile(id),
    planned_overs  INTEGER CHECK (planned_overs BETWEEN 1 AND 50),
    note           VARCHAR(80),
    PRIMARY KEY (match_side_id, position),
    UNIQUE (match_side_id, player_id)
);
```

A player must be in the side's XI (checked in the service, and the row is deleted when the player leaves the XI). The notes limits of Rule 17 (10 lines, 200 characters) are checked in the service and the DTO, not by the database. `Person` is not extended and `RoleAssignmentRole` and spec 150's tables are not touched. `ProfileKind` gains `TEAM_MANAGER` (spec 119's chooser): a person with at least one **active** assignment gets a "Team Manager" card, or lands there directly when it is their only profile.

## API Contract

Manager side, under `/api/v1/manage/clubs/{clubId}`. URL access is "authenticated" (`020`); the real check is in the service through `AccessService.can(...)` (spec 150). `openapi.yaml` is regenerated by hand.

| Endpoint | Needs | Purpose |
|---|---|---|
| `GET /teams/{teamId}/team-managers` | `SELECTION_VIEW` on the team's section | Active and ended assignments for the team (name, kind, scope label, "Invited" flag, active-until). No email, no phone. |
| `POST /teams/{teamId}/team-managers` | `SELECTION_MANAGE` (kind `MATCH`) or `TEAMS_EDIT` (kind `SEASON`/`LEAGUE`), with reach | Body `{ email, firstName, lastName, kind, seasonId?, leagueSeasonId?, matchId?, notes?: string[] }` (Rule 17). Finds or creates the `Person` (`findOrCreatePerson`), invites or notifies (Rule 10), saves. 400 invalid, 403 permission or reach, 404 team, match or season not in the club, 409 duplicate or suspended, 429 limit. Keycloak failure keeps the assignment with `invitationFailed: true`. |
| `PATCH /team-managers/{id}` | as `POST` for its kind, with reach | Body `{ notes: string[] }`. Replaces the notes (empty clears). 400 over the limits. |
| `GET /team-managers/{id}/notes` | as `POST` for its kind, with reach | The notes, for the edit dialog. The list endpoint never carries them. |
| `DELETE /team-managers/{id}` | as `POST` for its kind, with reach | Remove (Rule 12). 409 for the caller's own. |
| `GET /matches/{matchId}/sides/{sideId}/bowling-plan` | `SELECTION_VIEW` on the team's section | The plan (rows with player, overs, note), empty when none. |
| `PUT /matches/{matchId}/sides/{sideId}/bowling-plan` | `SELECTION_MANAGE` on the team's section | Body `{ rows: [{ playerId, plannedOvers?, note? }] }` in order; replaces the whole plan, an empty list clears it. 400 over 11 rows, a duplicate player, overs out of range or a note over 80 characters; 409 if a player is not in the XI; 404 side not on the match. Does not un-announce. |
| `GET /club-profile/hub-settings` and `PUT` (spec 148) | `CLUB_SETUP_EDIT` | Gain `teamManagerAccessHours` (1 to 168). |
| `GET /matches/{matchId}` and Team Selection reads | as today | The match and side DTOs gain `teamManagers: [{ name, kind, activeUntil }]` for the strip. |

Person side, under `/api/v1/me/team-manager`. Authorised only by an **active** assignment for the caller's `Person` (resolved from the session, never from a client-supplied person). Not under a held-player key, so a person who holds no players can use it.

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/v1/me/access` (119) | authenticated | Gains `teamManager: { active: boolean }` (and a `TEAM_MANAGER` profile). No ids, so it leaks nothing. |
| `GET /api/v1/me/team-manager/matches` | an active assignment | The caller's matches in their active window, soonest first, each with `accessEndsAt` and `kind`. Standing assignments include every match of the team in the scope. |
| `GET /api/v1/me/team-manager/matches/{matchId}` | active assignment for that match | The match, our side with players **in batting order** (position, shirt number, role markers, contact name, phone, alt contact), `announced`, the **captain and wicketkeeper** with their contacts, the **bowling plan** (never sent to any other Hub read), the assignment's **notes**, the **playing conditions** for the match's league and season (`MyPlayingConditionsDto` as spec 123 and 124 define it: the structured fields, `maxBallsPerOver`, `freeHitOnNoBall`, `documentUrl`, `uploadedAt`, with the league name and season label; null when none, the league unset for a friendly; read through the same league playing-conditions logic `MyLeagueServiceImpl` uses, no new table and no new endpoint), the field's location (`playingAreaId`, `playingAreaName`, the stored coordinates, access point and note, the same additive fields as spec 135's `MyMatchDto`, so the browser can compute the forecast and the directions), and everything the Selected Side sheet needs (team, league and logos, captain, keeper, twelfth man). 404 if not assigned, 403 `TEAM_MANAGER_ACCESS_ENDED` after the window. |
| `GET /api/v1/me/team-manager/teams/{teamId}/squad` | an active **standing** assignment | The team's season squad with shirt numbers and contacts (Rule 6). 403 for an on-the-day-only person. |

Contacts follow Rule 8 and are the only place a number is sent. All reads are request-time checks; nothing is cached across requests. The `me/**` namespace was chosen over `/manage` because `/manage` URL access is for club grants (`020`), and an on-the-day parent has none.

## UI Requirements

**Mockup first**, before building: `docs/mockups/team-manager-round1-mockup.html` (phone 375 px and a wide screen: match list, match page with the line-up and call buttons, the "access ends" banner, the ended state, the Assign dialog, the Team Selection strip, the club setting). Composed from the Hub's existing parts (the dark console styling, `HubPageHeader`, `HubMatchSide`'s row, the Hub's compact `Button`); no new library.

**Hub: Team Manager view (phone first).**
- **Entry.** A **Team Manager** item in `HUB_NAV`, shown only when the caller has an active assignment, and as a card on Home (spec 162) for the next match. A person with no held player and only assignments opens straight to this view (spec 119's one-card rule: no chooser). Route sits beside the player pages and does not need a player key.
- **My Matches.** One column of match cards (opposition, date, time, venue, an **On The Day** or **Season** chip and, for an on-the-day match, "Access ends Sun 17:00"). Today first, then upcoming, then recent matches still inside their window. Empty state: "No matches to manage" with no link.
- **Match page.** Header with the match and a round Get Directions button; **Line-up** card: batting order numbers, name, shirt, **C**, **W/K**, **12th** markers, a "Not announced yet" chip when it is not announced; each row has a **call button** (tel link, contact name beneath, "No number on file" when empty). Phone shows the list as stacked rows (44 px targets); a wide screen uses the width (two columns: line-up and a match card).
- **Captain and wicketkeeper first.** A card at the top of the match page: two rows, **Captain** and **Wicketkeeper**, each with the name, shirt number, contact and a 44 px call button (the same person can be both: one row "Captain and Wicketkeeper"). The line-up below keeps its C and W/K markers. No captain or keeper saved: the row says "Not chosen yet".
- **Playing Conditions (reuse, do not rebuild; very important).** A **Playing Conditions** button (outlined, beside the one filled Print Team Sheet) in the match page header jumps to the **Playing Conditions card**, which sits directly under Captain And Wicketkeeper and above the line-up. The card reuses the Hub's `HubLeagueConditions` fact tiles and the shared `PlayingConditionsSummary`/`utils/playingConditions.ts` wording, with three compact buttons: **View Full Document**, **Download PDF** (only when a PDF exists) and **Download Summary** (only when structured fields exist, built by the existing league share builders of 122 and 052). Empty states per Rule 19. On the Squad page, one card per league. A phone shows the tiles in one column and the buttons as one equal-width row under them, 44 px.
- **Weather (reuse, do not rebuild).** Exactly the Player Hub's pieces (spec 135, section 2a): the **`WeatherBadge`** (`tone="dark"`, compact: the gold sun icon and "24-31 C, rain 4-39%", with the plain-language lines in its tooltip) in the top right of each My Matches card, dropping under the time on a phone, and on the match page the collapsible **Weather Forecast** panel (title, range with the weather icon, a 44 px chevron toggle, collapsed by default on a phone) under the header. Same `useMatchWeather` cache, same match-hours rule, same `fieldFromMatch` and `directionsTarget`. Badge and panel are simply absent when the match is past, beyond six days, has no field location or the request fails. If the owner later changes how the Hub shows weather, this view changes with it.
- **Bowling plan.** A card under the line-up, only when a plan exists: numbered rows (the suggested order), name, **planned overs** and the short note ("Opens, pace"), with a calm helper line "A suggestion from the club. The match decides." No call buttons here (the line-up has them).
- **Notes From The Club.** A card with the bullet points, only when notes exist; on a standing manager's Squad page it carries the season notes.
- **Print Team Sheet.** One filled compact button. It opens spec 153's print screen on the **Selected Side** layout, **Batting Order** default, using the data already loaded (no extra request). For an on-the-day manager only Selected Side is offered; a standing manager also gets Blank and Whole Squad. The PDF builder (`teamSheetPdf.ts`, `teamSheetPosterPdf.ts`) is reused unchanged.
- **Squad page** (standing managers only): the squad with shirt, role markers and contacts, **Print Team Sheet**.
- **Ended state.** After the window the match page shows "Access to this match has ended" (a 403 from the server) with a link back to My Matches; the list no longer shows it.
- **Copy.** No "you"; first names where needed; Title Case labels; no em dashes. Calls are plain `tel:` links; no number is shown in a toast or log.

**Manager side (`/manage`).**
- **Strips.** The "Team Manager" strip on the Matches and Team Selection cards (spec 137, 142) shows the name of the standing manager, "and 1 more" for several, and "Name (On The Day)" on a match. "-" remains when nobody is assigned. Ended assignments still show (decided 2026-12-05: a past match keeps its manager; only access ends). Clicking it opens the Assign dialog.
- **Assign dialog** (`RecordFormScreen`): a segmented **Whole Season | League | This Match Only** (shared `CompactToggleGroup`), the season, league or match picker as needed, email, first and last name (auto-filled and locked for a known person), a **Notes For The Team Manager** field (a small bullet editor: one bullet per row, **Add Bullet**, up to 10 of 200 characters, with the helper "The team manager can read these"), a helper line "Access ends 24 hours after the match" (the club's value), a list of who is already assigned with a kebab **Remove**. Entries: **Manage Team** menu on the team page ("Assign Team Manager"), the match menu and the Select Team page ("Assign On The Day Manager"), the strip.
- **Bowling Plan (Select Team page):** an optional card under the batting order, **Bowling Plan (Optional)**: **Add Bowler** picks from the side's XI (a player already in the plan is greyed), rows reorder by the same drag handle as the batting order, each row has a small **Overs** field and a short **Note** field, one **Save** and **Clear Plan**. Shown to people with `SELECTION_MANAGE`; people with only `SELECTION_VIEW` see it read-only. Hidden, not disabled, without the permission. A row whose player is dropped from the XI disappears with a quiet note.
- **Club Profile, Hub settings:** one field **On-The-Day Manager Access (Hours After Match)**, default 24, 1 to 168, with a helper line.
- Hidden, not disabled, without the permission (`me/access.permissions`). Page-anatomy section 0 checklist run before showing the owner; buttons the shared compact `Button`; one kebab per row.

**Phone (375 px):** every Hub screen is one column, no horizontal scroll, touch targets 44 px. The dialog is full screen.

## Test Plan

Per `docs/standards/testing.md`. Following the project rule, tests run after the owner has checked function; targeted per step, full suite once at the end.

- **Backend unit:** the active-window rule as a table (match start plus hours on a Johannesburg and a London club, a reschedule moves the window, a cancelled match ends it, no date stays open, season and league end dates, changing the club hours applies to existing assignments); contact selection (adult own number, junior parent number, no number, no email or date of birth in the payload); the line-up order is sent even when `showBattingOrder` is false; assign rules 9 to 12 (permission per kind, reach, duplicate, suspended; a person may remove their own); invitation reuse and the rate limit; Keycloak failure keeps the assignment.
- **Integration (Testcontainers):** migration `075` and the check constraint; assign, list, remove against Postgres; an on-the-day person reads their match (200), another match of the same team (404), a squad (403), after expiry (403 `TEAM_MANAGER_ACCESS_ENDED`), and an unrelated person (404); a standing manager reads the squad; a parent with a held player gets no new data; deleting a match removes its assignments; wrong-club and wrong-section ids.
- **Playing conditions:** the match read carries the conditions for the league and season (and null for a friendly or a league with none, backend unit and integration, including `maxBallsPerOver`, `freeHitOnNoBall` and the PDF link); the card shows every tile, the three buttons appear only when their data exists, the empty lines for no league and for no conditions, the header button jumps to the card, Download Summary produces the same one-page PDF as the manager share, the PDF link is https only and opens in a new tab with `rel="noopener noreferrer"`, an ended match refuses the whole read (so no conditions after the window), the Squad page shows one card per league; a Hub parent's reads are unchanged.
- **Weather (frontend):** the badge only within six days, the panel with a forecast, nothing at all (no placeholder) out of range, with no location or on a failed request, a past match shows none, the Hub's own `WeatherBadge` and Match Brief panel are used (no new weather component), the match read carries the field location fields and the forecast hook is called with them; no new backend test beyond the DTO fields.
- **Bowling plan and notes (backend unit and integration):** the plan accepts rows only for XI players (not the twelfth man), refuses a duplicate or 12 rows, keeps order, clears on an empty list, drops a row when the player leaves the XI, is untouched by announce and un-announce, and is never in a parent's Hub read (`MyMatchSideDto`) or a player's page; notes limits (10 bullets, 200 characters, blank lines dropped), `PATCH` replaces and clears, the list endpoint never carries notes, a season assignment's notes appear on the squad read, and a person without an active assignment gets no notes; migration `076` and its constraints.
- **Contract:** OpenAPI diff updated; the permission matrix of spec 150 gains the new endpoints (and fails without them).
- **Frontend (Vitest and Testing Library):** match list states; match page rows, markers, call links, "No number on file", "Not announced yet", the ended state; print opens the Selected Side layout in batting order; the Assign dialog (kinds, known person lock, removal); the strip text; hidden buttons without permission; the Hub nav item appears only with an assignment; a stories file for the line-up row and the match card.
- **Playwright:** one golden path at 375 px: a Manager assigns a stand-in to a match, the stand-in signs in, sees the line-up in order and a call link, downloads the sheet, and a test clock past the window gets the ended state. Needs a second account; added to the smoke set only if the owner wants it.

## Acceptance Criteria

1. A club manager or a person with `SELECTION_MANAGE` can assign an on-the-day manager to one match by email, and an unknown email receives exactly one invitation.
2. The on-the-day manager opens the Hub on a phone, sees only that match, the line-up **in batting order**, and the contact name and number of each player in the side with a working tap to call.
3. With spec 163's alphabetical setting on, a parent sees no order and the team manager still does.
4. For a junior player the number shown is the parent or guardian's; no email, date of birth, address or medical detail appears in any response of the new endpoints.
5. Twenty-four hours after the scheduled start (or the club's own value) every read of that match returns 403, the match is gone from the list, and the client shows the ended state; changing the club's hours changes the result on the next request.
6. The on-the-day manager cannot read any other match, the squad, another team, or any `/manage` endpoint; each refusal is a server 403 or 404, not a hidden button.
7. A season or league Team Manager sees every match of the team in scope and the whole squad's contacts until the season or league season ends or they are removed.
8. Print Team Sheet from the phone produces spec 153's Selected Side sheet in batting order; an on-the-day manager is offered no other layout.
9. A club manager who is also assigned keeps normal `/manage` rules and reaches the same view.
10. The Matches and Team Selection strips show the standing manager, or "Name (On The Day)" on a match, and "-" when none.
11. Duplicates and suspended people are refused; the invitation limit of spec 150 applies.
12. Assigning, removing and reading contacts each write one INFO line with ids only.
13. No spec 150 table, grant or permission changes, and no existing endpoint changes shape except the additive fields listed.
14. The match page names the captain and the wicketkeeper at the top, each with a working call button, "Not chosen yet" when missing, and one row when they are the same person.
15. A selector can save an optional bowling plan of up to 11 players from the XI with overs and notes; the team manager sees it in that order on the match page, and neither a parent nor a player ever receives it.
16. A club manager can add and edit up to 10 bullet notes on an assignment; only the assigned person and people who can assign can read them, and they are gone from the team manager's view when the access ends.
17. A match within six days shows the weather forecast for its hours (badge on the list, panel on the page); further out, past, or with no field location nothing is shown; the Hub's `WeatherBadge` and Match Brief panel are reused unchanged; no forecast request carries a name, team or person.
18. The match page shows the playing conditions of its league and season as fact tiles (including balls per over and free hit), with View Full Document, Download PDF and Download Summary; the downloaded PDF is the league's uploaded file and the summary matches the manager-side one-page summary; a league with no conditions or a friendly says so in words; no new endpoint or access rule was needed.
19. The Hub screens have no horizontal scroll at 375 px; the manager screens pass the page-anatomy section 0 checklist.

## Open questions (defaults in brackets, used unless the owner says otherwise)

1. **Keep assignments separate from spec 150 grants (Rule 1)** [yes, recommended; the alternative is adding a `TEAM` scope and a time limit to spec 150's grant, a much bigger change].
2. **Standing assignments end with the season or league season's saved end date, else stay until removed** [yes].
3. **On-the-day access starts at assignment**, so the stand-in can read the line-up in advance, not only on the day [yes].
4. **When no side is saved yet** the on-the-day manager sees nothing of the players [yes, safest; the manager then selects before assigning].
5. **Season and league assignment needs `TEAMS_EDIT`**, on-the-day needs `SELECTION_MANAGE` [yes].
6. **Which fields hold a junior's parent contact** [`PlayerProfile.phone` as the main number, `altContactName` and `altContactPhone` as the second; the plan checks how clubs actually fill them and adds nothing new to the profile].
7. **The Hub entry for a person with no held player** [open Team Manager directly; the plan confirms the Hub shell works without a player key, else the view gets its own thin shell with the Hub's styling].
8. **The bowling plan is one row per player** (no second spell), with optional overs and a short note [yes; a "spells" version is a later change if clubs ask].
9. **Notes limits** of 10 bullets and 200 characters, plain text, kept on the assignment so a re-assignment starts clean [yes].
10. **The bowling plan is invisible to everyone but selectors and the match's team managers** (not on the printed sheet yet) [yes].
11. **Playing conditions come only from the match's league and season** (no per-match override, spec 124's non-goal) and use the file the league already has [yes; "Download PDF" saves the file the league uploaded, not a regenerated copy].

## Build amendments (2026-12-05, as built; these supersede the wording above where they differ)

- **Hub settings path:** the real endpoint is `GET/PUT /api/v1/manage/clubs/{clubId}/hub-settings` (`CLUB_SETUP_EDIT`), plus `GET .../team-manager-access-hours` for every assigner (the helper text).
- **`me/access`:** there is no `GET /api/v1/me/access`. `teamManager: { active }` and the `TEAM_MANAGER` profile card come from `POST /api/v1/me/activate` (the sign-in call) and its profiles.
- **Active window is zone-free** until spec 152 (club time zone) lands: the match start instant plus the club's hours, compared with the server clock. A match always has a start, so "no date stays open" cannot happen.
- **Assign dialog** is a MUI `Dialog` (full screen on a phone), not a `RecordFormScreen`, and a known person is **not locked**: the picker (Rule 22) fills the fields, and the server links by email and never overwrites a name.
- **Invitation limit:** one `InvitationLimiter` counts access grants and team manager assignments together (20 per club per day).
- **Entry:** `HUB_NAV` stays at eight items. The Team Manager view is its own page at `/account/team-manager`, reached from a `TEAM_MANAGER` profile card, the account menu and a Home card.
- **Shirt number** precedence: match squad number, then season squad number, then the player's standing number.
- **Printed sheet** (Team Manager's own) carries team, league, opposition, date, time and venue; affiliation, host and sponsors are left off.
- **Leagues with no `league_season` row** cannot take a LEAGUE assignment (the option is hidden).
- **Only a cancelled match** (`active = false`) ends access at once; abandoned and postponed are not stored states.
- **Strips keep ended assignments**, so a past match still shows who managed it.
- **Playwright golden path** (second signed-in account at 375 px) is **deferred**: the Vitest, component, story and Testcontainers tiers are in; the e2e needs a second Keycloak account and is recorded in `docs/roadmap.md` for the smoke set.

## Rollout Notes

Sliced so each can be hand-checked on the Irene club, behind the permissions above (no feature flag needed because nothing is visible without an assignment):

1. **Slice A, backend:** migration `075`, assignment entity, `TeamManagerAccess` check (the active window, using spec 152's clock), manager endpoints, hub setting, the `me/team-manager` reads, contacts, `me/access` additions, `openapi.yaml` by hand.
2. **Slice B, manager screens:** the Assign dialog, the strips on the Matches and Team Selection cards, the Club Profile field.
3. **Slice C, the Hub view:** nav item, My Matches, match page, call links, ended state, Home card.
4. **Slice D, print and squad:** Print Team Sheet from the view (reusing spec 153) and the standing manager's Squad page.

5. **Slice E, bowling plan:** migration `076`, the plan endpoints, the Select Team page card, and the Bowling Plan card on the match page. Separate so slices A to D can ship first; the notes (Rule 17) and the captain and wicketkeeper card are in A to C.

Order of work: mockup, owner review, then `/plan-feature`. Update `docs/roadmap.md` (the Team Manager row) and `docs/architecture.md` (a new relationship: Person, Team, Match, assignment) in the same PR as slice A. Production: one additive migration, no Keycloak or realm change; SMTP already works. Deferred, recorded in the roadmap: the bowling plan on the printed team sheet, a second spell per bowler, editing by team managers, messaging the team from the view, WhatsApp links, medical details for the on-the-day manager, push notifications.

## Build amendments of 2026-12-05 (owner)

- **Print Team Sheet (Hub and managers' dialogs):** the Bowl column is no longer printed, so a printed sheet cannot reveal a bowling plan; the Bat Pos column is filled from the batting order when Fill Batting Order is on (Hub dialog) or the Order is Batting Order (managers' dialog), and the side is listed alphabetically with no positions when it is off. The 12th man gets no position.
- **Line-up row:** the right of the row is the phone button (34 px, an owner exception to the 44 px touch target), not the shirt number; Show Team carries the numbers.
- **A team manager may remove their own assignment** (Rule 12 lifted).
- **The Team Manager menu is drawn only when the person has Squad**, and starts unpinned on the icon rail; the scoring and streaming links sit under the Match card on a wide screen.

## Notes Used Before (owner, 2026-12-05)

The Notes For The Team Manager field in the Assign dialog offers **Notes Used Before**: `GET /api/v1/manage/clubs/{clubId}/team-managers/recent-notes?teamId=` returns `[{ text, sameTeam }]` built from the notes already stored on this club's assignments (no new table). Duplicates merge case-insensitively after trimming (the newest spelling is kept); order is notes written for this team first, then most recently used, then most used; at most 50. Same permission and reach as Rule 22's recent people (a section-scoped caller sees only notes of assignments on teams in their sections); 404 for a team of another club. Only the text and the flag are returned, never a name.
