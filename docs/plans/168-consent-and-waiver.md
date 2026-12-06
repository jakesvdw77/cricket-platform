# Plan 168: Consent and waiver on first sign-in (phase 1: record and show)

Implements `docs/specs/168-consent-and-waiver.md` (decided 2026-12-06). Phase 2 (backend enforcement with 403 `CONSENT_REQUIRED`) is out of this plan.

## Slices (built by backend-builder and frontend-builder in parallel against the API in the spec)

**A. Backend (backend-builder)**
1. Migration (next number, `new-migration` skill) `consent_acceptance` exactly as the spec; append-only; unique `(person_id, document_key, document_version)`.
2. Domain `ConsentAcceptance`, repository, `ConsentService` (+ impl): current document from `backend/src/main/resources/consent/platform-terms-v1.md` and `platform-terms-v1.json` (title, checkbox labels; body is the approved-or-draft wording, `docs/legal/consent-wording-draft.md` is the source of v1 until the lawyer replaces it); the current version is one constant; `required` is false when `app.consent.enabled` is false (default false, env `CONSENT_ENABLED`) or the caller has no person yet.
3. `MeConsentController` `GET/POST /api/v1/me/consent` (hand-built DTOs, `Cache-Control: private, no-store`, caller resolved from the token, a suspended person 403 as elsewhere); POST is idempotent, 400 unless both ticks are true and the version is the current one; INFO log with ids only; never log the text or ticks beyond booleans.
4. `backend/openapi/openapi.yaml` by hand; a note in `docs/standards/backend.md` (append-only record, the setting).

**B. Frontend (frontend-builder)**
1. `ui/src/api/consentApi.ts` (read, accept, keys; no retry on 4xx; a failed read must not lock the user out of the app: treat an error as not required, with a console warning).
2. `ui/src/pages/view/ConsentPage.tsx` at `/consent` (Hub look, key-less shell, phone first, a desktop centred column; the markdown body rendered safely (no raw HTML) and scrollable; two ticks bound to labels from the API; buttons **Accept And Continue** (enabled when both ticked, posts, then goes to `returnTo` or `/post-login`) and **Decline And Sign Out** (signs out of the app and Keycloak, records nothing); shared compact `Button`).
3. The gate: in `PostLoginRedirect` after the session is activated and before routing; and a `ConsentGate` around the authenticated route groups in `App.tsx` so a deep link cannot skip it (asks once per session, cached; public pages, `/login`, `/register`, `/post-login`, `/consent`, `/guides` are excluded).
4. Stories where the pattern asks; UK spelling, no em dashes.

**C. Tests (on the owner's word, after the build), standards review, full runs, PR, deploy**: per the spec's Test Plan. The deploy ships the screen **off**; turning it on needs the lawyer's approved text.

## Flags
- The setting is read by the backend only; the UI follows `required`.
- Tutorial videos P01a and P01b need the screen built and the wording final before they are recorded.
