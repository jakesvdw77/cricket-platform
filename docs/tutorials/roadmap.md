# Tutorial roadmap

The plan for every tutorial, in the order a person meets the product. Written 2026-12-06 from the owner's brief: chronological, one nice flow each for a **club manager** and a **parent or player**, comprehensive but short enough that nobody loses interest, and every tutorial doubles as a **test** of that part of the application. Rules for making a tutorial: `docs/standards/tutorials.md`; the pipeline: `tools/tutorials/README.md`; where they are shown: `docs/specs/167-tutorial-guides.md`.

## 1. Principles

1. **One task per video, 60 to 150 seconds.** A viewer should finish one in a single sitting and know exactly what they can now do. Anything longer is split. A **chapter** (4 to 6 videos, about 10 minutes) is a playlist with a clear goal ("Your club is ready for its first match"). People can stop at a chapter end and feel finished.
2. **One story, told in the order it happens.** All club videos follow a single demo club through one season (Demo Cricket Club, First XI): set up, schedule, pick, play, record, share. Parent and player videos follow one family through the same season. The next video begins where the last one ended, so the watcher sees the same names and the same match.
3. **Show, then name it.** Each video opens with the result ("by the end, your match has a team manager"), shows it once at a natural pace, and ends with the next video named. No theory, no feature lists.
4. **Cover everything, but not everything in one video.** The coverage rule (`docs/standards/tutorials.md` rule 1) still applies: every function of every screen appears in exactly one tutorial's coverage table. The roadmap below assigns each area to a video so nothing is dropped and nothing is repeated.
5. **Phone for parents and volunteers, desktop for managers.** Hub videos are portrait phone recordings (390 x 844); `/manage` videos are 1280 x 720. Some club manager videos are also recorded on a phone screen, the ones a manager is likely to use there (`plans/C00-club-manager-course-index.md`, decision 7; spec 173 rule 4b).
6. **Every tutorial is a test** (section 4).

## 2. Club manager journey (series C, desktop)

Chapters follow the order a club works through a season. Each video lists what it leaves behind for the next (its **end state**), so the demo club grows as the series goes on.

### Chapter 1: Set up your club (before the season) (about 9 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C01 | Find your way around | 120 s | Sign in, the Overview ("what needs you today"), the side menu groups (Schedule, People, Club, Help), the header bell, switching club or profile, Tutorials | Signed in, knows where things are |
| C02 | Your club profile | 120 s | Club details, logo and colours, contacts, sponsors, social links, the Player Hub settings (what players and parents see), team manager and scorer access hours | Club looks like the club |
| C03 | Fields | 90 s | The Fields directory, adding or linking a field, directions point, access notes, verified fields | Oakfield Park linked |
| C04 | Teams and sections | 120 s | Club structure (sections), creating a team, abbreviation and home ground, linking a field from the Fields directory | First XI exists |
| C05 | Add your players | 150 s | Adding a player, profile fields, junior details and parent contacts, shirt numbers, putting a player in a section and a squad | 14 players in the First XI squad |

### Chapter 2: Plan the season (about 10 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C06 | Seasons | 90 s | Creating a season, dates, the season picker used across the app | 2026/27 |
| C07 | Leagues and playing conditions | 150 s | Creating a league, teams in a league, affiliation and host, the league's playing conditions (overs, powerplay, bowler limits, points), play-offs and stages | Demo League with conditions |
| C08 | Fixtures: creating matches | 150 s | Create New Match, opposition (a league team or another club), date, time, field, the Matches list (List and Cards), filters and the counters | Three upcoming matches |
| C08a | Import your fixtures | 120 s | Importing a league's fixture list from a file (Manager only): the template, upload, review and matching, confirm, import history and undo | The league's fixtures created from the file |
| C09 | Opening a match | 90 s | The match page: facts, forecast, directions, the Manage Match menu, editing and cancelling | One match opened and understood |

### Chapter 3: Pick the team (about 10 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C10 | Ask who is available | 150 s | Creating an availability poll (squad and group polls), sending the link (no login for players), reminders, the Responses page, answering on someone's behalf | Poll open, answers in |
| C11 | Who is in, out or unsure | 120 s | Availability coverage by team, player availability, the counters, match-day cover | Coverage understood |
| C12 | Choose the XI | 150 s | Team Selection list, Select Team page, Select Players (squad, previous match, whole section), the batting order (drag, type a position, the 12th man, captain, wicketkeeper), roles | XI chosen |
| C13 | Announce the team | 90 s | Announce and un-announce, the batting order shown to players or not (Hub line-up), what players then see | Team announced |
| C14 | Team sheets and the bowling plan | 150 s | Print Team Sheet (poster and plain, Selected Side, Whole Squad, Blank, Fill Batting Order, the options), the optional bowling plan | Sheet printed, plan saved |

