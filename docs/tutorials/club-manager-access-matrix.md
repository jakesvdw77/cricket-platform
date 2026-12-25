# Club Manager course: what each access level can do

Written 2026-12-22 as the groundwork for the Club Manager course (`docs/tutorials/roadmap.md` section 2, videos C01 to C24; course shell in `docs/specs/173-guides-as-courses.md`). Before recording, we need to know **who can follow along with each video**, so each lesson can say "you need the Manager role" instead of leaving a Coordinator stuck on a button that is not there.

Sources, all read from the code on 2026-12-22: the built-in roles and their permissions (`064-access-roles.sql`, `073-communication.sql`), the permission list (`domain/Permission.java`), the side menu gating (`ui/src/components/ManagerShell/managerNav.ts`), and the permission each controller checks. The rules for grants are in `docs/specs/150-managers-and-access-grants.md`. **Platform admin** is outside this model and overrides everything.

## 1. The five built-in roles

| Role | Meaning (as shown on the Access page) | Short name below |
|---|---|---|
| Manager | Everything in the place, including who has access | M |
| Coordinator | Runs the day-to-day of a section: players, teams, matches and results | C |
| Team Manager | Looks after one side: squad, matches, selection and availability | T |
| Scorer | Enters and corrects results; can see players, teams and matches | S |
| Viewer | Sees everything in the place and changes nothing | V |

A role is granted **club-wide** or on **one section** (and the sections beneath it). Three permissions apply only to club-wide data and are **inert on a section grant**: Leagues, Club setup and Imports. So a section Manager still cannot edit leagues, the club profile or run a schedule import.

## 2. Permission by role

`E` = edit or manage (implies view), `V` = view only, blank = none.

| Permission | M | C | T | S | V | Reach |
|---|---|---|---|---|---|---|
| Players | E | E | V | V | V | section |
| Teams and squads | E | E | E | V | V | section |
| Matches | E | E | E | V | V | section |
| Results and scorecards | E | E | E | E | V | section |
| Team selection | E | E | E | | V | section |
| Availability polls and rounds | E | E | E | | V | section |
| Stats, leaderboards, form | V | V | V | V | V | section |
| Messages to players | E | E | E | | V | section |
| Access (who has access) | E | V | | | | section |
| Link requests and player accounts | E | | | | | section |
| Leagues, seasons, affiliations | E | | | | | club only |
| Club profile, structure, sponsors, contacts, Hub settings, gallery | E | | | | | club only |
| Schedule and result imports (schedule import) | E | | | | | club only |

Every role can **read** club reference data (club profile, sections, leagues, seasons, fields, sponsors, contacts); only editing it needs a permission (spec 150).

## 3. What each role sees in the side menu

| Menu entry | Shown when the caller holds | M | C | T | S | V |
|---|---|---|---|---|---|---|
| Overview | always | yes | yes | yes | yes | yes |
| Seasons, Leagues | always (read-only without Leagues edit) | yes | yes | yes | yes | yes |
| Matches | Matches view | yes | yes | yes | yes | yes |
| Availability | Availability view | yes | yes | yes | | yes |
| Team selection | Selection view | yes | yes | yes | | yes |
| Results | Results view | yes | yes | yes | yes | yes |
| Leaderboards | Stats view | yes | yes | yes | yes | yes |
| Teams | Teams view | yes | yes | yes | yes | yes |
| Players | Players view | yes | yes | yes | yes | yes |
| Communication | Communication view | yes | yes | yes | | yes |
| Club profile, Fields | always | yes | yes | yes | yes | yes |
| Gallery | Club setup edit | yes | | | | |
| Access | Access view | yes | yes | | | |
| Tutorials | always | yes | yes | yes | yes | yes |

## 4. Who can follow along with each video

The permission column is what the screen's controller checks for the action the video shows. "Can follow" lists the roles for which the buttons shown in the video exist. Roles not listed see the page read-only or not at all.

