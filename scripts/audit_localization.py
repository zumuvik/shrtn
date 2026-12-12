#!/usr/bin/env python3
"""Audit the calculator's RU/EN strings against the local PAYDAY 2 crates.

Read-only over the game files. Does not write dumps: it prints a report to
stdout and exits. Project data is exported on the fly with Node's TypeScript
stripping, so edit the .ts sources, not a copy.

Usage:
    python3 scripts/audit_localization.py
    PAYDAY2_DIR=/path/to/PAYDAY\\ 2 python3 scripts/audit_localization.py
    python3 scripts/audit_localization.py --game-dir ... --lua-dir ...

Exit code is 0 when the audit ran; it is not a pass/fail gate.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from extract_melee import (  # noqa: E402
    cyrillic_ratio,
    hash64,
    load_etr_overrides,
    read_strings_groups,
)

DEFAULT_GAME_DIR = Path(
    "~/.local/share/Steam/steamapps/common/PAYDAY 2"
).expanduser()

ARMOR_KEYS = [f"bm_armor_level_{n}" for n in range(1, 8)]

EQUIPMENT_KEYS = {
    "ammo-bag": "bm_equipment_ammo_bag",
    "armor-bag": "bm_equipment_armor_kit",
    "body-bag": "bm_equipment_bodybags_bag",
    "doctor-bag": "bm_equipment_doctor_bag",
    "ecm": "bm_equipment_ecm_jammer",
    "fak": "bm_equipment_first_aid_kit",
    "ordnance-bag": "bm_equipment_grenade_crate",
    "sentry": "bm_equipment_sentry_gun",
    "sentry-silent": "bm_equipment_sentry_gun_silent",
    "spy-camera": "bm_equipment_spy_camera",
    "trip-mine": "bm_equipment_trip_mine",
}

THROWABLE_KEYS = {
    "frag": "bm_grenade_frag",
    "molotov": "bm_grenade_molotov",
    "dynamite": "bm_dynamite",
    "hef": "bm_grenade_frag_com",
    "incendiary": "bm_grenade_fir_com",
    "matryoshka": "bm_grenade_dada_com",
    "viper": "bm_grenade_poison_gas_grenade",
    "sticky": "bm_grenade_sticky_grenade",
    "x1-zapper": "bm_grenade_electric",
    "snowball": "bm_grenade_xmas_snowball",
    "shuriken": "bm_wpn_prj_four",
    "javelin": "bm_wpn_prj_jav",
    "throwing-knife": "bm_wpn_prj_target",
    "throwing-axe": "bm_wpn_prj_hur",
    "ace-of-spades": "bm_wpn_prj_ace",
    "pocket-ecm": "bm_grenade_pocket_ecm_jammer",
    "hip-flask": "bm_grenade_damage_control",
    "leech-ampule": "bm_grenade_copr_ability",
    "injector": "bm_ability_chico_injector",
    "smoke-bomb": "bm_grenade_smoke_screen_grenade",
    "gas-dispenser": "bm_grenade_tag_team",
}

DECK_NUMBER = {
    "crew-chief": 1,
    "muscle": 2,
    "armorer": 3,
    "rogue": 4,
    "hitman": 5,
    "crook": 6,
    "burglar": 7,
    "infiltrator": 8,
    "sociopath": 9,
    "gambler": 10,
    "grinder": 11,
    "yakuza": 12,
    "ex-president": 13,
    "maniac": 14,
    "anarchist": 15,
    "biker": 16,
    "kingpin": 17,
    "sicario": 18,
    "stoic": 19,
    "tag-team": 20,
    "hacker": 21,
    "leech": 22,
    "copycat": 23,
}

TREE_KEYS = {
    "mastermind": "st_menu_mastermind",
    "enforcer": "st_menu_enforcer",
    "technician": "st_menu_technician",
    "ghost": "st_menu_ghost",
    "fugitive": "st_menu_hoxton_pack",
}

SUBTREE_KEYS = {
    "medic": "st_menu_mastermind_inspire",
    "controller": "st_menu_mastermind_dominate",
    "sharpshooter": "st_menu_mastermind_single_shot",
    "shotgunner": "st_menu_enforce_shotgun",
    "tank": "st_menu_enforcer_armor",
    "ammo-specialist": "st_menu_enforcer_ammo",
    "engineer": "st_menu_technician_sentry",
    "breacher": "st_menu_technician_breaching",
    "oppressor": "st_menu_technician_auto",
    "shinobi": "st_menu_ghost_stealth",
    "artful-dodger": "st_menu_ghost_concealed",
    "silent-killer": "st_menu_ghost_silencer",
    "gunslinger": "st_menu_fugitive_pistol_akimbo",
    "revenant": "st_menu_fugitive_undead",
    "brawler": "st_menu_fugitive_berserker",
}

SUSPICIOUS = re.compile(r"##[^#]*##|\$[A-Za-z]|^\s*$")


def load_project_data() -> dict:
    script = """
