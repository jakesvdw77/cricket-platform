# Plan: C02 Your club profile

**State:** Planned (written 2026-12-25; revised 2027-01-01 from the real screens; narration approved by the owner 2027-01-01)
**Series and chapter:** Club manager series, Chapter 1 "Set up your club", video 2 of 25 (`docs/tutorials/roadmap.md` section 2). **Length target:** 120 seconds **Viewport:** desktop 1280 x 720 only (`C00-club-manager-course-index.md` decision 7); the side menu is collapsed (`docs/standards/tutorials.md` section 5)
**Audience and starting point:** a manager who has found their way around (C01) and now makes the club, academy or school look like itself.
**Needs:** Club setup edit (Manager). Others see the page without Edit. Who can follow along: M.
**End state:** the profile is complete: details, logo, banner, contacts and sponsors, and the manager knows which of it players and parents can see.
**Wording:** narration and written steps say club, academy or school wherever they name the organisation; product labels (for example "Club Profile") are named as they appear (owner, 2026-12-25).

## Storyboard and narration (approved 2027-01-01)

The audio is made from `tools/tutorials/scenes/C02-your-club-profile.json`; change both places together.

| Scene | Screen | Narration |
|---|---|---|
| 1 | Intro card | This is guide two. By the end, your club, academy or school will look like your own. |
| 2 | Club Profile page, then **Collapse menu** | Open Club profile from the menu. You can shrink the menu to give yourself more room. Your numbers are at the top, with a card below for each part of your club. Fields and club structure have their own guides. |
| 3 | Edit Details: Contact and Address tabs | Choose Edit Details. Under Contact, set whether you are a club, academy or school, then add your email, phone and website. Address is where you are based. |
| 4 | Branding (logo, banner) and Social Media tabs, Save Changes | Under Branding, upload your logo and a banner, each up to five megabytes. Social Media takes links such as Facebook and Instagram. Then save your changes. |
| 5 | Manage Contacts, Add Contact, filled in and created | To add a contact, choose Manage Contacts, then Add Contact. Give their name, email and phone, and their role in the club, such as Chairman or Treasurer. Tick primary contact for your main person. You can add a photo. Then choose Create contact. |
| 6 | Manage Sponsors, Add Sponsor, filled in and created | Sponsors work the same way. Choose Manage Sponsors, then Add Sponsor. Give the sponsor's name, website, email and phone. Branding is for their logo, and Social Media for their links. Then choose Create sponsor. |
| 7 | Player Hub card | Back on your profile, Player Hub decides what parents and players see. Switch on only what you want to share. Phone numbers and email addresses need the contact directory switched on first. |
| 8 | Team Manager And Scorer Access field | Then set how many hours a team manager or scorer can still see a match after it starts. It is twenty-four by default. |
| 9 | Close card: Fields | That's your club profile done. In the next guide, we add the fields you play on. |

Not in this video: Our Fields (C03), Club Structure (C04; only pointed at), Share Formats (C20; the card says Administrators only).

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Edit form | `/manage/club-profile/edit` | Is Type clear for a school or an academy? Are the banner and logo size limits stated? |
| Hub settings | Club Profile page | Does each switch say who sees what? Is "Show Email Addresses" versus "Show Club Phone And Email" confusing? |
| Access hours | Club Profile page | Is the wording clear that it limits when team managers and scorers can act? |
| Share settings | Club Profile page | Where do the share formats live; is that the right place to introduce them (C20 uses them)? |

## Demo data and accounts needed

- The demo club (Demo Cricket Club) signed in as a club-wide **Manager**, in the state the previous video leaves it (`docs/tutorials/roadmap.md` section 4, staged seeds in `tools/tutorials/demo/`).
- The demo club with an empty profile, a made-up logo and banner (never a real club), and made-up details for one contact and one sponsor, both added on camera. The recording script removes what it added before each new take.

## Open questions and observations (from the planner)

1. Colours are out of scope for v1 (owner, 2026-12-25). Social links get one sentence (2027-01-01), because their tab and icons are on screen.
2. Wording: the page and menu say "Club"; the narration says club, academy or school.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- The demo club phone, email and address are made up; no real person details.

## Review log (changes made, with PR numbers)

- 2027-01-01: storyboard rewritten from the real screens (four edit tabs; adding a contact and a sponsor shown in full, at the owner's request).
- 2027-01-01: video (107 s) approved by the owner; to be published together with the next videos.

## Freeze

Not frozen.