| ID | Video | Needs | Can follow | Notes |
|---|---|---|---|---|
| C01 | Find your way around | none | all | The menu in the video is the **Manager's**; other roles see fewer entries (section 3). Say so once. |
| C02 | Your club profile | Club setup edit | M | Others see the page without Edit. Includes Hub settings and share settings. |
| C03 | Fields | Matches edit | M C T | Fields use the Matches permission; every role can read them. |
| C04 | Teams and sections | Teams edit; sections need Club setup edit | Teams: M C T. Sections: M | Split the video: "create a team" works for C and T, "club structure" is Manager only. |
| C05 | Add your players | Players edit | M C | Squad membership needs Teams edit (M C T). There is no player list import in the product (checked 2026-12-25), so the video shows adding players one by one. |
| C06 | Seasons | Leagues edit | M | Club-wide Manager only; a section Manager cannot. |
| C07 | Leagues and playing conditions | Leagues edit | M | Same. Play-offs and stages need Matches edit. |
| C08 | Fixtures: creating matches | Matches edit | M C T | Section grants limit which teams appear. |
| C08a | Import your fixtures | Imports run | M | Schedule import for a league: a club-wide Manager only. New video, owner 2026-12-25. |
| C09 | Opening a match | Matches view; edit and cancel need Matches edit | View: all. Edit: M C T | |
| C10 | Ask who is available | Availability manage | M C T | V sees responses only. |
| C11 | Who is in, out or unsure | Availability view | M C T V | Scorer has no Availability menu. |
| C12 | Choose the XI | Selection manage | M C T | V sees the XI. Scorer cannot open it. |
| C13 | Announce the team | Selection manage | M C T | |
| C14 | Team sheets and the bowling plan | Matches view to print; Selection manage for the plan | Print: M C T S V. Plan: M C T | The print comes from the match's Share menu, which shows on Matches view. Owner confirmed 2026-12-25 that a Scorer can print. |
| C15 | Assign a team manager and a scorer | Menu item shows for Selection manage or Matches edit; the server accepts any grant on the club | M C T | Already published (tutorial 02), and its "Needs" line stays correct. The server is looser than the menu; the team manager list needs Selection view. |
| C16 | Match day from the club's side | Matches view | all | |
| C17 | Who can do what | Access view; add, change and remove need Access manage | See: M C. Do: M | A Coordinator sees the Access page read-only and only inside their section. |
| C18 | Capture a result | Results edit | M C T S | |
| C19 | Import a result | Results edit (result import); schedule import needs Imports run | Result import: M C T S. Schedule import: M | |
| C20 | Share the result | Results edit; share settings need Club setup edit | Share: M C T S. Settings: M | |
| C21 | Stats and leaderboards | Stats view | all | Leaderboard settings need Club setup edit. |
| C22 | Messages and notifications | Communication send | Send: M C T. Read: V | Scorer has no Communication menu. |
| C23 | Photo gallery | Club setup edit | M | The Gallery entry is hidden from everyone else. |
| C24 | Invite parents and link players | Player accounts manage (link requests, and the invite from a player) | M | Checked in `PlayerAccountController`: the invite also needs Player accounts manage, so a Coordinator cannot follow this video. |

## 5. What this means for the course

1. **The Manager is the audience of the course, and the demo account.** Record every video as a club-wide Manager. A club-wide Manager sees every button in section 4.
2. **Each lesson states the role it needs** in its Overview tab, taken from the Needs column above. One line, for example "Needs Matches edit: Manager, Coordinator or Team Manager". A section Manager is told club-wide setup (C02, C06, C07, C23, schedule import) still needs a club-wide grant.
3. **Chapters 1 and 2 are Manager-led, chapters 3 to 5 are shared.** Chapter 3 (pick the team), match day and results (C10 to C16, C18 to C20) are what a Coordinator or Team Manager does, so these are the videos with an `alsoIn` placement in the Team manager and scorer course (spec 173, `alsoIn`).
4. **C17 (Who can do what) is the course's key video.** It should use the section 2 table, reduced to five rows of plain words, and end on the safety rules from spec 150: you can only give what you hold, nobody removes their own access, a club keeps its last club-wide Manager.
5. **Roles for follow-up videos.** A Scorer's menu has no Availability, Team selection or Communication. The match-day course should say so.

## 6. Questions answered (2026-12-25)

| # | Question | Answer |
|---|---|---|
| 1 | C14: can a Scorer print a team sheet? | Yes. The print is in the match Share menu (Matches view); the owner confirmed 2026-12-25 that a Scorer can print. |
| 2 | C24: which permission does the invite button check? | Player accounts manage (Manager only). The earlier "Players edit" was wrong. |
| 3 | C15: which check gates the assign dialog? | The menu item needs Selection manage or Matches edit; the server accepts any grant. The published video's "Needs" line stays. |
| 4 | C04: does the player list import need Imports run? | There is no player list import. The only import type is the league schedule. C04 no longer mentions an import. |
| 5 | One list of 24, or sub-chapters? | Owner: one list of 25 videos (24 plus C08a), each its own lesson, no sub-chapters. |
