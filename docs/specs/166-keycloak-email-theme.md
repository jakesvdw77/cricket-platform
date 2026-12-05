# 166: Keycloak email theme (branded account emails)

**Depends on:** `119-login-account-journey.md` and `120-manager-theme-alignment.md` (the `cricketlegend` Keycloak theme, login type only today), `164-team-manager.md` and `165-scorer-role.md` (the invitation flow that triggers these emails through `provisionAccount`, spec 016).
**Status:** draft, owner brief 2026-12-05 ("the Keycloak email themes look terrible").

## Problem & Goals

Every new team manager, scorer, agent and club manager first meets the platform through a **Keycloak** email, not ours. Today it is the stock plain-text-looking message: subject "Update Your Account", body "Your administrator has just requested that you update your Platform account by performing the following action(s): Verify Email, Update Password", a blue underlined "Link to account update". It names the realm ("Platform"), not the product, uses admin-console wording, and looks nothing like the application emails (`backend/src/main/resources/templates/email/base-layout.html`) or the login pages. It undermines the invitation it follows and breaks a tutorial video's first scene (`docs/tutorials/01-team-manager-guide.md`).

**Goals**
- A Keycloak **email theme** in the same `cricketlegend` theme folder: the same look as the application emails (green header with the product name, white card, one button, footer), for every email Keycloak sends.
- Friendly, product wording: "Cricket Legend", never "Platform" or "administrator"; required actions in plain words ("verify your email address", "choose a password"); one clear button.
- A plain-text part for every email (the stock structure keeps one), so clients that block HTML still work.
- No change to behaviour: links, expiry and actions are Keycloak's.

## Non-goals

- Per-club branding of these emails (one realm, one product look; per-club logos are a later spec).
- Translations other than English (`locales=en`, as the login theme).
- Replacing the application's own emails (Thymeleaf) or moving them into Keycloak.
- The admin and account consoles.

## User Stories

- As a new team manager, I receive an email that looks like it comes from Cricket Legend, tells me what to do in one sentence, and has one button.
- As a club manager, I recognise the same look in password reset, verify email and update-account emails.
- As the owner, I can record a tutorial whose email scene looks professional.

## Data Model Changes

None. A realm setting selects the theme (see Rollout Notes).

## API Contract

None.

## Rules

1. **Theme location.** `keycloak/themes/cricketlegend/email/`: `theme.properties` (`parent=keycloak`, so untouched templates keep working), `html/template.ftl` (the layout), `text/template.ftl`, and `messages/messages_en.properties`. Override a per-email `.ftl` only where the layout and messages cannot do it, with a comment at its top saying why (as the login theme's rule).
2. **Layout.** The header is the product name "Cricket Legend" on the primary green (`#2f6e4f`, `ui/src/theme.ts`), a white card 480 px wide on `#f4f6f5`, body text `#14231c`, 15 px, one **button** (green, white text, 12 px by 24 px) for the link, the expiry line in the secondary colour, and the footer line used by the application emails. Inline styles and table layout only (email clients), no web fonts, no remote images, no JavaScript.
3. **Wording** (English, no em dashes, UK spelling): the product name replaces `${realmName}` everywhere it is shown. For the update-account email: subject "Finish setting up your Cricket Legend account"; body "Your account is ready. Choose Set Up My Account to {verify your email address and choose a password}. The link works for {12 hours}. If you were not expecting this, you can ignore this email and nothing will change." The list of actions is joined in plain words from `requiredAction.*` messages overridden in this theme. The same voice for verify email, password reset, email-test and any other Keycloak email in the stock theme.
4. **Plain text** mirrors the HTML content, link on its own line.
5. **Theme is selected per realm**: realm settings, Themes, **Email theme** = `cricketlegend` (set by hand in the Keycloak admin console on each environment; a realm export would carry it). Not set by code.
6. **Packaging.** `keycloak/package.sh` already zips the whole theme folder; the email type is included with no script change (checked), and `keycloak/README.md` is updated (it currently says "a login theme only").

## UI Requirements

Mobile-first like every email: single column, 480 px maximum width, the button at least 44 px tall, readable at 320 px. A static preview `docs/mockups/keycloak-email-theme-round1.html` shows the update-account, verify-email and password-reset emails before the theme is copied into Keycloak.

## Test Plan

- **Manual (the tier for a Keycloak theme, as 119):** copy the theme into the local Keycloak container, set the realm Email theme, trigger each email (admin console "Credentials" actions: Reset password, Send email to verify; and a platform invitation with required actions), read them in Gmail and on a phone width.
- **Static:** the preview file renders with no remote requests; the `.ftl` has no unclosed directives (`package.sh` still builds).
- No automated backend or UI tests.

## Acceptance Criteria

1. The update-account, verify-email and reset-password emails arrive branded as in Rule 2, with the wording of Rule 3, and one button.
2. The product name, never "Platform" or "administrator", appears in subject and body.
3. A plain-text alternative exists for each.
4. Links work and expire as before.
5. `./package.sh` builds with the email type included; `keycloak/README.md` describes it.

## Rollout Notes

Copy to the local container with `docker cp keycloak/themes/cricketlegend/. cricketlegend-keycloak-dev:/opt/keycloak/themes/cricketlegend/` (no restart needed in dev mode), then set Email theme in the realm settings. **Production:** unzip the new `keycloak/dist/cricketlegend-login-theme.zip` into `/opt/keycloak/themes/` on the server (or mount the folder), restart Keycloak only if theme caching is on, then set the realm's Email theme in the admin console; add that row to the realm checklist in `docs/deployment.md`.

## Open questions (defaults used)

1. Sender name: today "Cricket Legend" via the realm's SMTP "From display name" (already set). No change.
2. A footer link to support (`support@cricketlegend.co.za`), as the application emails: yes.
