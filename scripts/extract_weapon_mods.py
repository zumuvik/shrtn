#!/usr/bin/env python3
"""Extract PAYDAY 2 weapon modifications, blueprint defaults and stat tables.

Read-only over the local game files. Produces:
  - src/data/weaponMods.ts       (lazy full dataset: parts, slots, base indices)
  - src/data/weaponModIndex.ts   (small bundle: frozen id list, concealment deltas)

The rules mirror `WeaponFactoryManager:get_parts_from_weapon_id`,
`BlackMarketManager:get_dropable_mods_by_weapon_id`,
`WeaponFactoryManager:_get_forbidden_parts`,
`WeaponFactoryManager:_get_override_parts` and
`WeaponDescription._get_base_stats/_get_mods_stats`.

Run:
    python3 scripts/extract_weapon_mods.py
"""
from __future__ import annotations

import copy
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from extract_melee import (  # noqa: E402
    cyrillic_ratio,
    hash64,
    load_etr_overrides,
    read_strings_groups,
)
from extract_weapons import (  # noqa: E402
    build_dlc_index,
    dlc_flags,
    eval_file,
    reload_seconds,
)

ROOT = Path(__file__).resolve().parent.parent

# Slots whose localized keys are missing in the RU crates (or that are
# synthetic). The game falls back to the EN string in those cases too.
SLOT_FALLBACK = {
    "bonus": {"en": "Boost", "ru": "Бонус"},
    "drag_handle": {"en": "Charging Handle", "ru": "Рукоятка затвора"},
    # Official RU singular is absent in the crates; derived from the official
    # plural `bm_menu_second_sight_plural` = "вспомогательные прицелы".
    "second_sight": {"en": "Secondary Sight", "ru": "Вспомогательный прицел"},
    "custom": {"en": "Custom", "ru": "Особое"},
    "adapter": {"en": "Adapter", "ru": "Адаптер"},
    "rail": {"en": "Rail", "ru": "Планка"},
    "stock_adapter": {"en": "Stock Adapter", "ru": "Адаптер приклада"},
    "sight_special": {"en": "Special Sight", "ru": "Особый прицел"},
    "vertical_grip": {"en": "Vertical Grip", "ru": "Вертикальная рукоятка"},
    "underbarrel_ammo": {"en": "Underbarrel Ammo", "ru": "Боеприпасы подствола"},
    "barrel_lock": {"en": "Barrel Lock", "ru": "Затвор ствола"},
}

STAT_KEYS = (
    "damage",
    "spread",
    "recoil",
    "concealment",
    "suppression",
    "extra_ammo",
    "total_ammo_mod",
    "reload",
    "fire_rate",
)
CUSTOM_SCALARS = (
    "ammo_offset",
    "fire_rate_multiplier",
    "launcher_grenade",
    "ammo_pickup_max_mul",
    "ammo_pickup_min_mul",
    "armor_piercing_add",
    "damage_near_mul",
    "damage_far_mul",
    "falloff_mul",
    "ignore_statistic",
    "rays",
    "burst_count",
    "exp_multiplier",
    "money_multiplier",
)
OVERRIDE_FIELDS = ("stats", "custom_stats", "perks", "forbids", "adds", "depends_on")


def as_list(value) -> list:
    """Normalize Lua array-ish values produced by the mini interpreter."""
    if value is None:
        return []
    if isinstance(value, dict):
        return [value[k] for k in sorted(k for k in value if isinstance(k, int))]
    if isinstance(value, list):
        return list(value)
    return [value]


def as_dict(value) -> dict:
    return value if isinstance(value, dict) else {}


def lua_truth(value) -> bool:
    """Lua truthiness: only `nil` and `false` are falsy, empty tables are not."""
    return value is not None and value is not False


def number_map(value, keys=None) -> dict[str, float]:
    out: dict[str, float] = {}
    for key, item in as_dict(value).items():
        if not isinstance(key, str):
            continue
        if keys is not None and key not in keys:
            continue
        if isinstance(item, bool):
            out[key] = int(item)
        elif isinstance(item, (int, float)):
            out[key] = round(float(item), 6)
    return out


def custom_map(value) -> dict[str, object]:
    out: dict[str, object] = {}
    for key, item in as_dict(value).items():
        if not isinstance(key, str) or key not in CUSTOM_SCALARS:
            continue
        if isinstance(item, bool):
            out[key] = item
        elif isinstance(item, (int, float)):
            out[key] = round(float(item), 6)
        elif isinstance(item, str):
            out[key] = item
    return out


def clean_override(value) -> dict:
    """Keep only fields that influence stats, perks or blueprint validity.

    Keys are emitted in the camelCase form the TypeScript interfaces expect.
    """
    out: dict[str, object] = {}
    source = as_dict(value)
    for field in OVERRIDE_FIELDS:
        if field not in source:
            continue
        item = source[field]
        if field == "stats":
            out["stats"] = number_map(item, STAT_KEYS)
        elif field == "custom_stats":
            out["customStats"] = custom_map(item)
        elif field == "forbids":
            out["forbids"] = [str(p) for p in as_list(item) if isinstance(p, str)]
        elif field in ("adds", "perks"):
            out[field] = [str(p) for p in as_list(item) if isinstance(p, str)]
        elif field == "depends_on":
            out["dependsOn"] = item if isinstance(item, str) else None
    return out


