# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""Cut the balloon's tether from its own rigging (src/assets/sketch).

Two strands of the balloon's ropes are cut, made transparent (light cut:
colour-to-alpha against the paper) and straightened along a quadratic fit
of their centre line. Each is chained end to end with cross-fades (every
other piece mirrored so the repeat does not show), and the two are twisted
round each other into one thicker rope, the strand in front changing every
half turn. The rope is then laid along a path traced from a pencil sketch
of where it should run, sampled along the path's normal so it keeps its
width on the steep stretches.

The path is in CSS pixels of the Home page's balloon column (the balloon
drawn 352px wide, its top at 0), so the page can place the questions on
it: the script prints where each one sits and the rope's angle there.

Usage: python3 scripts/make_rope.py src/assets/sketch
"""

import json
import sys

import numpy as np
from PIL import Image

SKETCH = sys.argv[1]
# The Home balloon's width on wide screens, CSS px. The path and the
# questions below were traced on a 352px balloon; everything scales with it.
BALLOON = 320
K = BALLOON / 352
SCALE = 0.7 * K  # CSS px per drawing px: the balloon is drawn at 352 / 507
TOP = round(410 * K)  # the rope image's top, CSS px down the column
LEFT = round(-24 * K)  # and its left edge, CSS px from the column's left
WIDTH_CSS = round(410 * K)
FADE = 22  # cross-fade between strand pieces, rows
TWIST = 34  # rows per full turn of the twist
SPREAD = 3.2  # how far each strand swings off the rope's centre, px
HALF = 13  # half the rope's band, px, for the warp

# (x0, x1, y0, y1) of each strand, in each cut's own pixels
STRANDS = {
    "balloon": [(140, 175, 632, 745), (322, 356, 630, 718)],
    "balloon-dark": [(134, 169, 632, 745), (316, 350, 630, 718)],
}

# The sketched rope, CSS px in the column: tied on inside the lower edge
# of the envelope's load ring, out past the basket to the right, then in
# wide swings across the column to behind the privacy panel. The sketch had
# two swings; the questions are longer than its strokes for them, so there
# is a third, and each question gets a stretch of its own.
TRACED = [
    (198, 428), (204, 447), (245, 470), (300, 488), (338, 510), (352, 538),
    (338, 562),
    (280, 586), (200, 615), (120, 643), (62, 664), (38, 684),
    (46, 704), (95, 722),
    (180, 750), (260, 778), (318, 802), (346, 826), (338, 849),
    (288, 870), (205, 896), (125, 920), (78, 944), (66, 972),
    (84, 1010), (122, 1060), (150, 1120), (140, 1190), (112, 1260),
    (112, 1340), (140, 1420), (160, 1500), (150, 1600), (125, 1700),
    (122, 1800), (140, 1900), (150, 2000),
]
PATH = [(x * K, y * K) for x, y in TRACED]
BOTTOM = round(2000 * K)  # CSS px down the column; the page clips the rest
# About the middle of each swing, CSS px in the column.
QUESTIONS = [(x * K, y * K) for x, y in [(195, 618), (190, 754), (200, 896)]]


def premult(rgba):
    out = rgba.astype(float)
    out[..., :3] *= out[..., 3:4] / 255
    return out


def strand(img, box, light):
    x0, x1, y0, y1 = box
    a = np.asarray(img.crop((x0, y0, x1, y1)).convert("RGBA")).astype(float)
    if light:
        # Colour to alpha against the paper, taken as the strip's brightest.
        paper = np.percentile(a[..., :3].reshape(-1, 3), 97, axis=0)
        d = np.clip((paper - a[..., :3]) / paper, 0, 1)
        alpha = d.max(axis=2)
        alpha = np.where(alpha < 0.12, 0, alpha)  # drop the paper's tooth
        with np.errstate(divide="ignore", invalid="ignore"):
            col = paper - (paper - a[..., :3]) / np.maximum(alpha, 1e-6)[..., None]
        col = np.clip(np.nan_to_num(col), 0, 255)
        a = np.dstack([col, alpha * 255 * (a[..., 3] / 255)])
    else:
        a[..., 3] = np.where(a[..., 3] < 30, 0, a[..., 3])
    h, w = a.shape[:2]
    # Straighten: centre of alpha per row, fitted with a quadratic.
    xs = np.arange(w)
    wsum = a[..., 3].sum(1)
    ok = wsum > wsum.max() * 0.2
    cx = (a[..., 3] * xs).sum(1) / np.maximum(wsum, 1)
    ys = np.arange(h)
    fit = np.polyval(np.polyfit(ys[ok], cx[ok], 2), ys)
    pm = premult(a)
    out = np.zeros((h, 40, 4))
    for y in range(h):
        for c in range(4):
            out[y, :, c] = np.interp(np.arange(40) - 20, xs - fit[y], pm[y, :, c], 0, 0)
    return out


def chain(pieces, length, start=0):
    rows = pieces[start % len(pieces)]
    i = start + 1
    while rows.shape[0] < length + FADE:
        nxt = pieces[i % len(pieces)]
        if (i // len(pieces)) % 2:
            nxt = nxt[:, ::-1]
        w = np.linspace(0, 1, FADE)[:, None, None]
        blend = rows[-FADE:] * (1 - w) + nxt[:FADE] * w
        rows = np.concatenate([rows[:-FADE], blend, nxt[FADE:]])
        i += 1
    return rows[:length]


def shift(rows, offsets):
    out = np.zeros_like(rows)
    xs = np.arange(rows.shape[1])
    for y in range(rows.shape[0]):
        for c in range(4):
            out[y, :, c] = np.interp(xs - offsets[y], xs, rows[y, :, c], 0, 0)
    return out


def twist(a, b):
    """Two strands round each other; premultiplied, 40 columns wide."""
    s = np.arange(a.shape[0])
    phase = 2 * np.pi * s / TWIST
    a = shift(a, SPREAD * np.sin(phase))
    b = shift(b, -SPREAD * np.sin(phase))
    a_front = (np.cos(phase) > 0)[:, None, None]
    front = np.where(a_front, a, b)
    back = np.where(a_front, b, a)
    return front + back * (1 - front[..., 3:4] / 255)


def catmull_rom(points, per=40):
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, per, endpoint=False)[:, None]
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        out.append(
            0.5
            * (
                2 * p1
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3
            )
        )
    out.append(p[-2][None])
    return np.vstack(out)


def resample(curve, step=0.5):
    seg = np.hypot(*np.diff(curve, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    at = np.arange(0, s[-1], step)
    return np.stack([np.interp(at, s, curve[:, 0]), np.interp(at, s, curve[:, 1])], 1), at


def lay(rope, path, size):
    """Lay the straight rope (rows = arc length) along the path."""
    w, h = size
    best = np.full((h, w), np.inf)
    s_at = np.zeros((h, w))
    i_at = np.zeros((h, w), int)
    n_at = np.zeros((h, w))
    tang = np.gradient(path, axis=0)
    tang /= np.hypot(*tang.T)[:, None]
    normal = np.stack([-tang[:, 1], tang[:, 0]], 1)
    r = HALF + 2
    for i, (cx, cy) in enumerate(path):
        x0, x1 = int(max(cx - r, 0)), int(min(cx + r + 1, w))
        y0, y1 = int(max(cy - r, 0)), int(min(cy + r + 1, h))
        if x0 >= x1 or y0 >= y1:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        dx, dy = gx - cx, gy - cy
        d = np.hypot(dx, dy)
        win = best[y0:y1, x0:x1]
        better = d < win
        win[better] = d[better]
        s_at[y0:y1, x0:x1][better] = i * 0.5
        i_at[y0:y1, x0:x1][better] = i
        n_at[y0:y1, x0:x1][better] = (dx * normal[i, 0] + dy * normal[i, 1])[better]
    # Pixels nearest an end lie past it: cut the rope square there.
    inside = (best <= HALF) & (i_at > 0) & (i_at < len(path) - 1)
    # Bilinear sample of the straight rope at (s, 20 + n).
    sy = np.clip(s_at, 0, rope.shape[0] - 1.001)
    sx = np.clip(20 + n_at, 0, rope.shape[1] - 1.001)
    y0, x0 = np.floor(sy).astype(int), np.floor(sx).astype(int)
    fy, fx = (sy - y0)[..., None], (sx - x0)[..., None]
    out = (
        rope[y0, x0] * (1 - fy) * (1 - fx)
        + rope[y0, x0 + 1] * (1 - fy) * fx
        + rope[y0 + 1, x0] * fy * (1 - fx)
        + rope[y0 + 1, x0 + 1] * fy * fx
    )
    out[~inside] = 0
    a = out[..., 3:4]
    rgb = np.where(a > 0, out[..., :3] / np.maximum(a, 1e-6) * 255, 0)
    return np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 255)]).astype(np.uint8)


# The path in the image's own pixels.
css = catmull_rom(PATH)
img_pts = np.stack([(css[:, 0] - LEFT) / SCALE, (css[:, 1] - TOP) / SCALE], 1)
path, arc = resample(img_pts)
size = (int(WIDTH_CSS / SCALE), int((BOTTOM - TOP) / SCALE))
meta = {"image": {"top": TOP, "left": LEFT, "width": round(size[0] * SCALE)}}

for name, boxes in STRANDS.items():
    img = Image.open(f"{SKETCH}/{name}.webp")
    light = name == "balloon"
    pieces = [strand(img, b, light) for b in boxes]
    straight = twist(chain(pieces, int(arc[-1]) + 2), chain(pieces, int(arc[-1]) + 2, 1))
    # The warp steps 0.5px along the path; stretch the rope rows to match.
    rows = np.arange(len(path)) * 0.5
    idx = np.clip(rows, 0, straight.shape[0] - 1.001)
    i0 = np.floor(idx).astype(int)
    f = (idx - i0)[:, None, None]
    dense = straight[i0] * (1 - f) + straight[i0 + 1] * f
    rope = Image.fromarray(lay(dense, path, size), "RGBA")
    rope.save(f"{SKETCH}/{'rope' if light else 'rope-dark'}.webp", quality=80, method=6)

# Each question: the nearest point on the rope, and the rope's angle there,
# turned to read left to right.
tang = np.gradient(css, axis=0)
places = []
for qx, qy in QUESTIONS:
    i = int(np.argmin(np.hypot(css[:, 0] - qx, css[:, 1] - qy)))
    ang = np.degrees(np.arctan2(tang[i, 1], tang[i, 0]))
    if ang > 90:
        ang -= 180
    if ang < -90:
        ang += 180
    places.append({"left": round(css[i, 0]), "top": round(css[i, 1]), "deg": round(ang)})
meta["questions"] = places
print(json.dumps(meta))
