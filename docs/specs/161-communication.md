# 161: Communication (messages from managers to players)

**Depends on:** `001-tenancy-identity-model.md` (club, section tree, player), `035-section-scoped-access.md` (`AccessService.sectionIdsFor`, section closure), `079-manager-shell-and-overview.md` (the People > Communication menu entry and the Notifications wording this spec replaces), `119-login-account-journey.md` (held players, `PersonLink`, `MyPlayerAccess`), `148-player-hub-club-info.md` and `157-photo-gallery.md` (the held-player `/api/v1/me/players/{key}` authorisation and server-paged Hub lists), `150-managers-and-access-grants.md` (permissions and built-in roles), `docs/standards/page-anatomy.md`, `docs/standards/backend.md`, `docs/standards/frontend.md`, `docs/standards/design-system.md`.
**Status:** approved by the owner 2026-11-29 (the defaults of the five open questions were accepted, see the end). Mockups: <https://claude.ai/artifact/CvYgSTVwK7Me7yLWRrCvBo> (source `communication-mockups.html`, kept in the session scratchpad; copy it to `docs/mockups/` when the spec is approved).

## Problem & Goals

Managers have no way to tell people anything inside the platform. `/manage/communication` is an empty "Coming soon" screen, the header bell opens another empty one at `/manage/notifications`, and parents and agents learn about kit, nets and venue changes outside the system. This spec builds the first version: a manager writes a short plain-text message to the whole club, a section, a team or one player, and the people looking after those players read it on the player's page in the Player Hub.

**Goals**
- A manager sends a message (a **subject** and **plain text**) to **Whole Club**, a **Section**, a **Team** or a **Player**, limited to what their access allows.
- Anyone with access to a player (an agent, a parent, or a player with their own login) sees every message that applies to that player, newest first, with unread messages marked, and opening one marks it read **for that player**.
- The manager sees who it reached and how many have read it ("Read by 31 of 42").
- A message can be deleted (with a confirm step) and then disappears from every inbox.
- Every list, on both sides, is **paged on the server**, 20 to a page.
- Communication **replaces** the Notifications entry: that route and its placeholder go.

## Non-goals

- **Email, push, SMS or WhatsApp.** In-app only (owner, this spec). Sending outside the app is a later spec; the data model keeps one row per message and per recipient so a delivery channel can be added without reshaping it.
- **The header bell as an inbox** (counts, a dropdown of unread). Later, per spec 079's decision. This spec only repoints the manager bell to Communication (see UI requirements).
- **Replies, threads, attachments, images, formatting, links that render.** Plain text only.
- **Editing a sent message.** Delete and send again.
- **Scheduling a message for later**, drafts, templates, and message categories.
- **Messaging an arbitrary person** (a coach with no player, a sponsor). The audience is always players; agents and parents are reached through their players.
- **Per-guardian read state.** Read is per player (owner decision). A second parent of the same child sees a message as read once anyone with access to that player opened it.
- **Players who join after a message was sent** do not receive it (recipients are fixed at send time, see Data Model).

## User Stories

- As a **manager with Send access**, I can write a message with a subject and text and send it to the whole club, one of my sections, one of my teams or one player, so that the people involved hear about it without leaving the platform.
- As a **section manager**, I am offered only the audiences my access covers (my sections and beneath, their teams and players), and never "Whole Club", so that I cannot message people outside my area.
- As a **manager with View access**, I can see every message sent into my sections, including ones other managers wrote, so that I know what the parents have been told.
- As a **manager**, I can see for each message how many of its players have read it, so that I know whether it landed.
- As a **manager**, I can delete a message after confirming, and it disappears for everyone, so that a mistake or an out-of-date notice does not linger.
- As an **agent or parent**, I can open a player's Notifications in the Hub and read everything that applies to that player (club, section, team and direct messages), so that I miss nothing.
- As an **agent, parent or player**, I see unread messages highlighted in the list, open one to read it in full (which marks it read), can mark everything read in one go, and can search the full history of messages, so that I can tell what is new and read long messages comfortably.
- As a **player with my own login**, I see the same messages for myself, so that I can manage them myself.

## Rules (decided)

