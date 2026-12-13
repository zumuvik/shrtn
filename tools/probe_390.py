#!/usr/bin/env python3
"""Measure the layout at a true 390px viewport.

Headless Firefox clamps its window to ~500 CSS px wide, so resizing the window
never reaches phone width. An iframe of the exact width does: media queries are
evaluated against the iframe's own viewport.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.parse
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


HOST = """<!doctype html><meta charset=utf-8>
<body style=margin:0;background:#000>
<iframe id=f width=390 height=844 style=border:0></iframe>
<script>document.getElementById('f').src = arguments[0];</script>"""

try:
    call("POST", f"/session/{SID}/window/rect", {"width": 1000, "height": 950})
    call("POST", f"/session/{SID}/url", {"url": "data:text/html," +
         urllib.parse.quote("""<!doctype html><meta charset=utf-8><body style="margin:0;background:#000">
<iframe id=f style="width:390px;height:844px;border:0"></iframe>
<script>document.getElementById('f').src='%s'</script>""" % BASE, safe=""))
    time.sleep(2.5)
    js("return document.getElementById('f').contentDocument.readyState")

    print("viewport:", js(
        "const w=document.getElementById('f').contentWindow;"
        "return {w: w.innerWidth, h: w.innerHeight}"))
    print("overflow:", js(
        "const d=document.getElementById('f').contentDocument;"
        "return {sw: d.documentElement.scrollWidth, cw: d.documentElement.clientWidth}"))
    print("columns:", js(
        "const d=document.getElementById('f').contentDocument;"
        "const g=d.querySelector('.skill-columns');"
        "return g? {display: getComputedStyle(g).display, cols: getComputedStyle(g).gridTemplateColumns} : null"))
    print("clipped names:", js(
        "const d=document.getElementById('f').contentDocument;"
        "return Array.from(d.querySelectorAll('.skill-name'))"
        ".filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent).slice(0,6)"))
    print("clipped tabs:", js(
        "const d=document.getElementById('f').contentDocument;"
        "return Array.from(d.querySelectorAll('.main-tab'))"
        ".filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent.trim())"))
    print("overlapping header:", js(
        "const d=document.getElementById('f').contentDocument;"
        "const els=Array.from(d.querySelectorAll('.top-tools > *, .brand, .main-tab'));"
        "const bad=[];"
        "for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){"
        "const a=els[i].getBoundingClientRect(),b=els[j].getBoundingClientRect();"
        "if(a.width<2||b.width<2)continue;"
        "const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left);"
        "const oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);"
        "if(ox>4&&oy>4)bad.push((els[i].className||'el').slice(0,16)+'~'+(els[j].className||'el').slice(0,16))}"
        "return bad.slice(0,6)"))
    print("save btn:", js(
        "const d=document.getElementById('f').contentDocument;"
        "const b=d.querySelector('.top-save');"
        "return b? {text: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width)} : null"))

    # perks at phone width
    js("const d=document.getElementById('f').contentDocument;"
       "Array.from(d.querySelectorAll('.main-tab')).find(x=>/Перки|Perks/.test(x.textContent)).click()")
    time.sleep(1.0)
    print("perk rows:", js(
        "const d=document.getElementById('f').contentDocument;"
        "const r=d.querySelector('.perk-row');"
        "return {rows: d.querySelectorAll('.perk-row').length,"
        " cols: r? getComputedStyle(r).gridTemplateColumns : null,"
        " cardW: r? Math.round(r.querySelector('.perk-play-card').getBoundingClientRect().width) : null}"))
    png = call("GET", f"/session/{SID}/screenshot")["value"]
    import base64
    import pathlib
    pathlib.Path("/tmp/pd2qa/shots/12-iframe-390.png").write_bytes(base64.b64decode(png))
    print("shot saved")
finally:
    call("DELETE", f"/session/{SID}")
