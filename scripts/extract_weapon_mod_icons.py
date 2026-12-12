#!/usr/bin/env python3
"""Extract black-market icons for weapon mods from the game .crate bundles.

Part ids come from the frozen list in src/data/weaponModIndex.ts (never
reordered); the DLC texture folder per part is read from
weaponfactorytweakdata with the same Lua evaluator as extract_weapon_mods.py.
Icons live at `guis/dlcs/<folder>/textures/pd2/blackmarket/icons/mods/<part_id>`
with a fallback to the base `guis/textures/.../icons/mods/` catalog.

Produces:
  - public/assets/weapon_mods/<part_id>.webp   (128px, alpha, quality 82)
  - src/data/weaponModIcons.ts                 (lazy-chunk id set + url helper)

Run:
    nix shell nixpkgs#python3Packages.pillow -c python3 scripts/extract_weapon_mod_icons.py [--dry]
"""
from __future__ import annotations

import io
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from extract_melee import extract_texture, hash64, index_textures  # noqa: E402
from extract_weapons import eval_file  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ICON_SIZE = 128
WEBP_QUALITY = 82


def parse_mod_ids() -> list[str]:
    src = (ROOT / "src/data/weaponModIndex.ts").read_text(encoding="utf-8")
    m = re.search(r"export const WEAPON_MOD_IDS[^=]*=\s*\[(.*?)\]", src, re.S)
    if not m:
        raise SystemExit("WEAPON_MOD_IDS not found in weaponModIndex.ts")
    return re.findall(r'"([^"]+)"', m.group(1))


def part_folders() -> dict[str, str]:
    lua_dir = Path(os.environ.get("PD2_LUA_DIR", "~/pd2-lua/pd2-lua")).expanduser()
    factory = eval_file(str(lua_dir / "lib/tweak_data/weaponfactorytweakdata.lua"))
    out: dict[str, str] = {}
    parts = factory.get("parts") or {}
    if isinstance(parts, dict):
        for part_id, part in parts.items():
            if isinstance(part, dict) and isinstance(part.get("texture_bundle_folder"), str):
                out[part_id] = part["texture_bundle_folder"]
    return out


def write_webp(dds: bytes, dest: Path) -> None:
    from PIL import Image

    img = Image.open(io.BytesIO(dds))
    img.load()
    img = img.convert("RGBA")
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    scale = ICON_SIZE / max(img.size)
    if scale < 1:
        img = img.resize(
            (max(1, round(img.width * scale)), max(1, round(img.height * scale))),
            Image.LANCZOS,
        )
    canvas = Image.new("RGBA", (ICON_SIZE, ICON_SIZE), (0, 0, 0, 0))
    canvas.paste(img, ((ICON_SIZE - img.width) // 2, (ICON_SIZE - img.height) // 2))
    dest.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)


def main(argv: list[str]) -> int:
    dry = "--dry" in argv
    game_dir = Path(
        os.environ.get("PD2_GAME_DIR", "~/.local/share/Steam/steamapps/common/PAYDAY 2")
    ).expanduser()
    assets_dir = Path(os.environ.get("PD2_ASSETS", game_dir / "assets"))

    ids = parse_mod_ids()
    folders = part_folders()
    print(f"mod ids: {len(ids)}; parts with texture_bundle_folder: {len(folders)}")

    candidates: dict[int, tuple[str, bool]] = {}
    per_id: dict[str, list[str]] = {}
    for part_id in ids:
        paths = []
        folder = folders.get(part_id)
        if folder:
            paths.append(f"guis/dlcs/{folder}/textures/pd2/blackmarket/icons/mods/{part_id}")
        paths.append(f"guis/textures/pd2/blackmarket/icons/mods/{part_id}")
        for path in paths:
            candidates[hash64(path)] = (path, False)
        per_id[part_id] = paths

    textures, duplicates = index_textures(str(assets_dir), candidates)
    print(f"texture candidates: {len(candidates)}; matches: {len(textures)}; duplicates: {duplicates}")

    chosen: dict[str, tuple[str, tuple]] = {}
    for part_id in ids:
        for path in per_id[part_id]:
            h = hash64(path)
            hit = textures.get(h)
            if hit:
                chosen[part_id] = (path, hit)
                break
    missing = [pid for pid in ids if pid not in chosen]
    print(f"icons found: {len(chosen)}/{len(ids)}; missing: {len(missing)}")
    if missing:
        print(f"MISSING sample: {missing[:25]}")

    if dry:
        return 0

    written = 0
    failed: list[str] = []
    icons_dir = ROOT / "public/assets/weapon_mods"
    for part_id, (_, (crate_name, entry, _, _)) in sorted(chosen.items()):
        try:
            dds = extract_texture(str(assets_dir), crate_name, entry)
            write_webp(dds, icons_dir / f"{part_id}.webp")
            written += 1
        except Exception as exc:  # noqa: BLE001 — report and keep going
            failed.append(f"{part_id}: {exc}")
    print(f"webp written: {written}; decode failures: {len(failed)}")
    for line in failed[:10]:
        print(f"  FAIL {line}")

    ok_ids = [pid for pid, _ in sorted((p, 0) for p in chosen) if pid not in {f.split(":")[0] for f in failed}]
    ts_path = ROOT / "src/data/weaponModIcons.ts"
    lines = ",\n  ".join(json_escape(pid) for pid in ok_ids)
    ts_path.write_text(
        "// Generated by scripts/extract_weapon_mod_icons.py — do not edit by hand.\n"
        "// Lazy-chunk only: never import from the main bundle modules.\n"
        "\n"
        "export const WEAPON_MOD_ICON_IDS: ReadonlySet<string> = new Set([\n"
        f"  {lines},\n"
        "])\n"
        "\n"
        "export function weaponModIconUrl(partId: string): string | null {\n"
        "  return WEAPON_MOD_ICON_IDS.has(partId) ? `/assets/weapon_mods/${partId}.webp` : null\n"
        "}\n",
        encoding="utf-8",
    )
    total = sum(f.stat().st_size for f in icons_dir.glob("*.webp")) if icons_dir.exists() else 0
    print(f"{ts_path.relative_to(ROOT)}: {len(ok_ids)} ids; assets total {total / 1024 / 1024:.1f} MiB")
    return 0


def json_escape(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
