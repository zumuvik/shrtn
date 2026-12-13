#!/usr/bin/env python3
"""Render the Open Graph card for shrtn.xyz into public/og.png.

Telegram, Discord and Twitter only rasterize PNG/JPG for link previews, so the
card is generated here rather than shipped as an SVG.

Typography is the full Oswald variable font — the same display family the site
uses. The woff2 files served to browsers are *subsets*: oswald-cyrillic.woff2 has
no Latin and oswald-latin.woff2 has no Cyrillic, so rendering the mixed RU/EN
lines from them would print tofu boxes. The upstream variable TTF covers both
scripts and exposes a wght axis from 200 to 700.

Usage:
    nix-shell -p python3Packages.pillow --run "python3 tools/make_og.py"
"""
from __future__ import annotations

import io
import urllib.request

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
OUT = "public/og.png"
OSWALD = "https://raw.githubusercontent.com/google/fonts/main/ofl/oswald/Oswald%5Bwght%5D.ttf"

BG_TOP = (8, 14, 22)
BG_BOTTOM = (5, 22, 40)
WHITE = (244, 246, 248)
DIM = (176, 196, 216)
NEON = (84, 200, 255)
GOLD = (217, 180, 92)

_blob: bytes | None = None


def load(weight: int, size: int) -> ImageFont.FreeTypeFont:
    global _blob
    if _blob is None:
        req = urllib.request.Request(OSWALD, headers={"User-Agent": "curl/8"})
        _blob = urllib.request.urlopen(req, timeout=60).read()
    font = ImageFont.truetype(io.BytesIO(_blob), size=size)
    try:
        font.set_variation_by_axes([weight])
    except Exception:
        pass  # a static build ignores axes; its single weight is still usable
    return font


def gradient() -> Image.Image:
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        t = y / (H - 1)
        row = tuple(int(BG_TOP[i] + (BG_BOTTOM[i] - BG_TOP[i]) * t) for i in range(3))
        for x in range(W):
            px[x, y] = row
    return img


def brackets(d: ImageDraw.ImageDraw, box, ln=46, wt=5, color=WHITE):
    x0, y0, x1, y1 = box
    for cx, cy, dx, dy in (
        (x0, y0, 1, 1),
        (x1, y0, -1, 1),
        (x0, y1, 1, -1),
        (x1, y1, -1, -1),
    ):
        d.line([(cx, cy), (cx + dx * ln, cy)], fill=color, width=wt)
        d.line([(cx, cy), (cx, cy + dy * ln)], fill=color, width=wt)


def main() -> None:
    img = gradient().convert("RGBA")

    # Faint diagonal wash, echoing the blackmarket backdrop.
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for i in range(-H, W, 46):
        od.line([(i, H), (i + H, 0)], fill=(84, 200, 255, 9), width=18)
    img = Image.alpha_composite(img, overlay)

    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 7], fill=GOLD)
    brackets(d, (44, 44, W - 44, H - 44))

    d.text((84, 104), "S.H.R.T.N.", font=load(700, 104), fill=WHITE)
    d.text(
        (86, 224),
        "КАЛЬКУЛЯТОР БИЛДОВ PAYDAY 2",
        font=load(600, 42),
        fill=NEON,
    )
    d.text(
        (86, 282),
        "PAYDAY 2 BUILD CALCULATOR",
        font=load(400, 30),
        fill=DIM,
    )

    d.line([(86, 344), (W - 86, 344)], fill=(190, 214, 232, 60), width=2)

    for i, line in enumerate(
        [
            "120 очков · 5 деревьев навыков · Infamy",
            "23 перк-деки · 9 карт · 7 классов брони",
            "223 ствола · скрытность, моды, риск обнаружения",
        ]
    ):
        d.text((86, 378 + i * 46), line, font=load(400, 30), fill=DIM)

    d.text(
        (86, H - 104),
        "shrtn.xyz",
        font=load(600, 34),
        fill=WHITE,
    )

    img.convert("RGB").save(OUT, "PNG", optimize=True)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
