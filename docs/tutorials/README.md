# Tutorials

**The plan for every tutorial, in order, and how each doubles as a test: `roadmap.md`.**

How-to videos and guides, one script per file here (`NN-name.md`). Rules: `docs/standards/tutorials.md`.

## Pipeline (built 2026-12-05 for tutorial 01)

1. **Script** (the markdown file): scenes, narration, coverage table. The owner approves the narration before any audio.
2. **Audio:** one WAV per scene from Kokoro (`kokoro-onnx`, voice `bm_george`, speed 1.0, `en-gb`), made with a small Python script reading the scene texts. Runs locally on the Intel Mac (no PyTorch); model `kokoro-v1.0.onnx` (325 MB) and `voices-v1.0.bin` from the kokoro-onnx GitHub release `model-files-v1.0`. Voice-agnostic: an Azure voice can replace it, only the WAVs change.
3. **Recording:** a Playwright script drives the demo club at `demo.localhost:5173` in a phone viewport (390 x 844, device scale 2), one clip per scene, timed to the audio length, with a gold ring marking taps. The signed-in session is captured once by `login-capture.mjs` (the owner types the password; only tokens are saved in `state.json`, never committed). Logged-out and card scenes need no session.
4. **Assembly:** `ffmpeg` trims each clip to its audio plus a short pause, scales to 780 x 1688, encodes H.264 + AAC and joins the scenes.
5. **Demo data:** `demo-seed.sql` (idempotent; the match date is 4 days ahead of the run date) in the scratch database; the demo manager's `keycloak_user_id` is kept in the seed so a re-run keeps the login linked.

The scripts live in `tools/tutorials/` (see its README for setup and every command); the large and secret files (voice model, audio, clips, videos, saved login) live outside git in `~/Development/cricketlegend-tutorials/`.
