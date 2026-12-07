# Plan: P01a Invited as a parent (your invitation and your account)

**State:** Planned (waiting for the owner's review of the screens; see `docs/standards/tutorials.md` rule 1a)
**Series and chapter:** Parent and player, chapter 1 "Getting in", **parent track** (the player track is P01b) **Length target:** about 90 seconds **Viewport:** phone 390 x 844
**Audience and starting point:** a parent or guardian whose club has just invited them to manage a player in the Player Hub. They have an email, no account, and have never seen the product.
**End state:** signed in, email verified, looking at the Player Hub with the invitation waiting to be accepted (accepting it and finding other players is P02).

## Storyboard

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Parent Guide, 1 of 15: Getting in", about 4 seconds, same style as the team manager card | Series intro |
| 2 | The invitation email | Subject "{Club manager} invited you to manage {Player} at {Club}"; the line that accepting makes you the main agent; "Log in or register with this email address"; the Open Player Hub button; the expiry date | The invitation (email `agent-invitation.html`) |
| 3 | The button opens the app | The browser lands on the sign-in page; "New here? Create an account" is circled | Entry for someone with no account |
| 4 | Create your account | The registration form: email (the same address the invitation was sent to), password, confirm, first and last name, Create an account | Registration (Keycloak, themed) |
| 5 | Verify your email | "Check your email" page; the branded verification email with its button | Email verification |
| 6 | Verified, signed in | The confirmation, then the app opens | Post-login routing |
| + | **Before you start** (the consent screen, spec 168) | The consent screen appears, with its wording **faded or blurred** so the real text is not on video; the two tick boxes and the Accept And Continue button are visible. The narration says only what it is for (agreeing to the terms and to names being visible to other signed-in users) and that it appears once | Consent (waiver and name visibility), shown once |
| 7 | The Player Hub, invitation waiting | The Hub home with the invitations pill/badge showing the invitation for {Player} | Where the invitation is accepted (P02) |
| 8 | Close | "Next: link your players" card | Hand-over to P02 |

## Review checklist for the owner (the real screens, on the demo club)

Walk the journey as the demo parent (below) and check each screen. Anything you change goes through the normal flow and is noted in the log.

| Screen | Where | Check |
|---|---|---|
| Invitation email | Gmail, from the invitation the club manager sends (Players, the player, Agents, Invite) | Wording: "main agent" is jargon for a parent; is "parent or guardian" better? Is the expiry clear? Does the button's address work for someone who is not signed in? Is there a "New here? Watch the guide" line like the team manager email? |
| Landing on sign-in | the Open Player Hub button | Does it take a new person to a sign-in page that makes "Create an account" easy to find? Should it open straight on registration? |
| Registration form | `/register` on the club address | Is the email prefilled from the invitation (today it is not)? Required fields; password rules shown? Terms or privacy line (parents are registering about a junior)? Is there a Google option here (there is one on the sign-in page, not on this form)? |
| Verify your email page | after submitting | Wording and the Resend button; what if the email is slow? |
| The verification email | Gmail | Branded (spec 166); is "Verify My Email Address" clear? |
| After verifying | the link in the email | Where does the person land: a Keycloak "verified" page with "Back to application", or straight into the app? |
| Before you start (consent) | after the first sign-in, before any other screen | **New (spec 168, not built yet).** The wording is with the lawyer (`docs/legal/consent-wording-draft.md`). Check the screen once built: two ticks, scrolls on a phone, Decline signs out, never shown again after accepting, shown again after a version change. The video is recorded only after the wording is final and the screen is built. |
| First screen in the app | after sign-in | Which page does a new parent with a pending invitation land on (the Hub home, "Find your players" or the chooser)? Is the invitation obvious without hunting? |
| Menu pills | the Hub | Does the invitations pill show a count and lead to the invitation? |

## Demo data and accounts needed

- A **demo parent** account on a plus-address you control (suggested `you+demoparent@example.com`), not yet signed up, so you can walk the real journey.
- A **made-up junior player** in the demo club (for example "Riley Morgan", with a made-up birth year) with a pending **main agent invitation** to that address, created by the demo club manager (Casey) from the Players page, so the invitation email genuinely exists. The seed will create the player; the invitation is sent by the real flow.
- The **review itself is the sign-up**: once the demo data exists, you do the journey once as the parent, which is also what the video records.

## Open questions and observations (from the planner)

1. "Main agent" and "manage" in the invitation: these are the product's terms (spec 150 and the Hub's Agents area) but a parent will not recognise them. Suggest "parent or guardian" in the email and Hub, keeping "agent" as the internal word.
2. The registration form does not mention which email to use and does not prefill it from the invitation. If a parent registers with another email, the invitation will not appear. Suggest the button passes the address along so the field is prefilled, and a line "Use the email address the invitation was sent to".
3. No privacy or consent text on registration although a parent is about to see a child's name in the Hub. Suggest a one-line privacy note with a link (a decision for the owner and probably a legal check).
4. The team manager invitation email now links to its guide; the agent invitation email does not. Suggest the same "New to this? Watch the short guide" line pointing at P01 once it is published.
5. Google sign-in is offered on the sign-in page but not on the registration page; a parent who prefers Google has to go back to sign in. Confirm that is intended.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- **Consent screen (spec 168):** in the video its body (`consent-body`) is blurred, the heading, the two ticks and the buttons stay sharp; the narration says it is a one-time agreement to the terms and to names being visible to other signed-in users, and that it will not be shown again, without quoting it. In check mode the real wording is read and asserted, both ticks are required, Accept continues, and a second sign-in does not show it again.
- **Password fields:** typed as dots, never shown.

## Review log (changes made, with PR numbers)

