# Plan: Parent video 2, Your child's profile and home

**State:** Draft recorded 2026-12-08 (screens frozen, narration approved, owner liked the draft; waiting for the owner's final comments before it is published)
**Series and chapter:** Parent series (five videos, `docs/tutorials/roadmap.md` section 3.0), video 2 of 5. Folds in P02a (link your child), P12 (your profile), P03 (your home) and journeys J6 and J7. **Length target:** 150 to 180 seconds **Viewport:** phone 390 x 844
**Audience and starting point:** a parent who has just finished video 1: signed in, with the club's invitation waiting on the Hub. Also the entry point for a parent who came through video 1b (the club has approved the request and the child appears).
**Journey:** J1, **the existing club member path** (entrance 1, "My club sent me an invitation"): the club already has the child on its books and has invited the parent. A new family (entrance 2, video 1b, journey J3) joins this video at scene 3, once the club has approved the request and the child appears; nothing before scene 3 applies to them, and the demo data for this video does not cover a child the club does not yet have.
**End state:** the child is linked, the parent has set a photo and the contact and cricket details, knows what the Home cards and the menu are for, and knows how to link another child.

## Storyboard

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Parent Guide, 2 of 5: Your child's profile and home", about 4 seconds, same style as video 1 | Series intro |
| 2 | The invitation card | The Hub with the invitation for {Player}; Accept is tapped. The main contact choice is shown if it applies (a parent who accepts becomes the player's main contact; a second parent joins as a contact) | Accept an invitation (Invitations) |
| 3 | The child appears | The player card at the top of the Hub with the child's first name; the Home cards fill in | Linked child on the Hub |
| 4 | Home, card by card | A quick pass over the Home cards: Next Match, Selected, Latest Result, Polls, Notifications. One sentence each: what it shows and that a card with nothing to show is hidden | Home cards (P03) |
| 5 | The menu | The menu opens: Polls, Schedule, Results, Stats, Notifications, Club, Following, Profile, Account; pills show open polls and unread messages. The narration names the groups, not every item | The Hub menu and pills |
| 6 | Profile, Details | Profile, then Details: the **Photo** (upload from the phone, cropped to the card), phone, alternative contact name and phone; the email is shown but only the main contact can change it. Date of birth and medical aid fields are on this screen too and are **blurred** in the video | Details (contact fields, photo) |
| 7 | Profile, Cricket Skills | Batting stance, bowling arm, bowling type, Wicketkeeper tick, Save. A short note that the club can also fill these in | Cricket Skills |
| 8 | A child's profile differs | For a junior, the date of birth is the club's to change (the "I understand" confirmation appears only for an adult changing it); one line on the Profile page says what a junior's profile shows | Junior differences |
| 9 | Chapter: someone else already looks after this child (J6) | The "contact the main contact" message from Find Your Players, with the main contact's masked details; the parent is told to ask them to add them as a contact | Link by request when a main contact exists |
| 10 | Chapter: link another child (J7) | **Phone route (recorded):** tap the round avatar at the top right, tap **Account**, tap **Link More Players** (or the dashed tile at the end of the player grid), then **I am a parent, guardian or cricket agent**; Find Your Players, the child's details, the request sent, or the invitation accepted for a second child; then the player picker with two children. The narration says "your account" without saying where the button sits; the written steps add: on a computer, Account is in the top bar (with a badge for pending invitations) | Link More Players, switching children |
| 11 | Close | "Next: Every week" card | Hand-over to video 3 |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Invitation card and Accept | Hub Home as the demo parent (Jordan) | Is the invitation obvious? Is the main-contact wording clear to a parent? What happens after Accept (does the child appear at once)? |
| Home cards | Hub Home | Is each card's title clear? Is a missing card (nothing to show) confusing? Does a first-time parent understand "Selected"? |
| The menu | Hub menu button | Are the groups in the right order? Do pills read well? Is "Following" confusing for a parent who follows nobody? |
| Details | Profile, Details | Photo upload on a phone (camera or library, crop, size limit). Is the **alternative contact** explained? Medical aid fields: shown to a parent? Wording of "Only the main contact can change this" on the email. |
| Cricket Skills | Profile, Cricket Skills | Are the options understandable to a parent who does not play (stance, arm, type)? Is Wicketkeeper clear? |
| Junior profile line | Profile (junior) | The short line for a junior: is the copy right (no "you" for others, first names)? |
| Contact the main contact (J6) | Find Your Players for a child that already has a main contact | Masked details legible; is it clear what to do next? |
| Link More Players | Account, and the dashed tile | Is the tile found without help? After a request, where does the parent wait, and what do they see? |
| Player picker | Hub with two children | Switching between children; tabs only appear when there is more than one child. |

## Demo data and accounts needed

- **Jordan Hollis** (parent) and **Riley Hollis** (the junior), as in video 1, in the demo club, with the invitation already accepted from the start of the walk (or a fresh invitation for the first scene).
- A **second child** for Jordan (a made-up junior, "Morgan Hollis"), on the club's books with no contact, so Link Another Child has something to find; and a **third junior who already has a main contact** (for J6).
- A selected side, an open poll, a recent result and an unread club message, so every Home card has real content for scene 4.
- A made-up photo for the upload (a cartoon or silhouette, never a real child).

**Set up on the local demo club (2026-12-08):** `tools/tutorials/demo/demo-seed-p02a.sql` (run, additive) adds Morgan Hollis (second child, no contact), Avery Lindqvist with her main contact Pat Lindqvist (no login), Riley selected in the announced side, an open poll for the second match, a published result for last fortnight's match and an unread club message. `demo-reset-p02a-jordan.sql` (not run yet) puts Jordan's link to Riley back to a waiting invitation; run it right before recording, because Jordan is currently the active main contact for the spec 171 hand check.

## Open questions and observations (from the planner)

1. **Avatars.** The profile has a **Photo** upload (a picture the parent uploads) but no avatar picker. If "avatars" means choosing a cartoon avatar instead of a photo, that does not exist today. Decide: photo only for the video, or an avatar option as a later spec (a good idea for junior privacy: parents may not want a child's face on a screen).
2. **Length.** Eleven scenes in about three minutes is tight. If the walk runs long, scenes 9 and 10 can be cut to one chapter each of about 20 seconds, or scene 4 can drop to three cards. Decide at narration time.
3. **Wording.** The roadmap and older plans say "main agent". The product now says **main contact** everywhere; the narration uses "main contact".
4. **Obscured screens (rule 3a).** Date of birth and medical aid fields blurred; the parent's phone number and the child's last name blurred where they show; masked details in J6 are shown as the product masks them.
5. **J5.** A parent whose email the club already holds is asked "Is this you?" on sign-in. Add one sentence after scene 3 only if that screen can be recorded; otherwise it stays in the written steps.
6. **Photo of a junior.** Confirm the rule: a junior's photo is shown only inside the logged-in Hub, never in shares or exports (consistent with the junior-names rule).
7. **Shirt number (owner, 2026-12-08).** The shirt number is shown read-only on the player card and is changed only by the club (Players). Parents cannot change it and the video does not say they can; juniors do not use shirt numbers at every tournament, so no request feature is planned.
8. **Photo upload (owner, 2026-12-08).** The video uses the made-up sample image `docs/samples/Cricketer profile photo.png` (800 x 800, 129 KB). Drag and drop on desktop is a wanted small change to the shared upload control (parked; the phone video does not show it).

## Obscured screens (docs/standards/tutorials.md rule 3a)

- Date of birth, medical aid provider and member number: blurred.
- Phone numbers and any last name of a real person: blurred or made-up.
- Password fields: not shown in this video.

## Review log (changes made, with PR numbers)

Owner review of the real screens, 2026-12-08, on the demo club (all on branch `feat/p02a-junior-details-labels`, not yet in a PR; tests, review and deployment held until the videos for this section are done):

1. **Details for a junior** (spec 164 rule 8): Phone, Email and Alternative Contact are labelled "Parent or guardian phone", "Parent or guardian email" and "Second contact", with a note that the team manager calls these numbers on match day and the email is never shown to team managers. Adults unchanged.
2. **Phone on the invitation card:** an optional "Your phone" field on an invitation to be a contact. It is saved on the parent's account and, when the parent becomes a junior's main contact, copied with their account email into the child's blank phone and email (once, never over existing values).
3. **Soft nudge:** a junior's main contact who accepts with no number is asked once, "Without a number, the team manager cannot reach the family on match day. Accept without a number?" (Add Number, Accept Anyway). Not mandatory (owner undecided; revisit after the junior club has used it).
4. **"Not added yet" hints:** a viewer who can edit sees each missing field with that text instead of a blank page; a junior's phone adds why it matters.
5. **Cricket Skills:** Batting Position added with five groups (Opener, Top Order, Middle Order, Lower Middle Order, Lower Order) and a Part-Time Bowler tick; batting in the first row, bowling in the second (people read across, not down). Migration 081 widens the column.
6. **Reset script:** `demo-reset-p02a-jordan.sql` also empties Riley's photo, contacts and Cricket Skills, and names Casey as the inviter.

7. **Phone and desktop differ only in the control** (owner, 2026-12-08): desktop has an ACCOUNT link in the top bar, the phone has the avatar menu (Account, Sign out); the page behind it (Find Players: "Find yourself or your child") is the same with a different frame. The video records the phone route; no product change.

Open from this review: the Cricket logo overlaps the ball graphic and the copyright wraps in the Find Players footer on a phone (cosmetic); drag and drop on the shared photo upload (parked); a clearer message when a login no longer holds a player ("We could not load this player"); the shirt number stays with the club; prefill and a required phone are not planned.

## Freeze

**Frozen 2026-12-08** by the owner after walking every screen on the demo club: the invitation card with the phone field and nudge, Link More Players (Morgan with no main contact, Avery with an existing main contact), the request card and approval dialog, the Home screen, Riley's menu, the photo upload, Details, Cricket Skills and the junior Profile line. Frozen at commit `b1c268fb` on branch `feat/p02a-junior-details-labels` (not yet in a PR or deployed; the video is recorded on the local demo club, and the branch must be merged and deployed before the video is published). The screens above do not change until the video is published; a later change means this plan is re-planned.

Parked, not part of this video: the cosmetic footer overlap on Find Players, drag and drop on the photo upload, the clearer "We could not load this player" message, and the "No player found" heading for a parent who already has a player.

## Narration (draft for approval, 2026-12-08; screens frozen at b1c268fb)

Pace about 2.5 words a second, about 170 seconds in all (about 420 words). Recorded on a phone (390 x 844), demo club, made-up Hollis family (Jordan the parent; Riley, Morgan; Avery with another main contact). Date of birth, medical aid, phone numbers and last names are blurred. First names only, "main contact" wording, no "you" for anyone but the viewer.

| # | Scene (what is on screen) | Narration | Status |
|---|---|---|---|
| 1 | Intro card: "Parent Guide, 2 of 5: Your child's profile and home". | Welcome back. This guide takes you from the invitation to your child's profile and home page, in about three minutes. | approved 2026-12-08 |
| 2 | The Hub with the invitation card for Riley; the optional Your Phone field; Accept is tapped. | Your invitation is waiting on the home page. If you like, add your phone number, so the team manager can reach you on match day. Then choose Accept. You become Riley's main contact. | approved 2026-12-08 |
| 3 | Riley's card appears at the top; the Home cards fill in. | Riley now appears at the top. The home page fills in with what is happening for Riley. | approved 2026-12-08 |
| 4 | Home, card by card: Next Match, Selected, Latest Result, Polls, Notifications. | Next Match shows when and where Riley plays. Selected says if Riley is in the team. Latest Result shows the last score. Polls are the questions from the club, and Notifications are its messages. A card with nothing to show stays hidden. | approved 2026-12-08 |
| 5 | The menu opens; the pills show open polls and unread messages. | The menu has everything else: polls, the schedule, results, stats, notifications, the club, Profile and Account. A number beside an entry means something is waiting for you. | approved 2026-12-08 |
| 6 | Profile, Details: Photo upload, phone, second contact; the date of birth and medical aid blurred. | Open Profile, then Details. Add a photo of Riley, which only people signed in can see. Check the parent phone and email, and add a second contact. The team manager calls these numbers on match day, and the email is never shown to them. | approved 2026-12-08 |
| 7 | Profile, Cricket Skills: batting stance and position, bowling arm and type, part-time bowler, Save. | Cricket Skills is next. Choose how Riley bats, where in the order, and how Riley bowls. The club can fill these in too. Choose Save. | approved 2026-12-08 |
| 8 | The junior line on the Profile page. | Because Riley is a junior, the club looks after the date of birth. Ask the club if it needs to change. | approved 2026-12-08 |
| 9 | Find Players, "Ask the main contact": the child's card (Avery L., club, section, born year), "Main contact: p***@example.invalid", the buttons Ask The Club To Help and My Requests. | Sometimes a child already has a main contact. You will see this message, with their email partly hidden to protect their privacy. Ask them to add you from their own Player Hub, or choose Ask The Club To Help. | approved 2026-12-08 |
| 10 | Avatar menu, then Account, then Link More Players, then I am a parent, guardian or cricket agent; the child's details; the request sent. | To link another child, tap your picture, then Account, then Link More Players. Choose parent, guardian or cricket agent, and enter Morgan's details as the club has them. The club checks the request before anyone is linked. | approved 2026-12-08 |
| 11 | The Hub with Riley and Morgan. | Both children now appear on the Hub, and you can switch between them with a tap. That is everything you need to get started. | approved 2026-12-08 |
| 12 | Closing card: "Next: Parent Guide 3 of 5, Every week. Answer polls. Find the match. Know who to call on match day." (after a short pause). | In the next guide, Every week, we show how to answer a poll, find the next match, and see who to call on match day. | approved 2026-12-08 |

Word count about 400. If it runs past 180 seconds, scene 4 drops to three cards and scene 9 to one sentence.

Coverage: accepting with the phone field and main contact scene 2; the linked child scene 3; Home cards scene 4; the menu and pills scene 5; Details, photo, contact labels and what the team manager sees scene 6; Cricket Skills scene 7; junior differences scene 8; main contact already exists scene 9; Link More Players, phone route scene 10; hand-over to video 3 scene 11. Not shown, with reason: the Access Level choice (a club manager screen), the date of birth change confirmation for adults, the desktop route to Account (written steps only), the J5 "Is this you?" screen (written steps only).
