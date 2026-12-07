# Architecture — Identity, Tenancy & Auth

A living map of how a human becomes a `Person`, how that `Person` relates to a `Club`, and how login (Keycloak) fits in. Not a spec — it doesn't gate implementation and carries no requirements of its own. Update it whenever a spec changes `Person`/`Contact`/`RoleAssignment`/`Club`/`Subscription`'s shape or relationships, the same living-doc discipline `docs/roadmap.md` already follows. Each diagram notes what's actually built today vs. what a named, still-unscoped future spec owns — don't let this file imply something exists before it does.

## Data model — how the pieces relate

```mermaid
erDiagram
    PERSON ||--o{ SUBSCRIPTION : "is responsible for"
    PERSON ||--o{ ROLE_ASSIGNMENT : holds
    CLUB ||--o{ SECTION : contains
    SECTION ||--o{ SECTION : "parent of"
    CLUB ||--o{ SUBSCRIPTION : "may own"
    SECTION ||--o{ SUBSCRIPTION : "may own"
    CLUB ||--o{ ROLE_ASSIGNMENT : "scopes (optionally)"
    SECTION ||--o{ ROLE_ASSIGNMENT : "scopes (optionally)"
    CLUB ||--o{ CONTACT : "has many (future — Club Contacts, unscoped)"
    PERSON ||--o{ TEAM_MANAGER_ASSIGNMENT : "is assigned (spec 164)"
    TEAM ||--o{ TEAM_MANAGER_ASSIGNMENT : "is managed through"
    MATCH ||--o{ TEAM_MANAGER_ASSIGNMENT : "on the day (kind MATCH)"
    SEASON ||--o{ TEAM_MANAGER_ASSIGNMENT : "standing (kind SEASON)"
    LEAGUE_SEASON ||--o{ TEAM_MANAGER_ASSIGNMENT : "standing (kind LEAGUE)"
    PERSON ||--o{ SCORER_ASSIGNMENT : "is assigned (spec 165)"
    PERSON ||--o{ PERSON_LINK : "acts for or follows a player (specs 119, 171)"
    MATCH ||--o{ SCORER_ASSIGNMENT : "to set up in an external scoring app"

    PERSON {
        uuid id
        string first_name
        string last_name
        string email "unique, case-insensitive"
        string phone "nullable"
        string keycloak_user_id "nullable — set once this Person logs in"
    }
    CLUB {
        uuid id
        string name
        string slug
    }
    SECTION {
        uuid id
        uuid club_id
        uuid parent_section_id "nullable"
        string name
    }
    SUBSCRIPTION {
        uuid id
        string owner_type "CLUB or SECTION"
        uuid owner_id
        uuid product_id
        uuid responsible_person_id
        string status
    }
    ROLE_ASSIGNMENT {
        uuid person_id
        string scope_type "GLOBAL, CLUB, or SECTION"
        uuid scope_id "nullable for GLOBAL"
        string role
    }
    TEAM_MANAGER_ASSIGNMENT {
        uuid person_id
        uuid club_id
        uuid team_id
        string kind "SEASON, LEAGUE or MATCH"
        uuid season_id "exactly one scope id, by kind"
        uuid league_season_id
        uuid match_id
        string notes "bullets, plain text"
    }
    CONTACT {
        uuid club_id "future — not built yet"
        string first_name
        string last_name
        string email
        string phone "nullable"
        string role "e.g. Chairman, Treasurer"
        boolean is_primary
    }
```

