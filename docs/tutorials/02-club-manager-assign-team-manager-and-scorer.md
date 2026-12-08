# Tutorial 02: Assigning a team manager and a scorer (club manager)

**Audience:** a club manager or coordinator who picks the teams and wants a parent or volunteer to look after a team on match day, and someone to set the match up in the scoring app. **Length:** about 3 minutes. **Voice:** Kokoro "bm_george" for now. **Recorded on:** the demo club only, signed in as a demo club manager (made-up players, a plus-address you control). **Source of truth:** `docs/specs/164-team-manager.md` (rules 1 to 22) and `docs/specs/165-scorer-role.md`; wording taken from the live dialogs. **Rules:** `docs/standards/tutorials.md`.

Desktop recording (1280 x 720), unlike tutorial 01 (this is a manager screen, used at a desk); the Tutorials page lists it for Club Managers.

| # | Scene (what is on screen) | Narration | Status |
|---|---|---|---|
| 1 | Title card: "Assigning A Team Manager And A Scorer". | Welcome. This guide shows how to give a match a team manager and a scorer, in about three minutes. | approved 2026-12-05 |
| 2 | The Matches page. | A team manager looks after one team on match day, and sees the line-up, the playing conditions and the phone numbers. A scorer sets the match up in your scoring app, and sees the teams but never any contact details. You can assign both from the Matches page. | approved 2026-12-05 |
| 3 | A match card showing the Team Manager and Scorer lines, each with an Assign button; the row menu. | Each match card shows its team manager and its scorer, or a dash if there is none. Choose Assign beside the Team Manager line, or open the match menu. You can also assign from Team Selection, from the match page, and from the team page. | approved 2026-12-05 |
| 4 | The Assign Team Manager dialog: the scope switch (This Match Only, Whole Season, a league). | First choose how long the team manager is needed. This Match Only is for a parent helping on the day. Whole Season, or a league, is for someone who looks after the team all year. | approved 2026-12-05 |
| 5 | The person picker: typing filters; the two groups Club Managers and Assigned Before; then the email, first name and last name fields. | Now choose the person. Type a name to search. Club managers come first, then people you have assigned before. For someone new, type their email and name. They will receive an invitation by email. | approved 2026-12-05 |
| 6 | Notes For The Team Manager: Add Bullet, a suggestion list (This Team, Used Before), a picked suggestion. | You can leave notes for them, such as when to arrive or what to bring. Add a bullet, or pick one you have used before. The team manager reads these on their phone. | approved 2026-12-05 |
| 7 | "Access ends 24 hours after the match." then the Assign Team Manager button and the result message; the card's Team Manager line fills in. | For a single match, access ends by itself a set number of hours after it. Choose Assign. The card now shows the team manager, and the invitation has gone out. | approved 2026-12-05 |
| 8 | The match menu, Assign Scorer: the dialog (the same picker, no scope and no notes), the warning about what a scorer sees. | To assign a scorer, choose Assign Scorer. It works the same way, with no scope and no notes. A scorer sees both teams, the shirt numbers and the conditions, and never any contact details. You can assign more than one scorer. | approved 2026-12-05 |
| 9 | Already Assigned list: the Active or Ended chip, the You tag on your own row, the row menu with Remove, the confirmation. | Below, you can see who is already assigned. Open the menu beside a name to remove them. Access then ends at once. You can also remove yourself, if you were holding the role until someone volunteers. | approved 2026-12-05 |
| 10 | The Club Profile page, Team Manager And Scorer Access (Hours After Match). | How long access lasts is a club setting. It is 24 hours by default. You can change it in the Club Profile. | approved 2026-12-05 |
| 11 | Closing card. | That is how to assign a team manager and a scorer. Send them the Team Manager guide, and they will know what to do. If you need help, write to support at cricketlegend dot co dot za. | approved 2026-12-05 |

## Coverage table (docs/standards/tutorials.md rule 1)

| Function or section | Scene | Note |
|---|---|---|
| Where to assign: Matches card Assign buttons and the match menu | 3 | |
| Assign from Team Selection, the match page and the team page | 3 (named) | one scene each would repeat; named, not shown |
| Scope switch: This Match Only, Whole Season, league | 4 | the league option and its picker are narrated, not shown |
| Person picker: type to filter, Club Managers, Assigned Before | 5 | |
| New person: email, first name, last name; invitation emailed | 5, 7 | |
| Notes For The Team Manager: Add Bullet, remove a bullet, limits | 6 | limit (10 bullets, 200 characters) not narrated |
| Notes Used Before suggestions (This Team, Used Before) | 6 | |
| Access ends N hours after the match | 7 | |
| Assign button, success and failure messages (already assigned, suspended, limit of invitations) | 7 | failures not shown: **gap** |
| Team Manager and Scorer lines on the cards, the dash when none | 3, 7 | |
| Assign Scorer dialog; several scorers allowed; what a scorer sees | 8 | |
| Already Assigned list: Active or Ended, You tag, Remove with confirmation | 9 | |
| Remove yourself | 9 | |
| Club Profile hours setting | 10 | |
| Permissions: who can assign (club manager, coordinator; section reach) | | **gap**: not narrated |
| The invitation the person receives (with the guide link) | 7 (mentioned) | show the email? **decide** |
| Standing manager's own view (Squad, sheets) | | the Team Manager guide family |

## Before recording (checklist)

- [ ] Demo club has a **club manager account** (a plus-address you control, a Manager role at club level), verified in Keycloak.
- [ ] A second demo match with no team manager and no scorer, so Assign can be shown live.
- [ ] A demo person already assigned before (so the Assigned Before group has an entry) and an earlier note (so a Used Before suggestion exists).
- [ ] Desktop viewport 1280 x 720 recording support in `tools/tutorials/record.mjs` (a per-tutorial viewport and a `manager` session).
- [x] Gaps in the coverage table: accepted by the owner 2026-12-05 as out of scope for this video (version 2 may add them).
- [x] Narration approved by the owner (2026-12-05), with the listed gaps accepted for this video: failure messages, who may assign, the invitation email, and assigning from other pages are named or left out, not shown.

## Re-check after spec 172 (added 2026-12-07)

The Assign Team Manager dialog now carries a notice: "Selected players and their contacts can call you on match day, from the evening before until your access ends." The assign email has the same sentence. Known gap: the recorded video predates it; mention it when this tutorial is next re-recorded.
