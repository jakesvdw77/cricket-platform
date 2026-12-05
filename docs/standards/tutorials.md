# Tutorials (how-to videos and guides)

Decided by the owner on 2026-12-05 while making the first video (`docs/tutorials/01-team-manager-guide.md`). A tutorial is a short, voice-over video (and written steps) that teaches one role how to use one feature. This file is the rule set; each tutorial has its own script under `docs/tutorials/`.

## 1. Every function is covered (owner rule)

A tutorial for a feature must cover **every function a person in that role can use on those screens**, not only the happy path. Before a video is called done, fill in its **coverage table** (in its script file): one row per function, taken from the feature spec's User Stories, UI Requirements and Acceptance Criteria, and from the screens themselves. Each row names the scene that shows it, or says why it is left out and where it is covered instead (another video, or written steps). A row with neither blocks the video.

What counts as a function: every button, switch and link on the screens (including printing and downloading and what each switch does), every section a person can see or may see (a section that shows only sometimes, such as a bowling plan or club notes, is still covered and says when it appears), what the person is told when something is missing, empty or ended (no team selected yet, access ended, no number on file), and the sign-in journey that gets them there (the email, creating an account or signing in, the account chooser).

## 2. Script first, narration approved

The script file is the single source (scenes, narration, on-screen steps, coverage table, checklist). No audio is generated until the owner approves the narration. The video, captions and any written steps are all built from it, so changing a screen means editing the script and rerunning, not re-editing a video.

## 3. Demo data only

Videos are recorded on a demo club with made-up adult names and fake phone numbers, never on live data, never with junior names, never with a real person's email in view. Emails are rendered from the real template with demo values, not filmed from a real inbox. Use a plus-address you control for the demo login; the signed-in session file holds tokens and is never committed.

## 4. Keep them current

A spec that changes a screen named in a tutorial updates that tutorial's script (and coverage table) in the same change, and the video is re-recorded before release. Each tutorial carries a last-checked date. A new function added to a feature adds a row to its coverage table.

## 5. Format

Portrait phone video for Hub roles (a phone is where a parent or volunteer uses it), about 2 minutes or less per task (several short videos beat one long one), voice-over from the pipeline in `docs/tutorials/README.md` (voice-agnostic: only the audio files change when the voice does), captions when available, and plain wording with no jargon.