- **`PERSON`** — global, one row per human, forever (`001-tenancy-identity-model.md`). The only entity a Keycloak login ever attaches to.
- **`ROLE_ASSIGNMENT`** — the administrative-capability grant, scoped to `GLOBAL`/`CLUB`/`SECTION`. Named in `001`, **not yet built** anywhere in code.
- **`PERSON_LINK`** (built, `docs/specs/119` and `171`) — one account's relationship to one player (the subject, also a `PERSON`): a `level` (`CONTACT`, `PLAYER` for a junior's own login, `FOLLOWER`), five switches (`can_stats_results`, `can_schedule`, `can_availability`, `can_updates`, `can_edit_profile`) the main contact controls (the main contact is never limited), club-scoped except a follower (`club_id` null, across clubs). A follower is only ever invited (email, or a single-use share link whose token is stored as `invite_token_hash`). Followers are excluded from every `/me/players/**` read and use the separate `/me/following` tree.
- **`TEAM_MANAGER_ASSIGNMENT`** (built, `docs/specs/164-team-manager.md`) — a person looking after one team for a season, a league season or a single match. It is a separate table, not a `ROLE_ASSIGNMENT`: it carries no `/manage` permission, only the Team Manager view in the Player Hub. Access is a time window (`TeamManagerWindow`): standing kinds end the day after the season or league season ends, a match kind ends a club-set number of hours (24 by default) after the match starts, enforced on every request by `TeamManagerAccess` (403 `TEAM_MANAGER_ACCESS_ENDED`). The person is found or created by email like any other `PERSON`.
- **`CONTACT`** — a named point of contact *for a Club* (chairman, treasurer, groundskeeper...), **not built yet** (the "Club Contacts" spec, `docs/roadmap.md`). One `Club` has many `Contact` rows — a real, ordinary foreign key, same shape as `Club` → `Section`. No inherent login capability.
- `SUBSCRIPTION.responsible_person_id` (`014`) is the first real edge from `PERSON` to the rest of the tenancy model — a `Person` gets linked to a `Club` today by being accountable for its `Subscription`, well before any login or role exists.

**The one relationship that's genuinely *not* in this diagram: `Contact` → `Person`.** Unlike `Contact`'s very real FK to `Club` above, it never gets a foreign key to `Person` — that link, when it exists at all, is resolved at runtime by matching email addresses, not stored in the schema. See the flowchart below for exactly how and when that happens.

## Login — resolving a request back to a `Person`

```mermaid
sequenceDiagram
    participant U as Browser (riverside.yourapp.com)
    participant KC as Keycloak (auth.yourapp.com)
    participant API as Backend API
    participant DB as Postgres (person / role_assignment)

    U->>KC: Log in (redirect, PKCE) — 002-realm-subdomain-auth.md
    KC-->>U: access_token (sub = Keycloak user id)
    U->>API: Request, Authorization: Bearer
    API->>DB: SELECT * FROM person WHERE keycloak_user_id = sub
    DB-->>API: Person row (id, first_name, last_name, email...)
    Note over API,DB: RoleAssignment lookup — what this Person can do<br/>in this Club/Section's scope (001, not yet built)
    API-->>U: Response, scoped to this Person's identity and roles
```

One shared Keycloak realm across every club (`002`) — the subdomain picks which club's data a request is scoped to, not which realm handles the login. `sub` (the Keycloak user id) is the only thing that ever maps to `Person.keycloak_user_id`; nothing else identifies a logged-in human.

## How a human becomes a `Person` — today vs. what's next

```mermaid
flowchart TD
    subgraph today["Today — built (014)"]
        A["Platform admin creates a Subscription"] --> B["Types responsible party's<br/>first/last name, email, phone"]
        B --> C{"PersonService.findOrCreatePerson(email)"}
        C -->|"email matches an existing Person"| D["Link to that Person —<br/>existing name/phone win, not what was typed"]
        C -->|"no match"| E["Create a new Person row<br/>keycloak_user_id = null"]
        D --> F["Subscription.responsible_person_id"]
        E --> F
    end

    subgraph future1["Future — self-serve signup (unscoped, docs/roadmap.md)"]
        G["Person registers via self-serve signup"] --> H["Keycloak account created"]
        H --> I{"Same PersonService.findOrCreatePerson(email)"}
        I -->|"email already has a Person<br/>e.g. from a Subscription above"| J["Same Person row —<br/>keycloak_user_id set on it"]
        I -->|"brand new email"| K["New Person, then<br/>keycloak_user_id set"]
    end

    subgraph future2["Future — Club Contacts (unscoped, docs/roadmap.md)"]
        L["Club Contact added —<br/>name/email/phone, no login"] -.->|"if ever upgraded to need login,<br/>same email bridge, never a schema FK"| C
    end

    F --> M["Person is linked to a Club today —<br/>via the Subscription it's responsible for"]
    J --> N["Person can log in.<br/>RoleAssignment (001, not yet built)<br/>decides what they can do"]
    K --> N
```

