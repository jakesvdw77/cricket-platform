# 169: First screens for a new parent or player

**Depends on:** `119-login-account-journey.md` (Find your players, `/post-login`), `121-player-hub.md` (the Hub), `docs/tutorials/plans/P01a-invited-as-a-parent.md` and `P01b-joining-as-a-player.md` (the review that found these gaps).
**Status:** implemented 2026-12-06 (owner: "make those three changes"); standards review fixes applied (no choices next to a waiting invitation, no bounce on an explicit choice, team managers and scorers keep /account, errors never trap). Found while the owner walked the parent and player journeys on the demo club.

## Problem & Goals

A brand-new person who signs in lands on a Hub that says "No players yet. Once a club links you to a player, they appear here." with a tile "Link More Players: Find players you manage". It sends them nowhere, the wording is for parents ("manage", "more"), says nothing about the club approving every link, and a **pending invitation** from the club is not on the first screen at all (it hides under Account, Invitations). The first minute decides whether a parent or player carries on.

**Goals:** a new person is taken to the next obvious step; the two kinds of person (a player, a parent, guardian or cricket agent) each get clear words; a waiting invitation is the first thing a parent sees.

## Rules

1. **Nothing linked yet goes to "Find your players" first** (decided). After sign-in, a person who has no linked players, no pending link requests and **no pending invitations** (and no manager, admin or team manager access) is taken to the Find your players screen (`/welcome`) instead of the empty Hub. The heading reads **Find Yourself Or Your Child**. A person who has anything (a player, a request, an invitation) goes to the Hub as today.
2. **Two clear choices** (decided). The first step of Find your players, and the empty state of the Hub (if a person ends up there), offer two options: **I am a player** (an adult playing for a club: find your own record by name and date of birth, "Is this you?") and **I am a parent, guardian or cricket agent** (find your child by their name and date of birth, or accept an invitation). Each choice opens the existing find flow with wording to match (your own details, or your child's); the matching and link-request behaviour is unchanged. A line under the choices says **the club approves every link**, and that it can take a little while.
3. **A pending invitation is the first thing on the Hub** (decided). The Hub's first screen shows each pending invitation as a card at the top: "**{Club manager} invited you to manage {Player} at {Club}**" (as the email says), with **Accept** and **Decline** (the existing invitation endpoints and the existing Invitations page logic, reused), the expiry date, and after accepting the player appears. Declining asks nothing further. The Account, Invitations page stays.
4. **Routing:** a person with a pending invitation and nothing else goes to the Hub (to see the card), never to Find your players first.
5. **Wording** is for people who are not necessarily the player (the Hub copy rule), but this onboarding speaks to the signed-in person directly; UK spelling, no em dashes; Title Case on buttons and headings.
6. **Staff who are not yet assigned** (decided 2026-12-09, found walking the scorer demo account). A scorer, team manager or club manager has no players and, until the club assigns them, no access, so they land on Find Yourself Or Your Child. Under the two choices a line says: here to score, manage a team or run a club? There is nothing to find here; the club gives you that access and it shows up once they have added you. A **Check Again** button beside it signs the person through the routing again (`/post-login`), which sends them to their scorer or manager home once assigned.
7. **Almost no new backend**: everything uses the existing endpoints (the one addition is the club slug in the club list, rule 9) (`GET /me/players`, `/me/link-requests`, `/me/invitations`, accept and decline). If an endpoint needed here is missing, say so before building it.
8. **An adult linking their own record is told so** (decided 2026-12-09). After Confirm on Find Yourself, an adult is told "You are now linked as {Name}" with "In Player Hub you can see your details and answer availability."; a parent linking a child keeps "You now manage {Name}".
9. **Own name and club are filled in** (decided 2026-12-09, found setting up the Player course). On the I Am A Player form, the first name and surname are filled in from the account (still editable). On every request form the club is preselected: the club of the address the person came from (irene.cricketlegend.co.za), else the only club. The "which club" list (`GET /api/v1/me/clubs`) therefore carries each club's slug. A parent's form leaves the name empty, because it asks for the child.
10. **The section list reads like the club** (decided 2026-12-09, owner: a player chooses Men or Veterans, a junior chooses Juniors, Boys, U15, never a team such as First XI). The Section field on every request form (a) lists only the **lowest** level (a section that has another below it is left out), (b) shows each with its **whole path**, "Juniors › Boys › U15", "Open Sides › Men", "Vets › Over 40", in that order, and (c) is **never required**: a first choice, "Not sure", sends the request with no section, and the club places the player when it approves. This relaxes spec 119 Decision 31 (a typed request needed a section): a request with no section is seen by the club-wide managers and by section managers through the existing suggested-player rule, so nothing is lost, only routing is less exact. The server sends the whole ancestor path as the section's `groupLabel` (it used to send only the parent's name). The demo club is built this way (`tools/tutorials/demo/demo-sections.sql`: Open Sides > Men, Women; Juniors > Boys > U9 to U15, Girls; Vets > Over 40).
11. **Back after sending goes to the Player Hub** (decided 2026-12-09, found by the owner). A person with no players who sent a request sees "Back to Player Hub" on the confirmation and on My requests; it opens the Hub, where the waiting request is shown, not the same empty form again. "Send another request" still opens the form. The outcome email of an approved request says "linked you to your own player record" for a person who chose I Am A Player (rule 8), and keeps "see and manage this player" for a parent.
12. **No "player's own login" on your own record** (decided 2026-12-09). On Profile > Access, a person looking at their own record (level null) is offered only Add A Contact, with no choice shown; "Add The Player's Own Login" stays on a junior's record and on an adult record the viewer manages for someone else.

## UI Requirements

Phone first, the Hub look (dark console frame), shared compact `Button`, no raw MUI Button. The invitation card is a prominent, full-width card at the top of the Hub's first screen; on a phone Accept and Decline are at least 44 px high.

## Test Plan

Unit and component tests: the routing rule (nothing linked goes to `/welcome`; a player, a request or an invitation each go to the Hub; managers and admins are unaffected), the two choices and their wording, the invitation card (shows, accepts, declines, hides when none, shows the expiry). Tutorial P01a and P01b run through these screens (their check mode asserts them).

## Tutorials

P01a (parent, invited) and P01b (player) show these screens; both plans are updated.

## Acceptance Criteria

1. A new person with nothing linked is shown Find Yourself Or Your Child after sign-in, with the two choices and the line about the club approving.
2. A person with a pending invitation sees it as a card at the top of the Hub, and can accept or decline it there.
3. A person with a player, a request or an invitation is not sent to Find your players.
4. Managers, admins and team managers see no change.
