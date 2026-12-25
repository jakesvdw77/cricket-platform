# Plan: C05 Add your players

**State:** Planned (written 2026-12-25 from the screens in the code; not yet reviewed by the owner)
**Series and chapter:** Club manager series, Chapter 1 "Set up your club", video 5 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 150 seconds **Viewport:** desktop 1280 x 720 (a short phone cut where noted)
**Audience and starting point:** a manager with the First XI team (C04) and a list of people to add.
**Needs:** Players edit (Manager, Coordinator). Squad membership needs Teams edit (also Team Manager). Who can follow along: M C.
**End state:** 14 players are in the First XI squad.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 5 of 25: Add your players", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Players list | People, Players: the list, the counters, Add New Player | Players list |
| 3 | Basic Info | The player form, Basic Info: name, date of birth, gender, a junior is a player under the age the club sets | Add a player |
| 4 | Contact Info | Contact Info: the player's phone and email; for a junior, the parent or guardian contacts | Junior and parent contacts |
| 5 | Cricket Info | Cricket Info: batting and bowling, wicketkeeper | Cricket info |
| 6 | Player sections | Which section or sections the player belongs to | Sections |
| 7 | The squad | Open the First XI team, Squad: add players, the Squad # shirt number | Squad and shirt numbers |
| 8 | Fourteen in | The squad list with 14 names (cut to a fast montage) | End state |
| 9 | Close | "Next: Seasons" card | Hand-over |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Player form | `/manage/players/new` | Is junior handling obvious? Date of birth rules, parent contact requirements, and what is optional. |
| Squad tab | Team, Squad | Adding many players quickly; shirt number clashes. |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- Fourteen made-up players (cartoon names), two of them juniors with a parent contact. The demo club after C04.

## Open questions and observations (from the planner)

1. There is no player list import in the product (checked 2026-12-25). The video shows adding players one by one; a bulk import would be a feature, not a lesson.
2. Junior names: first names only inside the logged-in manager screens; never show a real child's details.
3. Order: the roadmap puts the squad here. Decide whether to show 14 added live (too long) or three added and a montage.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Date of birth, phone, email of every player and parent: blurred, even though they are made up (rule 3a).

## Review log (changes made, with PR numbers)

None yet.

## Freeze

Not frozen.
