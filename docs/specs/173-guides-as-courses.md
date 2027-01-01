# 173: Guides as courses (landing of course cards, course page with autoplay)

**Depends on:** `167-tutorial-guides.md` (the static `index.json`, `/tutorials/*`, `GuideCard`, `GuideBrowser`, `/guides`, `/guides/:id`, `/manage/tutorials`), `docs/standards/page-anatomy.md`, `docs/standards/design-system.md`.
**Status:** approved (layout approved by the owner 2026-12-08; slices 1 and 2 built, slice 3 pending). Layout approved by the owner 2026-12-08 against `docs/mockups/guides-courses-mockup.html`. The mockup is the visual reference; this spec is the contract.

## Problem & Goals

The guides page today is a role filter tab row over a flat list of cards. With ten videos that follow a real order (welcome, get in, set up the child, every week, after the game, who can help), the filter row is ugly and hides the order. People should work through a role's videos in sequence, like a short course.

**Goals**
- `/guides` becomes a **landing of course cards**: Parent, Team Manager, Club Manager, Scorer (coming soon), Player (coming soon).
- Each course has its own page `/guides/course/:course` with a **player, Autoplay next, the lesson list in order with watched ticks, a Bonus section, and Overview / Resources / Transcript tabs**.
- Still **no release to add a video**: courses and order come from `index.json`.
- The existing `/guides/:id` link (used in invitation emails) keeps working.

## Non-goals

- Accounts, server-side progress, certificates, quizzes, comments, search.
- Uploading through the app (files are still copied to the server).
- Resource downloads beyond a list of links in `index.json` (the Resources tab shows "No resources yet" when none).
- Translated or per-club courses.

## User Stories

- As a parent, I open the Parent course and watch the videos in order; the next one starts by itself unless I switch Autoplay off.
- As a returning parent, I see which videos I have watched and carry on where I stopped.
- As a team manager who got an email link to `/guides/team-manager`, the link still opens that video.
- As the owner, I add a video to a course by copying its files and one list entry that names the course and position.

## Data Model Changes

None in the database. `index.json` gains a `courses` list and three optional guide fields. Existing guides without them keep working (they fall back as below).

```json
{
  "courses": [
    { "id": "parent", "title": "Parent course", "audience": "PARENT", "tagline": "For parents and guardians",
      "summary": "From the first invitation to match day and the results.", "order": 2, "status": "live" },
    { "id": "scorer", "title": "Scorer course", "audience": "SCORER", "summary": "...", "order": 5, "status": "soon" }
  ],
  "guides": [
    { "id": "parent-getting-in", "course": "parent", "step": 1, "stepGroup": "1", "alternativeTo": "parent-new-to-the-club",
      "bonus": false, "transcript": "parent-getting-in.txt",
      "resources": [ { "label": "Printable checklist", "href": "/tutorials/parent-checklist.pdf" } ] }
  ]
}
```

- `course` names a course id; `step` is the position (lowest first); `bonus: true` puts the video under **Bonus** after the numbered steps.
- `alternativeTo` pairs two videos that share one step ("1a OR 1b"): they appear together under that step with an "or" divider, and either one counts as completing the step.
- A guide with no `course` falls back to the course whose `audience` matches its own `audience` (sorted by `order`, then title), so today's Team Manager and Club Manager guides need no edit. A course with no guides and status `soon` shows "Coming soon" and is not clickable.
- `transcript` is an optional text or `.vtt` file name under `/tutorials/`; absent means the Transcript tab reads the captions file.
- `wide: true` is optional and says the main `video` is a wide (desktop) recording, so the player has the tablet shape before the video loads (rule 4a). The `phone` recording is always upright.
- `phone` is an optional second recording of the same guide for phone screens: `{ "video": "c01-phone.mp4", "poster": "c01-phone.jpg", "captions": "c01-phone.vtt" }`. `video` is required inside it; without it the whole `phone` entry is ignored (rule 4b).
- Unknown fields and a missing or invalid `courses` list are ignored: the page falls back to one course per audience that has guides.

**Sharing and role links (owner, 2026-12-08).** A video can also appear in other courses through `alsoIn: [{ "course": "player", "step": 3, "bonus": false }]`: each course gives it its own place, progress is per video so a tick carries across, and the single-video page names its main course. A course can list other audiences it serves with `alsoAudiences` (the Team manager and scorer course serves `SCORER`), so a `?for=scorer` link, and a guide with that audience and no `course`, finds it. The Team Manager and Scorer videos are one course (id `match-day`); Scorer is no longer a course of its own.