**The load-bearing idea:** `PersonService.findOrCreatePerson(email)` is the one resolution point every door into `Person` goes through — a Subscription's responsible party today, self-serve signup tomorrow, a Club Contact's optional login upgrade whenever that's needed. Email is the only key that bridges them; none of these paths ever gain a schema-level FK to each other. A human can arrive at the same `Person` row through any of these doors without the system ever creating a duplicate identity.

**What none of this grants by itself:** a `Person` existing — through any path above — implies zero login and zero administrative capability on its own. Login only exists once `keycloak_user_id` is actually set (self-serve signup, unbuilt). Administrative capability only exists once a `RoleAssignment` row exists (`001`, unbuilt). Both are separate, later, deliberate grants — see `014`'s Non-goals for why this spec stops short of either.

## Match results — how a result hangs off a Match (specs 100 and 101)

```mermaid
erDiagram
    MATCH ||--o| MATCH_RESULT : "has at most one"
    MATCH_RESULT ||--o{ MATCH_INNINGS : "has many (regular and super over)"
    MATCH_RESULT ||--o{ RESULT_PLAYER : "team sheet, both sides (101)"
    MATCH_RESULT ||--o{ MATCH_AWARD : "one official, one per ours side (101)"
    MATCH_INNINGS ||--o{ BATTING_ENTRY : "regular innings only"
    MATCH_INNINGS ||--o{ BOWLING_ENTRY : "regular innings only"
    MATCH_INNINGS ||--o{ FIELDING_ENTRY : "regular innings only"
    RESULT_PLAYER ||--o{ BATTING_ENTRY : "who batted"
    RESULT_PLAYER ||--o{ BOWLING_ENTRY : "who bowled"
    RESULT_PLAYER ||--o{ FIELDING_ENTRY : "who fielded"
    RESULT_PLAYER ||--o{ MATCH_AWARD : "who won it, name kept if row removed"
    RESULT_PLAYER }o--o| PLAYER_PROFILE : "linked registered player, null for a guest or the opposition"
    BATTING_ENTRY }o--o| RESULT_PLAYER : "dismissing bowler and fielder"
    CLUB ||--o| CLUB_PROFILE : "profile settings, incl. the Awards categories (103)"
    CLUB ||--o{ RESULT_NAME_ALIAS : "remembered names, per club"

    MATCH_RESULT {
        uuid id
        uuid match_id "unique — one result per match"
        string status "DRAFT or PUBLISHED"
        string source "how it was captured, e.g. MANUAL or an import source"
        string external_id "nullable — id in the source system, for imports"
        string detail_level "SUMMARY, OUR_SIDE or FULL"
    }
    MATCH_INNINGS {
        uuid id
        uuid match_result_id
        string kind "REGULAR or SUPER_OVER"
        int runs "nullable in a draft, required to publish"
        int wickets "nullable in a draft, required to publish"
        int balls "nullable in a draft, overs are stored as balls, never as 36.4"
        int wides_no_balls_byes_leg_byes_penalty "extras parts, nullable"
        int non_bowler_wickets "single number, used only while the innings has no batting entries"
    }
    RESULT_PLAYER {
        uuid id
        string side "HOME or AWAY"
        uuid player_profile_id "null for a guest or opposition player"
        string display_name "guest or opposition name"
        boolean opposition "name-only, never linked, never stats"
        boolean substitute "12th man or substitute"
        int planned_batting_order "from the selection, ours only"
    }
    BATTING_ENTRY {
        string how_out "nullable in a draft, required to publish"
        uuid bowler_result_player_id "nullable, SET NULL on removal"
        uuid fielder_result_player_id "nullable, SET NULL on removal"
    }
    BOWLING_ENTRY {
        int balls
        int dots "nullable, at most balls"
        string wickets_source "MANUAL or DERIVED"
    }
    FIELDING_ENTRY {
        string credits_source "MANUAL or DERIVED"
    }
    MATCH_AWARD {
        string award_type "official player of the match or a team award"
        string side
        string display_name "refreshed on every save"
    }
    CLUB_PROFILE {
        uuid club_id
        boolean share_initials_only "114, migration 051"
        jsonb leaderboard_award_categories "103, migration 052, null means the nine default categories"
    }
```

