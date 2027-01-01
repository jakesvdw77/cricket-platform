# Plan: C03 Fields

**State:** Planned (written 2026-12-25; revised 2027-01-01 from the real screens; narration awaits approval)
**Series and chapter:** Club manager series, Chapter 1 "Set up your club", video 3 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 90 seconds **Viewport:** desktop 1280 x 720 only (`C00-club-manager-course-index.md` decision 7); the side menu is collapsed
**Audience and starting point:** a manager who needs the places the club, academy or school plays.
**Needs:** Matches edit (Manager, Coordinator, Team Manager). Everyone can read fields. Who can follow along: M C T.
**End state:** a home field is in "Our Fields".
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard and narration (2027-01-01)

The audio is made from `tools/tutorials/scenes/C03-fields.json`; change both places together.

| Scene | Screen | Narration |
|---|---|---|
| 1 | Intro card | This is guide three: the fields your club, academy or school plays on. |
| 2 | Fields page, Collapse menu | Open Fields from the menu. You start with your own fields. The numbers at the top show how many are yours, and how many are in the shared directory. |
| 3 | Our Fields Only off, search | Before you add a field, look for it. Turn off Our Fields Only and search by name or city. Other clubs and schools may already have listed it. |
| 4 | Row menu: Add To Our Fields | If you find it, open its menu and choose Add To Our Fields. |
| 5 | Create New Field form | If it isn't listed, choose Create New Field. Give its name, type and owner, then the address. Add notes about the location, a contact person and number, and a photo if you have one. |
| 6 | Location section: paste the coordinates; an illustration of the right-click in Google Maps (drawn, not Google's map) | The exact location helps players find the field. In Google Maps, right-click the pitch and click the numbers to copy them, then paste them into Latitude. Find On Map only gets you to the town. If the gate or parking is somewhere else, add it under Entrance Or Parking. |
| 7 | Our fields switch, Create Field | Switch on This is one of our fields, then choose Create Field. |
| 8 | Field page, Manage Field menu | Open a field to see its address and notes. Under Manage Field you can get directions, copy the field, or take it off your list. Matches already there keep it. |
| 9 | Field page, Verified | Once a field is verified, only a platform admin can change it. |
| 10 | Close card: Teams and sections | That's your fields sorted. In the next guide, we set up your teams and sections. |

Dropped from the first plan: Merge Into and Change Status (managers do not have them).

Needs the field location help (branch `feat/field-location-help`) on the live site before publishing.

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Our Fields | Fields page switch | Is the difference between "in the directory" and "ours" clear? |
| Create form | Create New Field | Coordinates entry; a field with no map pin. |
| Merge and status | Row menu | Do managers see Merge Into? Say who can. |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- A directory with a few fields from other clubs; Oakfield Park to add as ours. Made-up addresses.

## Open questions and observations (from the planner)

1. Never auto-link a field to a team without the manager choosing it (spec 099).
2. Verified fields: say what verified means in plain words, or leave it out of the narration.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Street addresses of real fields are public, but use a made-up demo field.

## Review log (changes made, with PR numbers)

- 2027-01-01: storyboard rewritten from the real screens; location scene added at the owner's request.

## Freeze

Not frozen.
