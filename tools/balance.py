#!/usr/bin/env python3
"""Balance bot: 3 fighters x 3 arenas (+ endless), gym 0/3."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    for gym in (0, 3):
        for ch in ('blaze', 'volt', 'tank'):
            for ar in (0, 1, 2, 3, 4):
                r = pg.evaluate("([ch,ar,gym])=>CR_QA.bot(ch,ar,320,gym)", [ch, ar, gym])
                rows.append(r)
                print(json.dumps(r, ensure_ascii=False), flush=True)
    r = pg.evaluate("()=>CR_QA.bot('blaze',5,320,3)")
    rows.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
    print("errors:", errs[:4])
    b.close()

json.dump(rows, open("/workspace/work/crash-ring/balance_report.json", "w"), ensure_ascii=False, indent=1)
clear = {}
for r in rows:
    clear.setdefault(r["gym"] if "gym" in r else 0, []).append(1 if r["cleared"] else 0)
print("clear:", {k: f"{sum(v)}/{len(v)}" for k, v in clear.items()})
