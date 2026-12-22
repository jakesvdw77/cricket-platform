# Deployment Rollout

A living checklist of what has to happen outside this repo — infra and third-party admin console
changes — before a real environment (staging, then production) works the way the code already
assumes it does. Not a spec: it gates nothing here in the repo, but it does gate whether a real
deployment actually works. Update it whenever a spec or a piece of manual local-dev setup turns up
another one of these steps — the same living-document discipline `docs/roadmap.md` and
`docs/architecture.md` already follow. Each item notes which environment(s) it's been done in so
far; nothing here should be assumed done on the server just because it's done locally.

**Production domain (reference):** `cricketlegend.co.za`. Following spec 002's own
`{slug}.yourapp.com` pattern, that implies club subdomains at `{slug}.cricketlegend.co.za` and —
recommended, not yet formally decided — Keycloak itself at `auth.cricketlegend.co.za`. Confirm
before relying on that exact hostname anywhere.

## Keycloak Setup

Everything below was discovered by hand while building and locally testing
`016-keycloak-account-provisioning.md` against the local dev Keycloak
(`cricketlegend-keycloak-dev`, `quay.io/keycloak/keycloak:24.0.3`, realm `cricketlegend`) — treat
version-specific claims as verified against 24.0.3 specifically, not assumed to hold on a newer
server without re-checking.

### Realm & client naming — decided 2026-11-13 for production

**Production: realm `platform`, public SPA client `platform-web`** (spec 002's original naming; the
client `platform-provisioning` is unchanged). Local dev keeps `cricketlegend`/`cricketlegend`, which
is why the backend defaults and `ui/src/auth/keycloak.ts` still show those: production sets
`KEYCLOAK_REALM`, `KEYCLOAK_PUBLIC_CLIENT_ID` (backend) and `VITE_KEYCLOAK_REALM`,
`VITE_KEYCLOAK_CLIENT_ID` (UI build). Google redirect URI for production:
`https://auth.cricketlegend.co.za/realms/platform/broker/google/endpoint`.

The paragraph below is the original open-decision note, kept for history.

Locally, the realm and the public SPA client are both literally named `cricketlegend` — a
pragmatic local choice, not what `002-realm-subdomain-auth.md` originally specified
(`platform-dev`/`platform-web`), and never reconciled (flagged already in `005-admin-login.md`'s
own "Flags for your review", still open). **Before provisioning a real server realm, decide the
actual production realm/client names** — reusing `cricketlegend`, adopting `002`'s original
`platform-prod`/`platform-web` naming, or something else — and update this doc plus the relevant
`application*.properties`/env var defaults once decided. Not assumed here.

### Clients to create

Two, matching the local setup:

1. **Public SPA client** (`cricketlegend` locally) — used by `ui/src/auth/keycloak.ts` for every
   real login. Standard flow enabled, PKCE (`S256`) enabled, direct access grants **should be
   disabled** in production (only enabled locally for `curl`-based diagnostic testing — turn it
   back off before going live).
2. **`platform-provisioning`** — confidential, service-account-only client
   (`backend/src/main/java/com/cricketlegend/config/KeycloakAdminClientConfig.java`'s
   `client_credentials` grant). Client authentication **on**, Standard flow **off**, Direct access
   grants **off**, Service accounts roles **on**. Under its **Service accounts roles** tab, grant
   **both** `manage-users` and `manage-clients` from the `realm-management` client — see the
   redirect-URI section below for why `manage-clients` is required too, not optional.

### Valid Redirect URIs & Web Origins — what's automatic vs. still manual

**Confirmed empirically, not just theorized:** Keycloak's matching for both settings only treats a
trailing `*` as a real wildcard — one embedded in the hostname (`http://*.yourapp.com/*`) is
matched completely literally and never matches a real subdomain. `002-realm-subdomain-auth.md`'s
ADR-03 originally planned that wildcard; it's now marked superseded there. Don't register it
expecting it to work, on this Keycloak version or, per that spec's own updated note, likely any
version.