## API Contract

No backend endpoint. Static files as in 167 (`GET /tutorials/index.json` with `no-cache`, media with a day's cache). Watch progress lives only in the browser (`localStorage`, key `cl.guides.progress.v1`, a map of guide id to `{ watched: boolean, seconds: number }`); it is per device and lost if cleared. Server-side progress is a later spec if the owner wants it across devices.

## Rules

1. **Landing `/guides`** (owner, 2026-12-08: the cards run Club Manager, Parent, Player on the first row, then Team Manager and Scorer on the next, set by each course's `order`: 1 Club Manager, 2 Parent, 3 Player, 4 Team Manager, 5 Scorer; three across on a wide screen) (public, root and club addresses): title, one line of help, then course cards: cover, audience line, title, summary, "N videos · M min", a progress bar from local progress, and a Start / Continue / Watch Again button. Coming-soon courses are dimmed with no button. The role tab row from 167 rule 5a is removed. `?for=parent|team-manager|club-manager|scorer|player` is kept as a redirect to the matching course page so old shared links still work.
2. **Course page `/guides/course/:course`:** breadcrumb (Guides, then course title), the **player** at the top left with the current lesson's title, the **lesson list** on the right (below the player on a phone), and tabs **Overview** (the lesson summary and "what you will learn"), **Resources** (links, or "No resources yet"), **Transcript** (from `transcript` or the captions). An unknown or soon course shows a friendly not-found with a link to all guides.
3. **Lesson list:** numbered steps in order, an "or" divider for `alternativeTo` pairs, then a **Bonus** section; each row shows a tick (done), poster, title, length; the current row has the gold bar. Progress header: "n of m watched".
4. **Autoplay next:** a switch under the player, **on by default**, stored on the device. When a video ends and a next lesson exists, a 5 second **Up next** overlay (ring countdown, Play Now, Cancel) starts it; Cancel or the switch off stops auto advance. The last lesson shows "Course complete" and a link back to Guides. An `alternativeTo` pair counts as one step: after finishing 1a the next lesson is step 2, not 1b. Respect `prefers-reduced-motion` (no ring animation) and never autoplay with sound before the person has interacted (the first video starts on tap).
4a. **Player shape** (owner, 2026-12-31): an upright (phone) video plays in a phone-shaped frame, as tall as the screen allows (78% of its height), not in a wide black box. A wide video (the desktop tours) plays in a tablet-shaped frame on its side. On large screens the course page and the guide page widen so that frame is large. This applies to the course player and to the guide player (`/guides/:id`, and a guide card playing in place). Shared piece: `components/DeviceFrame`. The shape is taken from the list's `wide` field from the start, so the frame does not change size once the video loads; the video's own size has the last word if the two differ, and a guide without the field starts upright.
4b. **Two sizes** (owner, 2026-12-31: Club Manager videos only; every other course stays phone-only): a guide with a `phone` entry plays that recording on a screen narrower than 600 px (the theme's `sm` breakpoint) and the main `video` on anything wider, wherever the guide is played. A **Desktop | Phone** switch above the player (owner, 2027-01-01; only for a guide with both) plays the other one from the beginning; the pick holds for the following lessons until the page is left and is not saved. The automatic choice is made when the lesson opens and does not change while it is open, so turning the phone or resizing the window never restarts a video. The phone recording has its own captions and poster: the main video's are never used for it, because the timing and shape differ; the Transcript tab follows the recording being played. Lesson list thumbnails, course cards and shown lengths stay those of the main video, and watched ticks and the resume position belong to the guide, whichever size was watched.
5. **Watched ticks:** a video is marked watched at 90% of its length or at its end; resume position is saved every 5 seconds and the course card button says Continue when something is partly watched. A "Reset Progress" menu item on the course page clears it (confirm dialog, `components/ConfirmDialog`).
6. **Old links:** `/guides/:id` (video page from 167, used in emails) still opens that single video, with a "Part of the Parent course" link to its course page and no other change.
7. **Club manager Tutorials page** (`/manage/tutorials`): keeps the **For You** section and then lists courses as the same cards (page-anatomy skeleton unchanged); opening a course goes to the course page with Back returning to Tutorials through the shared `utils/returnTo` helper of spec 127 (only `/manage/` paths; the public `/guides` pages have no `returnTo`, Back is a plain link to `/guides`). **Slice 3, not built yet.**
4a. **One video element, no custom Full Screen** (owner, 2026-12-09, after hand tests on an iPhone): the same `<video>` element plays every lesson (only its source changes), because a phone lets an element started with a tap carry on with the next source but blocks a new element that starts alone. The lesson the page opens on is worked out once (first not yet watched); marking a lesson watched never moves the page to the next lesson; Next Lesson and Up next start the next lesson at 0:00 (a lesson picked from the list resumes). A custom Full Screen button was tried and removed: on an iPhone it broke the layout and the video's own controls, so the browser's own expand control is the only one. Opening a course scrolls to the top.
8. **Accessibility:** captions track on every video, controls reachable by keyboard, the Up next overlay is focus-trapped with Cancel focused, tick state also stated in text for screen readers, switch has a visible label.
9. **Compliance:** only the shared compact `Button` and `CompactToggleGroup`; Barlow fonts and theme tokens from `ui/src/theme.ts` (the mockup colours are a reference, take the literal values from the theme); mobile first at 375 px, list under the player; no raw MUI `Button`.

## UI Requirements

Reuse `GuideBrowser`'s data read (`api/tutorialsApi.ts`) and `GuideCard`'s poster/length formatting. New shared pieces (four-file anatomy each): `components/CourseCard`, `components/CoursePlayer` (video, Autoplay switch, Up next overlay), `components/LessonList`; new page `pages/view/CoursePage`; `hooks/useGuideProgress` (localStorage). `GuideBrowser`'s role tabs are removed, not left unused. Stories for each new component.

## Test Plan

- **Unit:** `tutorialsApi` (courses parsed; missing `courses` falls back to one per audience; `alternativeTo` pairing; step order; unknown fields ignored); `useGuideProgress` (90% rule, resume, reset, corrupt storage ignored).
- **Component:** `CourseCard` (progress bar, Start/Continue, soon state), `LessonList` (order, or divider, Bonus, ticks, current row), `CoursePlayer` (Autoplay on by default, 5 s overlay, Cancel, Play Now, last lesson complete state, switch persists).
- **Page:** `CoursePage` (tabs, not-found, soon course, Back to Guides); `/guides?for=parent` redirect; `/guides/:id` still opens a single video.
- **Manual:** phone 375 px and desktop; real autoplay chain across the Parent course; seeking through Caddy.
- Playwright: deferred as in 167.

## Tutorials

This is the tutorial home, so the coverage table is the course list: Parent (W00 as Welcome, P01a or P01b as step 1, P02a, P03, P04, P05, B01 as Bonus), Team Manager (guide 01), Club Manager (guide 02). Scorer and Player are listed as coming soon.

## Acceptance Criteria

1. `/guides` shows course cards, not role tabs, with Scorer and Player dimmed as coming soon.
2. The Parent course page lists the videos in order, shows 1a/1b as an either-or step, and shows the desktop tour under Bonus.
3. With Autoplay on, finishing a video starts an Up next countdown and then the next lesson; Cancel or Autoplay off stops it.
4. Watched ticks and Continue survive a page reload on the same device and clear with Reset Progress.
5. `/guides/team-manager` (email link) still opens that video; `/guides?for=parent` lands on the Parent course.
6. With no `courses` list in `index.json`, every audience that has guides still appears as a course.
7. Adding a video to a course needs only the files and one list entry, no release.

## Rollout Notes

Slice 1: data model and `/guides` landing plus the course page without progress. Slice 2: progress, ticks, Autoplay and Up next. Slice 3: club manager Tutorials page and the old-link redirects. The server `index.json` needs the `courses` list and the new fields when slice 1 is deployed (a guide without them still displays through the fallback, so deploy order is safe). The owner copies the finished videos into `/srv/cricketlegend/app/tutorials` and updates `index.json`. Per the owner's standing rule, tests, standards review and deploy run only after the videos are approved.

## Open questions (defaults used)

1. Progress is per device only: yes for now.
2. Autoplay is on by default: yes (as in the approved mockup).
3. Resources start empty; the first real one (a printable checklist) is the owner's call.
4. Transcript source is the captions file unless a transcript file is named.