1. **Audiences.** `CLUB` (every active player of the club), `SECTION` (players tagged to that section **or any section beneath it**, via `PlayerSection` and the section closure), `TEAM` (the team's squad for the club's current season, `TeamSquadMember`), `PLAYER` (one player). Inactive players are never recipients.
2. **Recipients are fixed at send time.** The server resolves the audience to a list of players when the message is sent and stores one `message_recipient` row each. A player added later does not receive earlier messages; a player who leaves the team or section keeps messages they already had. If the audience resolves to **no players** the send is refused (400, "There is nobody to send this to").
3. **Plain text.** Subject: required, 1 to 120 characters. Message: required, 1 to 2,000 characters. Both are trimmed and stored and shown exactly as typed; the Hub renders the body as text with line breaks kept, never as HTML or Markdown, and never turns text into links.
4. **Read is per player, set by opening (amended 2026-11-29 twice; owner: an email inbox).** Opening a message from the player's Notifications list marks it read for that player (the client calls the read endpoint when the message page opens; one `read_at` on the recipient row, first time wins, never cleared). It does not matter which account opened it. **Mark All Read** marks every unread message of that player. Merely seeing a preview in the list does not mark anything read. The manager's "Read by N of M" counts recipient rows with `read_at` set against all recipient rows of the message.
5. **Access to send** is the new `COMMUNICATION_SEND` permission, section reach, resolved with `AccessService.sectionIdsFor` the way every other section-scoped write is: `CLUB` needs a club-wide grant (the empty "unrestricted" result); `SECTION` needs that section inside the caller's accessible set; `TEAM` needs the team's section inside it; `PLAYER` needs at least one of the player's sections inside it. A refusal is 403 (the same `AccessDeniedException` the section assertions use).
6. **Access to see the manager list** is `COMMUNICATION_VIEW` (implied by `COMMUNICATION_SEND`). A caller sees a message when it is a `CLUB` message, or its section, its team's section, or its player's section is inside their accessible set. So a section manager sees the club-wide messages that reach their players and every section, team and player message inside their area, whoever sent it. A club-wide message is visible to them but they cannot delete it (rule 7).
7. **Delete.** The sender can always delete their own message. Anyone else can delete a message only when they hold `COMMUNICATION_SEND` over its **whole** audience (a club-wide grant for any message, or an accessible-section grant covering a section, team or player message). Delete is a **soft delete** (`deleted_at`, `deleted_by`): the message and its recipient rows stay for audit, and every list on both sides excludes it. The UI confirms first (rule in UI requirements). **Decided (owner, 2026-11-29): the "anyone else with full Send access can delete" part is kept.**
8. **Held players only on the Hub side.** A caller reads a player's messages only through the existing `MyPlayerAccess` (their own verified record or the subject of one of their active person links; another key is 404, a suspended account is 403). Every message endpoint is scoped to one held player; there is no "all my children" list in this spec.
9. **A message that was deleted stops counting** everywhere: the unread count, the page, and "Read by".
10. **Names.** Subject and body are free text typed by the manager. The server adds the sender's display name in the manager list only. The Hub shows **no sender name** in this version, to keep it simple, and shows the audience as quiet text: the **club name** for a club-wide message (not "Whole club", owner 2026-11-29), the section or team name alone ("U13", "Villagers U13 A", no "Section:" or "Team:" prefix, owner 2026-11-29), or "Direct" for a message to this player alone. The manager screens keep "Whole club" and the stored label.

## Data Model Changes

Migration `backend/src/main/resources/db/changelog/v1/073-communication.sql` (next after `072-team-sponsor-main.sql`; register it in the master changelog the way the others are).

