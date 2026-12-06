# 168: Consent and waiver on first sign-in

**Depends on:** `119-login-account-journey.md` (sign-in and registration, `/post-login`), `121-player-hub.md`, `docs/legal/consent-wording-draft.md` (the wording, owned by the owner's lawyer).
**Status:** phase 1 built, ships OFF (2026-12-06; standards review fixes applied). Decided 2026-12-06 (owner): the screen applies to **everyone with a sign-in**; **phase 1 records and shows** (this spec's build), **enforcement in the backend is phase 2**, later; our own screen and table, not Keycloak's terms step. The wording is a draft for legal review and may not go live unreviewed: the screen ships **off** (`app.consent.enabled=false`).

## Problem & Goals

A person who registers or signs in sees other people's names. A parent is about to see (and be seen as the guardian of) a child's first name and surname, visible to other signed-in users. The owner needs the person to **accept a waiver and consent to name visibility**, once, with proof: who, which wording, when. When the wording changes, people must accept again.

**Goals**
- A consent screen after the first successful sign-in (and registration), before anything else in the product.
- A **date-stamped record on the backend** of each acceptance: person, document version, ticked boxes, time.
- Never shown again to a person who has accepted the **current** version; shown again when the version changes.
- The wording is replaceable without a code change to the screen (a versioned text), and is the lawyer's to settle.

## Non-goals

- Drafting the legal text (the draft is for review only).
- Per-club terms or per-child consent records (open question 4).
- A public terms page or a privacy notice (the screen links to them; the owner provides them).

## User Stories

- As a parent registering for the first time, I read what I am agreeing to, tick the boxes, and continue; I am never asked again unless the terms change.
- As the owner, I can show when and what each user accepted.
- As the owner, I can change the wording (after legal review) and have everyone accept it again.
- As a user who declines, I am signed out and nothing is created or shown.

## Data Model Changes

`consent_acceptance` (new migration): `id uuid pk`, `person_id uuid not null references person(id)`, `document_key varchar not null` (e.g. `PLATFORM_TERMS`), `document_version varchar not null` (e.g. `1`), `terms_accepted boolean not null`, `name_visibility_accepted boolean not null`, `accepted_at timestamptz not null default now()`, unique `(person_id, document_key, document_version)`, index on `(person_id)`. Append-only: rows are never updated or deleted by the application (a new version adds a new row). Optional columns, only if the lawyer asks for them: connection address and browser string.

The text lives with the application as a versioned file (`backend/src/main/resources/consent/platform-terms-v1.md`, with the checkbox labels in `platform-terms-v1.json`); the current version is a single setting in code. Changing the text means a new file and a bumped version.

## API Contract

- `GET /api/v1/me/consent` (any signed-in caller with or without a person): `{ required: boolean, document: { key, version, title, bodyMarkdown, checkboxes: [{ id, label }] } | null }`. `required` is true when the caller has no acceptance of the current version.
- `POST /api/v1/me/consent` `{ version, termsAccepted: true, nameVisibilityAccepted: true }` records an acceptance with the server's time. 400 unless both are true and the version is the current one; idempotent (a second post of the same version returns the first record). Logs ids only.
- `Cache-Control: private, no-store`. A caller without a `Person` yet is given one by the normal sign-in activation first (`/api/v1/me/activate`), so consent always attaches to a person.

## Rules

1. **Gate.** After `/post-login` has activated the session and before it routes anywhere, the app asks `GET /me/consent`; if `required`, it shows `/consent` and routes onward only after a successful `POST`. The gate also protects deep links: any app page asks once per session, so a returning user is never taken past it.
2. **Everyone, once per version** (decided): parents, players, managers and platform admins who have a person. Existing users see it at their next sign-in.
3. **Two ticks, both required** (wording in `docs/legal/consent-wording-draft.md`), a body that scrolls on a phone, buttons **Accept And Continue** and **Decline And Sign Out**. Decline signs out of the app and Keycloak and records nothing.
4. **Never shown again** once the current version is accepted; the check is server-side, so it follows the person across devices.
5. **Backend enforcement** (decided: phase 2, not in this build): phase 1 is the screen and the record. Phase 2 makes the API itself refuse the `/me/**` and `/manage/**` reads of other people's data with 403 `CONSENT_REQUIRED` until accepted, so a person cannot bypass the screen.
6. **Audit and privacy:** the record is read-only for managers' tooling; a platform admin report of acceptances is a later item. The consent screen shows no player data.

## UI Requirements

A full-screen page in the Hub look (`/consent`, key-less shell, phone first), the same on a desktop (a centred column). Uses the shared compact `Button` and checkboxes; no raw MUI Button. Accessible: labels bound to the ticks, the body reachable by keyboard, focus on the first tick.

## Test Plan

- Backend: version and `required` logic, idempotent POST, 400 cases, unique constraint, append-only, a new version asks again; integration test with the migration; permission test that a caller only sees and writes their own acceptance.
- UI: the gate in `/post-login` (required shows the page, accepted skips it, decline signs out), the page (both ticks required, buttons), the deep-link guard.
- Tutorials: the screen appears in P01a and P01b with the wording blurred (the plan notes this).

## Tutorials

P01a and P01b show the consent screen **faded or blurred** so the real wording is not on video (it can change before and after go-live); the narration explains what it is for without quoting it. See `docs/tutorials/plans/`.

## Acceptance Criteria

1. A person who signs in for the first time sees the consent screen before any other screen, and cannot continue without both ticks.
2. The acceptance is stored with the person, version, ticks and time, and is visible to the owner on request.
3. The same person never sees it again on any device until the version changes.
4. After a version bump, everyone is asked again at their next sign-in.
5. Declining signs the person out and records nothing.

## Rollout Notes

Build behind a setting (`app.consent.enabled`, off until the lawyer has approved the text). Existing users on production (the owner's own accounts and the stand-in demo users) see it once. Add the screen's blurred step to the P01 videos after the wording is approved.

## Decisions (owner, 2026-12-06)

1. **Who?** Everyone with a sign-in.
2. **Enforcement:** record first (the screen and the table), enforce in the backend later (phase 2).
3. **Our own screen and table**, not Keycloak's Terms and Conditions step (the date lives on our backend; a new version re-asks by itself).

## Still open (defaults used, for the lawyer)

4. **Per child or per person?** Default: per person, per version.
5. **Keep the connection address and browser string?** Default: no.
6. **Language and the text store:** English only; text in the repository (changing it is a release).
7. **Erasure (POPIA):** there is **no person delete or anonymise path** in the application today (only direct database access removes a person), and `consent_acceptance.person_id` has an FK to `person(id)` with no ON DELETE clause; nine migrations reference `person(id)`. A future erasure feature must decide, with the lawyer, whether the append-only consent record is kept (legal proof) against an anonymised person or removed with the person.
8. **A change of version during a long session** is not noticed until the page is reloaded (the read is cached for the session once a person is known); acceptable for phase 1.

## API note: the responses (as built)

`GET /api/v1/me/consent` returns `{ required, personKnown, document }` (`personKnown` is false when the caller has no person yet; the screen does not cache that answer, so a first-time visitor is asked as soon as their person exists). `POST` returns `{ documentKey, version, termsAccepted, nameVisibilityAccepted, acceptedAt }` (200), 400 on a wrong version or an untrue tick, 404 when the caller has no person. The table also refuses a row with a false tick (`ck_consent_both_ticks`).
