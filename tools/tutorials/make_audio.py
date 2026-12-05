"""Makes one WAV per scene with Kokoro (kokoro-onnx), and durations.json.

Usage (from the voice virtualenv, see README): python make_audio.py scenes/01-team-manager.json [outdir]
Voice: bm_george (British male), speed 1.0, en-gb. The model files live in $TUTORIAL_HOME/voice.
"""
import json, os, sys
import soundfile as sf
from kokoro_onnx import Kokoro

home = os.environ.get("TUTORIAL_HOME", os.path.expanduser("~/Development/cricketlegend-tutorials"))
scenes_file = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(home, "01-team-manager")
os.makedirs(os.path.join(out, "audio"), exist_ok=True)
k = Kokoro(os.path.join(home, "voice", "kokoro-v1.0.onnx"), os.path.join(home, "voice", "voices-v1.0.bin"))
durations = {}
for s in json.load(open(scenes_file)):
    audio, sr = k.create(s["text"], voice=os.environ.get("TUTORIAL_VOICE", "bm_george"), speed=1.0, lang="en-gb")
    sf.write(os.path.join(out, "audio", f"scene{s['id']}.wav"), audio, sr)
    durations[s["id"]] = round(len(audio) / sr, 2)
    print(s["id"], durations[s["id"]], "s")
json.dump(durations, open(os.path.join(out, "durations.json"), "w"))
print("total", round(sum(durations.values()), 1), "s")
