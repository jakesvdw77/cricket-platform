"""Assembles the recorded clips and the audio into a draft video, then makes the light publish files.

Usage: python assemble.py [tutorialdir] [slug] [title] [audience] [summary]
Reads <dir>/clips/sceneN.webm + sceneN.json (start offset), <dir>/audio/sceneN.wav, <dir>/durations.json and the scene texts
(scenes/<n>.json beside this file is passed as SCENES env, default scenes/01-team-manager.json).
Writes <dir>/out/<slug>-draft.mp4 and <dir>/publish/<slug>.mp4 (light), .jpg poster, .vtt captions and index.json.
"""
import json, os, re, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
dr = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Development/cricketlegend-tutorials/01-team-manager")
slug = sys.argv[2] if len(sys.argv) > 2 else "team-manager-guide"
title = sys.argv[3] if len(sys.argv) > 3 else "Team Manager Guide"
audience = sys.argv[4] if len(sys.argv) > 4 else "TEAM_MANAGER"
summary = sys.argv[5] if len(sys.argv) > 5 else ""
scenes = json.load(open(os.environ.get("SCENES", os.path.join(here, "scenes", "01-team-manager.json"))))
dur = json.load(open(os.path.join(dr, "durations.json")))
PAD = 1.2
out = os.path.join(dr, "out"); pub = os.path.join(dr, "publish")
os.makedirs(out, exist_ok=True); os.makedirs(pub, exist_ok=True)

def probe(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout)

# The output shape follows the recording, so a desktop recording is never squeezed into the phone size. VIDEO_SIZE overrides it.
def video_size():
    if os.environ.get("VIDEO_SIZE"):
        return os.environ["VIDEO_SIZE"]
    first = os.path.join(dr, "clips", f"scene{scenes[0]['id']}.webm")
    found = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", first],
        capture_output=True, text=True, check=True).stdout.strip().split(",")
    return f"{found[0]}:{found[1]}" if int(found[0]) > int(found[1]) else "780:1688"

SIZE = video_size()

for s in scenes:
    i = s["id"]
    clip = json.load(open(os.path.join(dr, "clips", f"scene{i}.json")))
    start = clip["start"]
    # A scene whose actions take longer than its narration records its own "length"; the audio is padded with silence.
    length = clip.get("length") or dur[str(i)] + PAD
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.2f}", "-i", os.path.join(dr, "clips", f"scene{i}.webm"),
        "-i", os.path.join(dr, "audio", f"scene{i}.wav"), "-t", f"{length:.2f}",
        "-vf", f"fps=30,scale={SIZE}:flags=lanczos,format=yuv420p", "-af", "adelay=300|300,apad,aresample=44100",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart",
        os.path.join(out, f"scene{i}.mp4")], check=True)
open(os.path.join(out, "list.txt"), "w").write("".join(f"file 'scene{s['id']}.mp4'\n" for s in scenes))
draft = os.path.join(out, f"{slug}-draft.mp4")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(out, "list.txt"),
    # Re-encode the join (not -c copy): copied scene joins left tiny audio/video length gaps that made QuickTime stop after the first scene.
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-af", "aresample=async=1:first_pts=0", "-movflags", "+faststart", draft], check=True)

# Light publish copy (about 4 MB for 2 minutes), poster, captions, list entry.
final = os.path.join(pub, f"{slug}.mp4")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", draft, "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-c:a", "aac", "-b:a", "96k", final], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "2.5", "-i", final, "-frames:v", "1", "-vf", "scale=520:-1", "-q:v", "4",
    os.path.join(pub, f"{slug}.jpg")], check=True)

def ts(t):
    return f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{t % 60:06.3f}"
t = 0.0; n = 1; lines = ["WEBVTT", ""]
for s in scenes:
    i = s["id"]; length = probe(os.path.join(out, f"scene{i}.mp4"))
    text = s["text"].replace("support at cricketlegend dot co dot za", "support@cricketlegend.co.za")
    sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", text) if x.strip()]
    total = sum(len(x) for x in sents); cur = t + 0.3
    for x in sents:
        d = dur[str(i)] * len(x) / total
        lines += [str(n), f"{ts(cur)} --> {ts(cur + d)}", x, ""]; n += 1; cur += d
    t += length
open(os.path.join(pub, f"{slug}.vtt"), "w").write("\n".join(lines))
entry = {"id": slug.replace("-guide", ""), "title": title, "summary": summary, "audience": audience, "durationSeconds": round(probe(final)),
         "video": f"{slug}.mp4", "poster": f"{slug}.jpg", "captions": f"{slug}.vtt", "lastChecked": __import__("datetime").date.today().isoformat()}
# A wide (desktop) recording says so, so the player has its shape before the video loads (spec 173 rule 4a).
width, height = (int(part) for part in SIZE.split(":"))
if width > height:
    entry["wide"] = True
idx_path = os.path.join(pub, "index.json")
idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {"guides": []}
old = next((g for g in idx["guides"] if g["id"] == entry["id"]), None)
if old and not entry["summary"]:
    entry["summary"] = old.get("summary", "")
idx["guides"] = [g for g in idx["guides"] if g["id"] != entry["id"]] + [entry]
json.dump(idx, open(idx_path, "w"), indent=2)
print("draft", draft, "| publish", final, round(os.path.getsize(final) / 1048576, 1), "MB")
