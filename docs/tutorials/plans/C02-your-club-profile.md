# Plan: C02 Your club profile

**State:** Planned (written 2026-12-25 from the screens in the code; not yet reviewed by the owner)
**Series and chapter:** Club manager series, Chapter 1 "Set up your club", video 2 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 120 seconds **Viewport:** desktop 1280 x 720 (a short phone cut where noted)
**Audience and starting point:** a manager who has found their way around (C01) and now makes the club, academy or school look like itself.
**Needs:** Club setup edit (Manager). Others see the page without Edit. Who can follow along: M.
**End state:** the profile is complete: details, logo, banner, contacts and sponsors, and the manager knows which of it players and parents can see.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard (what the video will show, in order)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Club Manager Guide, 2 of 25: Your club profile", about 4 seconds, same style as the parent videos | Series intro |
| 2 | Club Profile page | The page "Club Profile": the Club Details card (phone, email, website, address), the figure cards (Divisions, Teams, Leagues, Players), and the Manage Club menu | Club Profile overview |
| 3 | Edit Club Profile | Edit Club Profile: Basic Info, Type, Email, Logo and Banner; Save | Club details, logo, banner |
| 4 | Contacts | Manage Contacts: link an existing contact or create a New contact | Club contacts |
| 5 | Sponsors | Manage Sponsors: add a sponsor, link to a team later | Sponsors |
| 6 | Player Hub settings | The Hub settings card: Show Club Details, Show Club Phone And Email, Show Contact Directory, Show Email Addresses, Show Phone Numbers, Show Logos, Show Website And Social Links, Allow Logo Download. One sentence: this is what players and parents can see | Hub settings |
| 7 | Access hours and share settings | The team manager and scorer access hours field, and the share settings (formats a club offers when sharing) | Access hours, share settings |
| 8 | Close | "Next: Fields" card | Hand-over |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Edit form | `/manage/club-profile/edit` | Is Type clear for a school or an academy? Are the banner and logo size limits stated? |
| Hub settings | Club Profile page | Does each switch say who sees what? Is "Show Email Addresses" versus "Show Club Phone And Email" confusing? |
| Access hours | Club Profile page | Is the wording clear that it limits when team managers and scorers can act? |
| Share settings | Club Profile page | Where do the share formats live; is that the right place to introduce them (C20 uses them)? |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- The demo club with a half-filled profile (name only), a sample logo and banner (made up, never a real club), one contact and one sponsor to link.

## Open questions and observations (from the planner)

1. Out of scope for v1 (owner, 2026-12-25): colours and social links. The video does not show or promise them.
2. Wording: the page and menu say "Club"; the narration says club, academy or school.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- The demo club phone, email and address are made up; no real person details.

## Review log (changes made, with PR numbers)

None yet.

## Freeze

Not frozen.
