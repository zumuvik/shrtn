#!/usr/bin/env python3
"""Extract PAYDAY 2 melee weapon stats, localized names and icons.

Read-only over the local game files. Produces:
  - src/data/melee.ts
  - public/assets/melee/<id>.webp

Run with Pillow available, e.g.:
  nix shell nixpkgs#python3Packages.pillow -c python3 scripts/extract_melee.py
"""
from __future__ import annotations

import io
import json
import math
import os
import re
import struct
import sys
from copy import deepcopy
from pathlib import Path

MASK64 = 0xFFFFFFFFFFFFFFFF

# Shared icon geometry. NOTE: extract_weapon_mod_icons.py deliberately renders
# 128 px mod icons; these blackmarket weapon/melee icons are 256 px.
ICON_SIZE = 256
WEBP_QUALITY = 85


def mix64(a, b, c):
    a = (a - b - c) & MASK64
    a ^= c >> 43
    b = (b - c - a) & MASK64
    b ^= (a << 9) & MASK64
    c = (c - a - b) & MASK64
    c ^= b >> 8
    a = (a - b - c) & MASK64
    a ^= c >> 38
    b = (b - c - a) & MASK64
    b ^= (a << 23) & MASK64
    c = (c - a - b) & MASK64
    c ^= b >> 5
    a = (a - b - c) & MASK64
    a ^= c >> 35
    b = (b - c - a) & MASK64
    b ^= (a << 49) & MASK64
    c = (c - a - b) & MASK64
    c ^= b >> 11
    a = (a - b - c) & MASK64
    a ^= c >> 12
    b = (b - c - a) & MASK64
    b ^= (a << 18) & MASK64
    c = (c - a - b) & MASK64
    c ^= b >> 22
    return a, b, c


def hash64(s: str, level: int = 0) -> int:
    """Verified Diesel hash64. Do not replace with cratex.hash64 (broken tail)."""
    k = s.encode("utf-8")
    length = len(k)
    a = b = level & MASK64
    c = 0x9E3779B97F4A7C13
    pos, rem = 0, length
    while rem >= 24:
        a = (a + int.from_bytes(k[pos : pos + 8], "little")) & MASK64
        b = (b + int.from_bytes(k[pos + 8 : pos + 16], "little")) & MASK64
        c = (c + int.from_bytes(k[pos + 16 : pos + 24], "little")) & MASK64
        a, b, c = mix64(a, b, c)
        pos += 24
        rem -= 24
    c = (c + length) & MASK64
    tail = k[pos:]
    if rem > 16:
        for i in range(16, rem):
            c = (c + (tail[i] << ((i - 15) * 8))) & MASK64
    if rem > 8:
        for i in range(8, min(rem, 16)):
            b = (b + (tail[i] << ((i - 8) * 8))) & MASK64
    for i in range(min(rem, 8)):
        a = (a + (tail[i] << (i * 8))) & MASK64
    a, b, c = mix64(a, b, c)
    return c


# --------------------------------------------------------------------------
# Crate reader (layout per ~/pd2_sherpa/tools/cratex.py)
# --------------------------------------------------------------------------
class Crate:
    def __init__(self, path: str):
        self.path = path
        self.f = open(path, "rb")
        hdr = self.f.read(16)
        if hdr[:4] != b"YAOI":
            raise ValueError(f"not a crate: {path}")
        self.version, self.count = struct.unpack("<II", hdr[4:12])
        self.f.seek(16)
        raw = self.f.read(self.count * 48)
        self.entries = []
        for i in range(self.count):
            ph, eh, addr, usize, csize, _ = struct.unpack_from("<QQQQQQ", raw, i * 48)
            self.entries.append((ph, eh, addr, usize, csize))

    def read(self, e):
        _, _, addr, usize, csize = e
        self.f.seek(addr)
        blob = self.f.read(csize if csize else usize)
        return __import__("zlib").decompress(blob) if csize else blob

    def close(self):
        self.f.close()