- **`MATCH_RESULT`** — one row per `MATCH`, starts as `DRAFT` and becomes `PUBLISHED`. A draft is visible to managers only; every other read goes through `ResultVisibility` (`docs/standards/backend.md`). `source` and `external_id` exist so a later import (104) can find and update the result it created instead of duplicating it. `detail_level` is set by the server from what was captured.
- **`MATCH_INNINGS`** — regular innings and super-over innings share one table, told apart by `kind` (`REGULAR` or `SUPER_OVER`). Overs are balls at the API and in storage; `ui/src/utils/oversFormat.ts` is the only place balls become "36.4". Since 101 it also carries the extras parts and `non_bowler_wickets` (migration 044), and a draft innings may hold only some figures: `runs`, `wickets` and `balls` are nullable (migration 046) because the scorecard is entered before the Scores step; publishing still requires them. Innings are reconciled in place on save, never deleted and recreated, so scorecard rows survive a re-save or a toss-driven resequence.
- **`RESULT_PLAYER`** — "who played", once per side (migration 044). Batting, bowling and fielding rows and awards point at it, so a swap or a link to a registered player is one update. An ours player is either linked to a `PLAYER_PROFILE` or a guest (name only, linkable later); an opposition player (`opposition = true`, migration 045) is a name, a side and an optional substitute marker, never linked and never fed to statistics.
- **`BATTING_ENTRY` / `BOWLING_ENTRY` / `FIELDING_ENTRY`** — rows per regular innings, for both sides. A batting entry names the dismissing bowler and fielder (045); bowler wickets and fielding credits are derived from those dismissals server-side (`DismissalCredits`), marked `DERIVED`, while a `MANUAL` row is never touched. `how_out` is nullable in a draft (migration 047: figures typed before the dismissal is chosen) and enforced at publish. Super-over innings never carry scorecard rows (super-over scorecards are `105`).
- **`MATCH_AWARD`** — one official player of the match plus one team award per ours side; it keeps the name when the player's row is removed (045).
- **Adaptors built:** `JSON` (104, the common format itself, with a copyable conversion prompt) and `CRICCLUBS_CSV` (107, a deterministic line reader for the CricClubs report export; `CricClubsScorecardMapper` holds the reusable dismissal, retirement and result rules) and `STUMPS_PDF` (108, a deterministic reader of the STUMPS match report PDF: `StumpsPdfText` is the one class that uses Apache PDFBox and turns the PDF into numbered lines, `StumpsReportParser` is a pure lines-in, common-document-out parser with page and line errors, the report's match id becomes the idempotency key; ball-by-ball pages are ignored). The Anthropic AI adaptor (106) is a draft awaiting legal advice.
- **Import (104, built):** `Adaptor` (stateless, found by `AdaptorRegistry`) to the common `ImportedResultDto` to the Result Processor (location, team mapping, deterministic name matching, draft derivation) to `ResultService.saveImportedDraft`, which writes a `DRAFT` with `match_result.source = IMPORT:<provider>` and `external_id` (unique together, so a re-import finds the draft). Nothing is published and nothing is sent to an AI service. `result_player.import_match` flags a guessed name until a person confirms it (publishing is blocked meanwhile). `result_name_alias` (migration 048) remembers a confirmed spelling per club and is written inside the scorecard save.
- **Player statistics and leaderboards (`103`, built, in review):** there is **no stats table**. A statistics read model is computed on read over `MATCH` (season, league, teams), `MATCH_RESULT` (published only), `RESULT_PLAYER` (ours, registered, non-substitute) and the batting, bowling, fielding and award entries. `PlayerStatsAggregateRepository` sums and counts stored columns into additive counters per player, `PlayerStatsFactsRepository` reads the few per-player fact rows (recent form, positions, bowler dismissal modes), and the pure `PlayerStatsCalculator` is the only place a figure is defined; the Player page, the three standings tables and the Awards view all read through it, so they cannot disagree. Unpublishing a result or linking a guest changes every figure on the next read. The one stored setting is `club_profile.leaderboard_award_categories` (migration 052). Team statistics are built in `116` (below).

The **match list (`115`, built, in review)** reads the same model one player at a time: `PlayerMatchListServiceImpl` resolves the filters through `StatsScopeResolver`, then `PlayerStatsFactsRepository` runs a fixed set of queries (count, page of matches, batting, bowling, fielding, awards) that all start from the shared `APPEARANCES` SQL, with the card-captured and valid-balls predicates shared constants in `PlayerStatsSql`. `PlayerMatchFactsReader` maps the raw rows to facts and `PlayerMatchRowBuilder` is the only place a row's statuses, result and sums are decided. The sum of the rows equals the `103` totals (parity test). No table or migration.

**Team statistics (`116`, built, in review)** use the same model from the team side, with no new relationship, table or migration. They read `MATCH`, `MATCH_RESULT` (published only) and `MATCH_INNINGS` (regular innings, both sides of the result, so summary-level results count) and never the scorecard rows. `TeamStatsSql` builds one row per club team per counted result (two for a derby; a forfeit counts as a win or loss and its innings are never read), `TeamStatsAggregateRepository` sums and counts stored columns into additive counters per team, `TeamStatsFactsRepository` reads the form strip and the match references for the highs, and the pure `TeamStatsCalculator` is the only place a team figure is defined. `StatsCountingSql` holds the published and played predicates shared with `PlayerStatsSql`, so a change to what counts changes players and teams together. `TeamTableRanker` ranks the Teams tab; the table and the team page read the same counters, so they cannot disagree (parity test).

```mermaid
flowchart LR
    M["MATCH<br/>season, league, teams"] --> R
    R["MATCH_RESULT<br/>PUBLISHED only"] --> RP["RESULT_PLAYER<br/>ours, linked, not substitute"]
    RP --> E["BATTING / BOWLING / FIELDING entries<br/>MATCH_AWARD"]
    RP --> A["PlayerStatsAggregateRepository<br/>sums and counts"]
    E --> A
    RP --> F["PlayerStatsFactsRepository<br/>form, positions, dismissal modes"]
    A --> C["PlayerStatsCalculator<br/>every figure defined here"]
    F --> C
    C --> P["Player page and breakdown"]
    C --> L["LeaderboardTableRanker<br/>standings tables"]
    C --> W["LeaderboardRanker<br/>Awards view"]
    RP --> MQ["PlayerStatsFactsRepository<br/>match page and entry queries"]
    E --> MQ
    MQ --> MR["PlayerMatchFactsReader"]
    MR --> MB["PlayerMatchRowBuilder<br/>row statuses, result, sums"]
    MS["PlayerMatchListServiceImpl"] --> MQ
    MB --> ML["Matches tab"]
    CP["CLUB_PROFILE.leaderboard_award_categories"] --> W
    SC["StatsCountingSql<br/>published and played predicates"] --> A
    SC --> TA
    R --> MI["MATCH_INNINGS<br/>regular innings, both sides"]
    M --> TA["TeamStatsAggregateRepository<br/>TeamStatsSql counters per team"]
    R --> TA
    MI --> TA
    MI --> TF["TeamStatsFactsRepository<br/>form, match references"]
    TA --> TC["TeamStatsCalculator<br/>every team figure defined here"]
    TF --> TC
    TC --> TP["Team page"]
    TC --> TR["TeamTableRanker<br/>Teams tab"]
```

**Decided order: `104` (import) was built before `103` (stats)**, so real scorecards proved the wizard rules first; see `docs/roadmap.md`.
- **Validation issues** carry a stable `code`, the wizard `step`, the `side` and a `severity`, built on `ResultValidator.WarningCode`/`ErrorCode`.
- **Capture picker gaps:** the awaiting-match picker lacks the team's section on each row and a "show all seasons" toggle.
- Open review questions are listed in `100`'s and `101`'s Rollout Notes.

## Player Hub Club info read path (spec 148)

```mermaid
flowchart LR
    A[Club administrator] -->|PUT hub-settings| B[ClubHubSettingsService]
    B --> C[(club_profile hub_info_* switches)]
    P[Linked parent / adult player] -->|GET club-info, contacts| M[MyClubInfoService]
    M -->|MyPlayerAccess.resolve first| H[HeldPlayer]
    M --> C
    M --> K[(club_contact, active only)]
    M --> S[(club_profile_social_link)]
```

The directory reads `club_contact` only. It never touches `person`, `player_profile` or `person_link`, so players and their parents or agents are never returned.
