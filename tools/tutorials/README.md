# Tutorial tooling

The scripts that make a tutorial video from its script file (`docs/tutorials/NN-name.md`). Rules: `docs/standards/tutorials.md`. Publishing and the pages that show the videos: `docs/specs/167-tutorial-guides.md`.

**What is in git** (small source): `scenes/` (narration per scene), `cards/` (title, email and closing cards), `demo/demo-seed.sql` (the demo club), `record.mjs`, `login-capture.mjs`, `make_audio.py`, `assemble.py`.
**What is not in git** (large, reproducible or secret): the voice model, the audio, the clips, the finished videos and the saved login session (`state.json`, tokens). They live in `~/Development/cricketlegend-tutorials/` (set `TUTORIAL_HOME` and `TUTORIAL_DIR` to use another folder):

```
~/Development/cricketlegend-tutorials/
  voice/                    kokoro-v1.0.onnx (325 MB), voices-v1.0.bin (28 MB), samples/
  01-team-manager/          one folder per tutorial
    audio/ durations.json   made by make_audio.py
    clips/ raw/             made by record.mjs
    state.json              the signed-in session (secret, mode 600; never commit)
    out/                    scene clips and the full-quality draft
    publish/                the light MP4, poster, captions and index.json to copy to the server
```

## One-time setup (Intel Mac, no PyTorch needed)

1. `brew install ffmpeg espeak-ng` (on an Intel Mac Homebrew compiles these: allow an hour or more).
2. A Python 3.10 to 3.12 virtualenv, for example with uv: `curl -LsSf https://astral.sh/uv/install.sh | sh`, then `uv venv --python 3.12 ~/Development/cricketlegend-tutorials/voice/.venv && . ~/Development/cricketlegend-tutorials/voice/.venv/bin/activate && uv pip install kokoro-onnx soundfile`.
3. The voice files (if the folder is empty), from the kokoro-onnx GitHub release `model-files-v1.0`: `kokoro-v1.0.onnx` and `voices-v1.0.bin` into `voice/`.
4. Playwright and Chromium already come with `ui/` (`cd ui && npx playwright install chromium` if missing).

## Making a video

1. **Script and narration:** write `docs/tutorials/NN-name.md` (with its coverage table) and the scene texts in `scenes/NN-name.json`. The owner approves the narration before any audio.
2. **Demo data:** (after the seed, run `demo/demo-sections.sql` for the club's real section structure, spec 169 rule 10, then `demo/demo-seed-vet-parent.sql` (Dale Mercer, a Vets player and a parent, for the two-tile scene) and `demo/demo-hub-content.sql` for the league affiliation, messages and social links the Hub tour needs) the scratch backend (port 9082) and Vite (5173) running; the demo club seeded and a verified demo login:
   `psql ... -v ON_ERROR_STOP=1 -v demo_email='you+demo@example.com' -v demo_keycloak_id='<keycloak id once signed up>' -v demo_club_manager_email='you+democlub@example.com' -v demo_club_manager_keycloak_id='<id, or empty>' -f tools/tutorials/demo/demo-seed.sql`. The two `demo_club_manager_*` variables are for Casey Fielding, the demo club manager (Manager access role); each demo login needs its own sign-up and email verification.
   Add `demo.localhost:5173/*` (and the origin) to the local Keycloak client's redirect URIs and web origins. Sign up at `demo.localhost:5173/register` with that address and verify the email.
3. **Audio:** `python tools/tutorials/make_audio.py tools/tutorials/scenes/NN-name.json <tutorial folder>`.
4. **Log in once per session:** `cd tools/tutorials && node login-capture.mjs` opens a phone-sized window; you sign in yourself (the script never sees the password) and it saves `state.json`. **The session expires after about 30 minutes idle, so rerun this before recording.**
5. **Record:** `cd tools/tutorials && node record.mjs` (or `node record.mjs 4,5` for some scenes). One clip per scene, timed to the audio, with a gold ring on taps. Edit the `scenes` object in `record.mjs` to add a tutorial's scenes.
6. **Assemble:** `python tools/tutorials/assemble.py <tutorial folder> <slug> "<Title>" <AUDIENCE> "<summary>"` makes the full-quality draft and the light publish files.
7. **Review** the draft with the owner, then publish.

## Publishing

1. Upload the video to S3 (first, or the guide shows a video that does not play):
   ```bash
   aws s3 cp publish/<slug>.mp4 s3://cricketlegend-tutorial-20261231/tutorials/ --cache-control "public, max-age=86400"
   ```
2. Copy `publish/<slug>.jpg` and `.vtt` into `/srv/cricketlegend/app/tutorials/` on the server and add the guide's entry to the server's `index.json` (merge, do not overwrite: that file lists every guide). No app release is needed. The pages are `cricketlegend.co.za/#guides` and `/guides/<id>`.

**A second size for phones** (Club Manager videos only, spec 173 rule 4b): record the guide a second time on a phone screen, upload `<slug>-phone.mp4` to S3 the same way, copy `<slug>-phone.jpg` and `<slug>-phone.vtt` to the server, and add to the guide's entry: `"phone": { "video": "<slug>-phone.mp4", "poster": "<slug>-phone.jpg", "captions": "<slug>-phone.vtt" }`. The main `video` stays the desktop recording.

To replace a video, use a new file name and change `index.json`: the old copy of the same name stays cached for up to a day.

## Lessons learned (2026-12-05)

- `recordVideo` does not scale the page: the recording size must equal the viewport (390 x 844); enlarge afterwards in ffmpeg (done in `assemble.py`).
- A clip starts when the page is ready (`mark()`), and every scene keeps recording until the narration and a tail fit after the mark; ffmpeg trims the rest.
- Use `-shortest` carefully: a clip shorter than its audio cuts the narration, so `record.mjs` always records the audio length plus a tail.
- Replacing a single-file Docker bind mount (Caddyfile) leaves the container on the old file; write in place or recreate the container.
- Re-running the demo seed deletes the demo person: pass `demo_keycloak_id` so the login stays linked.