def part_record(part: dict) -> dict:
    stats = number_map(part.get("stats"), STAT_KEYS)
    record: dict[str, object] = {
        "type": part.get("type") if isinstance(part.get("type"), str) else None,
        "stats": stats,
        "perks": [str(p) for p in as_list(part.get("perks")) if isinstance(p, str)],
        "forbids": [str(p) for p in as_list(part.get("forbids")) if isinstance(p, str)],
        "adds": [str(p) for p in as_list(part.get("adds")) if isinstance(p, str)],
    }
    custom = custom_map(part.get("custom_stats"))
    if custom:
        record["customStats"] = custom
    depends = part.get("depends_on")
    if isinstance(depends, str):
        record["dependsOn"] = depends
    return record


def apply_override(part: dict, override: dict) -> dict:
    """Mirror `_part_data`: an override replaces the whole field."""
    merged = dict(part)
    for field, value in override.items():
        if field == "forbids" and value is None:
            merged["forbids"] = []
        else:
            merged[field] = value
    return merged


def parse_weapons() -> list[dict]:
    """Read the generated weapon dataset (id, factory, precomputed stats)."""
    source = (ROOT / "src/data/weapons.ts").read_text(encoding="utf-8")
    records = []
    pattern = re.compile(
        r'\{\s*id: "([^"]+)",\s*slot: "(primary|secondary)",.*?factoryId: (null|"[^"]*"),\s*parentId:.*?stats: \{(.*?)\},\s*image:',
        re.S,
    )
    for match in pattern.finditer(source):
        weapon_id, slot, factory, stats_block = match.groups()
        stats = {}
        for key, value in re.findall(r"(\w+): ([0-9.]+)", stats_block):
            stats[key] = float(value)
        records.append(
            {
                "id": weapon_id,
                "slot": slot,
                "factoryId": factory.strip('"') if factory != "null" else None,
                "stats": stats,
            }
        )
    return records


def stat_tables(weapon_root: dict) -> dict:
    """Recreate the tables `_init_stats` builds dynamically."""
    raw = as_dict(weapon_root.get("stats"))
    tables = {}
    for key, values in raw.items():
        if not isinstance(key, str):
            continue
        seq = as_list(values)
        if seq and all(isinstance(v, (int, float)) for v in seq):
            tables[key] = [float(v) for v in seq]
    tables["extra_ammo"] = [float(i) for i in range(-100, 101, 2)]
    tables["total_ammo_mod"] = [i / 100 for i in range(-100, 101, 5)]
    reload_table = []
    value = 5.0
    while value <= 20.0001:
        if value <= 10.0001 or value == float(int(value)):
            reload_table.append(round(value / 10, 4))
        value += 0.5
    tables["reload"] = reload_table
    return tables


def projectile_damage(lua_dir: Path) -> dict[str, float]:
    """Resolve `tweak_data.projectiles[*].damage` for ammo-swap mods.

    `_get_mods_stats` replaces the damage index with
    `projectiles[projectile_types[key] or key].damage * stats_modifiers.damage`
    for parts that carry `custom_stats.launcher_grenade`. The projectile table
    is assembled with `deep_clone` chains across two files, so replay those
    assignments with regexes instead of evaluating the whole tweakdata.
    """
    sources = [
        lua_dir / "lib/tweak_data/blackmarket/projectilestweakdata.lua",
        lua_dir / "lib/tweak_data/tweakdata.lua",
    ]
    clones: dict[str, str] = {}
    damage: dict[str, float] = {}
    for source in sources:
        if not source.exists():
            continue
        text = source.read_text(encoding="utf-8")
        for match in re.finditer(
            r"self\.projectiles\.(\w+)\s*=\s*deep_clone\(self\.projectiles\.(\w+)\)", text
        ):
            clones[match.group(1)] = match.group(2)
        for match in re.finditer(
            r"self\.projectiles\.(\w+)\.damage\s*=\s*(-?[0-9.]+)", text
        ):
            damage[match.group(1)] = float(match.group(2))
        for match in re.finditer(
            r"self\.projectiles\.(\w+)\s*=\s*\{(.*?)\n\t\}", text, re.S
        ):
            name, body = match.group(1), match.group(2)
            value = re.search(r"(?:^|\n)\s*damage\s*=\s*(-?[0-9.]+)", body)
            if value and name not in damage:
                damage[name] = float(value.group(1))

    def resolve(name: str, seen: tuple[str, ...] = ()) -> float | None:
        if name in damage:
            return damage[name]
        if name in clones and name not in seen:
            return resolve(clones[name], (*seen, name))
        return None

    resolved: dict[str, float] = {}
    for name in set(clones) | set(damage):
        value = resolve(name)
        if value is not None:
            resolved[name] = value
    return resolved


def recover_cloned_parts(raw_parts: dict, source: Path) -> None:
    """Resolve `deep_clone` targets that are defined later in the Lua file.

    The tiny evaluator executes function bodies in file order, while the game
    calls them in `init` order. `_init_dart` clones a Speen sight part that
    `_init_speen` defines afterwards, so the clone evaluates to nil. Re-apply
    those clones from the completed table.
    """
    missing = {key for key, value in raw_parts.items() if value is None}
    if not missing:
        return
    text = source.read_text(encoding="utf-8")
    pattern = re.compile(r"self\.parts\.(\w+)\s*=\s*deep_clone\(self\.parts\.(\w+)\)")
    for match in pattern.finditer(text):
        name, origin = match.group(1), match.group(2)
        if name not in missing or not isinstance(raw_parts.get(origin), dict):
            continue
        clone = copy.deepcopy(raw_parts[origin])
        raw_parts[name] = clone
        field_pattern = re.compile(rf"^\s*self\.parts\.{re.escape(name)}\.(\w+)\s*=", re.M)
        fields = [m.group(1) for m in field_pattern.finditer(text, match.end())]
        print(f"recovered cloned part {name} <- {origin}; reassigned fields: {fields}")
        risky = [
            field
            for field in fields
            if field in ("stats", "custom_stats", "perks", "forbids", "adds", "depends_on", "type", "name_id")
        ]
        if risky:
            raise SystemExit(f"{name}: clone overrides {risky}, extend recover_cloned_parts")


