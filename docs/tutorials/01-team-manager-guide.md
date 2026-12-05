# Tutorial 01: Team Manager guide (parent or volunteer)

**Audience:** a parent or volunteer who has just been made the team manager of a team, for a season, a league or one match. **Length:** about 2 minutes, 8 scenes. **Voice:** neutral English, calm, friendly (Kokoro, voice chosen by the owner). **Recorded on:** a demo club with made-up players only (never live data, never junior names). **Source of truth:** `docs/specs/164-team-manager.md`; the wording below is taken from the live screens and the invitation email (`team-manager-assigned.html`, subject "{name} made you {role} of {team}", button "Open Team Manager").

Narration pace is about 2.5 words a second. Each scene's video is cut or paused to fit its audio, so the narration decides the timing. Edit the narration here; the audio and video are rebuilt from this file.

| # | Scene (what is on screen) | Narration | Seconds |
|---|---|---|---|
| 1 | Title card: "Team Manager Guide", club logo. | Welcome. This short guide shows what you need to do as a team manager, in about two minutes. | 6 |
| 2 | The invitation email, rendered on its own (subject line "Piet Botha made you On The Day Manager of First XI"). The cursor rests on the Open Team Manager button. | First, look for an email. Its subject says who made you team manager, and of which team. It also gives the match, the date, and when your access ends. Choose Open Team Manager. | 16 |
| 3 | The sign-in page. Create-account link, then the sign-in form with the demo email already typed. | If this is your first time, create an account using the same email address the invitation was sent to. If you already have an account, just sign in. | 14 |
| 4 | Phone, after sign-in: the account chooser with the Team Manager card, then My Matches. | After you sign in, choose Team Manager. Your matches are listed here, with the time your access ends. | 12 |
| 5 | The match page, scrolling slowly: conditions, line-up, links. | Open a match. You will see the playing conditions, then the line-up in batting order, with the captain and wicketkeeper marked. You can also add the scoring and streaming links here, which is handy once the match starts. | 20 |
| 6 | Tap the phone icon beside a player; the number dialog opens, then closes. | To contact a player, tap the phone icon. The number is only shown when you ask for it, with a button to call. | 12 |
| 7 | Tap Show Team: the large batting order, then Back. | Tap Show Team to display the batting order in large print. It is perfect for showing the scorer on your phone. Tap Back to return. | 12 |
| 8 | Closing card with the club logo and the support address. | That is all you need on the day. Your access ends automatically after the match. If you need help, write to the club. | 8 |

## Before recording (checklist)

- [ ] Demo club and players created (made-up names only), one team, one match a few days ahead with a saved and announced side, shirt numbers and a captain and keeper set.
- [ ] One demo team manager account on an email address the owner controls, verified in Keycloak.
- [ ] The invitation email rendered from the template with the demo values (a clean screenshot, no real inbox).
- [ ] Phone viewport 375 x 812 for scenes 4 to 7; desktop 1280 x 720 for scenes 2, 3 and the cards.
- [ ] Owner approves the narration above before any audio is generated.

## Open decisions

- Voice (3 samples to be generated, owner chooses).
- Intro and outro branding (logo only, or a short sting).
- Where it is hosted (unlisted video linked from the app's help text).
