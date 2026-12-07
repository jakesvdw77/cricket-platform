# Plan: P01b Joining as a player (your account)

**State:** Planned (waiting for the owner's review of the screens; see `docs/standards/tutorials.md` rule 1a)
**Series and chapter:** Parent and player, chapter 1 "Getting in", **player track** (the parent track is P01a) **Length target:** about 90 seconds **Viewport:** phone 390 x 844
**Audience and starting point:** an adult who plays for the club. The club has them on its books (a player record with their name and date of birth) but no account for them yet. They have been told "go to the club's address and sign up" (no invitation email).
**End state:** signed in, email verified, in the "Find your players" step with nothing linked yet (finding and linking themselves is P02b).

## Storyboard

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Intro card | "Player Guide, 1 of 15: Getting in", about 4 seconds | Series intro |
| 2 | The club's address, signed out | The club address opens on the sign-in page ("Walk out to the middle"); "New here? Create an account" is circled | Entry for someone with no account |
| 3 | Create your account | The registration form: email, password, confirm, first and last name, Create an account; the point that the email should be the one the club has for them | Registration (Keycloak, themed) |
| 4 | Verify your email | "Check your email" page; the branded verification email and its button | Email verification |
| 5 | Verified, signed in | The confirmation, then the app opens | Post-login routing |
| + | **Before you start** (the consent screen, spec 168) | The consent screen appears, with its wording **faded or blurred** so the real text is not on video; the two tick boxes and the Accept And Continue button are visible. The narration says only what it is for (agreeing to the terms and to names being visible to other signed-in users) and that it appears once | Consent (waiver and name visibility), shown once |
| 6 | Find your players | The first screen: the form to find yourself (name, date of birth), nothing linked yet | Where P02b continues |
| 7 | Close | "Next: find yourself" card | Hand-over to P02b |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| The club address when signed out | `demo.localhost:5173` (a club address) | A club address has no public home page and goes straight to sign-in. Is that the right first impression for a new player? Is there anything telling a new person what this is, or how to create an account? |
| Sign-in page | the redirect | Is "Create an account" easy to find on a phone? The Google button: does Google sign-in work for a new player and then link correctly? |
| Registration form | `/register` | The same checks as P01a (prefill, which email, privacy line, wording). For a player: does it say why the email matters? |
| Verify your email | after submitting | Wording, Resend, slow email |
| After verifying | the link in the email | Where the person lands |
| Before you start (consent) | after the first sign-in, before any other screen | **New (spec 168, not built yet).** The wording is with the lawyer (`docs/legal/consent-wording-draft.md`). Check the screen once built: two ticks, scrolls on a phone, Decline signs out, never shown again after accepting, shown again after a version change. The video is recorded only after the wording is final and the screen is built. |
| Find your players (first screen) | after sign-in | Is it clear this is "find yourself" for an adult? Wording for someone who is not a parent. Which fields are asked? |
| Landing page route | `cricketlegend.co.za` "Log in" | A player who starts at the main site must find their club first (the club finder). Is that clear? Should P01b start there instead? |

## Demo data and accounts needed

- A **demo player** account on a plus-address you control (suggested `you+demoplayer@example.com`), not yet signed up.
- An adult **made-up player record** in the demo club whose name and date of birth match what the demo player will type (the seed will create "Jamie Cole" with a made-up birth date; the demo account signs up as Jamie Cole).
- No invitation: this track is self sign-up.

## Open questions and observations (from the planner)

1. **How does an adult player find out about the product?** The club has to tell them (there is no invitation email for an adult). Would a club manager "Invite player" email (like the parent one) be a better first step, with the same link and guide? That would be a feature for the owner to decide before this video is frozen.
2. **A club address has no public page,** so a new player who opens it lands on sign-in with no explanation. Suggest a short line on the sign-in page ("New here? Create an account with the email your club has for you") or a public club home page (an item on the roadmap).
3. The same registration observations as P01a (prefill, privacy, Google).
4. **The club approves every link** (the landing page says so): after "Is this you?", an adult player waits for the club to approve. That waiting state is the main thing P02b has to show clearly; check it when reviewing.

## Obscured screens (docs/standards/tutorials.md rule 3a)

- **Consent screen (spec 168):** in the video its body (`consent-body`) is blurred, the heading, the two ticks and the buttons stay sharp; the narration says it is a one-time agreement to the terms and to names being visible to other signed-in users, and that it will not be shown again, without quoting it. In check mode the real wording is read and asserted, both ticks are required, Accept continues, and a second sign-in does not show it again.
- **Password fields:** typed as dots, never shown.

## Review log (changes made, with PR numbers)

(none yet)

## Freeze

Not frozen. When you are happy with the screens, say "P01b frozen".
