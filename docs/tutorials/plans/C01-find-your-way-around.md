# Plan: C01 Find your way around

**State:** Planned (written 2026-12-25 from the real screens; revised 2027-01-01 for two sizes; narration approved; screens agreed by the owner 2027-01-01 at commit 7777f7cf)
**Series and chapter:** Club manager series, chapter 1 "Set up your club", video 1 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** about 2 minutes **Two recordings** (spec 173 rule 4b): desktop 1280 x 720 and phone 390 x 844
**Audience and starting point:** a new manager of a club, academy or school who has just received their login. They have never seen `/manage`. The demo account is a club-wide **Manager**, so every menu entry is shown; the narration says once that other roles see fewer entries (`docs/tutorials/club-manager-access-matrix.md` section 3).
**Needs:** nothing. Every role can follow it, but the menu shown is the Manager's.
**End state:** signed in, knows what the Overview is for, where each group of the side menu leads, what the bell and the avatar menu do, and where the Tutorials are.

## Storyboard (what the video will show, in order)

Both recordings tell the same story in the same order with the same demo data. Only the words and actions that belong to the screen differ, so each has its own narration, captions and poster.

| # | Scene | Desktop recording | Phone recording | Function shown |
|---|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 1 of 25: Find your way around", about 4 seconds, then the promise: "By the end you will know where everything is" | The same card, upright | Series intro |
| 2 | Sign in | The club, academy or school's own address, the sign-in page with its look; the manager signs in and lands on the Overview | The same, on the phone | Sign in |
| 3 | Overview | The greeting and date, the **Actions** button (quick actions), the four figure cards (each a link), then the cards below: upcoming matches, polls needing an answer, recent results, link requests waiting. "This page tells you what needs you today." | The same content, scrolled with the thumb | Overview |
| 4 | Getting around | The side menu group by group: Schedule, People, Club, Help. One thing each, not every entry | The bottom bar (Home, Matches, Availability, Players, Menu), then the **Menu** sheet with the same four groups | The Manager menu |
| 5 | The top bar | The bell opens Communication (no count badge); the avatar menu: Profile, Log out, **Player Hub** when the manager also has players, **Switch profile** when there is more than one | The same, tapped | Header bell, avatar menu |
| 6 | Tutorials | Help, Tutorials: the "For You" row and the courses. "Come back here any time." | Menu, Help, Tutorials | Tutorials |
| 7 | Close | "Next: Your club profile" card | The same card, upright | Hand-over to C02 |

## Narration (approved by the owner, 2027-01-01)

The audio is made from `tools/tutorials/scenes/C01-find-your-way-around.json` and `C01-find-your-way-around-phone.json`; change both places together. One line per storyboard scene. Where a phone line is given it replaces the desktop line; otherwise both recordings say the same.

| Scene | Desktop | Phone |
|---|---|---|
| 1 | Welcome. This is the first guide for managers of a club, academy or school. In about two minutes, you will know where everything is. | |
| 2 | Open your club, academy or school's own web address, and sign in with your email and password. You land on the Overview. | |
| 3 | The Overview tells you what needs you today. The Actions button starts the common jobs: a new match, a new poll, a new player, or a message to the squad. The four cards count this week's matches, teams not yet announced, poll answers you are waiting for, and active players. Each card opens the page behind it. Further down are your upcoming matches, polls that need an answer, recent results, and anyone waiting for your approval. | The Overview tells you what needs you today. The plus button starts the common jobs: a new match, a new poll, a new player, or a message to the squad. The four cards count this week's matches, teams not yet announced, poll answers you are waiting for, and active players. Each card opens the page behind it. Further down are your upcoming matches, polls that need an answer, recent results, and anyone waiting for your approval. |
| 4 | Everything else is in the menu on the left, in four groups. Schedule is for seasons, leagues, matches, availability, picking teams and results. People is for your teams, your players and your messages. Club is for your club profile, fields, photo gallery, and who has access. Help has these guides. If your menu is shorter than this one, that is because of your role. | On your phone, the bar at the bottom takes you to Home, Matches, Availability and Players. Tap Menu for everything else, in four groups. Schedule is for seasons, leagues, matches, availability, picking teams and results. People is for your teams, your players and your messages. Club is for your club profile, fields, photo gallery, and who has access. Help has these guides. If your menu is shorter than this one, that is because of your role. |
| 5 | At the top, the bell opens Communication, where you send and read messages. Your picture opens your profile, and logs you out. If you also have players of your own, you will find the Player Hub there, and if your login has more than one profile, you can switch between them. | |
| 6 | To watch a guide again, choose Tutorials under Help. The ones meant for you are at the top. | To watch a guide again, open Menu and choose Tutorials under Help. The ones meant for you are at the top. |
| 7 | That is your way around. Next, we set up your club profile. | |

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
- Overview with real content, dated relative to the recording day (check the seed's dates now that it is 2027): three upcoming matches, one open poll, one recent result, one pending link request, one team not yet announced. The stages for this are the later chapter seeds (`tools/tutorials/demo/`); for C01 the club needs only some matches, one poll, one result and one link request. No new seed script yet.
- A second profile on the same login is **not** needed; the Switch profile item is mentioned, not shown, unless the manager account also has a player.

## Open questions and observations (from the planner)

1. **Switching club.** The roadmap lists "switching club or profile". I found a **Switch profile** item (shown only when the login has more than one profile) but no club switcher in the manager shell. Decide: drop "club" from the roadmap line and the narration, or confirm where a manager of two clubs changes club.
2. **The bell.** The roadmap says "the header bell". The bell is a shortcut to Communication with no unread count (owner decision, notifications bell later). The narration should say what it does, not that it shows new messages.
3. **Role differences.** The video shows the Manager's menu. Say once, in scene 4: "If your menu is shorter, that is your role; the Access video explains it." That ties C01 to C17.
4. **Length.** Settled 2027-01-01: the Overview scenes and the top bar scenes are merged, the phone cut became its own recording, and the target is about 2 minutes.
5. **Tutorials icon.** The Tutorials entry reuses the match-results icon until a proper one is drawn (note in `managerNav.ts`). Check it does not look wrong on camera.
6. **Wording check.** Menu says "Team selection" while the Overview card says "Teams Not Announced". Use the product's own words in narration for each.

7. **Wording (owner, 2026-12-25).** Narration and written steps say **club, academy or school**, not "club" alone, because the course is for all three. Say the full phrase the first time in a video, then "your club" or "the club" is acceptable only if the owner agrees; the default is the full phrase wherever the narration names the organisation. The product's own labels still say **Club** (the menu group, **Club profile**) and are named as they appear on screen. Owner decision 2026-12-25: the product labels stay as they are. Apply the same narration rule to the other 23 plans.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- The signed-in user's email and name in the avatar menu: use the demo account's made-up details, so nothing needs blurring.
- Player names on the Overview cards are demo players with made-up names.

## Review log (changes made, with PR numbers)

- 2027-01-01: two recordings (desktop and phone); ten scenes merged into seven; length 90 s to about 2 minutes; after the first take, the narration now says **Actions** (the button's label) and no longer mentions hover descriptions, which the menu does not show (approved 2027-01-01); on a phone it says **plus button**, which is what is on screen there (approved 2027-01-01); the opening states what the viewer will know at the end (wording for the owner to confirm with the narration).

## Freeze

Not frozen.