**What's automatic today:** every club's own subdomain is registered automatically —
`ClubServiceImpl.create()`/`update()` (every update, not just a slug rename) call
`KeycloakProvisioningService.registerClubRedirectAccess(slug)`, which appends
`https://{slug}.cricketlegend.co.za/*` (redirect URI) and `https://{slug}.cricketlegend.co.za`
(web origin) to the public SPA client via the Keycloak Admin API — best-effort, idempotent, never
fails the Club write if Keycloak is unreachable.

**The `platform-provisioning` service account needs `manage-clients` for this, not just
`manage-users`.** Originally assumed unnecessary here (wrongly — see below) since `manage-users`
alone is enough for `provisionAccount`'s user-creation calls; `registerClubRedirectAccess` is a
different operation (mutating the *public SPA client's* own `ClientRepresentation`, not a user),
and Keycloak's Admin API authorizes that by the caller's granted roles regardless of which client
it authenticated as — `manage-clients` is required to fetch/update another client's redirect
URIs/web origins, full stop. Found in production-adjacent local testing: the redirect/web-origin
entries for two real clubs (`riverside`, `cbc`) were silently never registered — both had to be
added by hand in the Keycloak console — because this role was missing and the failure is
deliberately caught-and-logged rather than surfaced (the same best-effort posture that keeps a
Keycloak outage from blocking a Club write also means a *permanent* misconfiguration like this one
produces no visible symptom beyond "that club's login redirect quietly doesn't work," discovered
only when someone actually tried to log into that club's subdomain). Granting `manage-clients`
fixes new Club creates/updates going forward; any Club that predates the grant needs one no-op edit
(open it, Save changes with no changes) to retrigger registration once the role is in place.

**What's still manual, per environment, because no `Club` row represents it:**
- The root marketing domain itself — `https://cricketlegend.co.za/*` and
  `https://cricketlegend.co.za` — since platform-admin login (`/login` → `/admin`) is club-agnostic
  and can happen from the bare root domain, which `registerClubRedirectAccess` never covers (there's
  no club to trigger it).
- `http://localhost:5173/*` / `http://localhost:5173` equivalents are already present locally for
  the same reason — this isn't new, just calling out that the pattern continues in production
  under the real domain.

### Security Defenses → Headers — turned out NOT to be needed, don't touch it

Session-persistence-across-refresh was first attempted via `check-sso`'s hidden-iframe mode
(`silentCheckSsoRedirectUri`), which does need Keycloak's default `X-Frame-Options`/CSP
`frame-ancestors` relaxed to allow cross-origin framing — real infra complexity, and it turned
into a genuine dead end (a regression on `/post-login`, then an unresolved "the realm setting
doesn't seem to take effect" investigation that never got to the bottom of things).

**Resolved by not needing it at all.** `ui/src/auth/keycloak.ts` now omits
`silentCheckSsoRedirectUri`, which falls back to `check-sso`'s other mode: a plain top-level
redirect through Keycloak with `prompt=none`, no framing involved — confirmed to be exactly what
the original single-tenant Cricket Legend app already does, and it has never needed any realm
header change. **No Security Defenses/Headers change is required for this, on any environment.**
If a `frame-ancestors`/`X-Frame-Options` change is ever made for some other reason in the future,
re-check this section first — it's very likely unrelated to auth.

### Email / SMTP: the club mailbox `support@cricketlegend.co.za`

Two separate consumers send email, and **both send through the club's own mailbox, `support@cricketlegend.co.za`,
on the mail host `smtp.hmailplus.com` (switched from the owner's Google account on 2026-12-22).**

1. **Keycloak** sends verify email, forgot password and the manager invite
   (`016-keycloak-account-provisioning.md`'s `execute-actions-email` with `VERIFY_EMAIL` and
   `UPDATE_PASSWORD`). Configured by hand in the realm: **Realm settings, Email** (per realm, per
   environment; it is not in the repo). Settings in use: host `smtp.hmailplus.com`, port **587**,
   **Enable StartTLS on, Enable SSL off**, Authentication on, From `support@cricketlegend.co.za`.
2. **The backend** sends the Subscription welcome email (`017`) and, from spec 119 slice 3, the
   link-request outcome and hand-over invitation emails, through `EmailService` and Thymeleaf.
   Configured by environment variables read in `backend/src/main/resources/application.properties`
   (on the server they live in `deploy/.env`, never in git):

   | Variable | Default | Production value |
   |---|---|---|
   | `SMTP_HOST` | `localhost` | `smtp.hmailplus.com` |
   | `SMTP_PORT` | `1025` | `587` |
   | `SMTP_USERNAME` | empty | `support@cricketlegend.co.za` |
   | `SMTP_PASSWORD` | empty | the mailbox password (server `.env` only) |
   | `SMTP_AUTH` | `false` | `true` (set in the compose file) |
   | `SMTP_STARTTLS` | `false` | `true` (set in the compose file) |
   | `MAIL_FROM_ADDRESS` | `no-reply@cricketlegend.co.za` | `support@cricketlegend.co.za` (the From address must belong to the authenticated mailbox) |
   | `MAIL_FROM_NAME` | `Cricket Legend` | unchanged |
   | `WELCOME_ENABLED` | `true` | optional (spec 170): `false` stops the welcome email at a first sign-in and marks nobody as welcomed, so switching it on later welcomes only people who first sign in after that |

   Changing a value: edit `deploy/.env` on the server, then `docker compose -f docker-compose.prod.yml up -d backend`
   (about 75 seconds while it starts). Keycloak's settings are changed in its admin console and need no restart.

**Pitfalls seen on 2026-12-22.** Keycloak's "email failed" popup hides the cause; the log has it
(`docker compose -f docker-compose.prod.yml logs --since 30m keycloak | grep -i -E "smtp|Failed to send email"`,
read the last `Caused by:` line). A misspelled From domain gives `550 Sender address rejected: Domain not found`.
SSL on with port 587 gives `Unsupported or unrecognized SSL message`; StartTLS with port 465, or SSL with
the wrong port, can end in `Read timed out`. Port 587 goes with StartTLS only.

**DNS records for the mail domain (set 2026-12-22 in the HostAfrica DNS zone editor for `cricketlegend.co.za`).**
The mailbox is HostAfrica's HMailPlus (an Open-Xchange platform); its panel lists the records it expects.
Do not touch the A, `www`, `auth` and other CNAME rows: they serve the site and Keycloak.

| Type | Name | Value |
|---|---|---|
| MX (four rows) | `@` | preference 10, `mx001`, `mx002`, `mx003` and `mx004.hostafrica.xion.oxcs.net` |
| TXT (SPF) | `@` | `v=spf1 include:spf.cloudeu.oxcs.net ~all` (only one SPF record may exist; a new sender's `include:` goes into this same line) |
| CNAME (DKIM) | `mail1._domainkey` | `mail1._domainkey.hostafrica.xion.oxcs.net` (the host publishes the key) |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=none; rua=mailto:support@cricketlegend.co.za` |

Verified live on 2026-12-22 with `dig` against `ns1.host-ww.net`, and incoming mail reached the mailbox from two
Gmail accounts. Before the change the domain had one MX record pointing at the production server, which runs no
mail server, so mail sent to `support@` was lost.

**Open items.**
- Confirm SPF, DKIM and DMARC all read PASS on a mail the app sends (Gmail: open the mail, three dots, Show original).
- DMARC is in monitor mode (`p=none`). After a week or two of clean sending, tighten it to `p=quarantine`.
- Deliverability still depends on sender reputation, which a new domain has to earn. Keep the From address
  consistent (`support@cricketlegend.co.za`) and keep bulk mail off this mailbox; use a sending service for that.
- The mail host's sending limits are not documented here.

Until those are settled email is never a blocker: the app shows every status in the app regardless of email
(spec 119, Decision 13).

**Locally without sending real mail:** a Mailpit or MailHog sink on port 1025
(`docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`). The backend's defaults already point at
`localhost:1025`; point the realm's Email tab at the same sink.

### Login theme and realm checklist

The Cricket Legend login theme lives in `keycloak/themes/cricketlegend/` (README: `keycloak/README.md`;
spec 119 Part 1). It is installed per environment by copying the folder or the CI artifact
(`keycloak-theme` job in `.github/workflows/ci.yml`, built by `keycloak/package.sh`) into
`/opt/keycloak/themes/`; no backend or UI deployment is involved.

Every setting below is done **by hand in the Keycloak admin console, per environment, and must be
verified against the real realm, never assumed**. Tick a box only after looking at the real
realm; the Local column is the owner's `cricketlegend` realm on `cricketlegend-keycloak-dev`.
Version-specific wording is for Keycloak 24.0.3.

| Setting (Admin console path) | Value | Why | Local | Staging | Production |
|---|---|---|---|---|---|
| Authentication, Required actions: **Verify Email** | **Enabled** (default action stays off: the realm Verify email switch and the app invite cover it) | `email_verified` is what the backend trusts; every agent and invited manager verifies before login completes. **Owner is checking.** | [x] | [ ] | [ ] |
| Realm settings, Login: **Verify email** | **On** | the same requirement as a realm login setting. Local confirmed on 2026-10-23: **On**. | [x] | [ ] | [ ] |
| Identity providers, Google: **Trust Email** | **On**, and a Google login arrives with `email_verified: true` (slice 2). Local confirmed working 2026-10-23. | satisfies spec 119 Decision 3 for Google users | [x] | [ ] | [ ] |
| Identity providers, Google: **Store tokens** | **Off**, display name `Continue with Google`, default mappers | no Google tokens kept; no role or group mapper | [x] | [ ] | [ ] |
| Identity providers, Google: **First login flow** | `cricketlegend first broker login` (section "Google sign-in (slice 2)") | auto-links to the existing user by verified email | [x] | [ ] | [ ] |
| Google Cloud: OAuth client (Testing mode locally) with this environment's redirect URI | one client per environment | Google redirects only to Keycloak's broker endpoint | [x] | [ ] | [ ] |
| Realm settings, Themes: **Login theme** | `cricketlegend` | uses the theme | [ ] | [ ] | [ ] |
| Realm settings, Themes: **Email theme** | `cricketlegend` | branded verify, reset and invitation emails (spec 166); needs the new theme folder copied in first | [ ] | [ ] | [ ] |
| Realm settings, General: **Display name** | `Cricket Legend` | tab titles and emails; the theme's wordmark does not depend on it | [ ] | [ ] | [ ] |
| Login: **Remember me** | On | the "Remember me" checkbox | [ ] | [ ] | [ ] |
| Login: **Forgot password** | On | the "Forgot password?" link; needs working realm email | [ ] | [ ] | [ ] |
| Login: **Login with email** | On | "Username or email" | [ ] | [ ] | [ ] |
| Login: **Email as username** | On | the registration page has no username field | [ ] | [ ] | [ ] |
| Login: **Edit username** | Off | email is the identity | [ ] | [ ] | [ ] |
| Login: **Duplicate emails** | **Off** | one Keycloak user per email; the foundation of bridge-by-email | [x] | [ ] | [ ] |
| Login: **User registration** | **Off in slices 1 and 2, On in slice 3** | shows "New here? Create an account" | [ ] | [ ] | [ ] |
| Authentication, Policies, Password policy | at least 10 characters, with a number (`length(10) and digits(1)`) | the wording the registration page promises | [ ] | [ ] | [ ] |
| Realm settings, Tokens: **Default user-initiated action lifespan** | the lifetime you want the reset link to have (default is 5 minutes, which is short for an email) | the reset and verify pages say how long the link works | [ ] | [ ] | [ ] |
| Realm settings, Sessions: SSO idle / max, Remember-me idle / max | per environment (suggest 30 min / 10 h; 30 days with Remember me) | makes the checkbox mean something | [ ] | [ ] | [ ] |
| Realm settings, Security defenses: **Brute force detection** | On | the login page is now a public face | [ ] | [ ] | [ ] |
| Realm settings, Email (SMTP) | Google account SMTP for testing, a proper provider later (section above) | verify email, forgot password and the manager invite are sent by Keycloak | [ ] | [ ] | [ ] |
| Authentication, Required actions: **Terms and Conditions** | Off unless terms text is provided | an enabled action with no terms text shows a placeholder | [ ] | [ ] | [ ] |

**Wording Keycloak decides, that the theme cannot change** (spec 119 plan, "Needs the owner" 2):
after "Send reset link" Keycloak returns to the sign-in page with a green message (there is no
separate "check your inbox" page and the message cannot echo the address); the lock-out message
after too many wrong passwords is Keycloak's generic "invalid username or password" unless
permanent lockout is configured; the "Opening Google..." state is not produced.

### Google sign-in (slice 2)

Spec 119 Part 2. The app never talks to Google; Keycloak brokers it. No backend code is involved.

1. **Google Cloud console:** create an OAuth 2.0 client (Web application) named "Cricket Legend" in
   **Testing** mode (no verification needed). Add the owner's Google account under **Test users**.
   Scopes: `openid email profile` only. Authorized redirect URI (local):
   `http://localhost:8180/realms/cricketlegend/broker/google/endpoint`.
   **Result (owner, 2026-10-23):** Google rejects `http://auth.localhost:8180/...` ("Must end with a public
   top-level domain"), but accepts `http://localhost`. So for Google testing the whole login must start at
   `localhost:8180`, not `auth.localhost:8180` (Keycloak builds its addresses from the host it is browsed on):
   - **UI:** create `ui/.env.local` (git-ignored) with `VITE_KEYCLOAK_URL=http://localhost:8180` and restart Vite.
   - **Backend:** set `KEYCLOAK_ISSUER_URI=http://localhost:8180/realms/cricketlegend` in the run configuration
     and restart (tokens issued at `localhost` carry that issuer).
   - Mixing the two hosts breaks login; to go back to `auth.localhost`, delete the `.env.local` line and the
     backend setting. Users are logged out once when the host changes (the session cookie is per host).
   - Not needed in production: the real host is a public https domain (step 5).
2. **Keycloak, Identity providers, Google:** client id and secret from step 1; display name
   `Continue with Google`; **Trust Email: On**; **Store tokens: Off**; Hosted domain empty; keep the
   default mappers (email, first name, last name); no role or group mapper.
3. **Custom first-broker-login flow:** Authentication, Flows, duplicate the built-in
   `first broker login` as `cricketlegend first broker login` (the name the owner used). In the copy: set
   **Review Profile** to **Disabled**; in the *Handle Existing Account* sub-flow set **Confirm link existing
   account** and **Account verification options** to **Disabled**, then add the step **Automatically set
   existing user** inside *Handle Existing Account* (use the **+** on that sub-flow's row, not the buttons at the
   top of the page) and set it to **Required**. *Create User If Unique* and *Handle Existing Account* stay
   **Alternative**. Then in Identity providers, Google, Advanced settings set **First login flow override** to this flow.
4. **Manual test list:**
   - An invited manager signs in with Google: same Keycloak user (same `sub`), lands in `/manage`, one Person.
   - An unknown email signs in with Google: lands on `/welcome`, never `/manage` or `/admin`.
   - An existing password user signs in with Google: keeps the same `sub`, no second account or Person.
   - Cancelled consent: themed error page with a way back to sign in.
   - A section-scoped manager is not swallowed by `/welcome` (they keep today's `/admin` behaviour).
   - A Google login arrives with `email_verified: true` (tick the Trust Email checklist row).
5. **Production note:** the realm name appears in the redirect URI
   (`https://auth.<root-domain>/realms/<realm>/broker/google/endpoint`), so the production realm name
   must be settled before the production Google client is created. One Google client per environment;
   the consent screen needs privacy-policy and terms URLs before production use.

### Known local-only caveat, not applicable to a real server

The local dev Keycloak container (`cricketlegend-keycloak-dev`) was started via a bare
`docker run` with no compose file and **no mounted volume** — its realm lives in the container's
own filesystem. Every admin-console change described above (including the Security
Defenses/Headers one) is lost if that specific container is ever removed or recreated, and has to
be redone by hand. A restart (`docker restart`) keeps it.

- **Before recreating the container, export the realm first:** Admin console, realm
  `cricketlegend`, Realm settings, Action, **Partial export** (include groups, roles and clients),
  and keep the file. Or take a zero-risk copy of the whole data folder:
  `docker cp cricketlegend-keycloak-dev:/opt/keycloak/data ./keycloak-data-backup`.
- **Safe ways to get the theme in** without recreating anything: `docker cp keycloak/themes/cricketlegend
  cricketlegend-keycloak-dev:/opt/keycloak/themes/` then `docker restart cricketlegend-keycloak-dev`
  (`keycloak/README.md`, option A).
- **`docker-compose.keycloak.yml`** (repo root) starts a *new* container `cricketlegend-keycloak`
  (same image `quay.io/keycloak/keycloak:24.0.3`, same `8180:8080`, `start-dev`) with a **named
  volume** for the realm data and the theme bind-mounted read-only, so this class of loss does not
  recur. It starts empty: import the exported realm into it. Stop the old container first (same
  port).

A real server deployment should use a proper persistent Keycloak install (or realm-export/import
as part of provisioning) — worth deciding how before the first real server realm is created, not
after.

## Production rollout

Decisions (owner, 2026-11-13): v2 **replaces** the legacy app (legacy data is not migrated; take a
final backup first). One shared Keycloak with separate realms (v2, `quizmaster`). **Caddy** is the
front door (certificates per hostname, no wildcard DNS). Images live on `ghcr.io`. The beta club is
`irene` (Irene limited section, Veterans): `irene.cricketlegend.co.za`.

### The server as found (2026-11-13, read-only inspection of 102.210.146.217)

Ubuntu 24.04, **1 CPU, 1.9 GB RAM** (about 470 MB free, swap in use), 48 GB disk. Running: legacy
backend and Postgres 16, Keycloak 24.0.3 in `start-dev` on 8443 (own Postgres; realms `master`,
`cricketlegend`, `quizmaster`; `/opt/keycloak`), QuizMaster backend and UI at
`quiz.cricketlegend.co.za` (database `quizmaster` inside the legacy Postgres; compose in
`/root/cricketlegend/quizmaster/quizmaster`), and `edge-proxy`, an nginx passing port 443 through by
hostname (`/opt/edge-proxy`). The legacy UI container has been stopped since 2026-11-11.

Found while looking, to fix as part of the rollout:
- **Keycloak's HTTPS certificate (`/opt/keycloak/certs`) expired 2026-06-21** and nothing renews it.
  QuizMaster logins are probably broken today. The certbot certificates (root, `quiz`) renew by
  timer and are valid to 2026-12-14.
- QuizMaster's backend expects tokens from `https://cricketlegend.co.za:8443/realms/quizmaster`
  and its UI has the Keycloak address baked in. Moving Keycloak to `auth.cricketlegend.co.za`
  means changing both.
- Legacy compose files and shell history hold plaintext passwords: **rotate after cutover**.
- **Memory is the risk.** Upgrade to 4 GB RAM and 2 CPU before cutover (keep the same IP).

### Files in this repo

`backend/Dockerfile`, `ui/Dockerfile` + `ui/nginx.conf`, `deploy/Caddyfile`,
`deploy/docker-compose.prod.yml`, `deploy/postgres-init.sh`, `deploy/.env.example`,
`.github/workflows/publish-images.yml` (builds and pushes both images to `ghcr.io`).
None of this has been run on the server yet; the compose file assumes a fresh stack and must be
adapted to the existing Keycloak and QuizMaster during step 5.

### DNS (AfriHost, nameservers `ns1/ns2.host-ww.net`)

Done 2026-11-13: `irene`, `www` and `auth` are CNAMEs to `cricketlegend.co.za` (A `102.210.146.217`);
no wildcard. Each new club needs its own record (or one `*` record) plus its hostname added to
`CLUB_HOSTS` in the server's `.env`. Email DNS (SPF, DKIM, DMARC) comes with the email provider.

### Order of work

1. **Back up first** (on the server, before touching anything): dump the databases
   (`cricketlegend`, `quizmaster` from `cricketlegend-db`; `keycloak` from `keycloak-postgres`, which
   holds every realm with its users and passwords), copy `/root/cricketlegend/*/uploads`,
   `/opt/keycloak`, `/opt/edge-proxy` and the compose files, and take a provider snapshot. Download
   the dumps off the server. **Done 2026-11-13** in `/root/backups/20261113-1137/` (restore tested
   into throwaway databases: `quizmaster` 21 tables, `keycloak` 3 realms). The database dump is the
   real safety net. Optional extra, by hand in the admin console (it needs the admin login): a
   **Partial export** JSON of the `quizmaster` realm (Realm settings, Action, Partial export, include
   clients, groups and roles). It is portable but does not include user passwords.
2. **Resize the server** (4 GB RAM, 2 CPU, same IP). Confirm with `nproc` and `free -h`.
3. **Names (decided):** realm `platform`, client `platform-web`. Set the four `VITE_*` repository
   variables for the image build: `VITE_ROOT_DOMAIN=cricketlegend.co.za`,
   `VITE_KEYCLOAK_URL=https://auth.cricketlegend.co.za`, `VITE_KEYCLOAK_REALM=platform`,
   `VITE_KEYCLOAK_CLIENT_ID=platform-web`.
4. **Publish images:** run "Publish images" in GitHub Actions; check both appear under the
   repository's Packages. Make the packages readable by the server (a deploy token, or public).
5. **Stand v2 up** on the emptied server (2026-11-13: all old containers stopped by the owner's
   decision, nothing removed; legacy is retired and QuizMaster, a family hobby app, is paused and can
   return later against the new Keycloak address). A clean Keycloak in production `start` mode behind
   Caddy (`KC_PROXY=edge`, `KC_HOSTNAME=auth.…`) with only the `platform` realm; create the v2 realm, the public client, and `platform-provisioning` with
   `manage-users` and `manage-clients`; complete the realm checklist table above.
6. **Media folder:** create `/srv/cricketlegend/media` and `chown 10001:10001` it (the backend runs
   as user 10001; a root-owned folder is why uploads fail).
7. **Cutover:** stop `edge-proxy`, start Caddy on 80/443, point QuizMaster at the new Keycloak
   address and rebuild its UI, retire the legacy backend and database, create the Irene club and
   its manager invite, run the smoke test (sign-up, sign-in, upload a logo, email).
8. **After:** rotate every password that sat in the old compose files, remove the deploy SSH key,
   schedule backups (database dumps and the media folder), move email off Google SMTP, and add
   a health check for the backend (there is no actuator endpoint yet).

**Rollback:** until step 7, the old stack is untouched. At step 7 keep the old compose files and
backups; to roll back stop Caddy, start `edge-proxy` again, and restore the old containers.

### Environment variables

The full list, with where each comes from, is `deploy/.env.example`; it is copied to
`deploy/.env` on the server only and never committed.

`CONSENT_ENABLED` (default `false`, spec 168) switches on the first-sign-in consent screen. Leave it
`false` until the lawyer-approved text has replaced every placeholder in
`backend/src/main/resources/consent/platform-terms-v1.md` (the backend logs a WARN at startup if it
is enabled while placeholders remain). When switched on, existing users see the screen at their next sign-in.

## Logs: Loki and Grafana

`deploy/docker-compose.prod.yml` runs Loki (stores the backend's logs, kept 14 days, memory cap 512 MB) and Grafana (search and dashboards, cap 256 MB). The backend ships its logs to `http://loki:3100` (`LOKI_URL`). Neither is on the internet: Grafana listens on the server's `127.0.0.1:3000` only.

- **First time:** add `GRAFANA_ADMIN_PASSWORD=<a long random password>` to `deploy/.env` on the server (the stack will not start without it), then `docker compose -f docker-compose.prod.yml up -d loki grafana backend`.
- **Open Grafana from your Mac:** `ssh -L 3000:127.0.0.1:3000 root@<server>`, then browse `http://localhost:3000` (user `admin`). Explore, pick the Loki data source, and search by the `app`, `level` and `logger` labels.
- **A public address** (for example `grafana.<domain>`) needs a DNS record and a Caddy block with its own login in front; not set up on purpose.
