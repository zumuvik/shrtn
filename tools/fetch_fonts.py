#!/usr/bin/env python3
"""Vendor condensed Cyrillic-capable woff2 faces into public/fonts/pd2.

The site is self-hosted and the Go server sends `default-src 'self'` with no
`font-src`, so a fonts.googleapis.com <link> would be blocked by CSP. This script
downloads the woff2 subsets referenced by a Google Fonts css2 stylesheet, keeps
one file per unique byte blob (Google serves the same variable font instance for
every static weight request) and prints @font-face blocks that point at local
paths while preserving unicode-range, so a visitor only fetches the scripts they
actually need.

Usage:
    curl -A "$UA" "https://fonts.googleapis.com/css2?family=..." -o /tmp/gf.css
    python3 tools/fetch_fonts.py /tmp/gf.css public/fonts/pd2 > public/fonts/pd2.css
"""
from __future__ import annotations

import hashlib
import pathlib
import re
import sys
import urllib.request

BLOCK = re.compile(r"/\* ([\w-]+) \*/\s*@font-face \{(.*?)\}", re.S)
DECL = re.compile(r"^\s*([-\w]+):\s*(.*?);\s*$", re.M)
URL = re.compile(r"url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)")

# Vietnamese and greek subsets are unused by this UI; skipping them halves the weight.
KEEP = ("cyrillic-ext", "cyrillic", "latin-ext", "latin")


def main(css_path: str, out_dir: str) -> int:
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    css = pathlib.Path(css_path).read_text(encoding="utf-8")

    # family -> subset -> {blob, unicode_range, weights}
    faces: dict[str, dict[str, dict]] = {}
    families: list[str] = []

    for subset, body in BLOCK.findall(css):
        if subset not in KEEP:
            continue
        decls = dict(DECL.findall(body))
        fam = decls.get("font-family", "").strip("'\"")
        src = decls.get("src", "")
        match = URL.search(src)
        if not fam or not match:
            continue
        if fam not in faces:
            faces[fam] = {}
            families.append(fam)
        slot = faces[fam].get(subset)
        if slot is None:
            req = urllib.request.Request(match.group(1), headers={"User-Agent": "curl/8"})
            blob = urllib.request.urlopen(req, timeout=60).read()
            faces[fam][subset] = {
                "blob": blob,
                "range": decls.get("unicode-range", ""),
                "weights": set(),
            }
            slot = faces[fam][subset]
        slot["weights"].add(int(re.sub(r"\D", "", decls.get("font-weight", "400")) or 400))

    blocks: list[str] = []
    written: dict[str, int] = {}
    for fam in families:
        slug = fam.lower().replace(" ", "-")
        for subset in KEEP:
            slot = faces[fam].get(subset)
            if not slot:
                continue
            digest = hashlib.sha256(slot["blob"]).hexdigest()
            # Google hands out the identical variable instance per weight; store it once.
            name = f"{slug}-{subset}.woff2"
            if digest not in written:
                (out / name).write_bytes(slot["blob"])
                written[digest] = len(slot["blob"])
            weights = slot["weights"]
            lo, hi = min(weights), max(weights)
            span = str(lo) if lo == hi else f"{lo} {hi}"
            blocks.append(
                "@font-face {\n"
                f'  font-family: "{fam}";\n'
                f'  src: url("/fonts/pd2/{name}") format("woff2");\n'
                f"  font-weight: {span};\n"
                "  font-style: normal;\n"
                "  font-display: swap;"
                + (f"\n  unicode-range: {slot['range']};" if slot["range"] else "")
                + "\n}"
            )

    print("\n".join(blocks))
    print(
        f"\n/* faces: {len(blocks)}, files on disk: {len(written)}, "
        f"disk: {sum(written.values()) / 1024:.0f} KiB */",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