Reviewed by the owner on 2026-12-06 (the demo club, the real sign-up). This is **journey J1** in the roadmap: an existing player with no agent linked, the parent invited by the club (the go-live case).

- Finding: a new parent landed on an empty Hub ("No players yet") with the invitation hidden under Account, Invitations. Change: spec 169, first screens (nothing linked goes to Find your players, two choices, an invitation card on the Hub). Built on `feat/169-first-screens`.
- Finding: a **brand-new** parent (no person record yet) was sent to Find your players, which looks for player records by email and so said "No player found", with the invitation never shown. Change: after the person is created, pending invitations are checked first and the person goes to the Hub card. The owner confirmed it works.
- Still open from the checklist: the "main agent" wording in the invitation email, the email not being prefilled on the registration form, a privacy line on registration, the guide link in the invitation email, Google on the registration page.
- The demo journey names: the parent **Jordan Hollis** and the junior **Riley Hollis** (decided 2026-12-06).
- Before recording: walk the journey fresh once more with new accounts (the check mode does this with throwaway addresses).

### Fresh walk 2026-12-06 (after specs 166, 168, 169, 170 are live), check mode

`tools/tutorials/check-p01a.mjs` walks the real journey on the demo club with a throwaway parent address and asserts every step: **13 checks pass**. Casey invites Riley Hollis's parent from the manager screens; the invitation email (who, what accepting means, expiry); the button reaches sign-in with Create an account; registration; Verify your email page and the verification email; **the first screen is the Hub with the invitation card, no extra clicks**; the **welcome email arrives once** (Hi Jordan, Watch The Guides for parents, the guides address written out, no child or club names); accepting asks for a confirmation (Yes, accept / Not now) and then opens Riley's Home. The consent step is asserted only when the platform has consent switched on (it is off), and its screen is blurred in the video.

New observations for the owner:

1. **The welcome email's Open Cricket Legend button goes to the platform front page**, not into the app; a parent has no club address to hand. Suggest the button goes to the sign-in (`/login` on the platform) or the front page offers a clear Sign in; decide before the video shows the email.
2. **The invitation email and the Hub still say "main agent"** (open question 1). The Hub card now reads "This will make you the main agent" and the confirmation "The current main agent stays an agent but can no longer add or remove agents", which is shown even when there is no current main agent.
3. The registration email field is still not prefilled from the invitation (open question 2).
4. After the verification link the parent goes **straight into the Hub** (no Keycloak "verified" page), which is good.
5. The welcome email arrives about the same moment as the Hub card; in the video it is shown after the Hub scene as "you will also get a welcome email".

## Freeze

Not frozen. When you are happy with the screens, say "P01 frozen"; I will record the commit here, write the narration from the frozen screens for your approval, add the check-mode assertions, then record.

## Narration (draft for approval, 2026-12-06; P01 frozen)

Pace about 2.5 words a second, about 90 seconds in all. The consent screen is left out while consent ships off (it is added, blurred, when it goes live). The welcome email is shown after the invitation card, as a "keep this for later" moment. Recorded on a phone (390 x 844), demo club, made-up Hollis family.

| # | Scene (what is on screen) | Narration | Status |
|---|---|---|---|
| 1 | Intro card: "Parent Guide, 1 of 15: Getting in". | Welcome. This short guide shows a parent how to get into Cricket Legend, in about a minute and a half. | approved 2026-12-06 |
| 2 | The invitation email; the Open Player Hub button pulses. | First, look for an email from your club. Its subject says who invited you, and which player it is about. If you accept, you become the main contact for that player, as parent, guardian or cricket agent. The email also says when the invitation ends. Choose Open Player Hub. | approved 2026-12-06 |
| 3 | The sign-in page; the Google button is highlighted, then Create an account. | If your invitation went to a Google address, choose Google. There is nothing to fill in, and no email to check, but it must be the same address. If it is not a Google address, choose Create an account. | approved 2026-12-07 |
| 4 | The registration form, filled in. | Use the same email address the invitation was sent to, or the invitation will not show. Then add your name and a password, and choose Create an account. | approved 2026-12-06 |
| 5 | Check your email page, then the verification email and its button. | Next, we ask you to check your email, to make sure the address is yours. Open the message, and choose the button. | approved 2026-12-06 |
| 6 | Signed in: the Player Hub with the invitation card. | You are now signed in. Your invitation is waiting on the home page. It names the player, and says you would be the main contact. Accepting it is the next guide. | approved 2026-12-06 |
| 7 | The welcome email, the guides button pulsing. | You will also receive a welcome email. Keep it. It links to all the guides, so you can find them again. | approved 2026-12-06 |
| 8 | Closing card with the support address. | That is all it takes to get in. If you need help, write to support at cricketlegend dot co dot za. | approved 2026-12-06 |

Coverage: invitation email (who, which player, main contact, expiry, button) scene 2; Create an account and Google (same address) scene 3; same-address rule and registration scene 4; verification scenes 5; invitation card scene 6; welcome email and guides link scene 7. Not shown, with reason: consent screen (ships off, wording with the lawyer), accepting the invitation (P02).

## Re-check after specs 171 and 172 (added 2026-12-07)

The published video is unaffected by the new levels (the invitation card shows the same words for a contact). Screens that changed since it was recorded and must be re-checked when P01a, P01b or a Hub guide is next recorded: the Hub tab bar and filter strips (underlined tabs, one connected filter bar), the Invitations card for the player and follower levels, no Home button on Home. New guides needed: P01b (a player or a junior with their own login), the Access guide (switches, Remove Access) and a Following guide (invite a follower by link or email, the Following menu). Rule 3a: the Match-Day Contact number dialog shows a real phone number, so it is blurred in the recording and asserted in check mode.
