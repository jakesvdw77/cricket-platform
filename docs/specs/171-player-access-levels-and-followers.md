# 171: Player access levels and followers

**Depends on:** `119-login-account-journey.md` (`person_link`, main and other agents, link requests, invitations, the profile chooser), `121-player-hub-menu-and-fields.md` (the Hub menu and its areas), `145` to `148` (Hub results, ticker, stats and club info), `150-managers-and-access-grants.md` (the Access screen and the manager side of links), `165-scorer-role.md` (the pattern of a separate API tree and DTOs with no contact fields), `168-consent-and-waiver.md` (consent is append-only; parked here), `169-first-screens-for-new-people.md`, `170-welcome-email.md` (no welcome email for under-18s), `docs/standards/backend.md`, `docs/standards/frontend.md`.
**Status:** draft, decisions made 2026-12-07 (all defaults accepted; only consent for a child with their own login stays open and parked). Not planned. The tutorials P01b (player track) and the contacts guide wait for this spec.

## Problem & Goals

A player's account today is either "the player themselves" (their own login on their own record) or an agent link (a parent, guardian or cricket agent). All agents see and do the same, and a player's own login is all or nothing. That does not fit a junior: a child often has their own phone and email and wants to see their own stats, results and calendar, while the parent decides whether the child may answer availability or edit the profile. There is also no way for a grandparent, friend or scout to follow a player's results without being a contact, which would give them far more than they should have.

**Goals:**
1. **One relationship, three levels that contain each other:** **Follower** (stats and results, read only) inside **Player** (the player's own login: stats, results, calendar, plus switches the main contact controls) inside **Contact** (the main contact and other contacts: today's rights, plus inviting others). One model (`person_link` extended), not two systems.
2. **The main contact sets what a second contact or the player can see and edit**, per person, with safe presets for a junior (see stats and calendar on; answering availability, editing and inviting off).
3. **A junior can have their own login** without the parent's email being the only way in.
4. **Follow a player, by invitation only (decided 2026-12-07):** the main contact invites a person to follow, by email or by a single-use share link (for WhatsApp or a message). Nobody can ask to follow a player: a request would need the player identified by typed details, which does not work in practice and exposes juniors. Followers never appear in the profile chooser; a **Following** menu entry lists who you follow; only stats and results show.

## Non-goals

- Public profiles or public follow counts: a follower is always a signed-in person the main contact invited. Nothing about a junior is public (the junior-names rule stands).
- **A request to follow** (typed player details, an approval queue, a public or reusable follow link or QR code): left out on purpose, see Decisions. Revisit if people ask.
- Messaging, comments or likes between followers and players.
- Changing manager access (`RoleAssignment`), the club's approval of links, or what the club manager sees on Access beyond showing the new level.
- Consent and waiver for a child with their own login (still open and parked, see Decisions).
- The handover at 18 (decided, built later: see Decisions).
- A new tutorial video recorded now: P01b and the contacts guide are written after this spec is decided.

## Terminology

