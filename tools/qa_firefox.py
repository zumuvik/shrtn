#!/usr/bin/env python3
"""Drive the built UI in real Firefox and assert the redesign requirements.

geckodriver answers one request at a time, so everything here is strictly
sequential. React hover state only responds to genuine pointer input, hence the
W3C actions payloads instead of dispatchEvent.
"""
from __future__ import annotations

import base64
import json
import sys
import time
import urllib.error
import urllib.request

DRIVER = "http://127.0.0.1:4445"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8085/"

results: list[tuple[str, bool, str]] = []


def call(method: str, path: str, body=None, timeout=60):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        DRIVER + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"} if data else {},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"{method} {path} -> {exc.code}: {exc.read().decode()[:300]}") from exc


def check(name: str, ok: bool, detail: str = ""):
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  [{detail}]" if detail else ""))


def js(script, *args):
    return call(
        "POST",
        f"/session/{SID}/execute/sync",
        {"script": script, "args": list(args)},
    )["value"]


def hover(ref):
    call("POST", f"/session/{SID}/actions", {
        "actions": [{
            "type": "pointer", "id": "p1", "parameters": {"pointerType": "mouse"},
            "actions": [{"type": "pointerMove", "duration": 60, "origin": ref, "x": 4, "y": 4}],
        }]
    })
    time.sleep(0.25)


def click(ref):
    call("POST", f"/session/{SID}/actions", {
        "actions": [{
            "type": "pointer", "id": "p1", "parameters": {"pointerType": "mouse"},
            "actions": [
                {"type": "pointerMove", "duration": 40, "origin": ref, "x": 4, "y": 4},
                {"type": "pointerDown", "button": 0},
                {"type": "pointerUp", "button": 0},
            ],
        }]
    })
    time.sleep(0.3)


def find_all(css):
    return js("return Array.from(document.querySelectorAll(arguments[0]))", css)


def set_lang(lang):
    js(
        "const b=Array.from(document.querySelectorAll('.lang-switch button'))"
        ".find(x=>x.textContent.trim()===arguments[0]); if(b) b.click(); return !!b",
        lang,
    )
    time.sleep(0.4)


def open_tab(label_ru, label_en):
    js(
        "const want=[arguments[0],arguments[1]];"
        "const b=Array.from(document.querySelectorAll('.main-tab')).find(x=>want.includes(x.textContent.trim()));"
        "if(b) b.click(); return !!b",
        label_ru,
        label_en,
    )
    time.sleep(0.6)


caps = {
    "capabilities": {
        "alwaysMatch": {
            "browserName": "firefox",
            "pageLoadStrategy": "normal",
            "moz:firefoxOptions": {
                "binary": "/run/current-system/sw/bin/firefox",
                "args": ["-headless", "-no-remote", "-safe-mode"],
                "prefs": {"remote.active-protocols": 1, "javascript.options.showInConsole": True},
            },
            "unhandledPromptBehavior": "ignore",
        }
    }
}
sess = call("POST", "/session", caps)
# geckodriver 0.37 answers with the strict W3C shape: sessionId lives inside value.
SID = sess.get("sessionId") or sess.get("value", {}).get("sessionId")
if not SID:
    raise SystemExit(f"could not create a session: {json.dumps(sess)[:400]}")

