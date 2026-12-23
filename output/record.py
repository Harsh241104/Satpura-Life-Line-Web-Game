"""Render the radio cast locally. Copy reviewed MP3s and manifest to src/voices."""
from pathlib import Path
import hashlib
import json
import sys

import lameenc
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

# Hindi voices supply the main timbre. Mix in English voices for clarity.
cast = {
    "Prakash": ("hm_omega", "bm_george", .75, 1.0),
    "UNIT-2": ("hm_psi", "am_michael", .78, 1.02),
    "UNIT-3": ("hm_omega", "am_puck", .55, 1.075),
    "UNIT-4": ("hf_alpha", "af_heart", .73, 1.025),
    "UNIT-5": ("hm_psi", "bm_lewis", .52, 1.08),
}
model = Kokoro("output/kokoro-v1.0.int8.onnx", "output/voices-v1.0.bin")
out = Path("output/recordings")
out.mkdir(exist_ok=True)
lines = json.loads(Path("src/dialogue.json").read_text(encoding="utf8"))
index = out / "manifest.json"
manifest = json.loads(index.read_text()) if len(sys.argv) > 1 else {}

for name in sys.argv[1:] or lines:
    speaker, text, limit, ipa = lines[name]
    primary, secondary, weight, speed = cast[speaker]
    style = weight * model.voices[primary] + (1 - weight) * model.voices[secondary]
    assert model.tokenizer.known(ipa) == ipa, name
    for _ in range(4):
        samples, rate = model.create(ipa, voice=style, is_phonemes=True, speed=speed)
        voiced = np.flatnonzero(abs(samples) > .008)
        samples = samples[max(0, voiced[0]-650):voiced[-1]+1250]
        if len(samples)/rate < limit - .105:
            break
        speed *= len(samples)/rate / (limit - .15)
    # Level speech without raising the tails of quiet syllables.
    samples = np.tanh(samples * min(12, .208 / np.sqrt(np.mean(samples**2))))
    samples[:120] *= np.linspace(0, 1, 120)
    samples[-360:] *= np.linspace(1, 0, 360)
    enc = lameenc.Encoder()
    enc.set_bit_rate(96)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    data = enc.encode((samples * 31000).astype("int16").tobytes()) + enc.flush()
    (out / (name + ".mp3")).write_bytes(data)
    manifest[name] = dict(speaker=speaker, text=text, ipa=ipa, voice=[primary, secondary, weight],
                          speed=round(speed, 4), sha256=hashlib.sha256(data).hexdigest())
    print(name, round(len(samples)/rate, 2), round(speed, 2), flush=True)

index.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8")

# A short, unfiltered sample of the five voices, separate from the game.
if all((out / (name + ".mp3")).exists() for name in lines):
    sample = []
    for name in ["brief", "side", "rear", "ready", "warning"]:
        audio, rate = sf.read(out / (name + ".mp3"), dtype="int16")
        sample.extend([audio, np.zeros(round(.23 * rate), dtype="int16")])
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(96)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    (out / "crew-preview.mp3").write_bytes(encoder.encode(np.concatenate(sample).tobytes()) + encoder.flush())