```sql
CREATE TABLE message (
    id                uuid PRIMARY KEY,
    club_id           uuid NOT NULL REFERENCES club(id),
    audience_type     varchar(16) NOT NULL,          -- CLUB | SECTION | TEAM | PLAYER
    section_id        uuid REFERENCES section(id),   -- set when audience_type = SECTION
    team_id           uuid REFERENCES team(id),      -- set when audience_type = TEAM
    player_profile_id uuid REFERENCES player_profile(id), -- set when audience_type = PLAYER
    audience_label    varchar(160) NOT NULL,         -- "Section: U13", written at send time so a later rename does not rewrite history
    subject           varchar(120) NOT NULL,
    body              varchar(2000) NOT NULL,
    sent_by_person_id uuid NOT NULL REFERENCES person(id),
    sent_at           timestamptz NOT NULL,
    deleted_at        timestamptz,
    deleted_by_person_id uuid REFERENCES person(id),
    CONSTRAINT ck_message_audience CHECK (
        (audience_type = 'CLUB'   AND section_id IS NULL AND team_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'SECTION' AND section_id IS NOT NULL AND team_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'TEAM'   AND team_id IS NOT NULL AND section_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'PLAYER' AND player_profile_id IS NOT NULL AND section_id IS NULL AND team_id IS NULL))
);
CREATE INDEX ix_message_club_sent ON message (club_id, sent_at DESC, id) WHERE deleted_at IS NULL;

CREATE TABLE message_recipient (
    message_id        uuid NOT NULL REFERENCES message(id),
    player_profile_id uuid NOT NULL REFERENCES player_profile(id),
    read_at           timestamptz,
    PRIMARY KEY (message_id, player_profile_id)
);
CREATE INDEX ix_message_recipient_player ON message_recipient (player_profile_id, message_id);
CREATE INDEX ix_message_recipient_unread ON message_recipient (player_profile_id) WHERE read_at IS NULL;
```

