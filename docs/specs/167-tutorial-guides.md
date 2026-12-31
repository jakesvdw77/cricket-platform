# 167: Tutorial guides (videos on S3 and CloudFront, on the landing page and in the club manager area)

**Depends on:** `004-landing-page.md` (the root-domain page), `docs/standards/tutorials.md` (how a tutorial is made; every function covered), `docs/tutorials/01-team-manager-guide.md` (the first guide, the test case).
**Status:** draft, owner brief 2026-12-05 ("host these files on my server and link them from the landing page; also a Tutorials section in the club manager page"; "lighter one; set this one up as a test case and wire it to the home page"). Slice 1 is the landing page and the guide page; slice 2 is the club manager Tutorials page.

## Problem & Goals

New team managers, scorers and club managers need short how-to videos where they will look for them: on the landing page before they sign up, in the invitation email, and in the manager area. The videos are made by a repeatable pipeline (`docs/tutorials/README.md`) and must be published without an app release each time one is added.

**Goals**
- The guides are public (no login) at `/tutorials/...` on the root domain. The **video files** are stored in S3 and delivered by CloudFront (changed 2026-12-31); the list, posters and captions stay on our own server, served by Caddy.
- A **list file** (`index.json`) beside the videos names every guide; the pages read it when they load, so adding a guide is a file upload and copy, not a release.
- The **landing page** has a **Guides** section (cards, playable in place); each guide has a **shareable page** `/guides/:id`; the **club manager area** has a **Tutorials** page and menu entry listing the same guides.

## Non-goals

- Uploading videos through the application (files are copied to the server by the operator).
- Per-club or translated guides, video analytics, comments, a search box.
- Gating a guide to a role (all guides are public; the demo club is the only data shown).
- Streaming formats (HLS); plain MP4 with range requests is enough.

## User Stories

- As a visitor, I can watch a guide from the landing page without signing in.
- As a team manager, I open the guide link in my invitation email and watch it on my phone.
- As a club manager, I find all guides under Tutorials in my menu.
- As the owner, I add a guide by uploading the video, copying two files and adding one list entry.

## Data Model Changes

None in the database. The list file `index.json`:

```json
{ "guides": [ { "id": "team-manager", "title": "Team Manager Guide", "summary": "...", "audience": "TEAM_MANAGER",
  "durationSeconds": 138, "video": "team-manager-guide.mp4", "poster": "team-manager-guide.jpg",
  "captions": "team-manager-guide.vtt", "lastChecked": "2026-12-05", "order": 1, "topic": "Matches" } ] }
```
`audience` is the guide's primary audience and is one of `TEAM_MANAGER`, `SCORER`, `PARENT`, `PLAYER`, `CLUB_MANAGER`, `GENERAL` (display groups; the labels of `PARENT` and `PLAYER` are "Parent" and "Player"). A third optional field, `alsoFor`, is a list of other audiences the guide is also listed under, for a video that suits more than one role, for example `{ "id": "availability", "audience": "PARENT", "alsoFor": ["PLAYER"], ... }` shows under both the Parent and Player tabs. Unknown or repeated values, the primary audience itself, and a value that is not a list are ignored. File names are relative to `/tutorials/`. Two optional fields (slice 2): `order`, a number giving the position within its audience (the lowest is "Start here"; a guide without one sorts after the numbered ones), and `topic`, a second-level group used on the club manager Tutorials page (a guide without one falls under "Other" there).

## API Contract

No backend endpoint. Static files, requested from the same origin: `GET /tutorials/index.json`, `GET /tutorials/<file>` (MP4 with range requests, JPEG poster, WebVTT captions). Caddy serves `/srv/cricketlegend/app/tutorials` for `/tutorials/*` (a directory mount into the caddy container, the Caddyfile handles the path before the app), with `Cache-Control: no-cache` on `index.json` (always rechecked) and a day on posters and captions. A request for `/tutorials/<name>.mp4` is answered with a `302` to `https://d3o74vknfs6xj9.cloudfront.net/tutorials/<name>.mp4` (private bucket `cricketlegend-tutorial-20261231`, `eu-west-1`, distribution `E1L9GS4MB5H0P9`; object key `tutorials/<name>.mp4`, uploaded with `Cache-Control: public, max-age=86400`). Posters and captions are not redirected: a caption track from another origin needs CORS and a `crossorigin` attribute on the player. In local development the files are copied to `ui/public/tutorials/` (git-ignored; `index.json` too).

## Rules

