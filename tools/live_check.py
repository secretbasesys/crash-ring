#!/usr/bin/env python3
"""CRASH RING live check on GitHub Pages."""
import os, hashlib, urllib.request, json, sys
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

LIVE = "https://secretbasesys.github.io/crash-ring/"
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
REPORT = []


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""))


local = open("/workspace/downloads/crash-ring.html", "rb").read()
try:
    req = urllib.request.Request(LIVE, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.status
        body = r.read()
    check("live HTTP 200", code == 200, code)
    check("live bytes match local", hashlib.md5(body).hexdigest() == hashlib.md5(local).hexdigest(),
          f"{len(body)} vs {len(local)}")
except Exception as e:
    check("live HTTP 200", False, str(e))

errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(LIVE, wait_until="domcontentloaded")
    pg.wait_for_timeout(2500)
    check("title rendered", pg.is_visible('[data-act="newrun"]'))
    pg.screenshot(path="/workspace/work/crash-ring/shots/live_title.png")
    st = pg.evaluate("()=>window.CR_QA? CR_QA.state() : null")
    check("app booted", st is not None and st["mode"] == "title", st and st["mode"])
    pg.click('[data-act="newrun"]'); pg.wait_for_timeout(300)
    pg.click('.charCard[data-act="pick:blaze"]'); pg.wait_for_timeout(300)
    pg.click('.arenaCard[data-act="arena:0"]'); pg.wait_for_timeout(2400)
    st = pg.evaluate("()=>CR_QA.state()")
    check("battle running live", st["mode"] == "battle" and st["hp"] > 0, st["mode"])
    # real punch
    bb = pg.query_selector("#btnPunch").bounding_box()
    pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
    pg.mouse.down(); pg.wait_for_timeout(50); pg.mouse.up()
    pg.wait_for_timeout(300)
    check("punch counter live", pg.evaluate("()=>CR_QA.counters().punches") >= 1)
    pg.screenshot(path="/workspace/work/crash-ring/shots/live_battle.png")
    f = pg.evaluate("""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<1200)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})""")
    check("live fps >= 50", f >= 50, f)
    check("no console/page errors", len(errs) == 0, errs[:4])
    b.close()

bad = [r for r in REPORT if not r["ok"]]
print("\n== %d checks, %d failed" % (len(REPORT), len(bad)))
json.dump(REPORT, open("/workspace/work/crash-ring/live_report.json", "w"), ensure_ascii=False, indent=1)
sys.exit(1 if bad else 0)
