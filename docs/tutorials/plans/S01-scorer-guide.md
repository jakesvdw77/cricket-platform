# Plan: S01 Scorer guide: from the invitation to Show Team

**State:** In review (2026-12-09), screens walked as Hannah Ellis on the demo club; narration drafted in `tools/tutorials/scenes/S01-match-scorer.json`, approved by the owner 2026-12-09, audio made (112 s), draft recorded 2026-12-09 and approved by the owner 2026-12-09; in server-index.json as match-day step 2, files go up at deploy
**Label (owner, 2026-12-08):** **Match Scorer** in the app and the video.
**Series and chapter:** Team manager and scorer course (one course, owner 2026-12-08), step 2 after the Team Manager guide **Length target:** about 100 to 120 seconds **Viewport:** phone 390 x 844
**Audience and starting point:** a parent or volunteer a club manager has made **Match Scorer** of one match (spec 165). They key the match into an external scoring application (CricClubs, Stumps) and need the teams, shirt numbers, captain, wicketkeeper and conditions. They have not watched the Team Manager guide and may not have an account.
**End state:** they can find their match, read both teams in batting order, set the scoring and streaming links, and show the team on their phone. They know their access ends by itself.

The video follows the Team Manager guide's flow (video 01) so a person who is both sees one story, and says so in one line. What a scorer does **not** get is part of the story: no contact numbers, no bowling plan, no club notes, no printing.

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Title card, then a short statement over the card | "Match Scorer Guide". Narration says Cricket Legend does not have its own scoring application yet; this guide is only to get the club's teams to the scorer in advance, to key into the scoring application the club uses | Scope (owner, 2026-12-08) |
| 2 | The scorer invitation email, rendered from the template with demo values | Subject says who made them scorer and for which match; the Open button pulses; the guide line | Invitation email (who, match, date, access ends) |
| 3 | Sign-in page, Create an account visible | Use the same email the invitation went to, or sign in | Account creation or sign in with the invited email |
| 4a | Phone: sign in as a person who is only a Match Scorer | She goes straight to My Matches, no choice to make | Scorer-only sign in (owner, 2026-12-09: show both cases) |
| 4b | Phone: sign in as a person who is also a parent | Choose Profile shows Player Hub and Match Scorer; tap Match Scorer (the tick "Remember my choice on this device" is mentioned) | Several roles: the profile chooser |
| 4c | Phone: My Matches | The match card with the time access ends | Scorer view of My Matches, access end |
| 5 | The match page, scrolling | Both teams, date, time, venue and Get Directions, forecast, playing conditions | Match info and conditions |
| 6 | Line-up of each side in batting order | Names, shirt numbers, captain and wicketkeeper markers, 12th man last; a side not yet announced. Narration: the opposition may not use Cricket Legend, so ask them for their own team sheet | Both line-ups, Rules 5 and 14 of spec 165; opposition note |
| 7 | Scoring and streaming links: type a link, Save, then clear | The scorer may set or clear the two links | Link editing (Rule 12) |
| 8 | Show Team: the large batting order for each side, then Back | Large type, equal rows, C and W/K markers | Show Team (Rule 13) |
| 9 | What you will not see | A short line over the match page: no phone numbers, no plans, no notes, no print | Privacy (Rule 6) |
| 10 | Closing card with the support address | Access ends by itself after the match | Access window (Rule 4) |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Scorer invitation email | Demo club, assign a scorer to a match; the email in Mailpit | Wording, the guide link line, who and which match |
| After sign in | A scorer-only person goes straight to Match Scorer, My Matches (no chooser); a person with several roles gets the chooser | Label is Match Scorer (decided) |
| My Matches (scorer) | Hub, Scorer | Card shows both teams, date, access end; nothing else |
| Match page | Open the card | Order of conditions, forecast, links, both teams; reads well on a phone |
| Line-ups | Match page | Batting order, shirt numbers, C and W/K, 12th man; the not-announced state |
| Links editing | Match page | Https only, save and clear messages |
| Show Team | Button in the match header | Both sides, large type, Back |
| Access ended | A match past its window | The message a scorer gets after access ends |

## Demo data and accounts needed

- The demo club's First XI v an opposition team, a match tomorrow, announced line-up with shirt numbers, a captain and a wicketkeeper.
- A scorer-only demo account (owner creates it with the plus-address `jakesvdw77+scorer-demo@gmail.com` and verifies the email in Keycloak), assigned to that match by Casey (club manager).
- A second match whose window has passed, for the access-ended screen (check mode only unless you want it in the video).
- The scorer invitation email rendered from the real template with demo values (never a real inbox).

## Open questions and observations (from the planner)

1. **Label: decided, Match Scorer** (owner, 2026-12-08). The title card, narration and on-screen steps say Match Scorer.
2. **Opposition line-up: decided.** The video explains that the other club may not use Cricket Legend, so the scorer still needs a team sheet from them. The demo match shows only our team's line-up.
3. **Scope line: decided.** The first scene says Cricket Legend has no scoring application of its own at present; this video is only to give the club's teams to the scorer in advance.
4. **Overlap with the Team Manager guide: decided.** Someone who is also the team manager is told they already know the sign-in and match page and can skip to Show Team. The narration says so in one line.
5. Coverage table (docs/standards/tutorials.md rule 1) to be filled in the script file when the screens are frozen.

## Walk findings (2026-12-09, Hannah Ellis on the demo club, desktop-width window)

- **Sign in:** Hannah has one profile, so she lands on Match Scorer, My Matches. No chooser, no Find Yourself screen.
- **My Matches:** one card (Demo League, First XI v Northside CC, Sat 12 Dec 09:00, Oakfield Park, forecast chip, "Access ends Sun, 13 Dec, 09:00"). Reads well.
- **Match page:** header buttons Show Team and Playing Conditions; Get Directions; the access-ends banner; Playing Conditions card (overs, powerplay, max overs, balls per over, free hit, substitutions, points, notes, **Download Summary**); Teams; forecast (collapsed); Scoring and Streaming (two links, Save Links).
- **Line-ups:** our side shows Announced, batting order 1 to 12, shirt numbers on the right, C on Sam Taylor, W/K on Alex Morgan. The opposition shows "No line-up held for this team", which is the demo for the "ask them for their team sheet" line. Before the line-up was announced the page said "Team not announced yet": that is the state to mention in one line.
- **Show Team:** one tab per side, large rows, C and W/K markers, Back to match.
- **To confirm with the owner:** Download Summary is on the scorer's page (it prints the playing conditions, not contacts). Storyboard step 9 must not say "no print"; say "no phone numbers, plans or notes".
- **Demo data added (local demo database only, what the club manager would do):** the First XI side for this match announced, with captain, wicketkeeper and a 12th man.
- **Both sign-in cases (owner, 2026-12-09):** scorer only goes straight to My Matches (walked). Hannah also linked as a parent of a demo child gets Choose Profile with Player Hub and Match Scorer (walked). The second case is made with `tools/tutorials/demo/demo-s01-hannah-parent.sql`; `demo-s01-hannah-parent-undo.sql` puts her back to scorer only. Record 4a first, run the link, record 4b, then undo.
- **Not yet walked:** the invitation email render, the links save and clear, the access-ended message.

## Review log (changes made, with PR numbers)

(empty)

## Freeze
Not frozen.
