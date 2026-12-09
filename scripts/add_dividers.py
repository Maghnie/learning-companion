# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""Give every gore of the balloon its yellow-green divider (src/assets/sketch).

The drawing has the yellow-green divider on three of the five gore seams;
the two either side of the orange shapes gore are only a pencil line. This
cuts the existing dividers' own strokes, row by row along their centre
lines, and lays them along those two seams: the right-hand pair's outer
divider onto the seam left of the shapes, its inner one onto the seam
right of them, so the two new ones do not repeat each other. Nothing is
redrawn: each new divider is the drawing's own pencil, moved.

The seams are traced on the light cut; the dark cut is the same photograph
cut slightly differently, so they are carried over by the affine fit
between the two cuts' existing dividers (about half a pixel RMS).

Run it once, on the cuts from before this change (in commit 50a1970):
    mkdir -p /tmp/cuts
    git show 50a1970:src/assets/sketch/balloon.webp > /tmp/cuts/balloon.webp
    git show 50a1970:src/assets/sketch/balloon-dark.webp > /tmp/cuts/balloon-dark.webp
    python3 scripts/add_dividers.py /tmp/cuts src/assets/sketch
"""

import sys

import numpy as np
from PIL import Image

IN, OUT = sys.argv[1], sys.argv[2]

# Seams to fill, traced on the light cut (x as a quartic in y), and the
# light-cut rows they run over.
SEAMS = {
    # left of the shapes gore: from the crown, out to x~166, back to the hem
    "left": [3.76204e-09, -4.91358e-06, 0.00286636, -0.799924, 250.172],
    # right of the shapes gore: nearly straight, at x~262
    "right": [7.18959e-11, 6.25766e-07, -0.000618734, 0.174992, 246.708],
}
SEAM_SHIFT = 3.0  # px right of the traced line, to cover the pencil seam
ROWS = (30, 570)  # from under the crown to the hem
SRC_TOP = 72  # above this the source dividers are faint, so reuse this row
TAPER = 28  # rows over which a new divider fades out at its lower end
HALF = 7  # half the band cut from a source divider, px

# Light cut -> dark cut: x' = SX x + TX, y' = SY y + TY.
SX, TX, SY, TY = 1.0164, -8.01, 1.0125, -7.00


def hue_sat_val(rgb):
    rgb = rgb / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-9
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (mx - mn) / np.maximum(mx, 1e-6), mx


def ramp(v, a, b):
    return np.clip((v - a) / (b - a), 0, 1)


def stroke_weight(px, dark):
    """How much a pixel is the yellow-green divider stroke, 0..1."""
    h, s, v = hue_sat_val(px[..., :3])
    hue = ramp(h, 48, 60) * (1 - ramp(h, 96, 112))
    sat = ramp(s, 0.28, 0.42)
    val = ramp(v, 0.35, 0.5) if dark else ramp(v, 0.45, 0.6)
    return hue * sat * val * (px[..., 3] / 255)


def fit_divider(a, dark, side):
    """Centre line of one of the right-hand pair of existing dividers."""
    w = stroke_weight(a, dark)
    H, W = w.shape
    ys, xs = [], []
    for y in range(H):
        row = w[y] > 0.5
        idx = np.nonzero(row[int(W * 0.55) :])[0] + int(W * 0.55)
        if len(idx) < 4:
            continue
        runs = np.split(idx, np.nonzero(np.diff(idx) > 3)[0] + 1)
        runs = sorted([r for r in runs if len(r) >= 2], key=len, reverse=True)[:2]
        if len(runs) < 2:
            continue
        runs.sort(key=lambda r: r[0])
        if runs[1][0] - runs[0][-1] <= 8:
            continue
        ys.append(y)
        xs.append(runs[0 if side == "inner" else 1].mean())
    ys, xs = np.array(ys), np.array(xs)
    p = np.polyfit(ys, xs, 4)
    keep = np.abs(np.polyval(p, ys) - xs) < 6
    return np.polyfit(ys[keep], xs[keep], 4)


def lay(a, src_poly, dst_x, rows, dark, src_top):
    out = a.astype(float).copy()
    H, W = a.shape[:2]
    cols = np.arange(W)
    for y in range(rows[0], rows[1] + 1):
        t = (rows[1] - y) / TAPER  # full strength from the top
        fade = float(np.clip(t, 0, 1)) ** 1.5
        sy = max(y, src_top)
        sx0 = np.polyval(src_poly, sy)
        tx0 = dst_x(y)
        dx = np.arange(-HALF, HALF + 0.5, 0.5)
        band = np.stack([np.interp(sx0 + dx, cols, a[sy, :, c].astype(float)) for c in range(4)], -1)
        win = 1 - ramp(np.abs(dx), HALF - 2.5, HALF)
        wt = stroke_weight(band, dark) * win * fade
        # Splat the band onto the seam, linear in x.
        acc = np.zeros((W, 4))
        wsum = np.zeros(W)
        for (d, px, w) in zip(dx, band, wt):
            if w <= 0:
                continue
            x = tx0 + d
            x0 = int(np.floor(x))
            for xi, f in ((x0, 1 - (x - x0)), (x0 + 1, x - x0)):
                if 0 <= xi < W:
                    acc[xi] += px * w * f
                    wsum[xi] += w * f
        hit = wsum > 1e-6
        w = np.clip(wsum, 0, 1)
        src = np.zeros((W, 4))
        src[hit] = acc[hit] / wsum[hit, None]
        dst = out[y]
        if dark:
            sa = src[:, 3] / 255 * w
            da = dst[:, 3] / 255
            oa = sa + da * (1 - sa)
            rgb = (src[:, :3] * sa[:, None] + dst[:, :3] * (da * (1 - sa))[:, None]) / np.maximum(oa, 1e-6)[:, None]
            dst[:, :3] = np.where(oa[:, None] > 0, rgb, dst[:, :3])
            dst[:, 3] = oa * 255
        else:
            dst[:, :3] = dst[:, :3] * (1 - w[:, None]) + src[:, :3] * w[:, None]
        out[y] = dst
    return np.clip(out, 0, 255).astype(np.uint8)


for name, dark in (("balloon", False), ("balloon-dark", True)):
    img = Image.open(f"{IN}/{name}.webp").convert("RGBA")
    a = np.asarray(img)
    outer, inner = fit_divider(a, dark, "outer"), fit_divider(a, dark, "inner")
    for seam, src in (("left", outer), ("right", inner)):
        p = SEAMS[seam]
        if dark:
            def dst_x(y, p=p):
                return SX * (np.polyval(p, (y - TY) / SY) + SEAM_SHIFT) + TX

            rows = (round(SY * ROWS[0] + TY), round(SY * ROWS[1] + TY))
            src_top = round(SY * SRC_TOP + TY)
        else:
            def dst_x(y, p=p):
                return np.polyval(p, y) + SEAM_SHIFT

            rows = ROWS
            src_top = SRC_TOP
        a = lay(a, src, dst_x, rows, dark, src_top)
    kw = {"quality": 88, "method": 6}
    if dark:
        kw["alpha_quality"] = 70
    Image.fromarray(a, "RGBA").save(f"{OUT}/{name}.webp", **kw)
    print(name, "done")