def main() -> int:
    lua_dir = Path(os.environ.get("PD2_LUA_DIR", "~/pd2-lua/pd2-lua")).expanduser()
    game_dir = Path(
        os.environ.get("PD2_GAME_DIR", "~/.local/share/Steam/steamapps/common/PAYDAY 2")
    ).expanduser()
    assets_dir = Path(os.environ.get("PD2_ASSETS", game_dir / "assets"))
    etr_path = Path(
        os.environ.get(
            "PD2_ETR",
            game_dir / "mods/ExtendedRussianTranslation/lua/WeaponAndEquipment.lua",
        )
    )

    factory_lua = lua_dir / "lib/tweak_data/weaponfactorytweakdata.lua"
    weapon_lua = lua_dir / "lib/tweak_data/weapontweakdata.lua"
    dlc_luas = [
        lua_dir / "lib/tweak_data/generateddlctweakdata.lua",
        lua_dir / "lib/tweak_data/dlctweakdata.lua",
    ]

    print(f"evaluating {factory_lua.name} …")
    factory = eval_file(
        str(factory_lua),
        replay=[
            ("create_ammunition", ()),
            ("_init_cc_material_config", ()),
            ("_init_bipods", ()),
            ("_init_steelsight_units", ()),
            ("_update_old_second_sights", ()),
            ("_clone_part_type_for_weapon", ("barrel_ext", "wpn_fps_ass_tkb", 2)),
            ("_init_content_unfinished", ()),
            ("_set_inaccessibles", ()),
        ],
    )
    print(f"evaluating {weapon_lua.name} …")
    weapon_root = eval_file(str(weapon_lua))
    dlc_index = build_dlc_index(dlc_luas)
    tables = stat_tables(weapon_root)

    raw_parts = as_dict(factory.get("parts"))
    recover_cloned_parts(raw_parts, factory_lua)
    parts = {k: v for k, v in raw_parts.items() if isinstance(v, dict)}
    weapons = parse_weapons()
    print(f"weapons: {len(weapons)}")

    def factory_parts(factory_id: str) -> list[str]:
        data = as_dict(factory.get(factory_id))
        return [p for p in as_list(data.get("uses_parts")) if isinstance(p, str)]

    def factory_default(factory_id: str) -> list[str]:
        data = as_dict(factory.get(factory_id))
        return [p for p in as_list(data.get("default_blueprint")) if isinstance(p, str)]

    def expand_adds(ids: list[str]) -> list[str]:
        out: list[str] = []
        stack = list(ids)
        while stack:
            part_id = stack.pop(0)
            if part_id in out:
                continue
            out.append(part_id)
            stack.extend(
                p for p in as_list(as_dict(parts.get(part_id)).get("adds")) if isinstance(p, str)
            )
        return out

    # Candidate mods: exactly what the in-game mod menu offers.
    candidate_ids: set[str] = set()
    weapon_data: dict[str, dict] = {}
    for weapon in weapons:
        weapon_id = weapon["id"]
        factory_id = weapon["factoryId"]
        if not factory_id or factory_id not in factory:
            print(f"MISSING factory for {weapon_id}: {factory_id}")
            continue
        roots = [p for p in dict.fromkeys(factory_default(factory_id)) if p in parts]
        defaults = expand_adds(roots)
        default_set = set(defaults)
        candidates: list[str] = []
        for part_id in factory_parts(factory_id):
            if part_id in candidates:
                continue
            part = parts.get(part_id)
            if not part or part_id in default_set:
                continue
            if lua_truth(part.get("unatainable")):
                continue
            if not (lua_truth(part.get("pc")) or lua_truth(part.get("pcs"))):
                continue
            candidates.append(part_id)
        candidate_ids.update(candidates)
        weapon_data[weapon_id] = {
            "factory": factory_id,
            "roots": roots,
            "defaults": defaults,
            "candidates": candidates,
            "uses": factory_parts(factory_id),
        }

    print(f"candidate mods: {len(candidate_ids)}")

    # Boost slot: exactly the parts `WeaponFactoryTweakData:create_bonuses`
    # defines (stats or custom_stats effects; team_exp_money_p3 included —
    # it is the in-game "Командный бонус" XP/$ boost).
    bonus_ids = [
        part_id
        for part_id, part in sorted(parts.items())
        if part.get("type") == "bonus"
        and (number_map(part.get("stats"), STAT_KEYS) or custom_map(part.get("custom_stats")))
    ]
    print(f"boost mods: {len(bonus_ids)}")

    # Per-weapon boost legality replicates the second half of
    # `create_bonuses` (weaponfactorytweakdata.lua:28566-28611): for every
    # weapon upgrade definition (`tweak_data.upgrades.definitions` carrying
    # weapon_id + factory_id) the whitelist below is appended to that
    # factory's `uses_parts`. Filter semantics are copied verbatim: a part
    # with BOTH `weapon` and `category` lists passes on either match, with
    # only one list it must match that one, and `exclude_*` always veto.
    # (Bonus parts appear in NO static uses_parts — verified over all 468
    # factories; the insertion happens at tweakdata init time.)
    BONUS_WHITELIST: dict[str, dict[str, list[str]]] = {
        "wpn_fps_upg_bonus_team_exp_money_p3": {},
        "wpn_fps_upg_bonus_concealment_p1": {},
        "wpn_fps_upg_bonus_recoil_p1": {},
        "wpn_fps_upg_bonus_spread_p1": {},
        "wpn_fps_upg_bonus_spread_n1": {"category": ["shotgun", "grenade_launcher"]},
        "wpn_fps_upg_bonus_damage_p1": {"weapon": ["flamethrower_mk2", "system"]},
        "wpn_fps_upg_bonus_total_ammo_p1": {
            "category": ["saw", "minigun", "flamethrower", "bow", "crossbow", "snp"],
            "weapon": ["saiga"],
        },
        "wpn_fps_upg_bonus_concealment_p2": {"weapon": ["p90", "x_p90"]},
        "wpn_fps_upg_bonus_concealment_p3": {
            "weapon": [
                "b92fs", "x_b92fs", "famas", "g26", "jowi",
                "new_raging_bull", "x_rage", "ppk", "x_ppk",
            ]
        },
        "wpn_fps_upg_bonus_recoil_p2": {
            "weapon": ["deagle", "x_deagle", "komodo", "m16", "scar"]
        },
        "wpn_fps_upg_bonus_damage_p2": {"weapon": ["famas"]},
        "wpn_fps_upg_bonus_total_ammo_p3": {"weapon": ["plainsrider"]},
    }
    print("evaluating upgradestweakdata.lua …")
    upgrades_root = eval_file(str(lua_dir / "lib/tweak_data/upgradestweakdata.lua"))
    factory_bonuses: dict[str, set[str]] = {}
    for data in as_dict(upgrades_root.get("definitions")).values():
        if not isinstance(data, dict):
            continue
        weapon_id = data.get("weapon_id")
        factory_id = data.get("factory_id")
        weapon_tweak = as_dict(weapon_root.get(weapon_id)) if isinstance(weapon_id, str) else {}
        categories = as_list(weapon_tweak.get("categories"))
        primary_category = categories[0] if categories and isinstance(categories[0], str) else None
        if not (
            isinstance(weapon_id, str)
            and weapon_tweak
            and isinstance(factory_id, str)
            and factory_id in factory
        ):
            continue
        bucket = factory_bonuses.setdefault(factory_id, set())
        for part_id, params in BONUS_WHITELIST.items():
            if part_id not in bonus_ids:
                continue
            weapon_pass = "weapon" not in params or weapon_id in params["weapon"]
            category_pass = (
                "category" not in params
                or primary_category is not None
                and primary_category in params["category"]
            )
            exclude_weapon_pass = (
                "exclude_weapon" not in params or weapon_id not in params["exclude_weapon"]
            )
            exclude_category_pass = (
                "exclude_category" not in params
                or primary_category not in params.get("exclude_category", [])
            )
            either = "weapon" in params and "category" in params
            all_pass = (
                (weapon_pass or category_pass if either else weapon_pass and category_pass)
                and exclude_weapon_pass
                and exclude_category_pass
            )
            if all_pass:
                bucket.add(part_id)

    weapon_bonuses: dict[str, list[str]] = {}
    for weapon_id, info in weapon_data.items():
        legal = sorted(factory_bonuses.get(info["factory"], ()))
        if legal:
            weapon_bonuses[weapon_id] = legal
    granted = {p for plist in weapon_bonuses.values() for p in plist}
    print(
        f"boost availability from create_bonuses: {len(weapon_bonuses)} weapons; "
        f"bonus parts granted: {len(granted)}/{len(bonus_ids)}; "
        f"never granted: {sorted(set(bonus_ids) - granted)}"
    )
    for probe in ("amcar", "flint", "galil", "new_m4", "judge", "famas"):
        if probe in weapon_bonuses:
            print(f"  {probe}: {weapon_bonuses[probe]}")

    # Assemble every part record needed at runtime.
    relevant: set[str] = set(bonus_ids)
    relevant.update(candidate_ids)
    for weapon in weapon_data.values():
        relevant.update(weapon["roots"])
        relevant.update(weapon["defaults"])
        relevant.update(weapon["candidates"])
    # Adds/mount targets referenced by those parts.
    changed = True
    while changed:
        changed = False
        for part_id in list(relevant):
            part = parts.get(part_id) or {}
            for target in as_list(part.get("adds")):
                if isinstance(target, str) and target in parts and target not in relevant:
                    relevant.add(target)
                    changed = True
            for target in as_dict(part.get("override")):
                if isinstance(target, str) and target in parts and target not in relevant:
                    relevant.add(target)
                    changed = True
    print(f"parts in dataset: {len(relevant)}")

    unresolved = sorted(part_id for part_id in relevant if part_id not in parts)
    if unresolved:
        print(f"WARNING: unresolved parts dropped: {unresolved}")
        relevant.difference_update(unresolved)
    part_map = {part_id: part_record(parts[part_id]) for part_id in sorted(relevant)}

    # Weapon overrides (per factory) that touch blueprint behaviour.
    override_map: dict[str, dict] = {}
    mount_map: dict[str, dict] = {}
    for weapon_id, info in weapon_data.items():
        factory_id = info["factory"]
        raw_overrides = as_dict(as_dict(factory.get(factory_id)).get("override"))
        own: dict[str, dict] = {}
        for part_id, override in raw_overrides.items():
            if part_id not in relevant:
                continue
            cleaned = clean_override(override)
            if cleaned:
                own[part_id] = cleaned
        if own:
            override_map[weapon_id] = own

    for part_id in sorted(relevant):
        raw = as_dict(as_dict(parts.get(part_id)).get("override"))
        mounts: dict[str, dict] = {}
        for target, override in raw.items():
            if target not in relevant:
                continue
            cleaned = clean_override(override)
            if cleaned:
                mounts[target] = cleaned
        if mounts:
            mount_map[part_id] = mounts

    # Localization for slot labels, mod names and boost names.
    slot_types: dict[str, list[str]] = {}
    for weapon_id, info in weapon_data.items():
        ordered: list[str] = []
        for part_id in info["uses"]:
            part_type = part_map.get(part_id, {}).get("type")
            if isinstance(part_type, str) and part_type not in ordered:
                ordered.append(part_type)
        slot_types[weapon_id] = ordered

    all_types = sorted({part_map.get(p, {}).get("type") for p in candidate_ids})
    all_types = [t for t in all_types if isinstance(t, str)]
    name_ids = sorted(
        {
            parts[p].get("name_id")
            for p in list(candidate_ids) + bonus_ids
            if isinstance(parts[p].get("name_id"), str)
        }
    )
    slot_keys = [f"bm_menu_{t}" for t in all_types] + [f"bm_menu_{t}_plural" for t in all_types]
    needed = {hash64(key) for key in name_ids}
    needed.update(hash64(key) for key in slot_keys)
    needed.update(hash64(key) for key in SLOT_FALLBACK)
    groups = read_strings_groups(str(assets_dir), needed)
    loc: dict[int, dict[str, str]] = {}
    # Each crate stores one string table per language. Pick the Russian table
    # by its overall Cyrillic density instead of guessing per string: some
    # official RU names are Latin-only ("Polizei special", "La femme") and a
    # per-string test would silently drop them.
    for entries in groups.values():
        if not entries:
            continue
        for digest, text in entries[0].items():
            loc.setdefault(digest, {}).setdefault("en", text)
        scores = [
            sum(1 for value in values.values() if cyrillic_ratio(value) > 0.2)
            for values in entries
        ]
        ru_index = max(range(len(entries)), key=lambda idx: scores[idx])
        for digest, text in entries[ru_index].items():
            if text:
                loc.setdefault(digest, {})["ru"] = text
        for values in entries:
            for digest, text in values.items():
                if cyrillic_ratio(text) > 0.2:
                    loc.setdefault(digest, {})["ru"] = text
    etr = load_etr_overrides(str(etr_path))

    def localized(key: str) -> dict[str, str]:
        entry = loc.get(hash64(key), {})
        en = (entry.get("en") or "").strip()
        ru = (entry.get("ru") or "").strip()
        if key in etr:
            ru = etr[key].strip()
        if not ru:
            ru = en
        if not en:
            en = ru
        return {"en": en, "ru": ru}

    def slot_name(part_type: str) -> dict[str, str]:
        name = localized(f"bm_menu_{part_type}")
        fallback = SLOT_FALLBACK.get(part_type)
        if not name["en"]:
            if fallback:
                name = dict(fallback)
            else:
                name = {"en": part_type.replace("_", " ").title(), "ru": part_type.replace("_", " ").title()}
        elif name["ru"] == name["en"] and fallback and fallback["ru"] != fallback["en"]:
            # Official EN exists but the RU translation is absent in the
            # crates (e.g. `bm_menu_second_sight`): use the curated RU.
            name = {"en": name["en"], "ru": fallback["ru"]}
        return name

    def mod_name(part_id: str) -> dict[str, str]:
        raw = parts[part_id].get("name_id")
        if isinstance(raw, str):
            name = localized(raw)
            if name["en"]:
                return name
        return {"en": part_id, "ru": part_id}

    # Freeze the codec order. Keep the previous order so old links stay valid.
    index_path = ROOT / "src/data/weaponModIndex.ts"
    frozen: list[str] = []
    if index_path.exists():
        text = index_path.read_text(encoding="utf-8")
        match = re.search(r"export const WEAPON_MOD_IDS[^=]*=\s*\[(.*?)\]", text, re.S)
        if match:
            frozen = re.findall(r'"([^"]+)"', match.group(1))
    ordered_ids = list(frozen)
    known = set(ordered_ids)
    for part_id in sorted(candidate_ids | set(bonus_ids)):
        if part_id not in known:
            ordered_ids.append(part_id)
            known.add(part_id)

    # ------------------------------------------------------------------
    # Static forbid closure: `_get_forbidden_parts` recursively pulls
    # `adds` trees in and checks `depends_on` only inside each adds list.
    # Precompute the blueprint-independent part of that recursion so the
    # compact index can sanitize chosen mods without the lazy dataset.
    # ------------------------------------------------------------------
    def adds_forbidden(adds: list[str], seen: set[str]) -> set[str]:
        out: set[str] = set()
        for add_id in adds:
            if not isinstance(add_id, str) or add_id in seen:
                continue
            seen.add(add_id)
            record = parts.get(add_id) or {}
            depends = record.get("depends_on")
            if isinstance(depends, str):
                satisfied = any(
                    (parts.get(other) or {}).get("type") == depends for other in adds
                )
                if not satisfied:
                    out.add(add_id)
            for target in as_list(record.get("forbids")):
                if isinstance(target, str):
                    out.add(target)
            out |= adds_forbidden(as_list(record.get("adds")), seen)
        return out

    positions = {part_id: i for i, part_id in enumerate(ordered_ids)}

    def static_forbids(part_id: str) -> set[str]:
        record = parts.get(part_id) or {}
        out = {t for t in as_list(record.get("forbids")) if isinstance(t, str)}
        out |= adds_forbidden(as_list(record.get("adds")), {part_id})
        return out

    mod_forbids: dict[int, list[int]] = {}
    mod_depends: dict[int, str] = {}
    mod_types: dict[int, str] = {}
    for position, part_id in enumerate(ordered_ids):
        record = part_map.get(part_id, {})
        part_type = record.get("type")
        if isinstance(part_type, str):
            mod_types[position] = part_type
        depends = record.get("dependsOn")
        if isinstance(depends, str):
            mod_depends[position] = depends
        targets = sorted(
            {
                positions[target]
                for target in static_forbids(part_id)
                if target in positions
            }
        )
        if targets:
            mod_forbids[position] = targets

    # Baseline parts stay in the blueprint unless a chosen mod replaces their
    # type, so their forbids only apply while no mod of that type is picked.
    baseline_slots: dict[str, list[list]] = {}
    for weapon_id, info in sorted(weapon_data.items()):
        rows: list[list] = []
        for part_id in info["roots"]:
            record = part_map.get(part_id, {})
            part_type = record.get("type")
            if not isinstance(part_type, str):
                continue
            forbids = sorted(
                {
                    positions[target]
                    for target in static_forbids(part_id)
                    if target in positions
                }
            )
            rows.append([part_type, forbids])
        if rows:
            baseline_slots[weapon_id] = rows

    boost_positions = sorted(positions[part_id] for part_id in bonus_ids)

    concealment: dict[int, int] = {}
    silencer_bonus: dict[int, int] = {}
    silencer_ids: list[str] = []
    for position, part_id in enumerate(ordered_ids):
        record = part_map.get(part_id, {})
        delta = int(record.get("stats", {}).get("concealment", 0))
        if delta:
            concealment[position] = delta
        perks = record.get("perks", [])
        if "silencer" in perks:
            silencer_ids.append(part_id)
            penalty = abs(record.get("stats", {}).get("concealment", 0))
            silencer_bonus[position] = 1 + int(min(2, penalty))

    # Per-weapon concealment overrides for mods whose stats are replaced.
    concealment_overrides: dict[str, dict[str, int]] = {}
    for weapon_id, own in override_map.items():
        per_mod: dict[str, int] = {}
        for part_id, override in own.items():
            if part_id not in candidate_ids:
                continue
            if "stats" not in override:
                continue
            delta = int(override["stats"].get("concealment", 0))
            base_delta = int(part_map.get(part_id, {}).get("stats", {}).get("concealment", 0))
            if delta != base_delta:
                per_mod[part_id] = delta
        if per_mod:
            concealment_overrides[weapon_id] = per_mod

    default_silencer: dict[str, int] = {}
    default_silencer_type: dict[str, str] = {}
    silencer_types: dict[int, str] = {}
    for position, part_id in enumerate(ordered_ids):
        record = part_map.get(part_id, {})
        if "silencer" in record.get("perks", []) and isinstance(record.get("type"), str):
            silencer_types[position] = record["type"]
    for weapon_id, info in weapon_data.items():
        for part_id in info["roots"]:
            record = part_map.get(part_id, {})
            if "silencer" not in record.get("perks", []):
                continue
            penalty = abs(record.get("stats", {}).get("concealment", 0))
            default_silencer[weapon_id] = 1 + int(min(2, penalty))
            part_type = record.get("type")
            if isinstance(part_type, str):
                default_silencer_type[weapon_id] = part_type
            break

    projectile_damages = projectile_damage(lua_dir)

    weapon_models: dict[str, dict] = {}
    for weapon in weapons:
        weapon_id = weapon["id"]
        info = weapon_data.get(weapon_id)
        if not info:
            continue
        tweak = as_dict(as_dict(weapon_root.get(weapon_id)))
        base_stats = as_dict(tweak.get("stats"))
        modifiers = as_dict(tweak.get("stats_modifiers"))
        damage_mod = modifiers.get("damage", 1)
        if not isinstance(damage_mod, (int, float)) or not damage_mod:
            damage_mod = 1
        clip = tweak.get("CLIP_AMMO_MAX")
        ammo_max = tweak.get("AMMO_MAX")
        if not isinstance(ammo_max, (int, float)) and isinstance(clip, (int, float)):
            clips = tweak.get("NR_CLIPS_MAX")
            if isinstance(clips, (int, float)):
                ammo_max = clip * clips
        reload_time = reload_seconds(tweak)
        slots = []
        for part_type in slot_types.get(weapon_id, []):
            mods = [
                p
                for p in dict.fromkeys(info["candidates"])
                if part_map.get(p, {}).get("type") == part_type
            ]
            if not mods:
                continue
            slots.append({"type": part_type, "mods": mods})
        legal_bonuses = sorted(weapon_bonuses.get(weapon_id, ()))
        if legal_bonuses:
            slots.append({"type": "bonus", "mods": legal_bonuses})
        model = {
            "factory": info["factory"],
            "baseline": info["roots"],
            "slots": slots,
            "base": {
                "damage": base_stats.get("damage"),
                "spread": base_stats.get("spread"),
                "recoil": base_stats.get("recoil"),
                "concealment": base_stats.get("concealment"),
                "suppression": base_stats.get("suppression"),
                "reload": base_stats.get("reload"),
                "damageMod": round(float(damage_mod), 6),
                "clip": clip if isinstance(clip, (int, float)) else None,
                "ammoMax": ammo_max if isinstance(ammo_max, (int, float)) else None,
                "reloadTime": round(reload_time, 6) if isinstance(reload_time, (int, float)) else None,
                "rof": weapon["stats"].get("rof"),
                # Base indices into `tweak_data.weapon.stats.*`. Every weapon
                # ships 51 (`extra_ammo`) and 21 (`total_ammo_mod`), both of
                # which map to a 0% modifier.
                "extraAmmo": int(base_stats.get("extra_ammo", 51)),
                "totalAmmoMod": int(base_stats.get("total_ammo_mod", 21)),
            },
        }
        if weapon_id in override_map:
            model["overrides"] = override_map[weapon_id]
        projectile_types = as_dict(tweak.get("projectile_types"))
        projectile_map: dict[str, float] = {}
        for part_id in info["candidates"]:
            key = (part_map.get(part_id, {}).get("customStats") or {}).get(
                "launcher_grenade"
            )
            if not isinstance(key, str) or key in projectile_map:
                continue
            projectile_name = projectile_types.get(key) or key
            value = projectile_damages.get(projectile_name)
            if value is not None and isinstance(damage_mod, (int, float)):
                projectile_map[key] = round(float(value) * float(damage_mod), 6)
        if projectile_map:
            model["projectiles"] = projectile_map
        weapon_models[weapon_id] = model

    mods_meta: dict[str, dict] = {}
    for part_id in sorted(set(candidate_ids) | set(bonus_ids)):
        part = parts[part_id]
        raw_dlc = part.get("dlc")
        if not isinstance(raw_dlc, str):
            raw_dlc = part.get("unlock_dlc") if isinstance(part.get("unlock_dlc"), str) else None
        legacy, free = dlc_flags(dlc_index, raw_dlc)
        mods_meta[part_id] = {
            "name": mod_name(part_id),
            "nameId": name_id if isinstance(name_id := parts[part_id].get("name_id"), str) else None,
            "type": part_map.get(part_id, {}).get("type"),
            "dlc": raw_dlc,
            "free": free,
            "legacy": legacy,
        }

    # Drop per-weapon candidates whose part data is missing.
    for model in weapon_models.values():
        model["baseline"] = [p for p in model["baseline"] if p in part_map]
        for slot in model["slots"]:
            slot["mods"] = [p for p in slot["mods"] if p in part_map]

    # ------------------------------------------------------------------
    # Emit the lazy dataset.
    # ------------------------------------------------------------------
    mods_path = ROOT / "src/data/weaponMods.ts"
    lines = [
        "// Generated by scripts/extract_weapon_mods.py — do not edit by hand.",
        "",
        "export interface WeaponModStats {",
        "  damage?: number",
        "  spread?: number",
        "  recoil?: number",
        "  concealment?: number",
        "  suppression?: number",
        "  extra_ammo?: number",
        "  total_ammo_mod?: number",
        "  reload?: number",
        "  fire_rate?: number",
        "}",
        "",
        "export interface WeaponModPart {",
        "  type: string | null",
        "  stats: WeaponModStats",
        "  perks: string[]",
        "  forbids: string[]",
        "  adds: string[]",
        "  customStats?: Record<string, number | string | boolean>",
        "  dependsOn?: string",
        "}",
        "",
        "export interface WeaponModMeta {",
        "  name: { en: string; ru: string }",
        "  nameId: string | null",
        "  type: string | null",
        "  dlc: string | null",
        "  free: boolean",
        "  legacy: boolean",
        "}",
        "",
        "export interface WeaponModSlot {",
        "  type: string",
        "  mods: string[]",
        "}",
        "",
        "export interface WeaponModBase {",
        "  damage: number | null",
        "  spread: number | null",
        "  recoil: number | null",
        "  concealment: number | null",
        "  suppression: number | null",
        "  reload: number | null",
        "  damageMod: number",
        "  clip: number | null",
        "  ammoMax: number | null",
        "  reloadTime: number | null",
        "  rof: number | null",
        "  extraAmmo: number",
        "  totalAmmoMod: number",
        "}",
        "",
        "export interface WeaponModOverride {",
        "  stats?: WeaponModStats",
        "  customStats?: Record<string, number | string | boolean>",
        "  perks?: string[]",
        "  forbids?: string[]",
        "  adds?: string[]",
        "  dependsOn?: string | null",
        "}",
        "",
        "export interface WeaponModConfig {",
        "  factory: string",
        "  baseline: string[]",
        "  slots: WeaponModSlot[]",
        "  base: WeaponModBase",
        "  overrides?: Record<string, WeaponModOverride>",
        "  /** Resolved `projectiles.*.damage * stats_modifiers.damage` per ammo-swap key. */",
        "  projectiles?: Record<string, number>",
        "}",
        "",
        "export const WEAPON_MOD_PARTS: Record<string, WeaponModPart> = ",
        json.dumps(part_map, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_META: Record<string, WeaponModMeta> = ",
        json.dumps(mods_meta, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_MOUNTS: Record<string, Record<string, WeaponModOverride>> = ",
        json.dumps(mount_map, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_CONFIG: Record<string, WeaponModConfig> = ",
        json.dumps(weapon_models, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_SLOT_NAMES: Record<string, { en: string; ru: string }> = ",
        json.dumps({t: slot_name(t) for t in all_types + ["bonus"]}, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_STAT_TABLES = {",
        f"  damage: {json.dumps(tables['damage'], separators=(',', ':'))},",
        f"  spread: {json.dumps(tables['spread'], separators=(',', ':'))},",
        f"  recoil: {json.dumps(tables['recoil'], separators=(',', ':'))},",
        f"  suppression: {json.dumps(tables['suppression'], separators=(',', ':'))},",
        f"  extra_ammo: {json.dumps(tables['extra_ammo'], separators=(',', ':'))},",
        f"  total_ammo_mod: {json.dumps(tables['total_ammo_mod'], separators=(',', ':'))},",
        f"  reload: {json.dumps(tables['reload'], separators=(',', ':'))},",
        "} as const",
        "",
        "export const WEAPON_MOD_BOOST_IDS: string[] = ",
        json.dumps(bonus_ids, ensure_ascii=False, separators=(",", ":")),
        "",
    ]
    mods_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {mods_path.relative_to(ROOT)} ({mods_path.stat().st_size // 1024} KiB)")

    # ------------------------------------------------------------------
    # Emit the small index used by the codec and detection risk.
    # ------------------------------------------------------------------
    index_lines = [
        "// Generated by scripts/extract_weapon_mods.py — do not edit by hand.",
        "// Frozen codec order: new mods are appended; never reorder existing ones.",
        "",
        "export const WEAPON_MOD_IDS: string[] = [",
        *[f'  {json.dumps(part_id)},' for part_id in ordered_ids],
        "]",
        "",
        "export const WEAPON_MOD_CONCEALMENT: Record<number, number> = {",
        *[
            f"  {position}: {delta},"
            for position, delta in sorted(concealment.items())
        ],
        "}",
        "",
        "export const WEAPON_MOD_CONCEALMENT_OVERRIDE: Record<string, Record<string, number>> = ",
        json.dumps(concealment_overrides, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_SILENCER_BONUS: Record<number, number> = {",
        *[
            f"  {position}: {bonus},"
            for position, bonus in sorted(silencer_bonus.items())
        ],
        "}",
        "",
        "export const WEAPON_MOD_SILENCER_IDS: string[] = [",
        *[f'  {json.dumps(part_id)},' for part_id in silencer_ids],
        "]",
        "",
        "export const WEAPON_MOD_SILENCER_TYPES: Record<number, string> = ",
        json.dumps(silencer_types, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_DEFAULT_SILENCER_BONUS: Record<string, number> = ",
        json.dumps(default_silencer, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_DEFAULT_SILENCER_TYPE: Record<string, string> = ",
        json.dumps(default_silencer_type, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_CANDIDATES: Record<string, number[]> = ",
        json.dumps(
            {
                weapon_id: sorted(
                    {
                        ordered_ids.index(p)
                        for slot in model["slots"]
                        if slot["type"] != "bonus"
                        for p in slot["mods"]
                    }
                )
                for weapon_id, model in sorted(weapon_models.items())
            },
            separators=(",", ":"),
        ),
        "",
        "/** Mod type by position in WEAPON_MOD_IDS (for de-duplication). */",
        "export const WEAPON_MOD_TYPES: Record<number, string> = ",
        json.dumps(mod_types, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "/** Positions of synthetic boost mods (only offered with `includeBoost`). */",
        "export const WEAPON_MOD_BOOST_POSITIONS: number[] = ",
        json.dumps(boost_positions, separators=(",", ":")),
        "",
        "/** Legal boost positions per weapon (granted via weapon_skins[].bonus). */",
        "export const WEAPON_MOD_WEAPON_BOOSTS: Record<string, number[]> = ",
        json.dumps(
            {
                wid: sorted(positions[p] for p in plist if p in positions)
                for wid, plist in sorted(weapon_bonuses.items())
                if wid in weapon_models
            },
            separators=(",", ":"),
        ),
        "",
        "/** Resolved static forbids (own + recursive `adds`) by position. */",
        "export const WEAPON_MOD_FORBIDS: Record<number, number[]> = ",
        json.dumps(mod_forbids, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "export const WEAPON_MOD_DEPENDS_ON: Record<number, string> = ",
        json.dumps(mod_depends, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
        "/** `[type, forbids]` for each default-blueprint part per weapon. */",
        "export const WEAPON_BASELINE_SLOTS: Record<string, [string, number[]][]> = ",
        json.dumps(baseline_slots, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
        "",
    ]
    index_path.write_text("\n".join(index_lines), encoding="utf-8")
    print(f"wrote {index_path.relative_to(ROOT)} ({index_path.stat().st_size // 1024} KiB)")

    # Sanity summary for the report.
    legacy = sum(1 for meta in mods_meta.values() if meta["legacy"])
    paid = sum(1 for meta in mods_meta.values() if meta["dlc"] and not meta["free"] and not meta["legacy"])
    free = len(mods_meta) - legacy - paid
    print(
        f"mods: {len(mods_meta)} (legacy={legacy}, paid_dlc={paid}, free_or_base={free}); "
        f"pairs={sum(len(slot['mods']) for model in weapon_models.values() for slot in model['slots'] if slot['type'] != 'bonus')}"
    )
    print(f"slots per weapon: min={min(len(m['slots']) for m in weapon_models.values())}, max={max(len(m['slots']) for m in weapon_models.values())}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