# --------------------------------------------------------------------------
# Minimal Lua-subset parser for meleeweaponstweakdata.lua
# --------------------------------------------------------------------------
_TOKEN_RE = re.compile(
    r"""
    (?P<ws>[ \t\r\n]+)
  | (?P<comment>--[^\n]*)
  | (?P<str>"(?:\\.|[^"\\])*")
  | (?P<num>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
  | (?P<id>[A-Za-z_][A-Za-z0-9_]*)
  | (?P<sym>[{}()\[\]=,.;:+\-]) 
    """,
    re.VERBOSE,
)


def tokenize(src: str):
    tokens = []
    pos = 0
    for m in _TOKEN_RE.finditer(src):
        if m.start() != pos:
            raise SyntaxError(f"unexpected input at {pos}: {src[pos:pos + 40]!r}")
        pos = m.end()
        kind = m.lastgroup
        if kind in ("ws", "comment"):
            continue
        val = m.group()
        if kind == "str":
            body = val[1:-1]
            body = re.sub(
                r"\\(.)",
                lambda mm: {
                    "n": "\n",
                    "t": "\t",
                    "r": "\r",
                    "\\": "\\",
                    '"': '"',
                    "'": "'",
                }.get(mm.group(1), mm.group(1)),
                body,
            )
            tokens.append(("str", body))
        elif kind == "num":
            tokens.append(("num", float(val) if ("." in val or "e" in val.lower()) else int(val)))
        elif kind == "id":
            tokens.append(("id", val))
        else:
            tokens.append(("sym", val))
    if pos != len(src):
        raise SyntaxError(f"trailing input at {pos}")
    return tokens


def resolve_path(path, env, weapons):
    if path[0] == "self":
        if len(path) >= 2 and path[1] == "melee_weapons":
            node = weapons
            rest = path[2:]
        else:
            node = {"melee_weapons": weapons}
            rest = path[1:]
    else:
        node = env.get(path[0])
        rest = path[1:]
    for key in rest:
        if isinstance(node, dict):
            node = node.get(key)
        elif isinstance(node, list):
            node = node[key] if isinstance(key, int) and key < len(node) else None
        else:
            return None
    return node


def parse_value(tokens, i, env, weapons):
    kind, val = tokens[i]
    if kind == "sym" and val == "-":
        inner, j = parse_value(tokens, i + 1, env, weapons)
        return (-inner if isinstance(inner, (int, float)) else None), j
    if kind in ("str", "num"):
        return val, i + 1
    if kind == "id":
        if val == "nil":
            return None, i + 1
        if val == "true":
            return True, i + 1
        if val == "false":
            return False, i + 1
        path = [val]
        j = i + 1
        while j + 1 < len(tokens) and tokens[j] == ("sym", ".") and tokens[j + 1][0] == "id":
            path.append(tokens[j + 1][1])
            j += 2
        if j < len(tokens) and tokens[j] == ("sym", "("):
            args = []
            j += 1
            if tokens[j] != ("sym", ")"):
                while True:
                    arg, j = parse_value(tokens, j, env, weapons)
                    args.append(arg)
                    if tokens[j] == ("sym", ","):
                        j += 1
                        continue
                    break
            if tokens[j] != ("sym", ")"):
                raise SyntaxError(f"expected ) at token {j}")
            j += 1
            if len(path) == 1 and path[0] == "deep_clone":
                return deepcopy(args[0]), j
            return None, j
        return resolve_path(path, env, weapons), j
    if kind == "sym" and val == "{":
        table = {}
        arr_index = 1
        j = i + 1
        while tokens[j] != ("sym", "}"):
            if tokens[j][0] == "id" and tokens[j + 1] == ("sym", "="):
                key = tokens[j][1]
                value, j = parse_value(tokens, j + 2, env, weapons)
                table[key] = value
            elif (
                tokens[j] == ("sym", "[")
                and tokens[j + 1][0] == "str"
                and tokens[j + 2] == ("sym", "]")
                and tokens[j + 3] == ("sym", "=")
            ):
                key = tokens[j + 1][1]
                value, j = parse_value(tokens, j + 4, env, weapons)
                table[key] = value
            else:
                value, j = parse_value(tokens, j, env, weapons)
                table[arr_index] = value
                arr_index += 1
            if tokens[j] == ("sym", ",") or tokens[j] == ("sym", ";"):
                j += 1
            elif tokens[j] != ("sym", "}"):
                raise SyntaxError(f"expected , or }} at token {j}: {tokens[j]}")
        return table, j + 1
    raise SyntaxError(f"unsupported value token {tokens[i]}")