### Chapter 4: Match day (about 6 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C15 | Assign a team manager and a scorer | 144 s | **Done** (tutorial 02). Assign dialogs, picker, notes, access, remove, hours setting | Both assigned |
| C16 | Match day from the club's side | 120 s | Overview "needs you today", the match page on the day, links for scoring and streaming, Show Team for the scorer | Match ready to play |
| C17 | Who can do what | 120 s | Access: roles, grants, sections, inviting a manager, hold-what-you-give, the permission matrix in plain words | A coordinator with one section |

### Chapter 5: After the match (about 9 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C18 | Capture a result | 150 s | The capture page: toss, scores, batting and bowling cards, extras, dismissals, standout, save as draft, publish | Result published |
| C19 | Import a result | 120 s | Importing a scorecard from a file of a popular scoring application, the matching of teams and players, the review step, nothing saved until confirmed | Imported result |
| C20 | Share the result | 90 s | Share formats (PDF, image, TV screen, WhatsApp), share settings, junior names in shares | Result shared |
| C21 | Stats and leaderboards | 120 s | Player and team statistics, form, the leaderboards and awards, the Overview dashboard | Season figures visible |

### Chapter 6: Keep your club talking (about 5 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| C22 | Messages and notifications | 120 s | Communication: send a message to a team or the club, history, the bell | Message sent |
| C23 | Photo gallery | 90 s | Uploading and organising photos, visibility in the Hub | Gallery populated |
| C24 | Invite parents and link players | 120 s | Parents and agents signing up, link requests, approving a link, the invitation and its guide link | Parent linked (feeds series P) |

**Club manager total: 25 videos, about 49 minutes in 6 chapters** (C08a added 2026-12-25; Fields now comes before Teams). Nobody has to watch it all: chapter 4 is enough to run a match day, chapters 1 to 3 to be ready for one.

## 3. Parent and player journey (series P, phone)

**One series with a fork (owner, 2026-12-06).** The people differ at the start (a parent is invited as a junior's main agent; an adult player signs up and links themselves) and at the end (a parent has several children, helpers and the privacy of children's names), but the Hub screens in the middle are the same for everyone, so those videos are shared and narrated neutrally with the player's first name. Chapter 1 has two tracks, **a** for parents and **b** for players, and both tracks then join the shared videos. On the site there are two tabs, **Parent** and **Player**: a shared video appears under both, each track's own videos under its tab, and each tab's "Start here" is its own first video (P01a, P01b).

The story follows one family (a parent with a junior player) and one adult player through the same season.

### 3.0 The parent track: five videos (owner, 2026-12-08)

**Decided 2026-12-08, replaces the parent column of the list below.** Fifteen or more short videos is too many for a parent to watch, and the junior club gets the parent track first. A parent track is **five videos of 2 to 3 minutes** (about 12 minutes), each one a story rather than a single task. The detailed P-numbers below stay as the coverage map (every function still appears in exactly one video) and as optional deep-dives later. Wording is **main contact**, never "main agent".

| # | Video | Length | Covers (P-numbers folded in) | End state |
|---|---|---|---|---|
| 1 | **Getting in** (P01a) | 86 s | **Done and live.** Invitation email, create an account or Google, verify, the invitation waiting | Signed in, invitation waiting |
| 2 | **Your child's profile and home** (plan: `plans/P02a-your-childs-profile-and-home.md`) | 150 to 180 s | Accept the invitation (P02a), the child appears, **Details** and photo or avatar, **Cricket Skills** (P12), the Home cards and the menu (P03), the "contact the main contact" case (J6), and a closing chapter **Link another child** (J7, Link More Players) | Child linked, profile complete, knows the Hub |
| 3 | **Every week** | 150 to 180 s | Polls and My Responses (P04), Matches and the calendar (P05), was my child picked, the line-up and shirt numbers (P06), the **Match-Day Contact** card (spec 172), notifications (P07) | Answers polls, knows when and where |
| 4 | **After the game** | 120 to 150 s | Results and scorecards (P08), Player Stats (P09), Team Stats and Leaderboards (P10) | Reads results and stats |
| 5 | **Who can help** | 150 to 180 s | **Access** (P14, spec 171): other contacts and their switches, Remove Access, the child's own login, followers, what is never shared about children (names in shares and exports); the club pages and account tools (P11, P13) as a closing chapter | Parent in full control |

