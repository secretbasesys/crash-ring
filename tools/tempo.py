#!/usr/bin/env python3
"""Tempo probe: per-wave time, spawn->first contact, quiet gaps."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/crash-ring.html#qa"

JS = r"""
([char, arena, maxSec]) => {
  const G = CR.G;
  G.startRun(char, arena);
  const dt = 1 / 60;
  let t = 0, atkCd = 0, dodgeCd = 0, heavyCd = 0, cards = 0;
  const waves = [];
  let cur = null, seenFirst = null, lastKillT = null, prevKills = 0;
  const viewSeen = new Set();
  let enterSamples = [];
  function noteWave() {
    const w = G.run.waveIdx;
    if (!cur || cur.wave !== w) {
      if (cur) { cur.end = +t.toFixed(2); waves.push(cur); }
      cur = { wave: w, start: +t.toFixed(2), firstView: null, firstSpawn: null, spawnToView: [], kills: 0 };
    }
  }
  while (t < maxSec) {
    if (G.mode === 'cards') { G.chooseCard(G.pendingCards[0].id); cards++; continue; }
    if (G.mode === 'result') break;
    const p = G.player;
    if (!p || p.hp <= 0) break;
    noteWave();
    if (p.ult >= 100) G.castUlt();
    let best = null, bd = 1e9;
    for (const e of G.ents) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < bd) { bd = d; best = e; } }
    let mx = 0, my = 0;
    if (best) {
      const ang = Math.atan2(best.y - p.y, best.x - p.x);
      const ideal = p.reach * 0.75 + best.r;
      if (bd < p.reach + 12) { mx = Math.cos(ang) * 0.6; my = Math.sin(ang) * 0.6; if (atkCd <= 0) { G.startPunch(); atkCd = 0.13; } }
      else if (bd > ideal) { mx = Math.cos(ang); my = Math.sin(ang); }
      else if (bd < ideal * 0.55) { mx = -Math.cos(ang); my = -Math.sin(ang); }
      let danger = false, soonest = 9;
      for (const e of G.ents) {
        if (!e.tel || e.dead) continue;
        const tt = e.tel, k = tt.t / tt.dur, left = tt.dur - tt.t;
        if (k > 0.5) {
          let near = false;
          if ((tt.kind === 'arc' || tt.kind === 'bossArc') && Math.hypot(e.x - p.x, e.y - p.y) < (tt.r || 70) + 30) near = true;
          if (tt.kind === 'circle' && Math.hypot(tt.x - p.x, tt.y - p.y) < (tt.r || 60) + 20) near = true;
          if (tt.kind === 'lane' && Math.hypot(e.x - p.x, e.y - p.y) < 200) near = true;
          if (tt.kind === 'bossSlam' && Math.hypot(e.x - p.x, e.y - p.y) < (tt.r || 180)) near = true;
          if (tt.kind === 'bossLane' && Math.hypot(e.x - p.x, e.y - p.y) < 320) near = true;
          if (tt.kind === 'sight' && Math.hypot(e.x - p.x, e.y - p.y) < 460) near = true;
          if (near) { danger = true; soonest = Math.min(soonest, left); }
        }
      }
      if (danger && dodgeCd <= 0 && soonest <= 0.225) { G.dodge(); dodgeCd = 0.55; }
      if (bd < p.reach * 1.4 && heavyCd <= 0) { G.startHeavy(0.8); heavyCd = 4.5; }
    }
    G.input = { x: mx, y: my, len: Math.hypot(mx, my) ? 1 : 0 };
    G.update(dt);
    // contact + spawn timing
    for (const e of G.ents) {
      if (e.dead) continue;
      if (!e._seenT) e._seenT = t;
      if (!e._inW) { e._inW = true; if (cur) { cur.spawnToView.push(+(t - e._seenT).toFixed(2)); if (cur.firstView == null) cur.firstView = +(t - cur.start).toFixed(2); } }
      if (!G.inView(e.x, e.y, 0)) e._inW = false;
    }
    t += dt; atkCd -= dt; dodgeCd -= dt; heavyCd -= dt;
  }
  if (cur) { cur.end = +t.toFixed(2); waves.push(cur); }
  return { char, arena, t: +t.toFixed(1), cleared: !!(G.run && G.run.cleared), cards, waves };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.goto(URL); pg.wait_for_timeout(900)
    for ch in ("blaze",):
        for ar in (0, 2):
            r = pg.evaluate(JS, [ch, ar, 400])
            print(json.dumps(r, ensure_ascii=False))
    b.close()