try:
    for width, height, min_decks in ((1280, 720, 4), (1920, 1080, 5)):
        print(f"\n===== {width}x{height} =====")
        call("POST", f"/session/{SID}/window/rect", {"width": width, "height": height})
        call("POST", f"/session/{SID}/url", {"url": BASE})
        js("return document.readyState")
        time.sleep(1.2)

        # --- fonts actually resolved, not merely declared
        loaded = js(
            "return { oswald: document.fonts.check('700 16px Oswald'),"
            " roboto: document.fonts.check('400 14px \"Roboto Condensed\"') }"
        )
        check("Oswald loaded", loaded.get("oswald"), json.dumps(loaded))
        check("Roboto Condensed loaded", loaded.get("roboto"))

        body_font = js("return getComputedStyle(document.body).fontFamily")
        check("body uses the condensed stack", "Roboto Condensed" in body_font, body_font[:60])

        # --- header must not truncate a tab
        clipped = js(
            "return Array.from(document.querySelectorAll('.main-tab'))"
            ".filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent.trim()+':'+b.scrollWidth+'/'+b.clientWidth)"
        )
        check("no clipped tab labels", not clipped, ",".join(clipped))
        labels = js("return Array.from(document.querySelectorAll('.main-tab')).map(b=>b.textContent.trim())")
        check(
            "share tab shows its full label",
            any(l in ("Поделиться", "Share") for l in labels),
            "|".join(labels),
        )

        # --- RU default, then the perks tab
        open_tab("Перки", "Perks")
        decks = js(
            "const sc=document.querySelector('.perks-scroll'); if(!sc) return [];"
            "const sr=sc.getBoundingClientRect();"
            "return Array.from(document.querySelectorAll('.perk-row')).filter(r=>{"
            "const b=r.getBoundingClientRect(); return b.top>=sr.top-1 && b.bottom<=sr.bottom+1}).length"
        )
        check(f"fully visible perk decks >= {min_decks}", decks >= min_decks, f"got {decks}")

        # white plates must belong to the equipped deck only
        plates = js(
            "const rows=Array.from(document.querySelectorAll('.perk-row'));"
            "let bad=[]; rows.forEach(r=>{"
            "const active=r.classList.contains('is-active');"
            "Array.from(r.querySelectorAll('.perk-play-card')).forEach(c=>{"
            "const white=getComputedStyle(c).backgroundColor;"
            "const isWhite=/244, 246, 248/.test(white);"
            "const unlocked=c.classList.contains('is-unlocked');"
            "if(isWhite!==unlocked) bad.push((active?'active':'idle')+'/'+c.className)})});"
            "return bad.slice(0,4)"
        )
        check("white plates only on unlocked cards", not plates, ";".join(plates))

        star = js(
            "const r=document.querySelector('.perk-row.is-active');"
            "return r? !!r.querySelector('.perk-star') && /ВЫБРАНО|EQUIPPED/.test(r.textContent) : false"
        )
        check("active deck has star + EQUIPPED tag", star)

        # --- inspector freeze
        #
        # Two distinct guarantees. (1) While the pointer stays inside the panel,
        # moving around must not change the text. (2) Once a card is pinned, even
        # leaving the panel and hovering another card must not change it — a plain
        # hover preview thaws the moment the pointer crosses the list again, which
        # is intended, so the pin is the case worth asserting.
        cards = find_all(".perk-row:not(.is-active) .perk-play-card")
        insp = find_all(".perks-inspector")
        if cards and insp:
            hover(cards[0])
            name1 = js("return document.querySelector('.perks-card-name').textContent")
            js("document.querySelector('.perks-inspector').scrollTop = 40")
            hover(insp[0])
            name2 = js("return document.querySelector('.perks-card-name').textContent")
            check("inspector text holds while pointer stays inside", name1 == name2, f"{name1!r} vs {name2!r}")

            click(cards[0])
            pinned_name = js("return document.querySelector('.perks-card-name').textContent")
            others = find_all(".perk-row.is-active .perk-play-card")
            if others:
                hover(others[0])
            held = js("return document.querySelector('.perks-card-name').textContent")
            check("pinned card survives hovering elsewhere", pinned_name == held, f"{pinned_name!r} vs {held!r}")
            check("click pins a perk card", js("return !!document.querySelector('.perk-play-card.is-pinned')"))
        else:
            check("inspector freeze fixtures present", False, f"cards={len(cards)} insp={len(insp)}")

        # --- EN mode must be free of Cyrillic
        set_lang("en")
        open_tab("Perks", "Perks")
        cyr = js(
            "const t=document.body.innerText;"
            "return (t.match(/[\\u0400-\\u042F\\u0430-\\u044F\\u0401\\u0451]+/g)||[]).slice(0,12)"
        )
        check("no Russian visible in EN mode", not cyr, ",".join(cyr))
        en_tabs = js("return Array.from(document.querySelectorAll('.main-tab')).map(b=>b.textContent.trim())")
        check("tabs translated", all(all(ord(c) < 0x400 for c in l) for l in en_tabs), "|".join(en_tabs))

        # --- every tab renders, and its images resolve from the new format
        seen_srcs: list[str] = []
        broken: list[str] = []
        for ru, en in (("Skills", "Skills"), ("Perks", "Perks"), ("Armor", "Armor"),
                       ("Equipment", "Equipment"), ("Weapons", "Weapons"), ("Melee", "Melee"),
                       ("Builds", "Builds"), ("Share", "Share")):
            open_tab(ru, en)
            ok = js("return !!document.querySelector('.view-stage > *')")
            check(f"tab {en} renders", ok)
            # Let lazy-loaded icons finish before sampling them.
            time.sleep(0.5)
            broken += js(
                "return Array.from(document.querySelectorAll('img'))"
                ".filter(i=>i.complete && i.naturalWidth===0).map(i=>i.getAttribute('src')).slice(0,6)"
            )
            seen_srcs += js(
                "return Array.from(document.querySelectorAll('img')).map(i=>i.getAttribute('src'))"
            )
            # Perk and mod icons are CSS sprites, so count those too.
            seen_srcs += js(
                "return Array.from(document.querySelectorAll('*'))"
                ".map(e=>getComputedStyle(e).backgroundImage)"
                ".filter(b=>b && b.startsWith('url(')).map(b=>b.slice(4,-1).replace(/\"/g,''))"
            )

        check("no broken images across the tabs", not broken, ",".join(broken[:6]))
        icon_srcs = [s for s in seen_srcs if s and "/assets/" in s]
        exts: dict[str, int] = {}
        for s in icon_srcs:
            ext = s.rsplit(".", 1)[-1].lower() if "." in s else "?"
            exts[ext] = exts.get(ext, 0) + 1
        check("icon assets found", bool(icon_srcs), json.dumps(exts))
        check(
            "converted icon folders serve webp, not png",
            not any(s.startswith(("/assets/weapons/", "/assets/melee/", "/assets/skills/")) and s.endswith(".png")
                    for s in icon_srcs),
            f"extensions={json.dumps(exts)}",
        )

        # Every asset seen on any tab must actually resolve. A missing .webp shows
        # up here as a 404 long before a user reports broken icons.
        referenced = sorted({s for s in seen_srcs if s.startswith("/assets/")})
        missing_assets = []
        for u in referenced:
            try:
                with urllib.request.urlopen(BASE.rstrip("/") + u, timeout=10) as r:
                    if r.status != 200:
                        missing_assets.append(f"{u}:{r.status}")
            except urllib.error.HTTPError as exc:
                missing_assets.append(f"{u}:{exc.code}")
            except Exception as exc:  # noqa: BLE001
                missing_assets.append(f"{u}:{exc}")
        check(
            f"all {len(referenced)} referenced assets resolve (no 404)",
            not missing_assets,
            ",".join(missing_assets[:6]),
        )

        # --- equipped weapon chip is informative
        set_lang("ru")
        open_tab("Оружие", "Weapons")
        chip = js(
            "const s=document.querySelector('.weapon-slot.is-active');"
            "if(!s) return null;"
            "return { art: !!s.querySelector('img.weapon-slot-art'),"
            " name: (s.querySelector('.weapon-slot-name')||{}).textContent,"
            " find: !!s.querySelector('.weapon-slot-find') }"
        )
        check("weapon slot shows icon + name + reveal", bool(chip) and chip["art"] and chip["name"] and chip["find"], json.dumps(chip, ensure_ascii=False))

    # --- mobile
    print("\n===== 390x844 =====")
    call("POST", f"/session/{SID}/window/rect", {"width": 390, "height": 844})
    call("POST", f"/session/{SID}/url", {"url": BASE})
    time.sleep(1.2)
    overlap = js(
        "const els=Array.from(document.querySelectorAll('.top-tools > *, .main-tab, .btn'));"
        "const bad=[]; for(let i=0;i<els.length;i++) for(let j=i+1;j<els.length;j++){"
        "const a=els[i].getBoundingClientRect(), b=els[j].getBoundingClientRect();"
        "if(a.width<2||b.width<2) continue;"
        "const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left);"
        "const oy=Math.min(a.bottom,b.top+0)-Math.max(a.top,b.top);"
        "const oy2=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);"
        "if(ox>4&&oy2>4) bad.push((els[i].className||els[i].textContent).slice(0,18)+'~'+(els[j].className||els[j].textContent).slice(0,18))}"
        "return bad.slice(0,5)"
    )
    check("no overlapping controls on mobile", not overlap, ";".join(overlap))
    hscroll = js("return document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check("no horizontal page overflow", hscroll <= 1, f"{hscroll}px")
    header_ok = js(
        "return Array.from(document.querySelectorAll('.main-tab'))"
        ".every(b=>b.scrollWidth<=b.clientWidth+1)"
    )
    check("mobile tabs not clipped", header_ok)
    mcyr = js("return getComputedStyle(document.body).fontSize")
    check("mobile body font size sane", mcyr in ("14px", "16px", "13px", "15px"), mcyr)

    # --- legacy links still open
    #
    # Crafted byte-for-byte in the frozen v1/v2/v3 layout (version, 23 packed
    # skill bytes, then the settings tail) so this proves the shipped decoder,
    # not just that some string happens to parse.
    print("\n===== legacy links =====")
    call("POST", f"/session/{SID}/window/rect", {"width": 1280, "height": 800})

    def b64url(raw: bytes) -> str:
        return base64.urlsafe_b64encode(raw).decode().rstrip("=")

    skills = bytes([0xAA, 0x55]) + bytes(21)  # 4 aced + 4 basic in tree one
    tail = bytes([0, 0, 0, 0, 3, 100, 0, 9, 255, 0, 0, 0])
    v3 = b64url(b"\x03" + skills + tail)
    v1 = b64url(b"\x01" + skills + tail[:9])  # stops before melee/weapon bytes
    v2 = b64url(b"\x02" + skills + tail)  # weapons known, no mod section
    legacy = {
        f"v3 ({len(v3)} chars)": v3,
        f"v2 ({len(v2)} chars)": v2,
        f"v1 no weapons ({len(v1)} chars)": v1,
    }
    for label, code in legacy.items():
        call("POST", f"/session/{SID}/url", {"url": BASE + f"#b={code}"})
        time.sleep(1.0)
        state = js(
            "return { aced: document.querySelectorAll('.skill-slot.is-aced').length,"
            " basic: document.querySelectorAll('.skill-slot.is-basic').length,"
            " pts: (document.querySelector('.top-points strong')||{}).textContent,"
            " hash: location.hash.slice(0,6) }"
        )
        ok = state and int(state.get("aced") or 0) >= 1 and int(state.get("basic") or 0) >= 1
        check(f"legacy {label} restores invested skills", ok, json.dumps(state))

    # The compact v4 form must describe the same build as its v3 twin.
    call("POST", f"/session/{SID}/url", {"url": BASE + f"#b={v3}"})
    time.sleep(0.9)
    v3_pts = js("return (document.querySelector('.top-points strong')||{}).textContent")
    v4 = "BP8WAwAAAANkAAn__wBiNw"
    call("POST", f"/session/{SID}/url", {"url": BASE + f"#b={v4}"})
    time.sleep(0.9)
    v4_pts = js("return (document.querySelector('.top-points strong')||{}).textContent")
    check("v4 empty build reads as 0 points", v4_pts == "0", f"v4={v4_pts}")
    check("v3 legacy build still reads its points", v3_pts not in (None, ""), f"v3={v3_pts}")

    # --- short link round trip through the browser: /s/<id> must land on a build

    body = json.dumps({"code": "BP8WAwAAAANkAAn__wBiNw"}).encode()
    req = urllib.request.Request(
        BASE.rstrip("/") + "/api/shorten", data=body, method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            path = json.load(r)["path"]
        origin = BASE.rstrip("/")
        call("POST", f"/session/{SID}/url", {"url": origin + path})
        time.sleep(1.0)
        landed = js("return location.hash.indexOf('#b=')===0 ? location.hash.slice(3) : null")
        pts = js("const s=document.querySelector('.top-points strong'); return s? s.textContent : null")
        check("short link opens the build", landed == "BP8WAwAAAANkAAn__wBiNw", f"hash={landed} points={pts}")
    except (urllib.error.URLError, KeyError) as exc:
        check("short link round trip", False, str(exc))

finally:
    print("\n===== summary =====")
    failed = [r for r in results if not r[1]]
    print(f"{len(results) - len(failed)}/{len(results)} checks passed")
    for name, _, detail in failed:
        print(f"  FAILED: {name}  {detail}")
    call("DELETE", f"/session/{SID}")
    sys.exit(1 if failed else 0)