**Welcome video (owner, 2026-12-08), recorded last.** One more video sits in front of the five: a short welcome for the parent that says what Cricket Legend is, gives a quick tour of the application, and names the videos that follow in the series. It is **recorded as the finale** once videos 1 to 5 exist, so the tour shows the finished product and names the real titles. After it is recorded, **the layout of the guides landing page is reviewed again** (the order of the videos, which one is "Start here", where the welcome video sits) before it is changed.

**Two entrances (owner, 2026-12-08).** The parent series has two starting points, both continuing into video 2:

| Starting point | Who | Video | Landing page choice |
|---|---|---|---|
| **Invited by your club** | The club has the child on its books and sent an invitation (J1) | Video 1, Getting in (P01a, live) | "My club sent me an invitation" |
| **New to the club** | No invitation, the club does not have the child yet (J3: P01c, P02c) | **Video 1b, New to the club** (about 100 to 120 s, optional side video, not a sixth step) | "I'm new to the club" |

Video 1b covers: create an account, "no players found", send the club a request with the child's details, the waiting state, the club's reply and the child appearing (the club manager's view appears briefly, details obscured). It is recorded after videos 1 to 5 and before the welcome video, and is linked from the guides landing page, the welcome video and (when the landing layout is revisited) the club's sign-up page. A parent whose email the club already holds and who is asked "Is this you?" (J5) is a short note inside video 2, not a video.

**Bonus video for desktop users (owner, 2026-12-08), after the welcome video.** A short overview of the whole Hub on a desktop browser (1280 x 720): where to find the account, how the menu maximises and minimises, how to pin it, and a quick pass through every area so a new user can navigate. It doubles as a promotional piece because the desktop layout looks good. It is referred to as the **bonus video** and does not renumber the five parent guides. Not recorded yet; needs a plan, narration and the review gate like the others. Hidden meanwhile: the Club menu's Bookings and Other Services (Coming soon) entries, which no video mentions.

**Title fix:** video 1 is published as "Parent Guide, 1 of 15: Getting in". With five videos the "of 15" is wrong; the title and the guides index (`/srv/cricketlegend/app/tutorials/index.json`) are corrected when the landing page is revisited.

The player track (P01b onwards) is unchanged for now and will be reduced the same way after the parent track ships.

### Chapter 1: Getting in (about 5 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| P01a | Invited as a parent: your invitation and your account | 90 s | **Parent track.** The invitation email, creating an account or signing in, verifying the email, where the invitation waits | Signed in, invitation waiting |
| P01b | Joining as a player: your account | 90 s | **Player track.** Signing up from the club or landing page, verifying the email, the account chooser | Signed in, nothing linked yet |
| P02a | Link your child | 120 s | **Parent track.** Accepting the invitation, "Find your players" for a child, the "contact the main agent" case, link requests, what the club sees, more than one child | Child linked |
| P02b | Find yourself | 120 s | **Player track.** "Find your players", "Is this you?", the link request and waiting for the club's approval, what happens when approved | Own record linked (or waiting) |
| P01c | New family: joining the club | 120 s | **Parent track, journey J3** (and J4 for a new adult player). Create an account, nothing found, send the club a request with the child's details, the waiting state | Request sent, waiting for the club |
| P02c | The club approves, your child appears | 90 s | **Parent track, J3.** The club's reply, the child on the Hub, what the club saw | Child linked |
| P03 | Your home (shared) | 90 s | The Hub home: next match, what needs you (open polls, invitations, messages), the menu and menu pills, the phone layout | Knows the Hub |

### Chapter 2: Week to week (about 7 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| P04 | Say if you can play | 90 s | An availability poll from a link or from the Hub, answering for each child, changing an answer, My Responses | Answered |
| P05 | Matches and the calendar | 120 s | Schedule: Matches (Live, Upcoming, Recent), Leagues, Calendar, a match's details, weather and directions | Knows when and where |
| P06 | Was I picked? | 90 s | The announced team and batting order, shirt numbers, your child's place | Sees the line-up |
| P07 | Notifications | 60 s | Recent and History, unread pills, opening a message | Reads club messages |

### Chapter 3: After the game (about 7 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| P08 | Results and scorecards | 120 s | Results list, a full scorecard, man of the match, the league table | Reads a result |
| P09 | My stats | 120 s | Player Stats (batting, bowling, fielding, filters), form, match list | Sees own figures |
| P10 | Team stats and leaderboards | 90 s | Team Stats, Leaderboards, awards | Compares with others |

### Chapter 4: Your club and your profile (about 6 minutes)

| ID | Title | Length | Covers | End state |
|---|---|---|---|---|
| P11 | The club | 90 s | Club info, gallery, social media, Field Directory, contacts the club shows | Knows the club |
| P12 | Your profile | 90 s | Contact, Cricket (batting and bowling details), and for a parent how a child's profile differs (agents are covered in P14) | Profile complete |
| P13 | Your account | 90 s | Invitations, link requests, link more players, switch profile, back to club, sign out | Knows the account tools |
| P14 | Adding a second child, another guardian or helper, and privacy (parent track, journeys J7 and J8) | 150 s | Switching between children, who else can help (agents: inviting and removing), what is shown about children and what is never shared (junior names in shares and exports) | Parent in full control |

**Parent and player total: about 19 videos in 4 chapters (the journeys above add P01c, P02c, P02d and P02e).** A parent watches P01a, P02a, P03 and then the shared videos, about 23 minutes with P14; a player watches P01b, P02b, P03 and the shared videos, about 21 minutes. P01 to P04 are enough to take part this week.

### The journeys a parent or player can take (owner, 2026-12-06)

The parent and player series is organised by **journey**, not only by screen. A journey is a starting situation for a person and the steps to the end state. Each one is walked fresh (new accounts) as its tutorial's test before the video is recorded, and each is covered as its own video or as clearly marked chapters of one. The one at go-live is **J1**: the club already has the player on its books and invites the parent.

| Journey | Who and starting situation | What happens | Covered by |
|---|---|---|---|
| **J1 Existing player, no agent linked (the go-live case)** | A parent. The club has the child on its books (from an import) with no agent, and invites the parent by email. | Invitation email, create an account, verify, the invitation card on the Hub, Accept (and the make-main choice), the child appears | **P01a** (flagship), P02a |
| **J2 Existing adult player, no account** | An adult player the club already has, no email on file, told to sign up. | Create an account, verify, "I Am A Player", name and date of birth, "Is this you?", the club approves | **P01b**, P02b |
| **J3 New family, child not on the club's books** | A parent and child new to the club. | Create an account, find nothing, send the club a request with the child's details (club, section, contact), wait, the club checks it and adds or links the child, the child appears | **P01c** (new), P02c (new) |
| **J4 New adult player joining the club** | An adult who is not on the books. | Create an account, "I Am A Player", no match, send the request, the club adds and links them | **P01d** (new; may share a video with P01c) |
| **J5 Email already on a player record** | A parent or player whose address the club has on file. | Sign in, "Is this you?" or "Are these your players?", confirm, linked at once or after approval | Chapter of P02a and P02b |
| **J6 The child already has a main agent** | A second parent tries to link a child someone else already looks after. | "Contact the main agent", what to do, the main agent's masked details | Chapter of P02a (short FAQ video P02d) |
| **J7 A second child** | A parent who already has one player linked. | Link More Players, find or invite, a second invitation or request, the Hub with two children and the picker | **P02e** (new) |
| **J8 Another guardian or helper** | A parent (main agent) who wants a second parent, grandparent or other manager to help. | Profile, Agents, invite by email, the invited person's email, their sign-up and acceptance, what they can and cannot do, removing a helper | **P14** (expanded) |
| **J9 The club's side of J1 to J4** | A club manager. | Inviting a parent from a player's Agents, resending, approving or declining a link request, correcting an email | Chapter 6 of the club series (C24) |

Packaging: a journey that a viewer takes alone and that has different screens (J1, J2, J3, J7, J8) is its own video; journeys that share screens and differ in one step (J4, J5, J6) are chapters of the video they extend, with a clear title, so a person can jump to theirs.

## 4. Role guides (series T and S, phone)

Short, stand-alone, linked from the invitation emails.

| ID | Title | Length | Status |
|---|---|---|---|
| T01 | Team manager guide (on-the-day) | 138 s | **Done** (tutorial 01); version 2 closes its coverage gaps |
| T02 | Standing team manager: Squad, whole squad and blank sheets | 120 s | Planned |
| S01 | Scorer guide: from the invitation to Show Team | 120 s | Planned (the guide tab says "Coming soon") |
| S02 | Setting the match up in a popular scoring application | 90 s | Planned: what to copy from Show Team |

## 5. Every tutorial is also a test

A tutorial is a scripted run through real screens; that is exactly what an end-to-end test is. So each one is written once and used twice.

- **The recording script asserts as it goes.** At each key moment it checks the outcome the narration promises (after Assign, the card shows the team manager's name; after Announce, the line-up chip reads "Announced"; the phone dialog shows the number). A failed assertion fails the run with the video's ID and the scene.
- **A tutorial run is a regression run.** Run the whole set (or one chapter) against a freshly seeded demo club before a release; a pass means every flow still works the way the narration says. A fail means either a bug or a screen that changed, and the tutorial needs updating: that is how videos stay current without anyone remembering to check.
- **State is staged.** The demo seed gains stages that match the end states above (`stage C04`, `stage C12`, ...), so any tutorial can start from its own prerequisite without replaying the chapters before it; a full run replays them in order as a longer test.
- **Two modes of the same script:** `check` (headless, no video, fast, asserts, runs in CI or nightly) and `record` (video and audio, on demand). Videos are only rebuilt when a screen or the narration changed.
- **Parents' series needs a family:** a demo parent and junior, and a second demo account for the link flow (the same plus-address pattern as the team manager and club manager demos).
- **Limits:** emails are asserted from the rendered template (not a real inbox); the scoring-application import uses a fixture file; anything that needs a real third party (Google sign-in, SMS) is shown but not asserted.

## 6. Build order

Value first, so something useful exists early; dependencies respected.

1. **Done:** T01 team manager guide, C15 assigning a team manager and a scorer.
2. **Next, the biggest audience (decided):** P01 to P04 (a parent can take part), then S01. Each video goes through the review gate first.
3. **Club manager core, in story order:** C01 to C04 (set up), C08 and C12 (matches and picking), C13 and C14 (announce and sheets).
4. **The rest of the club series chapter by chapter** (C06, C07, C09 to C11, C16 to C24), then the rest of the parent series (P05 to P13).
5. **Test harness in parallel:** introduce `check` mode and the staged seed with the first club videos, so every later video is born as a test.
6. **Versions:** T01 v2 and C15 v2 close their coverage gaps once the harness exists.

At about 25 minutes per finished video (script, audio, recording, review, publish) the whole roadmap is a few weeks of steady work; the first two chapters of each series are the milestone worth announcing.

## 7. How it shows in the product

- Each video's `topic` is its **chapter** and `order` its place in it, so the Guides page and the club manager Tutorials page show the series as playlists in the right sequence (spec 167).
- The role choices on the landing page and the Tutorials page map to the series: **Club Manager** (C), **Parent** and **Player** (P, two tabs), Team Manager (T), Scorer (S). A guide has a main audience and can also be listed for others (a shared P video lists under both Parent and Player; the club manager's "For You" also shows team manager and scorer guides).
- Each video ends by naming the next, and the guide page's "More guides" shows the rest of the chapter.
- The landing page's "Start here" badge is the first video of the role's tab: P01a for Parent, P01b for Player, C01 for Club Manager.

## 8. Decisions (owner, 2026-12-06)

1. **One series for parents and players, with a fork** (chapter 1 has a parent track and a player track; later differences are called out inside P06, P09 and P12; parent-only extras in P14), and **two tabs on the site, Parent and Player** (decided 2026-12-06 after the discussion).
2. **Build the parent and player series first**, starting with P01.
3. **A short intro for each video**, the same style as the team manager guide's title card; a chapter's first video opens with the chapter card too.
4. **The review gate** (`docs/standards/tutorials.md` rule 1a): before each video, a plan, an owner review of the real screens with changes made through the normal flow, then a freeze, then narration, recording and publishing. The roadmap is therefore also the owner's tour of the whole application, one area at a time.

5. **Journeys** (decided 2026-12-06): the series covers every journey in the table in section 3 (J1 to J9); **each journey is walked fresh, with new accounts, as its tutorial's test before the video is recorded**; J1 (an existing player with no agent linked, the go-live case) is the flagship and is built first.

Still open: where the tests run (on demand, nightly or before a release), the voice for the whole series (George now), and chapter cover cards beyond the short intro.

## 9. Status

| Video | State |
|---|---|
| T01 Team manager guide | Published (v1; v2 to close gaps) |
| C15 Assign a team manager and a scorer | Published |
| P01a Invited as a parent | **Planned**: `plans/P01a-invited-as-a-parent.md`, waiting for the owner's review and for the consent screen (spec 168) |
| P01b Joining as a player | **Planned**: `plans/P01b-joining-as-a-player.md`, waiting for the owner's review and for the consent screen (spec 168) |
| everything else | Not started |
