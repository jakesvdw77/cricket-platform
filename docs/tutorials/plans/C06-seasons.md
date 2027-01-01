# Plan: C06 Seasons

**State:** Planned (written 2026-12-25; revised 2027-01-01 from the real screens; narration approved by the owner 2027-01-01)
**Series and chapter:** Club manager series, Chapter 2 "Plan the season", video 6 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 90 seconds **Viewport:** desktop 1280 x 720 only (`C00-club-manager-course-index.md` decision 7)
**Audience and starting point:** a manager with players and a squad, planning the year.
**Needs:** Leagues edit (club-wide Manager only). Who can follow along: M.
**End state:** next season, 2027/28, exists beside the current 2026/27.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard and narration (2027-01-01)

The audio is made from `tools/tutorials/scenes/C06-seasons.json`; change both places together.

| Scene | Screen | Narration |
|---|---|---|
| 1 | Intro card | This is guide six: your seasons. |
| 2 | Seasons menu item | A season holds your leagues, teams and matches for a period of time. Only a club-wide manager can create one. |
| 3 | Seasons list | Open Seasons from the menu. You can see which season is current, how far along it is, and what is in it. |
| 4 | Create New Season | To plan ahead, choose Create New Season. Give it a label, such as 2027/28, with a start and end date. A season can cross two years. Then choose Create Season. |
| 5 | The new Upcoming season | Whether a season is upcoming, current or past comes from its dates. You do not set it yourself. |
| 6 | Season page, Manage Season, edit page | Open a season to see its dates, progress, leagues, teams and matches. Choose Manage Season to edit it. On the edit page you can also deactivate a season. |
| 7 | Leagues, season picker | Pages such as Leagues have a season picker. Choose a season, and the list follows. |
| 8 | Close card: Leagues and playing conditions | Next, your leagues and playing conditions. |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Create form | Create New Season | Label format ("2026/27" or "2027"); southern-hemisphere summer seasons that cross a year. |
| Picker | Header on Matches and Results | Is it obvious the picker is a filter and not a setting? |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- Demo club with 2026/27; 2027/28 is created on camera and removed again by the recording script.

## Open questions and observations (from the planner)

1. Section Managers cannot create seasons (Leagues edit is club-wide). Say so in the first scene.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Nothing personal appears; demo data is made up.

## Review log (changes made, with PR numbers)

- 2027-01-01: storyboard rewritten from the real screens (no Status field; the picker is on the page).

## Freeze

Not frozen.