def parse_dot_variant_names(path: str, entries_var: str) -> set[str]:
    """Collect `<entries_var>.<name> = {` keys from a DOT tweak data file.

    DOTTweakData keys its dot_entries table by variant (`poison`) and FireTweakData
    by `fire`; the outer table is exactly the effect type for each entry.
    """
    src = Path(path).read_text(encoding="utf-8")
    return set(re.findall(rf"\b{re.escape(entries_var)}\.([A-Za-z0-9_]+)\s*=\s*\{{", src))


def parse_melee_lua(path: str):
    src = Path(path).read_text(encoding="utf-8")
    # The tail only clears dlc for free DLCs and adds descriptions; stats/ids are final before it.
    cut = src.find("local free_dlcs")
    if cut >= 0:
        src = src[:cut]
    tokens = tokenize(src)
    env = {}
    weapons = {}
    i = 0
    while i < len(tokens):
        kind, val = tokens[i]
        if kind == "id" and val == "function":
            # skip the function header up to the next line; body is parsed as top level
            i += 1
            while i < len(tokens) and tokens[i] != ("id", "end"):
                # header ends at first ')' then following tokens are body
                if tokens[i] == ("sym", ")"):
                    i += 1
                    break
                i += 1
            continue
        if kind == "id" and val == "local":
            name = tokens[i + 1][1]
            if tokens[i + 2] != ("sym", "="):
                raise SyntaxError("unsupported local declaration")
            value, i = parse_value(tokens, i + 3, env, weapons)
            env[name] = value
            continue
        if (
            kind == "id"
            and val == "self"
            and tokens[i + 1] == ("sym", ".")
            and tokens[i + 2] == ("id", "melee_weapons")
        ):
            path_parts = []
            j = i + 3
            while j + 1 < len(tokens) and tokens[j] == ("sym", ".") and tokens[j + 1][0] == "id":
                path_parts.append(tokens[j + 1][1])
                j += 2
            if tokens[j] != ("sym", "="):
                raise SyntaxError(f"unsupported assignment at token {j}")
            value, j = parse_value(tokens, j + 1, env, weapons)
            if not path_parts:
                if not isinstance(value, dict):
                    raise SyntaxError("self.melee_weapons must be a table")
                weapons.update(value)
            else:
                node = weapons
                for part in path_parts[:-1]:
                    if not isinstance(node.get(part), dict):
                        node[part] = {}
                    node = node[part]
                node[path_parts[-1]] = value
            i = j
            continue
        if kind == "id" and val in ("end", "do", "then", "else"):
            i += 1
            continue
        # Unknown statement: skip to the end of its line by advancing one token at a time
        i += 1
    return weapons


# --------------------------------------------------------------------------
# Localization from .strings crate entries
# --------------------------------------------------------------------------
EMPTY_HASH = 0x8DB63936938575BF


def cyrillic_ratio(text: str) -> float:
    letters = [ch for ch in text if not ch.isspace()]
    if not letters:
        return 0.0
    cyr = sum(1 for ch in letters if "\u0400" <= ch <= "\u04FF")
    return cyr / len(letters)


def read_strings_groups(assets_dir: str, needed_hashes: set[int]):
    """Return {(crate_name, ext_hash): [ {key_hash: text}, ... ]} in load order."""
    strings_hash = hash64("strings")
    groups: dict[tuple[str, int], list[dict[int, str]]] = {}
    for crate_name in sorted(x for x in os.listdir(assets_dir) if x.endswith(".crate")):
        crate = Crate(os.path.join(assets_dir, crate_name))
        try:
            for e in crate.entries:
                if e[0] != strings_hash:
                    continue
                data = crate.read(e)
                if len(data) < 56:
                    continue
                count = struct.unpack_from("<Q", data, 16)[0]
                values: dict[int, str] = {}
                for idx in range(count):
                    if 56 + idx * 32 + 32 > len(data):
                        break
                    h = struct.unpack_from("<Q", data, 56 + idx * 32)[0]
                    if h not in needed_hashes or h == EMPTY_HASH:
                        continue
                    off = struct.unpack_from("<Q", data, 56 + idx * 32 + 16)[0]
                    if off >= len(data):
                        continue
                    end = data.find(b"\x00", off)
                    if end < 0:
                        end = len(data)
                    try:
                        text = data[off:end].decode("utf-8")
                    except UnicodeDecodeError:
                        continue
                    if text:
                        values.setdefault(h, text)
                groups.setdefault((crate_name, e[1]), []).append(values)
        finally:
            crate.close()
    return groups


