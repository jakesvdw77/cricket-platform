# Plan: C07 Leagues and playing conditions

**State:** Planned (written 2026-12-25; revised 2027-01-01 from the real screens; narration approved by the owner 2027-01-01)
**Series and chapter:** Club manager series, Chapter 2 "Plan the season", video 7 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 150 seconds **Viewport:** desktop 1280 x 720 only (`C00-club-manager-course-index.md` decision 7)
**Audience and starting point:** a manager with a season (C06).
**Needs:** Leagues edit (Manager). Play-offs and stages need Matches edit. Who can follow along: M.
**End state:** a league exists with its teams and its playing conditions.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard and narration (2027-01-01)

The audio is made from `tools/tutorials/scenes/C07-leagues.json`; change both places together.

| Scene | Screen | Narration |
|---|---|---|
| 1 | Intro card | This is guide seven: leagues and playing conditions. |
| 2 | Leagues list, season picker | A league is a competition your teams play in. Open Leagues from the menu. The season picker shows which season you are looking at. |
| 3 | Create New League (Demo T20 Cup) | Choose Create New League. Give it a name and a format, such as T20 or T50, and the number of players in a side. Age limits, contacts and logos are optional. Then choose Create League. |
| 4 | Teams tab: Our Team, Opponent Team | On the Teams tab, add the teams for this season. Our Team picks one of your own. Opponent Team adds a side you play against. Copy Teams brings teams over from another league or season. |
| 5 | Playing Conditions editor, save | On Playing Conditions, set the overs, powerplay and bowler limits, and the points for each result. Add your own notes, then save. |
| 6 | Demo League: Manage Schedule, Add Playoff Games | When the league reaches its play-offs, choose Manage Schedule, then Add Playoff Games. |
| 7 | Demo League: Share | To tell others about the league, choose Share. |
| 8 | Close card: Fixtures | Next, creating your fixtures. |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| League form | `/manage/fixtures/leagues/new` | Format choices; what a school league needs versus a club league. |
| Conditions | League page, Conditions | Are the fields in cricket words a manager knows? Defaults that apply to matches. |
| Schedule import | League menu (Import Schedule) | Only named here; the video after C08 (C08a) shows it. |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- Demo League and four opposition teams (made up). Season from C06.

## Open questions and observations (from the planner)

1. Schedule import (Imports run, Manager only) is its own video, C08a (owner, 2026-12-25).
2. Section Managers: leagues need a club-wide grant.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Nothing personal appears; demo data is made up.

## Review log (changes made, with PR numbers)

- 2027-01-01: storyboard rewritten from the real screens (no season on the league form; play-offs are under Manage Schedule).

## Freeze

Not frozen.
