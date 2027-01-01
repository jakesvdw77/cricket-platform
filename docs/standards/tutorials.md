# Tutorials (how-to videos and guides)

Decided by the owner on 2026-12-05 while making the first video (`docs/tutorials/01-team-manager-guide.md`). A tutorial is a short, voice-over video (and written steps) that teaches one role how to use one feature. This file is the rule set; each tutorial has its own script under `docs/tutorials/`.

## 1. Every function is covered (owner rule)

A tutorial for a feature must cover **every function a person in that role can use on those screens**, not only the happy path. Before a video is called done, fill in its **coverage table** (in its script file): one row per function, taken from the feature spec's User Stories, UI Requirements and Acceptance Criteria, and from the screens themselves. Each row names the scene that shows it, or says why it is left out and where it is covered instead (another video, or written steps). A row with neither blocks the video.

What counts as a function: every button, switch and link on the screens (including printing and downloading and what each switch does), every section a person can see or may see (a section that shows only sometimes, such as a bowling plan or club notes, is still covered and says when it appears), what the person is told when something is missing, empty or ended (no team selected yet, access ended, no number on file), and the sign-in journey that gets them there (the email, creating an account or signing in, the account chooser).

## 1a. The review gate (owner rule, 2026-12-06)

A video is never recorded against a moving target. Before each video, the screens it shows are reviewed and, where the owner wants, changed. Each video moves through these states, in order, and the roadmap shows where each one is:

1. **Planned**: a plan file in `docs/tutorials/plans/` (from `TEMPLATE.md`): the storyboard, every screen and function the video will show, what the owner should check on each screen, the demo data it needs and the open questions.
2. **In review**: the owner walks the real screens on the demo club with the plan in hand and makes changes through the normal flow (spec, build, PR, merge, deploy). Changes are noted in the plan. This is also a review of the application as a whole.
3. **Frozen**: the owner says the screens are agreed. The plan records the commit or release; the screens in the plan do not change until the video is published (a later change means the video is re-planned).
4. **Narration approved**: written from the frozen screens (rule 2).
5. **Recorded**: the tutorial's check mode passes, then the video is recorded; the owner reviews the draft.
6. **Published**: files copied to the server, the guide list updated, the roadmap row marked done.

## 2. Script first, narration approved

The script file is the single source (scenes, narration, on-screen steps, coverage table, checklist). No audio is generated until the owner approves the narration. The video, captions and any written steps are all built from it, so changing a screen means editing the script and rerunning, not re-editing a video.

## 3. Demo data only

Videos are recorded on a demo club with made-up adult names and fake phone numbers, never on live data, never with junior names, never with a real person's email in view. Emails are rendered from the real template with demo values, not filmed from a real inbox. Use a plus-address you control for the demo login; the signed-in session file holds tokens and is never committed.

## 3a. Shown but obscured in the video, fully tested (owner, 2026-12-06)

Some screens must appear in a tutorial so the viewer knows they exist, but their **content must not be readable on video** because it can change before and after go-live or is sensitive: the **consent and waiver wording** (spec 168; the lawyer may change it), a password being typed (always dots), any real personal detail. The rule is the same for all of them:

- **In the recording** the screen is shown with its content **blurred** (a CSS blur applied to the content region by the recording script at record time; the heading, the tick boxes and the buttons stay sharp so the viewer sees the step), and the narration says **what the screen is for, never what it says**.
- **In the test (check mode)** nothing is obscured: the script reads and asserts the real screen (it appears, the wording loads, both ticks are required, Accept And Continue works, it is never shown again after accepting, a changed version asks again). So the tutorial still tests the screen even though the video hides it.
- The content region of such a screen carries a stable test id (for the consent screen, `consent-body`) so the recording script can blur exactly that region and the check can read it.
- The plan for the video lists each obscured screen and what the narration says about it.

## 4. Keep them current

A spec that changes a screen named in a tutorial updates that tutorial's script (and coverage table) in the same change, and the video is re-recorded before release. Each tutorial carries a last-checked date. A new function added to a feature adds a row to its coverage table.

## 5. Format

Portrait phone video for Hub roles (a phone is where a parent or volunteer uses it), about 2 minutes or less per task (several short videos beat one long one), voice-over from the pipeline in `docs/tutorials/README.md` (voice-agnostic: only the audio files change when the voice does), captions when available, and plain wording with no jargon.

**Desktop manager videos (owner, 2027-01-01):** show the side menu while going to a page, then shrink it with **Collapse menu** and keep it collapsed while working there, so the page is as large as possible. The first video that does it says so in one line. Phone recordings are not affected.