def load_etr_overrides(path: str) -> dict[str, str]:
    """Parse ["key"] = "value" pairs from the ExtendedRussianTranslation lua file."""
    if not os.path.exists(path):
        return {}
    src = Path(path).read_text(encoding="utf-8", errors="replace")
    out = {}
    pat = re.compile(r'\[\s*"([^"]+)"\s*\]\s*=\s*"((?:\\.|[^"\\])*)"')
    for m in pat.finditer(src):
        key = m.group(1)
        val = re.sub(
            r"\\(.)",
            lambda mm: {"n": "\n", "t": "\t", "r": "\r", "\\": "\\", '"': '"'}.get(
                mm.group(1), mm.group(1)
            ),
            m.group(2),
        )
        out[key] = val
    return out


# --------------------------------------------------------------------------
# Texture index
# --------------------------------------------------------------------------
def index_textures(assets_dir: str, wanted: dict[int, tuple[str, bool]]):
    """Map path hash -> (crate_name, entry, path, is_outline). Later crates win."""
    texture_hash = hash64("texture")
    found: dict[int, tuple[str, tuple, str, bool]] = {}
    duplicates = 0
    for crate_name in sorted(x for x in os.listdir(assets_dir) if x.endswith(".crate")):
        crate = Crate(os.path.join(assets_dir, crate_name))
        try:
            for e in crate.entries:
                if e[0] != texture_hash or e[1] not in wanted:
                    continue
                path_str, is_outline = wanted[e[1]]
                if e[1] in found:
                    duplicates += 1
                found[e[1]] = (crate_name, e, path_str, is_outline)
        finally:
            crate.close()
    return found, duplicates


def extract_texture(assets_dir: str, crate_name: str, entry) -> bytes:
    crate = Crate(os.path.join(assets_dir, crate_name))
    try:
        return crate.read(entry)
    finally:
        crate.close()


def _icon_canvas(img, size: int):
    """bbox crop -> scale long side to `size` -> centre on a transparent canvas.

    Shared by write_png/write_webp so both encoders produce pixel-identical
    geometry and only the container differs.
    """
    from PIL import Image

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    # Square transparent canvas, icons scaled to `size` px on the long side.
    w, h = img.size
    if w != size or h != size:
        scale = size / max(w, h)
        img = img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, (size - img.height) // 2))
    return canvas


def _decode_dds(dds: bytes):
    from PIL import Image

    img = Image.open(io.BytesIO(dds))
    img.load()
    return img.convert("RGBA")


def write_png(dds: bytes, dest: Path):
    canvas = _icon_canvas(_decode_dds(dds), ICON_SIZE)
    dest.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(dest, "PNG", optimize=True)


def write_webp(dds: bytes, dest: Path, size: int = ICON_SIZE, quality: int = WEBP_QUALITY):
    """Same crop/centre/pad as write_png, encoded as WEBP with alpha preserved."""
    canvas = _icon_canvas(_decode_dds(dds), size)
    dest.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(dest, "WEBP", quality=quality, method=6)