1. **Public and static.** Nothing in a guide may identify a real person (`docs/standards/tutorials.md` rule 3).
2. **The list is the source.** The UI shows exactly the guides in `index.json`, grouped by `audience` in this order: Team Manager, Scorer, Parent, Player, Club Manager, General (the primary audience only, so in the All view and on the Tutorials page a shared guide appears once, under its primary audience), and each group sorted by `order` then title; an empty group is not shown. A missing or invalid list shows no Guides section on the landing page and an empty-state on the Tutorials page ("No tutorials yet"), never an error page.
3. **Landing page.** A **Guides** section (id `guides`, nav link "Guides") between the offer and the lead capture: a card per guide (poster, title, audience chip, length, one-line summary) that plays the video in place (`<video controls preload="metadata" playsinline poster=...>` with the captions track). Mobile first: one column on a phone, up to three across on a wide screen.
4. **Guide page `/guides/:id`** (public, root domain; also reachable on club addresses): the guide's title, the player, the summary, the length and the last-checked date, a Back link, and "More guides" listing the others. Unknown id: a friendly not-found with a link to all guides. This is the link to put in emails.
5. **Club manager Tutorials page** (slice 2, built 2026-12-05): `/manage/tutorials`, a menu entry **Tutorials** (a new Help group, last, visible to every manager), following `docs/standards/page-anatomy.md`. A **For You** section first (the Club Manager guides, then the Team Manager and Scorer guides a club manager hands to the people they assign), then **All Guides** grouped by `topic` when any guide has one (guides without a topic under "Other"), else by audience; each guide is the same card (plays in place) with an Open Guide Page link. An empty list shows "No tutorials yet".
5a. **Role choices** (slice 2): above the cards on the landing page and on the public listing `/guides` (root and club addresses) a row of choices **All, Team Manager, Scorer, Parent, Player, Club Manager** (Parent and Player are two separate tabs), each with its guide count (the guides shown for that role, including shared ones listed through `alsoFor`); a role with no guide is shown disabled as "Coming soon". The selection is in the address as `?for=team-manager|scorer|parent|player|club-manager`, read on load, so it is a shareable link (an unknown role, or one with no guide, means All). A shared guide is listed under both of its tabs. With a role selected, the guide with the lowest `order` among those shown for that tab carries a **Start here** badge, so it is worked out per tab. The guide page's "Back To Guides" and "More guides" link to `/guides` (Back preselects the guide's primary audience).
6. **Invitation email** (slice 3, built 2026-12-05 for the team manager email; the scorer email gets its line when a scorer guide exists): the team manager and scorer emails get a line "New to this? Watch the guide" linking to `/guides/team-manager` or `/guides/scorer` (root domain from `hubUrl`/config).
7. **Accessibility:** captions on every video, poster with empty alt (the title is the text), controls reachable by keyboard.

## UI Requirements

Reuses `LandingPage` section styling (`Section`, `landingContent.ts` for the nav list), shared `Button`, MUI cards. New shared piece: `components/GuideCard` (four-file anatomy), `api/tutorialsApi.ts` (a React Query read of `/tutorials/index.json`, no auth, no retry on 404), `pages/view/GuidePage`.

## Test Plan

- **Unit/component:** `tutorialsApi` (parses, ignores unknown fields, 404 gives an empty list, groups in order); `GuideCard`; the landing Guides section (renders cards, hides when empty); `GuidePage` (video src, captions track, not-found, More guides); the nav link.
- **Manual:** play on a phone and a desktop; range requests (seeking) work through Caddy; the page loads with the list missing.
- Playwright: deferred (needs the second account for the manager page).

## Tutorials

This feature is the tutorial home. The first guide is `docs/tutorials/01-team-manager-guide.md`.

## Acceptance Criteria

1. With `index.json` and the files in place, the landing page shows a Guides section and the team manager guide plays in place, with captions.
2. `https://cricketlegend.co.za/guides/team-manager` opens the guide on its own page.
3. Removing the list file hides the landing section and does not break the page.
4. A new guide appears after uploading its video, copying its poster and captions and adding one list entry, with no release.
5. The club manager Tutorials page lists the same guides (slice 2).

## Rollout Notes

One-time server change (run by the owner): mount `/srv/cricketlegend/app/tutorials` into the caddy service (`deploy/docker-compose.prod.yml`), add the `/tutorials/*` file server to `deploy/Caddyfile`, restart the caddy container (a replaced single-file mount keeps the old file; a directory mount does not have that problem). Then the operator copies `index.json`, the MP4, poster and captions into that folder. Order: server folder and Caddy first, then deploy the UI.

Moving the videos to CloudFront (2026-12-31): upload every `.mp4` to the bucket first, then put the new `deploy/Caddyfile` on the server and recreate the caddy container. To undo, remove the redirect; this works as long as the server folder still holds the videos.

## Open questions (defaults used)

1. Public for all guides: yes (owner assumption).
2. `index.json` on the server, not in the repository: yes.
3. A club manager sees all guides: yes.
