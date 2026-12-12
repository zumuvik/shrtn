#!/usr/bin/env python3
"""Independent Python mirror of the PD2 weapon stat pipeline.

Recomputes final stats straight from the raw Lua tweakdata (via the
extractor's evaluator) for named weapons with fixed mod lists, to cross-check
the TypeScript engine in src/lib/weaponStats.ts. Deliberately written
separately from the TS code so agreement is meaningful.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from extract_weapon_mods import eval_file, as_dict, as_list  # noqa: E402

LUA = os.path.expanduser("~/pd2-lua/pd2-lua/lib/tweak_data")
weapon_root = eval_file(LUA + "/weapontweakdata.lua")
factory = eval_file(LUA + "/weaponfactorytweakdata.lua", replay=[
    ("create_ammunition", ()), ("_init_cc_material_config", ()), ("_init_bipods", ()),
    ("_init_steelsight_units", ()), ("_update_old_second_sights", ()),
    ("_clone_part_type_for_weapon", ("barrel_ext", "wpn_fps_ass_tkb", 2)),
    ("_init_content_unfinished", ()), ("_set_inaccessibles", ()),
])

stats_tables = as_dict(weapon_root.get("stats"))
PARTS = {k: v for k, v in as_dict(factory.get("parts")).items() if isinstance(v, dict)}


def table(name):
    return [float(v) for v in as_list(stats_tables.get(name))]


def base_stat(index, tab, percent=False, revert=False):
    if index is None or not tab:
        return None
    i = max(1, min(int(round(index)), len(tab)))
    value = tab[i - 1]
    if percent:
        low = min(tab[0], tab[-1]) * 10
        high = max(tab[0], tab[-1]) * 10
        if high == low:
            return 0
        return max(0, min(100, ((high - value * 10) / (high - low)) * 100))
    return value * 10


CASES = {
    "ak74": ["wpn_fps_upg_ak_ns_zenitco", "wpn_fps_upg_ak_g_rk3"],
    "new_m4": ["wpn_fps_upg_ass_ns_battle"],
    "judge": [],
    "sub2000": [],
    "rota": [],
}

for wid, mods in CASES.items():
    tweak = as_dict(weapon_root.get(wid))
    if not tweak:
        print(wid, "NO TWEAK")
        continue
    st = as_dict(tweak.get("stats")) or {}
    fac_id = tweak.get("factory_id") or (as_dict(tweak.get("use_data")) or {}).get("factory_id")
    fac = as_dict(factory.get(str(fac_id)))
    parts = PARTS
    blueprint = [str(p) for p in as_list(fac.get("default_blueprint"))]

    def ptype(pid):
        return as_dict(parts.get(pid)).get("type")

    for mod in mods:
        mt = ptype(mod)
        hit = next((i for i, b in enumerate(blueprint) if ptype(b) == mt), None)
        if hit is None:
            blueprint.append(mod)
        else:
            blueprint[hit] = mod
        for add in as_list(as_dict(parts.get(mod)).get("adds")):
            blueprint.append(str(add))

    sums = {}
    for pid in blueprint:
        ps = as_dict(as_dict(parts.get(pid)).get("stats")) or {}
        for k, v in ps.items():
            if isinstance(v, (int, float)):
                sums[k] = sums.get(k, 0) + v

    dmg_tab, spread_tab, recoil_tab = table("damage"), table("spread"), table("recoil")
    conc_tab = table("concealment")
    extra_tab, total_tab = table("extra_ammo"), table("total_ammo_mod")
    mods_ = as_dict(tweak.get("stats_modifiers")) or {}
    dm = mods_.get("damage", 1) or 1
    damage = base_stat((st.get("damage") or 0) + sums.get("damage", 0), dmg_tab) * dm
    accuracy = base_stat((st.get("spread") or 0) + sums.get("spread", 0), spread_tab, percent=True)
    stability = base_stat((st.get("recoil") or 0) + sums.get("recoil", 0), recoil_tab, percent=True)
    # In-game the concealment bar shows the raw index sum (0..30+), not the
    # 0.3.. step table used for other stats — verified against the UI for
    # ak74=16, amcar=21.
    conceal = (st.get("concealment") or 0) + sums.get("concealment", 0)
    clip = tweak.get("CLIP_AMMO_MAX") or 0
    ammo_max = tweak.get("AMMO_MAX") or 0
    if isinstance(clip, (int, float)):
        clip = int(clip + (base_stat((51) + sums.get("extraAmmo", sums.get("extra_ammo", 0)), extra_tab) or 0))
        mag = clip
        extra_total = base_stat((21) + sums.get("totalAmmoMod", sums.get("total_ammo_mod", 0)), total_tab) or 0
        ammo = clip + int(ammo_max if ammo_max else 0) * (1 + extra_total) if isinstance(ammo_max, (int, float)) else clip
    else:
        mag, ammo = None, None
    print(wid, "mods:", len(mods), "dmg:", round(damage or 0), "acc:", round(accuracy or 0, 1),
          "stab:", round(stability or 0, 1), "conc:", round(conceal or 0, 1), "mag:", mag)