# --------------------------------------------------------------------------
# Main
# --------------------------------------------------------------------------
def fmt_num(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    r = round(float(v), 4)
    if r == int(r):
        return str(int(r))
    return json.dumps(r)


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    lua_path = os.environ.get(
        "PD2_MELEE_LUA",
        os.path.expanduser("~/pd2-lua/pd2-lua/lib/tweak_data/blackmarket/meleeweaponstweakdata.lua"),
    )
    game_dir = os.environ.get(
        "PD2_GAME_DIR", "/home/zumuvik/.local/share/Steam/steamapps/common/PAYDAY 2"
    )
    assets_dir = os.environ.get("PD2_ASSETS", os.path.join(game_dir, "assets"))
    etr_path = os.environ.get(
        "PD2_ETR",
        os.path.join(game_dir, "mods/ExtendedRussianTranslation/lua/WeaponAndEquipment.lua"),
    )

    weapons_raw = parse_melee_lua(lua_path)
    # "fists" is the unarmed slot, not a Black Market melee weapon.
    weapons_raw.pop("fists", None)
    ids = list(weapons_raw.keys())
    print(f"parsed melee ids: {len(ids)}")

    # DOT entries are grouped by variant: poison lives in DOTTweakData, fire in
    # FireTweakData. The table a `dot_data_name` belongs to is its real effect.
    tweak_dir = Path(lua_path).resolve().parent.parent
    fire_dots = parse_dot_variant_names(str(tweak_dir / "firetweakdata.lua"), "fire_entries")
    poison_dots = parse_dot_variant_names(str(tweak_dir / "dottweakdata.lua"), "poison_entries")
    dot_variant = {name: "fire" for name in fire_dots}
    for name in poison_dots:
        dot_variant.setdefault(name, "poison")
    print(f"dot entries: {len(fire_dots)} fire, {len(poison_dots)} poison")

    # Localized names
    name_ids = {}
    for wid, w in weapons_raw.items():
        nid = w.get("name_id")
        if not isinstance(nid, str) or not nid:
            raise SystemExit(f"missing name_id for {wid}")
        name_ids[wid] = nid
    needed_hashes = {hash64(nid) for nid in name_ids.values()}
    groups = read_strings_groups(assets_dir, needed_hashes)
    print(f"strings groups: {len(groups)} (crate, ext) pairs")

    loc: dict[int, dict[str, str]] = {}
    for (_, _), entries in groups.items():
        # First file of the group is English. The Russian file is the entry with the
        # strongest Cyrillic signal (index 8 in the base game), so untranslated names
        # such as "Hotline 8000x" still come from the Russian column.
        if not entries:
            continue
        for h, text in entries[0].items():
            slot = loc.setdefault(h, {})
            if "en" not in slot:
                slot["en"] = text
        scores = [
            sum(1 for text in values.values() if cyrillic_ratio(text) > 0.20)
            for values in entries
        ]
        ru_index = max(range(len(entries)), key=lambda idx: scores[idx])
        for h, text in entries[ru_index].items():
            if not text:
                continue
            slot = loc.setdefault(h, {})
            if "ru" not in slot or cyrillic_ratio(text) > 0.20:
                slot["ru"] = text
        # Any Cyrillic value in the group wins over a non-Cyrillic placeholder.
        for values in entries:
            for h, text in values.items():
                if cyrillic_ratio(text) > 0.20:
                    loc.setdefault(h, {})["ru"] = text
    etr = load_etr_overrides(etr_path)
    if etr:
        print(f"ETR overrides loaded: {len(etr)}")

    names = {}
    for wid, nid in name_ids.items():
        h = hash64(nid)
        entry = loc.get(h, {})
        en = (entry.get("en") or "").strip()
        ru = (entry.get("ru") or "").strip()
        if nid in etr:
            ru = etr[nid].strip()
        if not ru:
            # Untranslated in the RU column (the game itself shows the English text).
            ru = en
        names[wid] = {"en": en, "ru": ru}

    # Stats dataset
    records = []
    unknown_dots: list[tuple[str, str]] = []
    for wid in ids:
        w = weapons_raw[wid]
        stats = w.get("stats") or {}
        if not isinstance(stats, dict):
            stats = {}
        min_damage = stats.get("min_damage", 0) or 0
        max_damage = stats.get("max_damage", 0) or 0
        min_eff = stats.get("min_damage_effect", 0) or 0
        max_eff = stats.get("max_damage_effect", 0) or 0
        effect = None
        if isinstance(w.get("tase_data"), dict):
            effect = "tase"
        elif isinstance(w.get("dot_data_name"), str):
            effect = dot_variant.get(w["dot_data_name"])
            if effect is None:
                unknown_dots.append((wid, w["dot_data_name"]))
        records.append(
            {
                "id": wid,
                "nameId": name_ids[wid],
                "name": names[wid],
                "dlc": w.get("dlc") if isinstance(w.get("dlc"), str) else None,
                "free": bool(w.get("free")) or wid == "weapon",
                "type": w.get("type") or stats.get("weapon_type") or "unknown",
                "effect": effect,
                "damage": {
                    "min": round(float(min_damage) * 10, 4),
                    "max": round(float(max_damage) * 10, 4),
                },
                "knockdown": {
                    "min": round(float(min_damage) * float(min_eff) * 10, 4),
                    "max": round(float(max_damage) * float(max_eff) * 10, 4),
                },
                "chargeTime": round(float(stats.get("charge_time", 0) or 0), 4),
                "range": round(float(stats.get("range", 0) or 0), 4),
                "concealment": round(float(stats.get("concealment", 30) or 30), 4),
                "image": f"/assets/melee/{wid}.webp",
            }
        )

    # Icons
    candidates: dict[int, tuple[str, bool]] = {}
    per_id: dict[str, list[str]] = {}
    for wid, w in weapons_raw.items():
        bundle = w.get("texture_bundle_folder")
        paths: list[tuple[str, bool]] = []

        def add(path: str, outline: bool):
            paths.append((path, outline))
            candidates[hash64(path)] = (path, outline)

        if isinstance(bundle, str) and bundle:
            add(
                f"guis/dlcs/{bundle}/textures/pd2/blackmarket/icons/melee_weapons/{wid}",
                False,
            )
        add(f"guis/textures/pd2/blackmarket/icons/melee_weapons/{wid}", False)
        if isinstance(bundle, str) and bundle:
            add(
                f"guis/dlcs/{bundle}/textures/pd2/blackmarket/icons/melee_weapons/outline/{wid}",
                True,
            )
        add(f"guis/textures/pd2/blackmarket/icons/melee_weapons/outline/{wid}", True)
        per_id[wid] = [p for p, _ in paths]

    textures, duplicates = index_textures(assets_dir, candidates)
    print(f"texture candidates: {len(candidates)}; matches: {len(textures)}; duplicates: {duplicates}")

    chosen = {}
    for wid, paths in per_id.items():
        for path in paths:
            h = hash64(path)
            if h in textures:
                chosen[wid] = (path, textures[h])
                break
    missing_icons = [wid for wid in ids if wid not in chosen]
    if missing_icons:
        print(f"MISSING icons ({len(missing_icons)}): {missing_icons}")
    outline_icons = [wid for wid in ids if wid in chosen and chosen[wid][1][3]]
    print(f"outline-only icons ({len(outline_icons)}): {outline_icons}")

    icons_dir = root / "public/assets/melee"
    icons_dir.mkdir(parents=True, exist_ok=True)
    for wid in ids:
        if wid not in chosen:
            continue
        path, (crate_name, entry, found_path, is_outline) = chosen[wid]
        dds = extract_texture(assets_dir, crate_name, entry)
        write_webp(dds, icons_dir / f"{wid}.webp")

    # Generate TypeScript
    lines = [
        "// Generated by scripts/extract_melee.py — do not edit by hand.",
        "",
        "export interface MeleeWeapon {",
        "  id: string",
        "  nameId: string",
        "  name: { en: string; ru: string }",
        "  dlc: string | null",
        "  free: boolean",
        "  type: string",
        "  effect?: 'poison' | 'fire' | 'tase'",
        "  damage: { min: number; max: number }",
        "  knockdown: { min: number; max: number }",
        "  chargeTime: number",
        "  range: number",
        "  concealment: number",
        "  image: string",
        "}",
        "",
        "export const MELEE_WEAPONS: MeleeWeapon[] = [",
    ]
    for r in records:
        lines.append("  {")
        lines.append(f'    id: "{r["id"]}",')
        lines.append(f'    nameId: "{r["nameId"]}",')
        lines.append(
            f'    name: {{ en: {json.dumps(r["name"]["en"], ensure_ascii=False)}, '
            f'ru: {json.dumps(r["name"]["ru"], ensure_ascii=False)} }},'
        )
        lines.append(f'    dlc: {json.dumps(r["dlc"]) if r["dlc"] else "null"},')
        lines.append(f'    free: {"true" if r["free"] else "false"},')
        lines.append(f'    type: {json.dumps(r["type"])},')
        if r["effect"]:
            lines.append(f'    effect: "{r["effect"]}",')
        lines.append(
            f'    damage: {{ min: {fmt_num(r["damage"]["min"])}, max: {fmt_num(r["damage"]["max"])} }},'
        )
        lines.append(
            f'    knockdown: {{ min: {fmt_num(r["knockdown"]["min"])}, max: {fmt_num(r["knockdown"]["max"])} }},'
        )
        lines.append(f'    chargeTime: {fmt_num(r["chargeTime"])},')
        lines.append(f'    range: {fmt_num(r["range"])},')
        lines.append(f'    concealment: {fmt_num(r["concealment"])},')
        lines.append(f'    image: "{r["image"]}",')
        lines.append("  },")
    lines += [
        "]",
        "",
        "export const MELEE_BY_ID = Object.fromEntries(",
        "  MELEE_WEAPONS.map((w) => [w.id, w]),",
        ") as Record<string, MeleeWeapon>",
        "",
        'export const DEFAULT_MELEE_ID = "weapon"',
        "",
    ]
    out_ts = root / "src/data/melee.ts"
    out_ts.parent.mkdir(parents=True, exist_ok=True)
    out_ts.write_text("\n".join(lines), encoding="utf-8")

    # ---- Verification ----
    failures = []
    if len(records) != 100:
        failures.append(f"expected 100 weapons, got {len(records)}")
    for wid, dot_name in unknown_dots:
        failures.append(f"{wid}: dot_data_name {dot_name!r} is neither fire nor poison")
    for r in records:
        if not r["name"]["en"] or not r["name"]["ru"]:
            failures.append(f'{r["id"]}: empty name en={r["name"]["en"]!r} ru={r["name"]["ru"]!r}')
        for key in ("chargeTime", "range", "concealment"):
            if not math.isfinite(r[key]):
                failures.append(f'{r["id"]}: non-finite {key}')
        for group in ("damage", "knockdown"):
            for side in ("min", "max"):
                if not math.isfinite(r[group][side]):
                    failures.append(f'{r["id"]}: non-finite {group}.{side}')
        icon_file = root / "public" / r["image"].lstrip("/")
        if not icon_file.exists():
            failures.append(f'{r["id"]}: missing icon file {icon_file}')

    cqc = next((r for r in records if r["id"] == "cqc"), None)
    if cqc is None:
        failures.append("cqc record missing")
    else:
        expected = {
            "damage": {"min": 30, "max": 80},
            "knockdown": {"min": 30, "max": 80},
            "chargeTime": 2,
            "range": 150,
            "concealment": 30,
            "effect": "poison",
        }
        for key, value in expected.items():
            if cqc.get(key) != value:
                failures.append(f'cqc {key}: {cqc.get(key)!r} != {value!r}')
        if "cqc" in chosen and chosen["cqc"][1][3]:
            failures.append("cqc uses outline icon")

    spoon_gold = next((r for r in records if r["id"] == "spoon_gold"), None)
    if spoon_gold is None:
        failures.append("spoon_gold record missing")
    else:
        expected = {
            "damage": {"min": 70, "max": 450},
            "knockdown": {"min": 70, "max": 450},
            "effect": "fire",
        }
        for key, value in expected.items():
            if spoon_gold.get(key) != value:
                failures.append(f'spoon_gold {key}: {spoon_gold.get(key)!r} != {value!r}')

    print()
    print(f"{len(records)}/100 weapons")
    print(f'names en/ru non-empty: {sum(1 for r in records if r["name"]["en"] and r["name"]["ru"])}/100')
    print(f'icons written: {sum(1 for r in records if (root / "public" / r["image"].lstrip("/")).exists())}/100')
    if cqc:
        print(
            "cqc:",
            json.dumps(
                {
                    "name": cqc["name"],
                    "damage": cqc["damage"],
                    "knockdown": cqc["knockdown"],
                    "chargeTime": cqc["chargeTime"],
                    "range": cqc["range"],
                    "concealment": cqc["concealment"],
                    "effect": cqc.get("effect"),
                    "icon": chosen.get("cqc", ("",))[0],
                },
                ensure_ascii=False,
            ),
        )
    if failures:
        print("\nFAILURES:")
        for f in failures:
            print(" -", f)
        return 1
    print("\nOK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