import {ARMORS, EQUIPMENT, THROWABLES, PERKS} from './src/data/perks.ts';
import {TREES} from './src/data/skills.ts';
import {MELEE_WEAPONS} from './src/data/melee.ts';
import {WEAPONS, WEAPON_CATEGORIES} from './src/data/weapons.ts';
import {WEAPON_MOD_META, WEAPON_MOD_SLOT_NAMES} from './src/data/weaponMods.ts';
process.stdout.write(JSON.stringify({ARMORS, EQUIPMENT, THROWABLES, PERKS, TREES, MELEE_WEAPONS, WEAPONS, WEAPON_CATEGORIES, WEAPON_MOD_META, WEAPON_MOD_SLOT_NAMES}));
"""
    out = subprocess.run(
        [
            "node",
            "--experimental-strip-types",
            "--input-type=module",
            "-e",
            script,
        ],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(out.stdout)


def skill_keys(lua_dir: Path | None) -> list[str]:
    if not lua_dir:
        return []
    path = lua_dir / "lib" / "tweak_data" / "skilltreetweakdata.lua"
    if not path.exists():
        return []
    src = path.read_text(encoding="utf-8", errors="replace")
    return sorted(set(re.findall(r'name_id\s*=\s*"([^"]+)"', src)))


def read_official(
    assets_dir: Path, keys: set[str], etr: dict[str, str] | None = None
) -> dict[str, dict[str, str]]:
    groups = read_strings_groups(
        str(assets_dir), {hash64(key) for key in keys}
    )
    loc: dict[int, dict[str, str]] = {}
    for entries in groups.values():
        if not entries:
            continue
        for h, text in entries[0].items():
            loc.setdefault(h, {}).setdefault("en", text)
        scores = [
            sum(1 for value in entry.values() if cyrillic_ratio(value) > 0.20)
            for entry in entries
        ]
        ru_index = max(range(len(entries)), key=lambda idx: scores[idx])
        for h, text in entries[ru_index].items():
            if text:
                loc.setdefault(h, {})["ru"] = text
        for entry in entries:
            for h, text in entry.items():
                if cyrillic_ratio(text) > 0.20:
                    loc.setdefault(h, {})["ru"] = text
    result = {}
    for key in keys:
        entry = loc.get(hash64(key), {})
        ru = (entry.get("ru") or "").strip()
        if etr and key in etr:
            ru = etr[key].strip()
        result[key] = {
            "en": (entry.get("en") or "").strip(),
            "ru": ru,
        }
    return result


def compare(label: str, expected: dict, actual_en: str, actual_ru: str, diffs: list):
    if not expected.get("en") and not expected.get("ru"):
        diffs.append((label, "MISSING", actual_en, actual_ru, "", ""))
        return
    if actual_en != expected["en"] or actual_ru != expected["ru"]:
        diffs.append(
            (label, "DIFF", actual_en, actual_ru, expected["en"], expected["ru"])
        )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--game-dir", type=Path, default=DEFAULT_GAME_DIR)
    parser.add_argument(
        "--lua-dir",
        type=Path,
        default=Path(os.environ.get("PD2_LUA_DIR", "~/pd2-lua/pd2-lua")).expanduser(),
    )
    parser.add_argument(
        "--etr",
        type=Path,
        default=None,
        help="Optional ExtendedRussianTranslation lua overrides (default: mods path)",
    )
    args = parser.parse_args()
    assets_dir = args.game_dir / "assets"
    if not assets_dir.is_dir():
        raise SystemExit(f"assets dir not found: {assets_dir}")

    project = load_project_data()
    needed = set(ARMOR_KEYS)
    needed.update(EQUIPMENT_KEYS.values())
    needed.update(THROWABLE_KEYS.values())
    for n in range(1, 24):
        needed.add(f"menu_st_spec_{n}")
        for tier in (1, 3, 5, 7, 9):
            needed.add(f"menu_deck{n}_{tier}")
        for tier in (2, 4, 6, 8):
            needed.add(f"menu_deckall_{tier}")
    needed.update(TREE_KEYS.values())
    needed.update(SUBTREE_KEYS.values())
    for melee in project["MELEE_WEAPONS"]:
        needed.add(melee["nameId"])
    for weapon in project["WEAPONS"]:
        needed.add(weapon["nameId"])
        if weapon["description"]["en"] or weapon["description"]["ru"]:
            needed.add(weapon["descId"])
    for category in project["WEAPON_CATEGORIES"]:
        needed.add(f"menu_{category['key']}")
    for meta in project["WEAPON_MOD_META"].values():
        if meta.get("nameId"):
            needed.add(meta["nameId"])
    for part_type in project["WEAPON_MOD_SLOT_NAMES"]:
        needed.add(f"bm_menu_{part_type}")
    skill_name_ids = skill_keys(args.lua_dir)
    needed.update(skill_name_ids)
    etr_path = args.etr or (
        args.game_dir
        / "mods/ExtendedRussianTranslation/lua/WeaponAndEquipment.lua"
    )
    etr = load_etr_overrides(str(etr_path)) if etr_path.exists() else {}
    official = read_official(assets_dir, needed, etr)

    diffs: list[tuple] = []

    # Armor
    for idx, armor in enumerate(project["ARMORS"]):
        compare(
            f"armor/{armor['id']}",
            official.get(ARMOR_KEYS[idx], {}),
            armor["name"]["en"],
            armor["name"]["ru"],
            diffs,
        )

    # Deployables
    for item in project["EQUIPMENT"]:
        key = EQUIPMENT_KEYS.get(item["id"])
        if key:
            compare(f"equipment/{item['id']}", official.get(key, {}),
                    item["name"]["en"], item["name"]["ru"], diffs)

    # Throwables
    for item in project["THROWABLES"]:
        key = THROWABLE_KEYS.get(item["id"])
        if key:
            compare(f"throwable/{item['id']}", official.get(key, {}),
                    item["name"]["en"], item["name"]["ru"], diffs)

    # Perk decks and cards
    for deck in project["PERKS"]:
        number = DECK_NUMBER[deck["id"]]
        compare(f"deck/{deck['id']}", official.get(f"menu_st_spec_{number}", {}),
                deck["name"]["en"], deck["name"]["ru"], diffs)
        for card in deck["cards"]:
            tier = card["tier"]
            key = (
                f"menu_deck{number}_{tier}"
                if tier % 2
                else f"menu_deckall_{tier}"
            )
            compare(
                f"deck/{deck['id']}/tier{tier}",
                official.get(key, {}),
                card["name"],
                card.get("nameRu", ""),
                diffs,
            )

    # Skill trees and subtrees
    for tree in project["TREES"]:
        compare(f"tree/{tree['id']}", official.get(TREE_KEYS[tree["id"]], {}),
                tree["name"]["en"], tree["name"]["ru"], diffs)
        for sub in tree["subtrees"]:
            key = SUBTREE_KEYS.get(sub["id"])
            if key:
                compare(f"subtree/{tree['id']}/{sub['id']}",
                        official.get(key, {}),
                        sub["name"]["en"], sub["name"]["ru"], diffs)

    # Skills: match by official English name among the Lua name_id keys
    by_en: dict[str, list[tuple[str, dict]]] = {}
    for key in skill_name_ids:
        entry = official.get(key, {})
        if entry.get("en"):
            by_en.setdefault(entry["en"].strip().lower(), []).append((key, entry))
    for tree in project["TREES"]:
        for sub in tree["subtrees"]:
            for skill in sub["skills"]:
                candidates = by_en.get(skill["en"]["name"].strip().lower(), [])
                if not candidates:
                    diffs.append(
                        (f"skill/{skill['id']}", "NO-EN-MATCH",
                         skill["en"]["name"], skill["ru"]["name"], "", "")
                    )
                    continue
                if not any(e["ru"] == skill["ru"]["name"] for _, e in candidates):
                    diffs.append(
                        (f"skill/{skill['id']}", "DIFF",
                         skill["en"]["name"], skill["ru"]["name"],
                         candidates[0][1]["en"],
                         " / ".join(e["ru"] for _, e in candidates))
                    )

    # Melee names are generated from the crates already, but check drift
    for melee in project["MELEE_WEAPONS"]:
        compare(f"melee/{melee['id']}", official.get(melee["nameId"], {}),
                melee["name"]["en"], melee["name"]["ru"], diffs)

    # Ranged weapon names, non-empty descriptions and category tabs
    for weapon in project["WEAPONS"]:
        compare(f"weapon/{weapon['id']}", official.get(weapon["nameId"], {}),
                weapon["name"]["en"], weapon["name"]["ru"], diffs)
        if weapon["description"]["en"] or weapon["description"]["ru"]:
            compare(f"weapon/{weapon['id']}/desc", official.get(weapon["descId"], {}),
                    weapon["description"]["en"], weapon["description"]["ru"], diffs)
    for category in project["WEAPON_CATEGORIES"]:
        key = f"menu_{category['key']}"
        compare(f"weapon-category/{category['slot']}/{category['key']}", official.get(key, {}),
                category["name"]["en"], category["name"]["ru"], diffs)

    # Weapon mod slot labels (bm_menu_<type>) and mod names (meta nameId).
    for part_type, name in project["WEAPON_MOD_SLOT_NAMES"].items():
        official_slot = official.get(f"bm_menu_{part_type}", {})
        if official_slot.get("en") or official_slot.get("ru"):
            compare(f"mod-slot/{part_type}", official_slot,
                    name["en"], name["ru"], diffs)
    for part_id, meta in project["WEAPON_MOD_META"].items():
        if not meta.get("nameId"):
            continue
        compare(f"mod/{part_id}", official.get(meta["nameId"], {}),
                meta["name"]["en"], meta["name"]["ru"], diffs)

    # Suspicious patterns anywhere in localized project strings
    suspicious = []
    def walk(node, path):
        if isinstance(node, dict):
            for key, value in node.items():
                walk(value, f"{path}.{key}")
        elif isinstance(node, list):
            for idx, value in enumerate(node):
                walk(value, f"{path}[{idx}]")
        elif isinstance(node, str) and node.strip() and SUSPICIOUS.search(node):
            suspicious.append((path, node))

    walk(project, "project")

    print(f"official keys read: {len(official)}")
    print(f"differences: {len(diffs)}")
    for label, kind, en, ru, oen, oru in diffs:
        print(f"[{kind}] {label}")
        print(f"  project EN: {en!r}  RU: {ru!r}")
        if kind != "NO-EN-MATCH":
            print(f"  official EN: {oen!r}  RU: {oru!r}")
    print(f"suspicious strings: {len(suspicious)}")
    for path, value in suspicious:
        print(f"  {path}: {value!r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