- `message.section_id` / `team_id` hold the **audience's** section or team; the section a team or player belongs to is looked up through `Team.sectionId` and `PlayerSection` at read time for the access check. Rule 6 is therefore one query: messages of the club where `audience_type = 'CLUB'` or the section, the team's section or the player's section is in the accessible set.
- Entities `Message` and `MessageRecipient` (plain UUID columns, like `Match`), `MessageAudienceType` enum.
- **Permissions** (`docs/specs/150`'s list, in `Permission.java`): `COMMUNICATION_VIEW("See messages sent to players", VIEW, SECTION, null)` and `COMMUNICATION_SEND("Send and delete messages to players", EDIT, SECTION, "COMMUNICATION_VIEW")`. A second migration step in `073` (or `073` itself, a new numbered file if `073` has already run anywhere) seeds `access_role_permission`: **Manager** both, **Coordinator** both, **Team Manager** both, **Viewer** View only, **Scorer** none. **Decided (owner, 2026-11-29):** Team Manager may send because they look after one side, and their grant already narrows them to that section.
- Recipient resolution is one query per audience type, in a shared `MessageAudienceResolver` (`service.support`), never copied: club (active `PlayerProfile` of the club), section (`PlayerSection` over the section and its descendants, active players), team (`TeamSquadMember` of the team and the club's current season), player (itself, if active).
- "The club's current season" is `SeasonResolution.currentSeasonId` (`service/support`): the season containing today, else the most recently created one. A `TEAM` message is refused (rule 2) only when the club has no seasons at all. There is no club time zone yet (spec 152 is open).

## API Contract

All paths are under `/api/v1`. Lists return a Spring Data `Page<T>` with `page` (0-based), `size` (default 20, max 50) and a fixed sort (newest first, then id). No list is ever sliced in the browser.

### Manager (permission-gated, `@PreAuthorize` through `AccessService`)

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /manage/clubs/{clubId}/messages?audienceType=&q=&page=&size=` | `COMMUNICATION_VIEW` (rule 6 narrows the rows) | The Communication list: `Page<MessageSummaryDto>` (`id`, `subject`, `audienceType`, `audienceLabel`, `sentAt`, `sentByName`, `recipientCount`, `readCount`, `canDelete`). `audienceType` filters; `q` matches the subject. |
| `GET /manage/clubs/{clubId}/messages/{messageId}` | `COMMUNICATION_VIEW` | One message with its full body (the list shows a one-line snippet). 404 when deleted, in another club, or outside the caller's area. |
| `GET /manage/clubs/{clubId}/messages/audiences` | `COMMUNICATION_SEND` | What the caller may send to, for the compose pickers: `{ club: boolean, sections: [{id,name}], teams: [{id,name,sectionId}], }`. Players come from the existing `GET /manage/clubs/{clubId}/players` (an unpaged list, optionally narrowed with `sectionId`, needing `PLAYERS_VIEW`, which every built-in role that has Send also has); the compose screen shows them in a searchable picker and the server re-checks rule 5. |
| `GET /manage/clubs/{clubId}/messages/{messageId}/recipients?status=all\|read\|unread&page=&size=` | `COMMUNICATION_VIEW`, same visibility as the message (rule 6) | Added 2026-11-29 (owner: "see who actually read the message"). `Page<MessageRecipientDto>` (`playerProfileId`, `playerName`, `read`, `readAt`), sorted by player name then id, default `size` 20, max 50. `status` filters in the query. 404 for a deleted or invisible message. Read is per player (rule 4), so this shows which **players** have read it, not which parent or agent opened it. |
| `POST /manage/clubs/{clubId}/messages` | `COMMUNICATION_SEND` (rule 5) | Send. Body `SendMessageRequest` (`audienceType`, `sectionId?`, `teamId?`, `playerProfileId?`, `subject`, `body`). Returns the `MessageSummaryDto`. 400 on a bad field or an empty audience, 403 on rule 5. Resolves and stores the recipients in the same transaction. |
| `DELETE /manage/clubs/{clubId}/messages/{messageId}` | rule 7 | Soft delete. 204. Deleting an already deleted message is 404. |

### Hub (held player, authorised only by `MyPlayerAccess`, rule 8)

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /me/players/{playerKey}/messages?scope=recent\|history&q=&page=&size=` | held player | `Page<MyMessageDto>`: `id`, `subject`, `body`, `audienceLabel`, `sentAt`, `read`. Newest first. `scope=recent` (the default) returns every unread message of any age plus everything sent in the last 30 days; `scope=history` returns every message. `q` (optional, up to 100 characters; the History page sends it, Recent does not) matches the subject or the text, case-insensitively. Both are applied in the query. (Amended 2026-11-29: replaces the All \| Unread filter, see the Hub UI section.) Bodies are included (they are at most 2,000 characters and a page is 20). |
| `GET /me/players/{playerKey}/messages/summary` | held player | `{ unreadCount }`, for the filter chip and, later, the menu pill and the bell. |
| `POST /me/players/{playerKey}/messages/{messageId}/read` | held player | Sets `read_at` if null (idempotent, 204). 404 when this player is not a recipient or the message is deleted. |
| `GET /me/players/{playerKey}/messages/{messageId}` | held player | One message as `MyMessageDto` (full text). 404 when this player is not a recipient or the message is deleted. Does not mark it read (the client calls the read endpoint). Added 2026-11-29 for the message page. |
| `POST /me/players/{playerKey}/messages/read-all` | held player | Marks every unread, undeleted message of this player read. Returns `{ marked }`. |


Documented in the checked-in OpenAPI schema; the contract diff test covers the new paths. New exceptions (each a named subclass of an existing base, no new base type or status): `MessageAudienceEmptyException extends ValidationException` (400) and `MessageNotFoundException extends NotFoundException` (404). Nothing new in the status matrix.

**Backend skeleton** (`docs/standards/backend.md`): `MessageController` and `MePlayerMessagesController`; `MessageService` and `MyMessageService` (interface plus `Impl`); `MessageRepository` and `MessageRecipientRepository` (a custom query for each list, with an integration test); `MessageMapper` (MapStruct) for the manager DTOs; the `My*` DTOs are built by hand in one private method, as the standards allow for Hub read models. Every list or get is `@Transactional(readOnly = true)`; send, delete, read and read-all are `@Transactional`. No `System.out`; names and message text are never logged (ids and counts only).

## UI Requirements

Composed from shared components only (`docs/standards/design-system.md`, the record list pattern: `ListToolbar` + `RecordCard` + `RecordFormScreen`, `ConfirmDialog`, `PageCounters`, the shared compact `Button` and `CompactToggleGroup`; no raw MUI `Button`). Run the **page-anatomy section 0 checklist** before showing the owner either screen.

### Manager: Communication (`/manage/communication`, People menu, replaces the placeholder)

- **Title row:** `ManageScreenHeader` "Communication" with one filled button **"Create New Message"** (hidden without `COMMUNICATION_SEND`).
- **Figures:** none in this version.
- **Toolbar** (one flat row fused with the list): search (subject), an **Audience** select (All, Whole Club, Section, Team, Player), then Cards | List last.
- **Records:** each row shows the subject, the audience chip (colour by type, as in the mockup), the sent date, "Read by N of M", and the first line of the body as a muted snippet. One kebab with **View** and **Delete** (Delete only when `canDelete`, in the error colour). Clicking a row opens the message page (below); the kebab keeps View and Delete.
- **Message page (`/manage/communication/:messageId`, owner 2026-11-29: a page, not a dialog).** Page-anatomy skeleton: Back alone on top (through `returnTo`), a title row with the subject, the audience chip and "Sent By <name>, <date and time>", and one filled **"Manage Message"** menu holding **Delete Message** (error colour, only when `canDelete`; it opens the same `ConfirmDialog`, and on success returns to the list with the "Message deleted" notice). Under the title: figure cards **Reached**, **Read** and **Not Read** (compact `PageCounters`; Read and Not Read filter the Read By tab and switch to it). Then two tabs, **Message** (the full text, plain, line breaks kept, in a flat card) and **Read By**. The tab and the filter live in the address (`?tab=`, `?status=`).
- **Read By tab (added 2026-11-29).** A flat fused table, one row per recipient player: the name, and either "Read" with the date and time or "Not Read". The status is the All | Read | Unread filter (the figure cards, plus `CompactToggleGroup` in the toolbar, no counts in the labels). It is a server-paged list (`ServerPager` under the table) fed by the recipients endpoint above. Manager side only; the Hub never shows other players. A line under the table says a message counts as read when someone with access to the player opens it.
- **Delete** opens `ConfirmDialog`: "Delete this message? It disappears from every inbox, including those who already read it." Buttons "Delete Message" and "Cancel". On success the row goes and a toast says "Message deleted".
- **Server paging:** a pager under the list (Previous, "Page 1 of 7", Next, and "1 to 20 of 134"), driven by the `Page` response; the page and filters live in the address so Back restores the view (checklist point 10).
- **Empty states:** nothing sent yet: one underlined link "Create New Message" (only with Send access, otherwise "No messages yet"); filtered out: "Clear Filters" link.

### Manager: Create New Message (`/manage/communication/new`, a `RecordFormScreen`; a dialog is not used on a phone)

- **Send to:** `CompactToggleGroup` with only the audiences the caller may use (from `/audiences`; "Whole Club" appears only with a club-wide grant). Below it one picker: a `SectionTreeSelect` for Section, a team select for Team, a player search for Player; "Whole Club" has none.
- **Subject** (text, 120 max) and **Message** (multiline, 2,000 max, counter shown), plain text only, with the helper "Plain text only."
- A live line under the form: "Reaches N players" is **not** shown in this version (it would need a resolve endpoint); the confirm after sending states the real number instead. (Cheaper first version; add later if the owner wants it.)
- **Buttons:** "Send Message" (filled) and "Cancel", through `returnTo`. On success: toast "Message sent to 42 players" and return to the list.
- Validation messages inline: subject and message required; empty audience shows the server's "There is nobody to send this to".

### Hub: Notifications (`/account/players/:key/notifications`, the Hub menu item for this feature)

**Hub menu restructure (owner, 2026-11-29).** `HUB_NAV` is capped at seven top-level items, so the menu becomes: **Polls**, Schedule, Results, Stats, **Notifications**, Club, Profile (Account stays route-only).
- **Polls** replaces Availability as a top-level item, with one child **Availability** (id `polls.availability`, carries the open-polls pill, which bubbles up to Polls); more poll types can be added later.
- **Media is removed as a top-level item**; its two children move into **Club** as Gallery (`club.gallery`) and Social Media (`club.social`), after Club info.
- **Notifications** is a new top-level **group** (id `notifications`) with two children, **Recent** (`notifications.recent`, carries the unread pill, which bubbles up to Notifications) and **History** (`notifications.history`); it opens on Recent. (Amended 2026-11-29, owner: the in-page buttons looked untidy.) The menu and page header say "Notifications"; the API paths and tables keep the name `messages`.
- The paths change (`/availability` to `/polls/availability`, `/media/gallery` to `/club/gallery`, `/media/social` to `/club/social`). The three old paths redirect (query and hash kept, e.g. `#poll-p1`) and every in-app link is updated.


- Title row in the Hub's own page header (`HubPageHeader`), with no toggle row. **Recent** shows `scope=recent` and a compact **Mark All Read** button in the header's actions slot on the title row (disabled when nothing is unread). **History** shows `scope=history` with a flat search field ("Search Messages", debounced, not kept in the address). Both use the same rows and pager.
- **Rows** (like an email inbox, `HubPlayerCard`-style flat cards, one per message): the subject on the left, the date on the right with the audience quietly under it as small muted text (not a chip), and a **one-line preview** of the text (ellipsis). **Unread messages stand out**: a gold accent bar, a tinted card, a bolder subject and a small "New" badge; read messages are the quiet flat card. The whole row is a link that opens the message page. Nothing is marked read by scrolling past or seeing the list.
- **Message page** (`/account/players/:key/notifications/<scope>/:messageId`, the leaf of the Recent or History page): Back to the list (restoring its page and search), the subject as the title, the date and the audience under it, then the **full text** in a flat card (line breaks kept, plain text, never HTML or links). Opening it calls the read endpoint once, so the menu pill drops and the row is quiet when the person goes back. A deleted or foreign message is a 404 page.
- **Server paging:** the same pager as the manager list (Previous, "Page n of m", Next), page in the address (`?page=`). Switching the filter resets to page 1.
- **Empty state:** "No messages yet" with the line "Messages from the club will appear here."; Recent with nothing: "No recent messages." with the line "Older messages are in History."; History search with no match: "No messages match your search."
- Hub copy follows the standing rule: no "you"; first names only if a name is ever shown (none is in this version).
- **A player on a phone** gets the same page inside the Hub shell; the `Notifications` item sits in the phone Menu sheet like the others and shows an unread pill (`unreadCount`) the way `openPolls` does for Polls.

### Notifications is removed

- Delete the `/manage/notifications` placeholder route (`App.tsx`) and the spec 079 wording that described a Notifications entry as where managers send messages: edit `079`'s menu description and its "third slice dropped" paragraph so they point at Communication, in the same change.
- The manager header bell (`ShellHeader` `notificationsTo`) now links to `/manage/communication` and keeps its "Notifications" tooltip and `aria-label` until the bell becomes a real inbox (a later spec).
- `docs/roadmap.md`: add "Communication bell and unread counts in the header" as a forward item, and "Email or push delivery of messages".

## Test Plan

Per `docs/standards/testing.md`. The paged-list and permission rules are where the bugs will be, so most weight is on unit and integration.

- **Unit (JUnit):**
  - `MessageAudienceResolver`: club (active only), section (descendants included, inactive excluded), team (current-season squad only), player (inactive refused), empty results.
  - `MessageServiceImpl` send rules: each audience against a restricted and an unrestricted caller (rule 5), subject and body trimming and length limits, empty audience refused, the `audience_label` text.
  - Delete rules: sender, club-wide holder, section holder over a whole audience, a section holder over a club message (refused), already deleted (404).
  - `MyMessageServiceImpl`: a non-recipient or deleted message is 404, read is idempotent and the first time wins, read-all counts, and a single message fetch is 404 for a non-recipient or deleted message.
- **Unit (Vitest):** the compose form's audience gating and validation; opening the message page marks it read (and only once), Mark All Read, and the optimistic update; the pager helper (page in the address, filter change resets to page 1).
- **Integration (Testcontainers, `AbstractIntegrationTest`):**
  - Each custom repository query: the manager list with a restricted caller (rule 6, including a club message and another manager's message), the Hub list for `all` and `unread`, the unread count, and the migration applying cleanly. Run **without** an ambient transaction on the test class, so a missing service-level `@Transactional` shows up.
  - Controller integration tests: the permission matrix (`COMMUNICATION_VIEW`, `COMMUNICATION_SEND`, each built-in role), `MyPlayerAccess` (own key, linked key, foreign key 404, suspended 403), and **server paging** (page 2 of 45 rows returns rows 21 to 40, `size` above 50 is capped).
- **Contract:** the OpenAPI diff covers the new endpoints and DTOs.
- **Architecture:** the new services use `MessageAudienceResolver` and do not touch result or other owned data; run the existing `LayeringRulesTest` (this feature adds no result access).
- **Component and Storybook:** a story for the message row (new, read) and the audience chip; one interaction test: a row that scrolls into view is marked read.
- **Page-anatomy guard:** `pageAnatomyGuard.test.ts` must stay green (no raw MUI `Button`, no hand-set heights).
- **End-to-end (Playwright, one golden path):** a manager sends a section message; the linked parent opens the player's Messages, sees it highlighted as new, opens it, and the manager list then reads "Read by 1 of N". Mobile and desktop viewport.

## Acceptance Criteria

1. A club-wide Manager can send a message to the whole club, a section, a team and a player, and each reaches exactly the players that audience resolves to (rule 1), counted in "Read by N of M".
2. A manager with a Coordinator grant on U13 is offered only U13 and its teams and players, never "Whole Club", and a direct API call to any other audience is 403.
3. The subject (1 to 120) and message (1 to 2,000) are required and stored as plain text; markup or a URL in the text appears literally in the Hub and manager screens and is never rendered or linked.
4. Sending to an audience with no players is refused with "There is nobody to send this to" and writes nothing.
5. A player added to a team after a team message was sent does not receive it; a player who leaves still has it.
6. On a player's Notifications page an agent, a parent and the player themselves (each with access) see the same messages, newest first, 20 per page, Recent (unread plus the last 30 days) and History (everything, searchable by subject or text), with unread ones in bold with a dot.
7. Opening a message from the player's Notifications list marks it read for that player: after one parent has opened it, the second parent sees it as read, and the manager's count rises by one. Opening it again changes nothing; seeing the list alone marks nothing.
8. "Mark All Read" on Recent marks every unread message of that player and the unread count and the menu pill drop to zero. Unread messages are clearly highlighted in the list.
9. Deleting a message asks for confirmation, then it vanishes from the manager list and from every player's Messages and unread count; a section manager cannot delete a club-wide message they did not send.
10. Another club's message, and any message outside a manager's area, is never returned (404 on a direct fetch).
11. Both lists are paged by the server: no response ever returns more than the requested `size` (max 50) rows, and the browser never slices a larger list.
12. `/manage/notifications` no longer exists; the header bell opens Communication; spec 079's Notifications wording is updated.
13. The new migration applies on an empty database and on a copy of the current dev data, and the existing built-in roles carry the permissions in Data Model Changes.
14a. Opening a message in the manager list opens its own page (not a dialog) that shows who it reached: every recipient player with Read (and when) or Not Read, filterable to Read or Unread, paged by the server, and the counts agree with "Read by N of M".
14. The Hub menu has seven top-level items (Polls, Schedule, Results, Stats, Notifications, Club, Profile); Notifications shows an unread pill on the menu and the phone Menu sheet; Gallery and Social Media are under Club; the old `/availability`, `/media/gallery` and `/media/social` links redirect; and the page-anatomy section 0 checklist passes for the Communication list and the Create New Message screen.

## Rollout Notes

Three slices, each shippable and each a separate PR after this spec is approved:

1. **Backend and permissions.** Migration `073`, the two permissions and role seeding, entities, `MessageAudienceResolver`, send, list, get, delete and the audiences endpoint, with unit and integration tests and the OpenAPI update. Nothing visible changes yet apart from the permissions appearing in the Access roles grid (spec 150's Roles tab).
2. **Manager UI.** Communication list, Create New Message, delete confirm, the bell repoint, the `/manage/notifications` removal and the spec 079 edit. A manager can send; nobody can read yet.
3. **Hub UI.** The Hub menu restructure and the Notifications page, opening a message and Mark All Read, the unread pill, and the golden-path Playwright test. This is the first slice where a recipient sees anything, so test it with the real parent account against a real send.

No feature flag: until slice 3 ships there are no readers, and until slice 2 ships there are no senders. Slices 1 and 2 may merge before 3 without harm, but announce nothing to clubs until 3 is live.

**Questions settled (owner, 2026-11-29, "use your defaults"):**
1. **Delete by others:** kept. The sender, or anyone with `COMMUNICATION_SEND` over the whole audience, can delete (rule 7).
2. **Team Manager:** gets both View and Send.
3. **Current season for a Team message:** the shared `SeasonResolution.currentSeasonId` rule (the season containing today, else the most recently created); a club with no seasons at all cannot message a team (refused by rule 2). Amended 2026-11-29 while planning: the shared rule already falls back to the latest season.
4. **Reach preview:** not in this version; the confirmation after sending states the real number.
5. **Players who join later:** do not receive earlier messages (rule 2).
