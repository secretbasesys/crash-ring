#!/usr/bin/env python3
"""Where the bot's time goes: per-wave spans for one arena, a few seeds."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CH = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/crash-ring.html#qa"

JS = r"""
([char, arena, maxSec]) => {
  const G = CR.G;
  G.startRun(char, arena);
  const dt = 1 / 60;
  let t = 0, atkCd = 0, dodgeCd = 0, heavyCd = 0;
  const waves = [];
  let cur = null, prevKills = 0, idle = 0, idleMax = 0, lastKill = 0;
  while (t < maxSec) {
    if (G.mode === 'cards') { G.chooseCard(G.pendingCards[0].id); continue; }
    if (G.mode === 'result') break;
    const p = G.player;
    if (!p || p.hp <= 0) break;
    const w = G.run.waveIdx;
    if (!cur || cur.w !== w) { if (cur) { cur.end = +t.toFixed(2); waves.push(cur); } cur = { w, start: +t.toFixed(2), idle: 0, idleMax: 0, hp0: Math.round(p.hp) }; }
    // idle = no enemy within punching distance and no telegraph: the bot is walking
    let near = 1e9;
    for (const e of G.ents) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < near) near = d; }
    if (near > p.reach + 20) { cur.idle += dt; cur.idleMax = Math.max(cur.idleMax, cur.idle); } else cur.idle = 0;
    if (G.run.kills !== prevKills) { prevKills = G.run.kills; lastKill = t; }
    if (p.ult >= 100) G.castUlt();
    let best = null, bd = 1e9;
    for (const e of G.ents) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < bd) { bd = d; best = e; } }
    let mx = 0, my = 0;
    if (best) {
      const ang = Math.atan2(best.y - p.y, best.x - p.x);
      const ideal = p.reach * 0.75 + best.r;
      if (bd < p.reach + 12) { mx = Math.cos(ang) * 0.6; my = Math.sin(ang) * 0.6; if (atkCd <= 0) { G.startPunch(); atkCd = 0.13; } }
      else if (bd > ideal) { mx = Math.cos(ang); my = Math.sin(ang); }
      let danger = false, soonest = 9;
      for (const e of G.ents) {
        if (!e.tel || e.dead) continue;
        const tt = e.tel, k = tt.t / tt.dur, left = tt.dur - tt.t;
        if (k > 0.5) {
          let nearE = false;
          if ((tt.kind === 'arc' || tt.kind === 'bossArc') && Math.hypot(e.x - p.x, e.y - p.y) < (tt.r || 70) + 30) nearE = true;
          if (tt.kind === 'circle' && Math.hypot(tt.x - p.x, tt.y - p.y) < (tt.r || 60) + 20) nearE = true;
          if (tt.kind === 'lane' && Math.hypot(e.x - p.x, e.y - p.y) < 200) nearE = true;
          if (tt.kind === 'bossSlam' && Math.hypot(e.x - p.x, e.y - p.y) < (tt.r || 180)) nearE = true;
          if (tt.kind === 'bossLane' && Math.hypot(e.x - p.x, e.y - p.y) < 320) nearE = true;
          if (tt.kind === 'sight' && Math.hypot(e.x - p.x, e.y - p.y) < 460) nearE = true;
          if (nearE) { danger = true; soonest = Math.min(soonest, left); }
        }
      }
      if (danger && dodgeCd <= 0 && soonest <= 0.225) { G.dodge(); dodgeCd = 0.55; }
      if (bd < p.reach * 1.4 && heavyCd <= 0) { G.startHeavy(0.8); heavyCd = 4.5; }
    }
    G.input = { x: mx, y: my, len: Math.hypot(mx, my) ? 1 : 0 };
    G.update(dt);
    t += dt; atkCd -= dt; dodgeCd -= dt; heavyCd -= dt;
  }
  if (cur) { cur.end = +t.toFixed(2); waves.push(cur); }
  return { char, arena, t: +t.toFixed(1), cleared: !!(G.run && G.run.cleared), waves,
           alive: G.ents.filter(e => !e.dead).map(e => ({ t: e.type, hp: Math.round(e.hp), x: Math.round(e.x), y: Math.round(e.y), st: e.st })) };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.goto(URL); pg.wait_for_timeout(900)
    arena = int(sys.argv[1]) if len(sys.argv) > 1 else 4
    for i in range(8):
        r = pg.evaluate(JS, ["blaze", arena, 260])
        for w in r["waves"]:
            print("wave", w["w"], "span %.1f" % (w["end"] - w["start"]), "idleMax %.1f" % w["idleMax"])
        print("TOTAL", r["t"], r["cleared"], "alive", len(r["alive"]), r["alive"][:4])
        print("---", flush=True)
    b.close()
