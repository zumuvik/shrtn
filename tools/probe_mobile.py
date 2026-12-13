#!/usr/bin/env python3
"""Measure mobile layout facts instead of eyeballing a scaled screenshot."""
from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.request

DRIVER = "http://127.0.0.1:4445"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8085/"


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(DRIVER + path, data=data, method=method,
                                 headers={"Content-Type": "application/json"} if data else {})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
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


try:
    call("POST", f"/session/{SID}/window/rect", {"width": 390, "height": 844})
    call("POST", f"/session/{SID}/url", {"url": BASE})
    time.sleep(1.4)
    print("inner:", js("return {w: innerWidth, h: innerHeight, dpr: devicePixelRatio}"))
    print("overflow:", js("return {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth}"))
    print("slot:", js(
        "const s=document.querySelector('.skill-slot');"
        "const n=s.querySelector('.skill-name');"
        "return {slotW: s.getBoundingClientRect().width, nameW: n.getBoundingClientRect().width,"
        " nameScroll: n.scrollWidth, nameClient: n.clientWidth,"
        " lines: Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)),"
        " clipped: n.scrollWidth > n.clientWidth + 1}"))
    print("clipped names:", js(
        "return Array.from(document.querySelectorAll('.skill-name'))"
        ".filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent).slice(0,8)"))
    print("columns:", js(
        "const g=document.querySelector('.skill-columns');"
        "return {display: getComputedStyle(g).display,"
        " count: document.querySelectorAll('.skill-column').length,"
        " tops: Array.from(document.querySelectorAll('.col-footer'))"
        ".map(f=>Math.round(f.getBoundingClientRect().top))}"))
    print("header rows:", js(
        "const f=document.querySelector('.top-frame').getBoundingClientRect();"
        "const t=document.querySelector('.main-tabs').getBoundingClientRect();"
        "return {frameH: Math.round(f.height), tabsTop: Math.round(t.top), tabsH: Math.round(t.height)}"))
    print("save btn:", js(
        "const b=document.querySelector('.top-save');"
        "return {text: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width)}"))
finally:
    call("DELETE", f"/session/{SID}")