The UI never says "agent" (spec 119, 2026-12-06): a **contact** is a parent, guardian, cricket agent or the adult player; the one in charge is the **main contact**. This spec adds **Player** (the player's own login) and **Follower**. The code keeps `agent` internally. The three levels are called **Contact**, **Player** and **Follower** on screen.

## The levels

| | Follower | Player (own login) | Contact (not main) | Contact (main) |
|---|---|---|---|---|
| Stats and results | yes | switch, **on** | switch, on | yes |
| Calendar and schedule | no | switch, **on** | switch, on | yes |
| Answer availability | no | switch, **off** for a junior | switch, on | yes |
| Club news, gallery, messages | no | switch, on | switch, on | yes |
| Edit the profile (contact fields, photo, playing details) | no | switch, **off** for a junior | switch, on | yes |
| Club contact directory (spec 148) | no | no for a junior (as today), yes for an adult | yes (as today) | yes |
| Invite, hand over, remove contacts, set switches | no | no | no | yes |
| Appears in the profile chooser | no | yes (Player Hub) | yes (Player Hub) | yes (Player Hub) |

- **The main contact is never limited by a switch.** Switches apply to every other contact and to the player's own login. The set of switches is the rows above marked "switch": `stats_results`, `schedule`, `availability`, `updates` and `edit_profile`. Inviting is not a switch: only the main contact (and the adult player) can do it, as today.
- **A follower has a fixed set** (stats and results) and no switches.
- **Presets** when a link is created, which the main contact can change afterwards: **Contact** (every switch on), **Player, junior** (stats_results, schedule and updates on; availability and edit_profile off), **Player, adult** (every switch on, today's behaviour), **Follower** (fixed).
- **Existing links and logins keep today's behaviour** (every switch on). Only new junior logins and new followers start on their preset.

## User Stories

- As a junior with my own phone, I can sign up with my own email and see my stats, results and calendar, without using my parent's login.
- As the main contact of a junior, I decide what my child may do: I can switch availability, profile editing and club news on or off for them, and see what each other contact may do.
- As the main contact, I can give a second parent the same rights, or fewer (for example, no profile editing).
- As the main contact, I can invite a relative or friend to follow my child's stats and results by email or by a share link, see who has joined or is still invited, cancel an unused invite, and remove a follower.
- As a grandparent, I can follow a player when the main contact sends me a link or an email: I sign in or create an account, accept, and see their stats and results from a Following list, without the player appearing as one of my own players.
- As a club manager, I can see on Access who holds which level for a player, and remove any link (as today).
- As an adult player, nothing changes unless I choose to add a contact or follower.

## Data Model Changes

`person_link` (spec 119) gains the level and the switches; no second table for the relationship. Migration sketch: `backend/src/main/resources/db/changelog/v1/080-person-link-levels.sql`, with its include line in `db.changelog-master.xml`. A pg_dumpall backup is taken before it is applied in production (the standing rule).

| Column | Type | Meaning |
|---|---|---|
| `level` | `CONTACT` \| `PLAYER` \| `FOLLOWER`, not null, default `CONTACT` | existing rows become `CONTACT` |
| `can_stats_results`, `can_schedule`, `can_availability`, `can_updates`, `can_edit_profile` | boolean, not null, default true | the switches; ignored for the main contact; fixed for a `FOLLOWER` (stats and results only), enforced in code and by a check |

Constraints and changes to the spec 119 constraints:
- `level = 'FOLLOWER'` forbids `is_main`, `make_main` and any switch other than `can_stats_results`.
- **Follower scope (decided: per player, across clubs):** `club_id` becomes nullable and is required for `CONTACT` and `PLAYER`; a `FOLLOWER` row has `club_id` null. The partial unique indexes are kept (a follower is unique per `account_person_id` and `subject_person_id`).
- **The player's own login (`PLAYER`) (amended 2026-12-07 after reading the code, plan 171 Flag 1):** the child registers as their own `Person` (as any new person does) and holds a normal `PLAYER` link (`account_person_id` = the child's login, `subject_person_id` = the club's player record). `ck_person_link_not_self` is **kept**. This avoids a link where account equals player, which would break three service refusals, list the player twice in `MyPlayerAccess.list()` and need the child's login bound to the player's `Person` (not possible today: `bridgeByEmail` skips under-18s, spec 119 Decisions 16 and 17). `HeldPlayer.self()` is unchanged: an adult's own record with no link row still means full rights. The `PLAYER` level exists only for a junior's separate login (and an adult's rare second account).
- **Follower invitations (amended 2026-12-07, invite-only):** a follower is created from an `INVITED` `person_link` of `level = 'FOLLOWER'`. The main contact either invites an **email address** (`invited_email`, accepted by that verified address, as today) or creates a **share link**: a random single-use token whose **hash only** is stored in `person_link.invite_token_hash` (unique, nullable; `ck_person_link_target` allows it instead of an email or account). The link works for 14 days; the first signed-in person to accept it becomes the follower (`account_person_id` set, status `ACTIVE`) and the link stops working; the main contact can cancel an unused invite and remove a follower. There is **no** follow request: `link_request` is unchanged by this spec.
- A club manager approving a link request chooses the level (Contact by default, as today; Player for a junior's own login). Invitations (`AGENT_INVITE`) carry the `level` to create, so a main contact can invite an email as a Contact, as the Player (their child's own login) or as a Follower.

## API Contract

All `/api/v1/me/**` are authenticated and authorised from the caller's own `ACTIVE` link rows only, never from the profile the UI has loaded (spec 119). DTOs are hand-built and carry no fields a level may not see (the 165 pattern). Responses are `Cache-Control: private, no-store`.

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /me/players/{key}` (existing; its `agents` list is extended, amended 2026-12-07) | held player | the existing list of contacts now carries each link's level and switches; masked emails only for the main contact (as today). No separate `/contacts` read. |
| `PUT /me/players/{key}/contacts/{linkId}/switches` | main contact, adult player | set the five switches for one contact or the player's own login (not for a follower, not for the main contact) |
| `POST /me/players/{key}/invitations` (extends 150) | main contact, adult player | invite an email with a `level` (`CONTACT`, `PLAYER`, `FOLLOWER`) and optional preset |
| `POST /me/players/{key}/agents` (existing; gains `level` and `preset`, amended 2026-12-07 instead of a new `/invitations` path) | main contact, adult player | invite an email as a Contact or as the player's own login |
| `POST /me/players/{key}/follow-invites` | main contact, adult player | create a follower invitation: with an `email` it sends the invitation email; without one it returns a single-use share link (the token is shown once and never stored) |
| `GET /me/follow-invites/{token}`, `POST /me/follow-invites/{token}/accept`, `POST .../decline` | any signed-in, verified person | preview (the player's first name and club only) and accept or decline a share-link invitation; an unknown, used, expired or cancelled token is the same 404 |
| `GET /me/following` | any signed-in person | the players the caller follows: name, club names, a headline figure; nothing else |
| `GET /me/following/{linkId}/stats`, `GET /me/following/{linkId}/results` | the follower | the player's stats and published results, read only, built from the same services as the Hub (spec 145, 147) behind a follower-only DTO |
| `DELETE /me/following/{linkId}` | the follower | stop following (a main contact removes a follower or cancels an invite with the existing `DELETE /me/links/{linkId}`, and removes a contact or the player's own login with `DELETE /me/players/{key}/contacts/{linkId}`) |
| Existing `/me/players/**` endpoints | per level and switch | each endpoint checks one named capability on `HeldPlayer` (for example `canAnswerAvailability()`); a refused switch is 403 |

The token endpoints are not rate limited: the token is 256 bits, only the invite itself is capped (5 a day).

Followers are a separate tree on purpose: a follower's token can never reach `/me/players/**` because no `HeldPlayer` is built from a `FOLLOWER` link, so a missing check cannot leak contact, medical or profile fields.

## UI Requirements

Phone first, Player Hub look, shared compact `Button`, `CompactToggleGroup`, Title Case, no "you" in Hub copy (use the first name), `docs/standards/page-anatomy.md` section 0 checklist before the owner sees a page.

- **Profile, Contacts (extends spec 121):** the main contact sees a card per person: name, level chip (Main Contact, Contact, Player, Follower), and five switches with plain labels (Stats And Results, Schedule, Availability, Club Updates, Edit Profile). A kebab: Remove, Make Main Contact (hand over, as today). **Add** opens a short choice: Add A Contact, Add The Player's Own Login, Invite A Follower, then the email and the preset. Other contacts see names only, as today.
- **The player's own login:** the menu shows only the areas whose switch is on; an off area is hidden, not locked. A line on the Profile page tells a junior "Your contact decides what you can change" (copy to be agreed, first-name style).
- **Invite A Follower:** the main contact's Add choice opens a sheet with Share Link (shows the link once with Copy Link and Share, and the note that one person can use it for 14 days) and Send By Email. Unused invites and followers are listed under a Followers heading on the Contacts page (Cancel Invite, Remove).
- **Following (a follower's view):** a menu entry in the account menu, shown only when the person follows anyone. It lists followed players (name, club) and opens a read-only page with two areas, Stats and Results, using the existing Hub stats and results components with the player selector removed. **A person who only follows has the Following list as their Hub home**; the profile chooser still shows nothing for followers (no extra card).
- **Accepting a follow link:** `/follow/{token}` takes a signed-out person through sign-in or Create An Account (the token survives the redirect), then shows a card "Follow {first name} at {club}?" with Follow and No Thanks. There is no third choice on Find Yourself Or Your Child.
- **Club manager (Access, spec 150):** the Player accounts list shows each link's level; Remove works for any level; a manager cannot change switches (the main contact does).

## Test Plan

Per `docs/standards/testing.md`.
- **Backend unit:** `HeldPlayer` capability methods for every level, switch and preset (adult own record with no link row = full rights; junior own login on the preset; non-main contact with a switch off; main contact never limited; a follower never builds a `HeldPlayer`); level and switch constraints (follower with a forbidden switch, two main contacts, `club_id` rules).
- **Backend integration (Testcontainers):** migration `080` on a database with existing links (all become `CONTACT`, all switches on); `PUT .../switches` allowed for the main contact and refused for everyone else; an invitation with each level and acceptance by a verified email; a follower invitation by email and by share link (the token is stored hashed, single use, expires after 14 days, an unknown, used or cancelled token gives the same 404, cancelling works, a second accept of the same link is refused); `/me/following/**` returns only stats and results; the **exact JSON key set** of every follower DTO with an absence list (no email, phone, address, date of birth, medical, notes).
- **Permission matrix:** every `/me/players/**` endpoint × level × switch (like the existing exhaustive `/manage` refusal test), and a follower token against every `/me/players/**`, `/manage/**` and `/platform/**` endpoint is refused.
- **Frontend:** the Contacts card and switches, the Add choices, the Invite A Follower sheet and the share link accept page, the Following list and read-only pages, menu hiding for an own login with switches off, the follower-only Hub home, copy rules (no "you" for others, no "agent"), 375 px layout checks by eye (not testable in jsdom).
- **Not run:** Playwright end to end with a second account (needs a seeded junior with a second login; the golden path is added when the demo seed has one).

## Acceptance Criteria

1. A junior can register with their own email and, once linked, sees their own stats, results and calendar and no other area their contact has switched off.
2. The main contact can switch availability, club updates and profile editing on or off for the player's own login and for any other contact, and the server refuses the switched-off action with 403 even when called directly.
3. Existing links and adult players behave exactly as before the migration.
4. Only a main contact (or the adult player) can invite a follower, by email or share link; a share link works once and for 14 days only; nobody can request to follow a player; a club manager cannot invite a follower.
5. A follower who accepted an invitation sees stats and results only, in the Following list; the player never appears as one of the follower's own players, in the profile chooser or in the player selector.
6. No follower endpoint returns a contact detail, medical field, date of birth, note or anything outside stats and results (key-set tests).
7. A follower's token is refused on every `/me/players/**`, `/manage/**` and `/platform/**` endpoint.
8. A club manager can see each link's level on Access and remove any link.
9. Under-18 own logins receive no welcome email (spec 170 unchanged) and are not asked for consent here (see Decisions).

## Tutorials

Per `docs/standards/tutorials.md`: **P01b (joining as a player)** is written after this spec and shows a junior or adult signing in with their own email; a **contacts guide** (parent track) shows adding a second contact, giving a child their own login, switching availability and editing off, and removing someone; a **following guide** shows requesting and approving a follow and the Following list. Coverage must list every switch, every level, the request and the approval, and the Following list. P01a is unaffected. Known gap until built: all of the above.

## Decisions and open questions

Decided by the owner on 2026-12-07 (the defaults were accepted, with the notes below):

1. **Who can add a follower:** the main contact only, never the child alone, by invitation (email or share link). **Nobody can request to follow** (decided 2026-12-07: a typed-details request does not work in practice and would expose juniors). A scout or coach who is not family asks the parent. A request path (for example a reusable follow link or QR code) is parked until people ask for it.
2. **What a follower sees of a junior:** the minimum: full names inside the signed-in app only, never public and never in exports or share outputs (the junior-names rule).
3. **Scope of a follower:** per player, across clubs (decided). The follower sees stats and results from every club the player is linked to, invited by a main contact.
4. **At 18:** the player can take over the Contact level (decided); the parent may drop to Follower. The handover is **not built in this spec**; the data model allows it (change the level).
5. **Consent for a child with their own login: still open (owner not sure).** It is parked: it needs the lawyer's view and builds on spec 168 (append-only consent). Until it is decided, a junior's own login is created only on the main contact's invitation or approval, and slice 1 ships without a consent step for it.
6. **Minimum age for an own login:** none (decided). No age floor in code. A junior's own login still needs the main contact's invitation or approval.
7. **How a person who only follows is routed:** the Player Hub opens on the Following list; no extra chooser card (decided).

## Rollout Notes

- **Slice 1: levels, switches and the child's own login.** Migration `080`, `HeldPlayer` capabilities, the Contacts card and switches, invitation with a level, and the junior own-login presets. Ships behind no flag: existing behaviour is the default (all switches on). The change to `HeldPlayer.self()` is the part to build and test first.
- **Slice 2: Follow.** Follower invitations (email and share link), accept, the Following list and read-only pages, the separate `/me/following` tree. Can ship after slice 1 without changing it.
- Backup before the migration in production. No backfill beyond the column defaults.
- Roadmap: add a row for 171 with the two slices and the parked items (consent for a child, the 18 handover) when this spec is approved.
