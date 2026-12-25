# Plan: C01 Find your way around

**State:** Planned (written 2026-12-25 from the real screens; not yet reviewed by the owner)
**Series and chapter:** Club manager series, chapter 1 "Set up your club", video 1 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 90 seconds **Viewport:** desktop 1280 x 720
**Audience and starting point:** a new manager of a club, academy or school who has just received their login. They have never seen `/manage`. The demo account is a club-wide **Manager**, so every menu entry is shown; the narration says once that other roles see fewer entries (`docs/tutorials/club-manager-access-matrix.md` section 3).
**Needs:** nothing. Every role can follow it, but the menu shown is the Manager's.
**End state:** signed in, knows what the Overview is for, where each group of the side menu leads, what the bell and the avatar menu do, and where the Tutorials are.

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 1 of 25: Find your way around", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Sign in | The club, academy or school's own address, the sign-in page with its look, the manager signs in; lands on the Overview | Sign in |
| 3 | Overview, top | The greeting and the date; the **Quick Actions** menu (Create New Match, Create New Poll, Add New Player, Message the Squad); the four figure cards: Matches This Week, Teams Not Announced, Poll Answers Awaited, Active Players. Each card is a link to the page behind it | Overview header, Quick Actions, figure cards |
| 4 | Overview, cards | Upcoming matches, Needs an answer (polls), Recent results, and Waiting for approval (link requests, shown when there are some). One sentence: "this page tells you what needs you today" | Overview cards |
| 5 | The side menu, group by group | Schedule (Seasons, Leagues, Matches, Availability, Team selection, Results, Leaderboards); People (Teams, Players, Communication); Club (Club profile, Fields, Gallery, Access); Help (Tutorials). The narration names the four groups and one thing each, not every entry. Hover shows the one-line description of an entry | The Manager menu |
| 6 | The phone menu | A brief cut to the phone view: the bottom bar (Home, Matches, Availability, Players, Menu) and the Menu sheet with the same groups. Narration: "on a phone the same menu is one tap away" | Phone bottom bar |
| 7 | The bell | The bell in the header opens Communication, where messages to the club, academy or school are sent and read. There is no count badge on the bell | Header bell |
| 8 | The avatar menu | The round avatar: Profile, Log out; **Player Hub** when the manager also has players (a parent who also manages); **Switch profile** when the account has more than one profile | Avatar menu, switch profile |
| 9 | Tutorials | Help, Tutorials: the "For You" row and the full list, one card per course. "Come back here any time" | Tutorials |
| 10 | Close | "Next: Your club profile" card | Hand-over to C02 |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Sign-in page | The club's address while signed out | Is the club's look right? Is the way in obvious to someone who has only an emailed link? |
| Overview greeting and Quick Actions | `/manage` | Are the four quick actions the right four? Is "Message the Squad" worded and cased like the others? |
| Figure cards | `/manage` | Do "Teams Not Announced" and "Poll Answers Awaited" mean something to a first-time manager when they are 0? |
| Overview cards | `/manage` | Is "Waiting for approval" clear (it is link requests from parents)? What does a brand-new club show before any data? |
| Side menu | `/manage` | Are the group names right (Schedule, People, Club, Help)? Is **Seasons** and **Leagues** in "Schedule" the right place, or would a manager look for them under Club? Is Tutorials' stand-in icon a problem on a recording? |
| Phone view | `/manage` at 390 px | Bottom bar and Menu sheet match the desktop groups. |
| Bell | Header | Is a bell that opens Communication, with no count, what a manager expects? (The notifications bell for receiving is a later feature.) |
| Avatar menu | Header | Items shown for a plain Manager versus one who also has players. |
| Tutorials | `/manage/tutorials` | Does a manager see the Club Manager course first ("For You")? |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) with a club-wide **Manager** account (Hannah or a new "demo manager"; decide at recording time) and a normal sign-in, not a platform admin.
- Overview with real content: three upcoming matches, one open poll, one recent result, one pending link request, one team not yet announced. The stages for this are the later chapter seeds (`tools/tutorials/demo/`); for C01 the club needs only some matches, one poll, one result and one link request. No new seed script yet.
- A second profile on the same login is **not** needed; the Switch profile item is mentioned, not shown, unless the manager account also has a player.

## Open questions and observations (from the planner)

1. **Switching club.** The roadmap lists "switching club or profile". I found a **Switch profile** item (shown only when the login has more than one profile) but no club switcher in the manager shell. Decide: drop "club" from the roadmap line and the narration, or confirm where a manager of two clubs changes club.
2. **The bell.** The roadmap says "the header bell". The bell is a shortcut to Communication with no unread count (owner decision, notifications bell later). The narration should say what it does, not that it shows new messages.
3. **Role differences.** The video shows the Manager's menu. Say once, near the menu scene: "If your menu is shorter, that is your role; the Access video explains it." That ties C01 to C17.
4. **Length.** Ten scenes in 90 seconds is tight; scene 4 (cards) and scene 6 (phone) are the first to shorten.
5. **Tutorials icon.** The Tutorials entry reuses the match-results icon until a proper one is drawn (note in `managerNav.ts`). Check it does not look wrong on camera.
6. **Wording check.** Menu says "Team selection" while the Overview card says "Teams Not Announced". Use the product's own words in narration for each.

7. **Wording (owner, 2026-12-25).** Narration and written steps say **club, academy or school**, not "club" alone, because the course is for all three. Say the full phrase the first time in a video, then "your club" or "the club" is acceptable only if the owner agrees; the default is the full phrase wherever the narration names the organisation. The product's own labels still say **Club** (the menu group, **Club profile**) and are named as they appear on screen. Owner decision 2026-12-25: the product labels stay as they are. Apply the same narration rule to the other 23 plans.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- The signed-in user's email and name in the avatar menu: use the demo account's made-up details, so nothing needs blurring.
- Player names on the Overview cards are demo players with made-up names.

## Review log (changes made, with PR numbers)

None yet.

## Freeze

Not frozen.
