# Plan: C19 Import a result

**State:** Planned (written 2026-12-25 from the screens in the code; not yet reviewed by the owner)
**Series and chapter:** Club manager series, Chapter 5 "After the match", video 20 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 120 seconds **Viewport:** desktop 1280 x 720 (a short phone cut where noted)
**Audience and starting point:** a manager who scored the match in another scoring application and has its file.
**Needs:** Results edit for a result import. Schedule import needs Imports run (Manager). Who can follow along: M C T S.
**End state:** the imported result is saved.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 20 of 25: Import a result", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Start an import | Choose a match or Import Result; upload the file from a popular scoring application (the PDF export) | Upload |
| 3 | Preview | Preview: what the importer found, with notes | Preview |
| 4 | Teams and players | Matching teams and players to the club's own; resolve the ones it could not match | Matching |
| 5 | Review | Review the rows and the decisions | Review |
| 6 | Confirm | Nothing is saved until the manager confirms; Commit | Confirm |
| 7 | Undo | Discard or delete a batch | Discard and delete |
| 8 | Close | "Next: Share the result" card | Hand-over |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Import flow | Import Result | Is "nothing saved until you confirm" stated on screen? |
| Matching | Preview step | Unmatched players: what the manager must do. |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- A sample file from the scoring app (kept out of git: sample files are gitignored) for a match whose teams exist in the demo club.

## Open questions and observations (from the planner)

1. Sample files with real names cannot be used on camera; need a made-up export.
2. The STUMPS PDF is the one adaptor today (spec 108); the narration says "a popular scoring application" unless the owner wants the name.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Any real scorecard must be replaced by a made-up one.

## Review log (changes made, with PR numbers)

None yet.

## Freeze

Not frozen.
