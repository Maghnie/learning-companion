# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""Cut the favicon from the balloon drawing (src/assets/sketch).

The balloon's envelope, cut above the basket from balloon.webp and
balloon-dark.webp and squared to 64 px. The light cut has its colour lifted
(saturation x1.8, contrast x1.3) so it holds up at 16 px; the dark cut has
its stroke alpha tripled so it reads as a solid shape. Both go into
public/favicon.svg, which picks one by the browser's colour scheme, and the
light one, at 32 px, is public/favicon.png for browsers without SVG icons.

Usage: python3 scripts/make_favicon.py src/assets/sketch public
"""

import base64
import io
import re
import sys

import numpy as np
from PIL import Image, ImageEnhance

SKETCH, PUBLIC = sys.argv[1], sys.argv[2]

# Square crops of the envelope, in each cut's own pixels (the dark cut is
# the same photograph cut a little differently).
BOX = {"balloon": (-58, -6, 574, 626), "balloon-dark": (-56, 0, 556, 612)}


def cut(name):
    src = Image.open(f"{SKETCH}/{name}.webp").convert("RGBA")
    return src.crop(BOX[name]).resize((64, 64), Image.LANCZOS)


def light():
    c = cut("balloon")
    rgb = ImageEnhance.Color(c.convert("RGB")).enhance(1.8)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.3)
    out = rgb.convert("RGBA")
    out.putalpha(c.getchannel("A"))
    return out


def dark():
    a = np.asarray(cut("balloon-dark")).astype(float)
    a[..., 3] = np.clip(a[..., 3] * 3, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def png64(img):
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


icons = {"light": light(), "dark": dark()}
svg_path = f"{PUBLIC}/favicon.svg"
svg = open(svg_path).read()
for key, img in icons.items():
    pattern = r'(<image id="' + key + r'" width="64" height="64" href="data:image/png;base64,)[^"]+(")'
    svg, n = re.subn(pattern, lambda m, b=png64(img): m.group(1) + b + m.group(2), svg)
    assert n == 1, f"no {key} image in {svg_path}"
open(svg_path, "w").write(svg)
icons["light"].resize((32, 32), Image.LANCZOS).save(f"{PUBLIC}/favicon.png", optimize=True)
print("favicon.svg and favicon.png written")
