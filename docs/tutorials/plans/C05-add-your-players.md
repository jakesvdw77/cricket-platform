# Plan: C05 Add your players

**State:** Planned (written 2026-12-25; revised 2027-01-01 from the real screens; narration approved by the owner 2027-01-01)
**Series and chapter:** Club manager series, Chapter 1 "Set up your club", video 5 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 150 seconds **Viewport:** desktop 1280 x 720 only (`C00-club-manager-course-index.md` decision 7)
**Audience and starting point:** a manager with the First XI team (C04) and a list of people to add.
**Needs:** Players edit (Manager, Coordinator). Squad membership needs Teams edit (also Team Manager). Who can follow along: M C.
**End state:** a new adult is in the First XI squad and a new junior is in the U11 section.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard and narration (2027-01-01)

The audio is made from `tools/tutorials/scenes/C05-add-your-players.json`; change both places together.

| Scene | Screen | Narration |
|---|---|---|
| 1 | Intro card | This is guide five: adding your players. |
| 2 | Players list | Open Players from the menu. You see everyone at your club, with their section and shirt number. Choose Add New Player. |
| 3 | Add New Player: section, Basic Info | Start with the section. It is required, and the player can only be picked for teams and matches in that section. Then give their name, date of birth and gender. A photo, membership number, jersey number and medical aid details are optional. |
| 4 | Contact Info | Under Contact Info, add their phone and email, and another person to contact. |
| 5 | Cricket Info, Add Player | Cricket Info records how they bat and bowl, and whether they keep wicket. Then choose Add Player. |
| 6 | A junior, section U11 | Juniors are added the same way. Choose their age group as the section, and use the alternative contact for a parent or guardian. |
| 7 | First XI, Edit Team, Squad: Add Player | To put a player in a team, open the team and choose Add Player. Tick the players you want, and add them to this season's squad. |
| 8 | Squad number and captain | In the squad you can give each player a number, and choose a captain. |
| 9 | Close card: Seasons | Next, we set up your season. |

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

- Nothing is blurred (owner, 2027-01-01): every date of birth, phone and email shown is made up, and viewers need to see what goes in each box.

## Review log (changes made, with PR numbers)

- 2027-01-01: storyboard rewritten from the real screens; two players added on camera instead of fourteen.

## Freeze

Not frozen.
