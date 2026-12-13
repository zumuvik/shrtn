#!/usr/bin/env python3
"""Capture review screenshots of the redesigned screens in headless Firefox."""
from __future__ import annotations

import base64
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request

DRIVER = "http://127.0.0.1:4445"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8085/"
OUT = pathlib.Path("/tmp/pd2qa/shots")
OUT.mkdir(parents=True, exist_ok=True)


def call(method, path, body=None, timeout=120):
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
        raise RuntimeError(f"{method} {path} -> {exc.code}: {exc.read().decode()[:200]}") from exc


sess = call("POST", "/session", {"capabilities": {"alwaysMatch": {
    "browserName": "firefox", "pageLoadStrategy": "normal",
    "moz:firefoxOptions": {"binary": "/run/current-system/sw/bin/firefox",
                           "args": ["-headless", "-no-remote", "-safe-mode"]}}}})
SID = sess.get("sessionId") or sess["value"]["sessionId"]


def js(script, *args):
    return call("POST", f"/session/{SID}/execute/sync", {"script": script, "args": list(args)})["value"]


def shot(name):
    png = base64.b64decode(call("GET", f"/session/{SID}/screenshot")["value"])
    (OUT / f"{name}.png").write_bytes(png)
    print(f"  wrote {name}.png ({len(png) // 1024} KiB)")


def tab(label):
    js("const b=Array.from(document.querySelectorAll('.main-tab')).find(x=>x.textContent.trim()===arguments[0]);"
       "if(b) b.click(); return !!b", label)
    time.sleep(0.9)


try:
    call("POST", f"/session/{SID}/window/rect", {"width": 1280, "height": 720})
    call("POST", f"/session/{SID}/url", {"url": BASE})
    time.sleep(1.4)
    shot("01-skills-ru-1280")
    tab("Перки")
    shot("02-perks-ru-1280")
    js("document.querySelectorAll('.perk-row')[1].querySelectorAll('.perk-play-card')[2].scrollIntoView({block:'center'})")
    time.sleep(0.4)
    shot("03-perks-scrolled-1280")
    tab("Оружие")
    shot("04-weapons-ru-1280")
    tab("Снаряжение")
    shot("05-equipment-ru-1280")
    tab("Поделиться")
    shot("06-share-ru-1280")

    js("Array.from(document.querySelectorAll('.lang-switch button')).find(x=>x.textContent.trim()==='en').click()")
    time.sleep(0.7)
    tab("Perks")
    shot("07-perks-en-1280")

    call("POST", f"/session/{SID}/window/rect", {"width": 1920, "height": 1080})
    call("POST", f"/session/{SID}/url", {"url": BASE})
    time.sleep(1.3)
    tab("Перки")
    shot("08-perks-ru-1920")
    tab("Навыки")
    shot("09-skills-ru-1920")

    call("POST", f"/session/{SID}/window/rect", {"width": 390, "height": 844})
    call("POST", f"/session/{SID}/url", {"url": BASE})
    time.sleep(1.3)
    shot("10-mobile-390")
    tab("Перки")
    shot("11-mobile-perks")
finally:
    call("DELETE", f"/session/{SID}")
    print(OUT)
