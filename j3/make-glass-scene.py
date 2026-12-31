"""Make j3-verre.jpg from this Mac's aerial wallpaper: python3 j3/make-glass-scene.py (needs ffmpeg, numpy, pillow).

One picture, two 16:9 halves of the same view: dusk above for dark mode, daylight below for light mode.
The picture is Apple's, so it stays out of the repository.
"""
import os, subprocess
import numpy as np
from PIL import Image, ImageFilter

HOME = os.path.expanduser("~")
VIDEO = f"{HOME}/Library/Application Support/com.apple.wallpaper/aerials/videos/86E89C23-C39B-44C8-A985-E56EEA6456FE.mov"
OUT = f"{HOME}/.t3/userdata/themes/j3-verre.jpg"
W, H = 2560, 1440

raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-ss", "200", "-i", VIDEO, "-frames:v", "1",
     "-vf", f"hqdn3d=6:5:6:5,scale={W}:{H}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb48le", "-"],
    check=True, capture_output=True).stdout
frame = np.frombuffer(raw, "<u2").reshape(H, W, 3) / 65535


def saturate(x, amount):
    grey = (x @ [0.2126, 0.7152, 0.0722])[..., None]
    return grey + (x - grey) * amount


def picture(x):
    return Image.fromarray((np.clip(x, 0, 1) * 255).round().astype("uint8")).filter(ImageFilter.GaussianBlur(1.6))


dusk = saturate(np.clip(frame * 1.25, 0, 1) ** 0.68, 1.15)
day = saturate(np.clip(frame * 1.5, 0, 1) ** 0.36, 1.25)
rows = np.linspace(0, 1, H)[:, None, None]
day *= 1 + np.exp(-(((rows - 0.5) / 0.22) ** 2)) * np.array([0.176, 0.08, 0])
# Dark text on the bare scene needs a bright floor to reach 4.5:1
day = 0.27 + day * 0.8

scene = Image.new("RGB", (W, H * 2))
scene.paste(picture(dusk), (0, 0))
scene.paste(picture(day), (0, H))
scene.save(OUT, quality=86, subsampling=0)
