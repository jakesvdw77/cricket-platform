# Plan: Player course (P01p Joining as a player, P02p Find yourself)

**State:** Planned (2026-12-09), waiting for the owner's answers to the open questions and for the screens to be walked (`docs/standards/tutorials.md` rule 1a).
**Series and chapter:** the **Player** course (card 3 in the Guides area, spec 173). It replaces the older player-track plan `P01b-joining-as-a-player.md` (kept for its review checklist, now superseded) and the roadmap's P02b. Named **P01p** and **P02p** so they do not clash with the parent video "P01b New to the club".
**Audience and starting point:** an adult who plays for the club and has no account, or a player whose email the club already holds. They were told "go to the club's address and sign up" (an adult gets no invitation email today).
**End state:** signed in, linked to their own player record (or waiting for the club to approve), on their own Player Hub, ready for the shared videos.

## The course (what the Player card shows)

| Step | Video | Source |
|---|---|---|
| 1 | **P01p Joining as a player** (about 90 s) | new |
| 2 | **P02p Find yourself** (about 120 s) | new |
| 3 | Every week | shared from the Parent course (`alsoIn`, step 3) |
| 4 | After the game | shared from the Parent course (`alsoIn`, step 4) |
| Bonus | The desktop tour | shared from the Parent course (`alsoIn`, bonus) |

Not shared (owner, 2026-12-08): Who can help (a parent topic) and Your child's profile and home. A player's own profile and Hub tour is covered in P02p's last chapter; a longer Hub tour is a decision for the owner (open question 3).

## P01p storyboard: Joining as a player (phone 390 x 844)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Title card | "Joining as a player", "Player Guide, 1 of 4" | Series intro |
| 2 | The club's address, signed out | Straight to the sign-in page; Create an account circled | Entry for someone with no account |
| 3 | Create your account | The registration form (email the club has for you, password, name); password shown as dots | Registration |
| 4 | Verify your email | Check your email page; the branded email and its button | Email verification |
| 5 | Signed in | The app opens on Find Yourself Or Your Child with its two choices | Post-login routing (spec 169) |
| 6 | Choose I Am A Player | The button is tapped; hand-over to P02p | The choice |
| 7 | Closing card | "Next: find yourself" | Hand-over |

The consent screen (spec 168) ships off and is not in the video until the lawyer's text is live (rule 3a: its body is blurred, the ticks and buttons stay sharp).

## P02p storyboard: Find yourself (phone)

| # | Screen or step | What the viewer sees | Function shown |
|---|---|---|---|
| 1 | Title card | "Find yourself", "Player Guide, 2 of 4" | |
| 2 | Your own details | After I Am A Player: "No player found" for the email, the form for your own name, date of birth (blurred) and club; the line that the club approves every link | Link request for yourself (spec 119 3B, 169) |
| 3 | Send the request | "Thanks, the club will review this", See My Requests; the waiting status | Request sent, waiting |
| 4 | The club approves | The club manager's Approve is done in the demo database (not shown, one line of narration) | Club approval |
| 5 | Back in | Sign in again or Check Again; Player Hub opens on the player's own record | Linked, own Hub |
| 6 | A short tour of the player's own Hub | Home, the menu, Details and Cricket Skills, in a few seconds each | Own profile |
| 7 | **If the club already has your email** (chapter) | "We found these on record for your email. Untick any that are not yours." The player ticked, Confirm, "You now manage" wording check below | Email match shortcut |
| 8 | Closing card | "Next: every week" | Hand-over to the shared videos |

## Review checklist for the owner (the real screens, on the demo club)

| Screen | Where | Check |
|---|---|---|
| Club address, signed out | `demo.localhost:5173` | Does a new player know what this is and where to start? |
| Sign-in and registration | the redirect, `/register` | Create an account easy to find on a phone; which email to use is said |
| Find Yourself Or Your Child | after verifying | I Am A Player is clear; the line that the club approves; for a person who is only a scorer or manager the new Check Again note |
| No player found (player wording) | I Am A Player | Wording for an adult ("your own details"); which fields are asked |
| Request sent, My Requests | after sending | Waiting state is clear; what happens next |
| "You now manage Jamie C." | after the email-match Confirm | **Copy problem to decide:** an adult linking themselves is told "You now manage ...". Should it say "You are now linked as ..." for a player? |
| The player's own Hub | after approval | Is it clear this is their own record, not a child's? Copy rule: first name only |

## Demo data and accounts needed

- A **demo player account** on a plus-address you create and verify, for example `jakesvdw77+player-demo@gmail.com` (suggested name **Jamie Cole**, shirt 10, already on the demo club's books with no email and a date of birth). The video types those details in the request form, so the account must not be signed up beforehand.
- For chapter 7, a second adult on the books **with the demo email on file** (suggested **Pat Rivers**, shirt 11), so the email match fires.
- A reset script (like `demo-reset-p01b.sh`) that removes the demo player's login and link so the take can be repeated.

## Open questions and observations (from the planner)

1. **Do juniors with their own login belong in this course?** A junior can have their own sign-in (access levels, spec 171; the demo has Riley's own login). This plan covers adults only. Say if the course should also say what a junior sees (for example one extra video or a chapter).
2. **Is there a Welcome video for the Player course?** The Parent course opens with step 0 "Welcome". The plan above has none; the Player card would start at P01p. Do you want the same Welcome, or a short player-specific one?
3. **Hub tour:** P02p chapter 6 is a few seconds. A fuller player Hub tour (Details, Cricket Skills, my stats) could be a third own video. The shared "Every week" and "After the game" already show polls, matches and results.
4. **Copy:** "You now manage ..." is wrong for an adult linking themselves (checklist above). If you agree, it is a small fix (a `who` flag already exists on the page) to include in PR #210.
5. **An adult has no invitation email.** The video says "the club tells you to sign up". A club manager "Invite player" email (like the parent one) would make this smoother; it is a feature for the owner to decide, not part of this plan.

## Obscured screens (rule 3a)

- Dates of birth: blurred wherever they show (the request form).
- Password fields: dots.
- Consent screen: only when the platform has it on; body blurred.

## Review log (changes made, with PR numbers)

(none yet)

## Freeze

Not frozen. When the screens are walked and you are happy, say "player course frozen".
