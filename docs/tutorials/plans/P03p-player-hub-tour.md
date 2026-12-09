# P03p: A tour of your Player Hub (draft for approval)

State: **APPROVED 2026-12-09, recorded and in server-index (course player, step 3); script `tools/tutorials/record-p03p.mjs`, narration `scenes/P03p-player-hub-tour.json`.** Walked on screen 2026-12-09 as Jamie Cole (adult player, Demo Cricket Club, Men, First XI), phone 390 x 844.** Narration not written yet.

Audience: a player (adult, or a junior's parent using the same Hub). Length target 4 to 5 minutes. Stats are only pointed at here; the stats series (S01s to S05s) covers every card.

## Scenes (one per screen, in menu order)

| # | Screen | What is on it for Jamie | Say |
|---|---|---|---|
| 1 | Home | Name, club and section; Polls card "1 to answer" with Answer Now; Next Match (Sat 12 Dec, Oakfield Park, in 3 days, no answer yet); Selected "Jamie is in the XI"; Latest Result; Next strip at the bottom | Home is what needs you today. Cards come and go with what is happening. |
| 2 | Menu | Home, Polls, Schedule, Results, Stats, Notifications, Club, Following, Profile | The Menu button opens everything. Phone shows a full page, a big screen a side menu. |
| 3 | Polls > Availability | Open 1, Recently Closed 1, Responses 2; First XI v Northside; Available / Maybe / Not available | Answer availability here. Tap one. (Do NOT save a real answer on camera unless the reset script runs after.) |
| 4 | Schedule > Matches | Live / Upcoming 1 / Recent 13; match card with weather, Selected badge, Answer Availability, Get Directions | Upcoming games, directions, and whether you are selected. |
| 5 | Schedule > Leagues | "No league available" | Skip or one line. See issue C below. |
| 6 | Schedule > Calendar | December month, "Jamie's games" and "Other games" | Whole month at a glance. |
| 7 | Results | Recent form strip (W/L with Jamie's score), Latest result cards with "Jamie batted 19, off 15 balls" | Every result, and how you did. |
| 8 | Stats (3 tabs) | Player Stats, Team Stats, Leaderboards ("Jamie is 3rd for runs among 15 players") | One short look at each tab, then "the stats videos go card by card". |
| 9 | Notifications > Recent / History | Both empty ("No recent messages", "No messages yet") | Club messages arrive here. See issue D. |
| 10 | Club > Club info, Field Directory | About, Oakfield Park (Home Field, verified) | Where the club plays. Gallery and Social Media only named (both empty, see issue D). |
| 11 | Following | "Not following anyone yet" and Followers "Invite Followers" | Follow a relative's or friend's stats by invitation. One line, the Invite-player email (spec 174) is not built. |
| 12 | Profile > Details, Cricket Skills, Edit | Jersey 10, DOB, section Men, team First XI, phone/email "Not added yet"; Batting Right-handed, Orthodox spin; Edit Details form; photo and DOB | Keep your details right; the club sees them. |
| 13 | Profile > Access | Main Contact "Jamie Coles / You", switches | Who else can see and update this record. |
| 14 | Account (avatar, top right) | Invitations "No invitations waiting"; Link more players; Sign out | Corner link on every screen. |

## Issues found while walking (to fix or accept before recording)

A. **Name typo:** the login is "Jamie Coles" (from sign-up), the record is "Jamie Cole"; the Access page shows both. Fixed by the reset script (re-sign up as Cole).
B. **Access copy for an adult:** the Add A Contact sheet offers "Add The Player's Own Login: Jamie signs in with their own email", which makes no sense when Jamie is the player. Suggest hiding that option when the viewer is the adult player. Needs your yes (small UI change, spec 171 area).
C. **Leagues shows "No league available"** though Jamie plays in "Demo League" (Results and Stats show it). Check whether the seed lacks a league season link or this is a real bug; do not record this screen until known.
D. **Empty screens** (Notifications, Gallery, Social Media) are dull on camera. Seed a few messages, two gallery photos and a social link for the demo club, or only name them.
E. The Stats card text (for example "Jamie has played 11 matches") is good as is.

## Recording notes

- Session: `~/Development/cricketlegend-tutorials/P03p-player-hub/state.json` (Jamie, saved today).
- Do not click Answer on camera without a reset (it changes the demo). Reset = delete Jamie's poll response for the First XI v Northside poll.
- Screenshots of every screen are in the session scratchpad `hub/` folder.

## Needs your decision

1. B: hide "Add The Player's Own Login" for an adult player viewing their own record? (recommended yes)
2. C: I look into the Leagues screen first. OK?
3. D: seed messages, photos and a social link so the screens are not empty? (recommended yes)
4. Approve the 14-scene list and ~4 to 5 minute length, then I draft the narration.
