#!/usr/bin/env python3
"""Capture every UI screen for review."""
import os
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"
SH = "/workspace/work/crash-ring/shots"
W, H = (int(os.environ.get("SW", 390)), int(os.environ.get("SH2", 844)))
tag = f"{W}x{H}"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": W, "height": H})
    pg.goto(URL); pg.wait_for_timeout(900)
    pg.evaluate("()=>{ CR.G.meta.coins=4200; CR.G.saveMeta(); CR.G.meta.unlocked={blaze:true,volt:true,tank:false}; CR.G.meta.arenaClear={alley:true,roof:true,ring:false}; CR.UI.renderTitle(); }")
    pg.screenshot(path=f"{SH}/ui_{tag}_title.png")
    pg.click('[data-act="newrun"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SH}/ui_{tag}_select.png")
    pg.click('.charCard[data-act="pick:volt"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SH}/ui_{tag}_map.png")
    pg.evaluate("()=>{ CR.UI.show('title'); }"); pg.wait_for_timeout(200)
    pg.click('[data-act="gym"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SH}/ui_{tag}_gym.png")
    pg.click('#scrGym .xbtn'); pg.wait_for_timeout(200)
    pg.click('[data-act="codex"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SH}/ui_{tag}_codex.png")
    pg.click('#scrCodex .xbtn'); pg.wait_for_timeout(200)
    pg.evaluate("()=>{ CR.UI.show('title'); }")
    pg.click('[data-act="daily"]'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{SH}/ui_{tag}_daily.png")
    pg.evaluate("()=>{ CR.G.meta.best.daily={}; }")
    pg.evaluate("()=>{ CR.UI.show('result'); CR.UI.showResult(false); }")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SH}/ui_{tag}_result_lose.png")
    print("ok")
    b.close()
