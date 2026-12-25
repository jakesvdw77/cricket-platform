# Plan: C07 Leagues and playing conditions

**State:** Planned (written 2026-12-25 from the screens in the code; not yet reviewed by the owner)
**Series and chapter:** Club manager series, Chapter 2 "Plan the season", video 7 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 150 seconds **Viewport:** desktop 1280 x 720 (a short phone cut where noted)
**Audience and starting point:** a manager with a season (C06).
**Needs:** Leagues edit (Manager). Play-offs and stages need Matches edit. Who can follow along: M.
**End state:** a league exists with its teams and its playing conditions.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 7 of 25: Leagues and playing conditions", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Leagues list | Schedule, Leagues: the list, Create New League, Show inactive | Leagues list |
| 3 | Create a league | The league form: name, format, the season it runs in | Create a league |
| 4 | Teams in the league | The league page, Teams: add our teams and the opposition teams; affiliation and host | League teams |
| 5 | Playing conditions | The Conditions view: overs, powerplay, bowler limits, points | Playing conditions |
| 6 | Play-offs and stages | Stages and play-offs, who can edit them (Matches edit) | Play-offs |
| 7 | Share the league | One line: the league menu offers sharing (the schedule poster comes in C20) | League share |
| 8 | Close | "Next: Fixtures: creating matches" card | Hand-over |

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

None yet.

## Freeze

Not frozen.
