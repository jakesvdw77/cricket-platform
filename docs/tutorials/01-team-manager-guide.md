# Tutorial 01: Team Manager guide (parent or volunteer)

**Audience:** a parent or volunteer who has just been made the team manager of a team, for a season, a league or one match. **Length:** about 2 minutes. **Voice:** Kokoro "bm_george" for now (an Azure voice may replace it; only the audio changes). **Recorded on:** the demo club only (made-up players, never live data or junior names). **Source of truth:** `docs/specs/164-team-manager.md`; the wording is taken from the live screens and the invitation email (`team-manager-assigned.html`, subject "{name} made you {role} of {team}", button "Open Team Manager"). **Rules:** `docs/standards/tutorials.md` (every function covered, narration approved before audio, demo data only).

Narration pace is about 2.5 words a second. Each scene's clip is cut to its audio plus a short pause, so the narration decides the timing. Edit the narration here; the audio and video are rebuilt from this file.

| # | Scene (what is on screen) | Narration | Status |
|---|---|---|---|
| 1 | Title card: "Team Manager Guide". | Welcome. This short guide shows what you need to do as a team manager, in about two minutes. | approved |
| 2 | The invitation email, rendered from the template with demo values. The Open Team Manager button pulses. | First, look for an email. Its subject says who made you team manager, and of which team. It also gives the match, the date, and when your access ends. Choose Open Team Manager. | approved |
| 3 | The sign-in page (logged out), Create an account link visible. | If this is your first time, create an account using the same email address the invitation was sent to. If you already have an account, just sign in. | approved |
| 4 | Phone: My Matches with the match card. | After you sign in, choose Team Manager. Your matches are listed here, with the time your access ends. | approved |
| 5 | The match page, scrolling: conditions, line-up. | Open a match. You will see the playing conditions, then the line-up in batting order, with the captain and wicketkeeper marked. You can also add the scoring and streaming links here, which is handy once the match starts. | approved |
| 6 | Bowling plan card. | Below the line-up you may see a bowling plan. It is a suggestion from the club, with the bowlers in order and the overs each might bowl. The match decides. | approved 2026-12-05 |
| 7 | Notes from the club card. | Further down, the club may leave notes for you, such as when to arrive or what to bring. Read them before the match. | approved 2026-12-05 |
| 8 | Tap the phone icon beside a player; the number dialog opens, then closes. | To contact a player, tap the phone icon. The number is only shown when you ask for it, with a button to call. | approved |
| 9 | Tap Show Team: the large batting order, then Back. | Tap Show Team to display the batting order in large print. It is perfect for showing the scorer on your phone. Tap Back to return. | approved |
| 10 | Tap Print Team Sheet: the sheet, then the Print and Download PDF buttons. | You will be at the ground on match day, so print the team sheet beforehand. Ask the club manager whether a printout is needed, for example for the scorers or the umpires. To make one, tap Print Team Sheet, then print it or download it as a PDF. | approved 2026-12-05 |
| 11 | The Fill Batting Order switch turned off (alphabetical, positions empty) then on again. | The switch at the top is called Fill Batting Order. If the batting order is already known, leave it on, and each player's batting position is filled in. If the order will only be decided on the day, switch it off. The sheet then lists the players alphabetically, with the batting positions left empty, so you can write them in at the ground. | approved 2026-12-05 |
| 12 | Closing card with the support address. | That is all you need on the day. Your access ends automatically after the match. If you need help, write to support at cricketlegend dot co dot za. | approved |

## Coverage table (docs/standards/tutorials.md rule 1)

Every function an on-the-day team manager can use, and where it is shown. A row with no scene and no reason blocks the video.

| Function or section | Scene | Note |
|---|---|---|
| The invitation email (who, team, match, date, access ends, button) | 2 | |
| Create an account or sign in with the same email | 3 | |
| My Matches list: match card, announced chip, access ends | 4 | |
| On-the-day banner (access ends) | 5 (visible) | not narrated |
| Forecast and the weather badge | | **gap**: decide whether to narrate |
| Get Directions button | | **gap** |
| Captain and Wicketkeeper cards, each with the phone button | 5, 8 | |
| Playing conditions card (and Download Summary) | 5 | Download Summary is a **gap** |
| Line-up in batting order, markers, 12th man | 5 | |
| Phone icon, number dialog, Call Number; "No number" | 8 | "No number" not narrated |
| Bowling plan (shows only when the club set one) | 6 | |
| Scoring and streaming links (edit and save) | 5 (mentioned) | the editing itself is not shown: **gap** |
| Match facts card | 5 (visible) | |
| Notes from the club (shows only when set) | 7 | |
| Show Team and Back | 9 | |
| Print Team Sheet: Print, Download PDF | 10 | |
| Fill Batting Order switch | 11 | |
| "No team selected yet" (line-up not announced) | | **gap**: show an unannounced match |
| Access ended screen (after the window closes) | | **gap** |
| Standing manager only: Squad page, Whole Squad and Blank sheets | | separate video (standing manager guide) |

## Before recording (checklist)

- [x] Demo club and players (made-up names only), one team, one match a few days ahead with an announced side, shirt numbers, captain and keeper, a bowling plan and club notes (`demo-seed.sql`).
- [x] Demo team manager account on a plus-address, verified in Keycloak.
- [x] The invitation email rendered from the template with demo values.
- [x] Phone viewport 390 x 844.
- [ ] Gaps in the coverage table resolved (narrated, or moved to another tutorial with a reason).
- [x] Narration of scenes 10 and 11 approved (2026-12-05).

## Open decisions

- Hosting and where the videos are linked (landing page, club manager Tutorials page): spec 167 to be written.
- Intro and outro branding (logo only, or a short sting).
