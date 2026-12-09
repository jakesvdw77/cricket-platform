# Plan: Player course (P01p Joining as a player, P02p Find yourself)

**State:** P00p, P01p, P02p and P03p recorded and approved 2026-12-09 and in server-index (course live); S02s, S03s and S04a approved 2026-12-09 and in server-index (S01s recorded); S05s approved and indexed (step 11); S04b approved and indexed (step 10); the player course is complete. Planned (2026-12-09). The owner answered the first round of questions the same day (decisions below). Next: walk the screens, then the owner says "frozen" per video (`docs/standards/tutorials.md` rule 1a).
**Series and chapter:** the **Player** course (card 3 in the Guides area, spec 173). It replaces the older player-track plan `P01b-joining-as-a-player.md` (kept for its review checklist, now superseded) and the roadmap's P02b. Named **P01p** and **P02p** so they do not clash with the parent video "P01b New to the club".
**Audience and starting point:** an adult who plays for the club and has no account, or a player whose email the club already holds. They were told "go to the club's address and sign up" (an adult gets no invitation email today).
**End state:** signed in, linked to their own player record (or waiting for the club to approve), on their own Player Hub, ready for the shared videos.

## Owner decisions (2026-12-09)

1. **Children's own logins:** mention in passing (a young player has their own sign-in, set up by the parent; the same screens apply). Children may watch these videos too, so the wording stays plain. No deep dive.
2. **A Welcome video for the Player card: yes** (P00p, a short player welcome, about 45 s).
3. **An in-depth Hub tour: yes**, as its own video (P03p), not a few seconds inside P02p.
4. **Copy fix: yes.** An adult confirming their own record is told "You are now linked as ..." (spec 169 rule 8, built in PR #210 with a test).
5. **An "Invite player" email for adults: yes**, as a feature. It needs its own spec (not built, not part of this plan); until it ships the videos say "the club tells you to sign up".
6. **Stats in depth:** a stats overview video, then videos that show **every card in each section** and what it means (for example batting trends, bowling), the same for the team stats and the leaderboards. Longer or separate videos are both fine, so they are separate videos (below).

## The course (what the Player card shows)

| Step | Video | Source |
|---|---|---|
| 0 | **P00p Welcome, players** (about 45 s) | new |
| 1 | **P01p Joining as a player** (about 90 s) | new |
| 2 | **P02p Find yourself** (about 120 s) | new |
| 3 | **P03p Your Player Hub in depth** (about 150 s) | new |
| 4 | Every week | shared from the Parent course (`alsoIn`) |
| 5 | After the game (results and scorecards) | shared from the Parent course (`alsoIn`) |
| 6 | **S01s Stats overview** | new, see the series below |
| 7 | **S02s My Stats: Summary and Batting** | new |
| 8 | **S03s My Stats: Bowling, Fielding and Teammate** | new |
| 9 | **S04s Team Stats** (one or two videos, Summary, Batting, Bowling, Fielding, Squad) | new |
| 10 | **S05s Leaderboards and awards** | new |
| Bonus | The desktop tour | shared from the Parent course (`alsoIn`) |

Not shared (owner, 2026-12-08): Who can help and Your child's profile and home. **The stats videos are not added to the Parent course** (owner, 2026-12-09: no change to the Parent series). Instead the Parent course's summary, shown on its card and at the top of its page, points to the Player course: "For the stats in depth, see the Player course." (data only, in the server `index.json`). The videos are written neutrally with the player's first name, so a parent can still use them.

## The stats series (owner, 2026-12-09)

Each video shows **every card in its section**, one at a time, and says in plain words **what the card measures, how to read it and what to look for** (for example a batting trend: is the average rising, what a dot-ball percentage tells you). The cards come from the registry (`ui/src/pages/view/myPlayers/stats/statsCardRegistry.ts`), so the script's coverage table is generated from it: **every card on the screen has a row, and a card with no row fails the check** (rule 1, coverage).

| Video | Screen | Sections and cards (from the code, 2026-12-09) |
|---|---|---|
| S01s Stats overview | Stats entry, the three screens | Player Stats, Team Stats, Leaderboards; the section pills on a phone, the filters (season, competition), how a card opens a drill-down |
| S02s My Stats: Summary and Batting | Player Stats | **Summary** (matches, runs, wickets, balls, boundaries, overs, fielding, teams, leagues) and **Batting** (innings, bands, positions, dismissals, innings number, home and away, venues, milestones, form) |
| S03s My Stats: Bowling, Fielding, Teammate | Player Stats | **Bowling** (overs, wickets how and by position, home and away, venues, discipline), **Fielding**, **Teammate** (availability, season by season) |
| S04s Team Stats | Team Stats | **Summary**, **Batting** (batting first and chasing, totals by match, boundaries, runs from, venues), **Bowling** (conceded by match, extras, wickets from, venues), **Fielding** (catches by fielder, dismissals), **Squad**; toss and head to head, close games |
| S05s Leaderboards and awards | Leaderboards | **Standing** and the awards, what each board ranks and why a player may be absent (ranking policy) |

About 28 player cards and 28 team cards, so each of S02s to S04s is likely 3 to 5 minutes; the owner decides if one is split further after the draft. **Demo data needed first:** a season of results with batting, bowling and fielding detail for the demo players (Jamie Cole's cards must have real figures), otherwise the cards are empty. This is the biggest piece of prep in the plan.

## P01p storyboard: Joining as a player (phone 390 x 844)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Title card | "Joining as a player", "Player Guide, 1 of 4" | Series intro |
| 2 | The club's address, signed out | Straight to the sign-in page; Create an account circled | Entry for someone with no account |
| 3 | Create your account | The registration form (email the club has for you, password, name); password shown as dots | Registration |
| 4 | Verify your email | Check your email page; the branded email and its button | Email verification |
| 5 | Signed in | The app opens on Find Yourself Or Your Child with its two choices | Post-login routing (spec 169) |
| 6 | Choose I Am A Player | The button is tapped; hand-over to P02p | The choice |
| 7 | Closing card | "Next: find yourself" | Hand-over |

The consent screen (spec 168) ships off and is not in the video until the lawyer's text is live (rule 3a: its body is blurred, the ticks and buttons stay sharp).

## P02p storyboard: Find yourself (phone)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Title card | "Find yourself", "Player Guide, 2 of 4" | |
| 2 | Your own details | After I Am A Player: "No player found" for the email, the form for your own name, date of birth (blurred) and club; the line that the club approves every link | Link request for yourself (spec 119 3B, 169) |
| 3 | Send the request | "Thanks, the club will review this", See My Requests; the waiting status | Request sent, waiting |
| 4 | The club approves | The club manager's Approve is done in the demo database (not shown, one line of narration) | Club approval |
| 5 | Back in | Sign in again or Check Again; Player Hub opens on the player's own record | Linked, own Hub |
| 6 | A short tour of the player's own Hub | Home, the menu, Details and Cricket Skills, in a few seconds each | Own profile |
| 7 | **If the club already has your email** (chapter) | "We found these on record for your email. Untick any that are not yours." The player ticked, Confirm, "You now manage" wording check below | Email match shortcut |
| 8 | Closing card | "Next: every week" | Hand-over to the shared videos |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Club address, signed out | `demo.localhost:5173` | Does a new player know what this is and where to start? |
| Sign-in and registration | the redirect, `/register` | Create an account easy to find on a phone; which email to use is said |
| Find Yourself Or Your Child | after verifying | I Am A Player is clear; the line that the club approves; for a person who is only a scorer or manager the new Check Again note |
| No player found (player wording) | I Am A Player | Wording for an adult ("your own details"); which fields are asked |
| Request sent, My Requests | after sending | Waiting state is clear; what happens next |
| "You are now linked as Jamie C." | after the email-match Confirm | Fixed 2026-12-09 (spec 169 rule 8): an adult is told they are linked, a parent still sees "You now manage ..." |
| The player's own Hub | after approval | Is it clear this is their own record, not a child's? Copy rule: first name only |

## Demo data and accounts needed

- A **demo player account** on a plus-address you create and verify, for example `jakesvdw77+player-demo@gmail.com` (suggested name **Jamie Cole**, shirt 10, already on the demo club's books with no email and a date of birth). The video types those details in the request form, so the account must not be signed up beforehand.
- For chapter 7, a second adult on the books **with the demo email on file** (suggested **Pat Rivers**, shirt 11), so the email match fires.
- **Season results for the stats videos: seeded 2026-12-09.** `tools/tutorials/demo/gen-stats-season.py` (fixed seed, re-runnable) writes `demo-seed-stats-season.sql`: nine more finished First XI matches (5 Sep to 31 Oct) with full scorecards, on top of the three from `demo-seed-p04.sql`. Five wins, three losses and a tie; three grounds (Oakfield Park, Hillcrest Ground, Riverbend Oval) so the home and away and venue cards have something to compare; both toss outcomes; batting positions 3 to 5 for Jamie Cole, who also bowls and takes a catch or two. Every innings reconciles (total = batting runs + extras; bowling runs + byes and leg byes = total; balls and wickets match). Not yet checked on screen (needs a Jamie or Casey login).
- A reset script (like `demo-reset-p01b.sh`) that removes the demo player's login and link so the take can be repeated.

## Open questions and observations (from the planner)

1. **Stats in the Parent course: decided.** A pointer in the Parent course summary, no shared videos (see above).
2. **Demo results data: done** (owner said seed it, 2026-12-09); see Demo data above.
3. **How long may each stats video be?** The plan allows 3 to 5 minutes for a section with 20 to 30 cards. Longer, or split into more videos?
4. **Invite player email (decision 5):** needs its own spec before it is built (next free number 174), including what the email says, the guide link and who may send it.
5. **P00p Welcome, players:** the Parent course has a long Welcome (step 0). Should the player one reuse its opening line and then speak to players only? The plan assumes a new, short one.

## Obscured screens (rule 3a)

- Dates of birth: blurred wherever they show (the request form).
- Password fields: dots.
- Consent screen: only when the platform has it on; body blurred.

## Review log (changes made, with PR numbers)

(none yet)

## Freeze

Not frozen. When the screens are walked and you are happy, say "player course frozen".
