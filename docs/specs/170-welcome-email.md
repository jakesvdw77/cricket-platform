# 170: Welcome email after a person's first sign-in

**Depends on:** `119-login-account-journey.md` (registration and first sign-in), `167-tutorial-guides.md` (the guides pages), the shared email layout (`backend/src/main/resources/templates/email/base-layout.html`).
**Status:** decided 2026-12-06 (owner: everyone at first sign-in; the parent guides are the default link); wording and the consent ordering still on their defaults. Original brief 2026-12-06 (noticed while walking the registration journey: nothing is sent once a person has registered). Scheduled after the next deploy and before the tutorial videos.

## Problem & Goals

A person registers, verifies their email and lands in the app, and then has **no email of their own to come back to**: no link to the site, no pointer to the guides, no support address. The only emails they hold are the verification message and, for a parent, the invitation.

**Goals:** one short **welcome email**, sent once, the first time a person signs in, with the website, where to find the guides for their situation, and how to reach support.

## Non-goals

- Marketing or newsletters; this is a single transactional message.
- A welcome for the people a club manager invites by email (team manager, scorer, agent invitation): they have their own invitation emails, which already link a guide. (If the same person later signs in for the first time, they still get this one.)
- Translations, per-club branding of the message (the product look only), unsubscribe handling (one-off transactional).

## User Stories

- As a new parent, I get an email after I register that tells me where to log in again, where the how-to videos are, and who to write to.
- As a new club manager or team manager, I get the same with the guides for my role.
- As the owner, I know each person is welcomed exactly once, and a failure to send never blocks anyone from signing in.

## Data Model Changes

`person.welcome_sent_at timestamptz null` (new migration). Set in the same transaction that decides to send, so a repeat or a race cannot send twice; the existing sign-in lock (`SignInLock`) already serialises a login's first requests.

## Rules

1. **Trigger:** the first time a person is **attached to a login**: when `POST /me/register` creates a self-registered person, or when an existing person (made by a club, for example a player record or an invited manager) is bridged to the login by email at first sign-in. Both are the same event: the person's `keycloak_user_id` is set for the first time. People who already have a login when this ships are not sent one (the migration sets their `welcome_sent_at` to the migration time, marking them as welcomed, and the trigger is "first attach").
2. **Sent after the transaction commits, never throws:** a delivery failure is logged (ids and the error class only) and does not affect sign-in, exactly like the other app emails. `welcome_sent_at` is set when the send is **attempted**, so a failing mail server cannot cause a resend loop.
3. **Content** (in the shared layout, UK spelling, no em dashes): a short greeting by first name; one sentence on what Cricket Legend is; a button **Log In To Cricket Legend** (the front page with its Log in dialog already open, `/?login=1`, because a new person has no club address to hand; changed after the owner's fresh walk of the parent journey, 2026-12-06); the guides: **Watch The Guides** linking to `/guides?for=<role>` where the role is chosen from what is known at that moment (a person with a manager profile: club manager; a team manager or scorer assignment: that guide; everyone else: parent, since a new person has nothing linked yet), and a plain "all guides" link; one line that the club approves every link between a parent or player and a player; the support address (`app.mail.support-address`) as a mailto link and written out.
4. **Setting:** `app.welcome.enabled` (env `WELCOME_ENABLED`, default `true`), so it can be switched off without a release if needed.
5. **Subject:** "Welcome to Cricket Legend". **From:** the platform's normal sender.
6. **Privacy:** no player names, no child information, no club-specific details beyond the club name when the person is a club's own manager; the greeting uses only the person's own first name.

## API Contract

No endpoint.

## UI Requirements

None (an email, designed in the shared layout; a preview in `docs/mockups/`).

## Test Plan

Unit and integration: first attach sends once (register and bridge); a second sign-in sends nothing; two simultaneous first requests send once; a person with `welcome_sent_at` set never gets another; a mail failure does not fail the sign-in; disabled setting sends nothing; the content (name, the guides link per role, support address, no child names); rendered through the real template (the layout test pattern).

## Tutorials

The welcome email is a scene in P01a and P01b (rendered from the template, like the invitation). The guides it links to are the series in `docs/tutorials/roadmap.md`.

## Acceptance Criteria

1. A person who registers and signs in for the first time receives one welcome email with the site link, a link to the guides for their role and the support address.
2. Signing in again, or on another device, sends nothing.
3. A mail failure never blocks sign-in.
4. Existing users are not sent one when this ships.

## Rollout Notes

Backend deploy with the migration; no UI change. The guide pages it links to must already be live (they are).

## Guides link (owner, 2026-12-06)

The email must make the tutorials easy to find: **Watch The Guides** is a prominent button (to `/guides?for=<role>`) directly under the opening sentence, and under it the guides address is **written out as visible text and as a link** (for example `https://cricketlegend.co.za/guides`), with a line that the guides are short videos and need no sign-in. The rendered HTML must contain the written-out address (asserted in the tests).

## Decisions (owner, 2026-12-06)

1. **Who gets it:** everyone, at their first sign-in (parents, players, managers, team managers, scorers).
2. **Which guides:** the parent guides by default (`/guides?for=parent`), with a plain "all guides" link beside it; a person known to be a club manager, team manager or scorer at that moment gets their role's guides instead.

## Still open (defaults used)

3. **Order with the consent screen:** sent at first sign-in, before the person has accepted the terms.
4. **Wording:** the draft in Rule 3, for the owner to edit before it is built.
5. **Sender and reply-to:** the platform's normal sender with the support address as reply-to.
