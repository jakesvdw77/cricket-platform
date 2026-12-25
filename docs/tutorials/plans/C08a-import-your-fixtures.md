# Plan: C08a Import your fixtures

**State:** Planned (written 2026-12-25 from the screens in the code; not yet reviewed by the owner)
**Series and chapter:** Club manager series, Chapter 2 "Plan the season", video 9 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 120 seconds **Viewport:** desktop 1280 x 720 (a short phone cut where noted)
**Audience and starting point:** a manager with a league and teams (C07) who has the season's fixture list in a file.
**Needs:** Imports run (club-wide Manager only). Who can follow along: M.
**End state:** the league's fixtures are created from the file.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 9 of 25: Import your fixtures", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Where it starts | Schedule, Leagues, a league, Import Schedule (also in the schedule view) | Start an import |
| 3 | The template | Download the template for the league schedule; what the columns are; the AI help text | Template and help |
| 4 | Upload | Upload the filled file; the import is previewed, nothing saved yet | Upload and preview |
| 5 | Review the rows | The rows and the notes; match opposition teams and fields to the club's own; fix a column that can be typed into | Review and match |
| 6 | Decisions | Link to an existing team, create it, or skip the rows | Decisions |
| 7 | Confirm | Commit: nothing is saved until the manager confirms; the fixtures appear in Matches | Commit |
| 8 | History and undo | Import history; discard a batch or delete what a batch created | Import history |
| 9 | Close | "Next: Opening a match" card | Hand-over |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Import Schedule | League menu, schedule view | Is it obvious this is Manager only? A Coordinator does not see it. |
| Template | Download template | Columns in plain words; date and time formats. |
| Review | Review step | Unmatched team names: is the choice clear? |
| History | Import history | Delete a batch: what is removed, the deletion check. |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- A made-up schedule file matching the demo league (the template filled in by hand), with one team name that needs matching.

## Open questions and observations (from the planner)

1. New video (owner, 2026-12-25): the course now has 25 videos. The IDs of the others are unchanged and this one sits between C08 and C09.
2. Imports always end in an explicit confirm step, enforced by the server (owner rule).

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Team names and fields in the file are made up.

## Review log (changes made, with PR numbers)

None yet.

## Freeze

Not frozen.
