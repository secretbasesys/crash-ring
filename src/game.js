/* CRASH RING — core game logic */
(function () {
  const D = CR.D;
  const G = {};
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  G.clamp = clamp; G.lerp = lerp; G.rnd = rnd; G.pick = pick; G.TAU = TAU;

  G.mode = 'title';
  G.view = { w: 390, h: 844, scale: 0.5, top: 56, bot: 726, cy: 391, wu: 470, hu: 820 };
  G.W = 1200; G.H = 1900;
  G.cam = { x: 600, y: 950, shake: 0, zoom: 1 };
  G.player = null;
  G.ents = [];
  G.projs = [];
  G.fx = [];
  G.pops = [];
  G.run = null;
  G.time = 0;
  G.timeScale = 1;
  G.hitstop = 0;
  G.slowmo = 0;
  G.paused = false;
  G.banner = null;
  G.hudDirty = true;
  G.qa = { offscreenTele: 0, offscreenAttacks: 0, punchShake: 0, attacks: 0, hits: 0, punches: 0, heavies: 0, dodges: 0, kills: 0 };
  G.debug = {};
  G.lastBoss = null;
  G.JUST_WINDOW = 0.22;
  G.ctrlTopPx = 0;     // px from the top where the visible band ends (thumb buttons)
  G.hudBotPx = 56;     // px where the top HUD (and boss bar) ends
  G.ZOOM = 1.34;       // v1.3 — portrait fights are drawn 34% bigger than the v1.2 camera
  G.LOOK = 0.585;      // the fighter sits a little below the middle of the visible band
  G.uiRects = [];      // screen rects of the HUD / boss bar / thumb buttons: never a place to attack from

  /* ---------------- meta save ---------------- */
  /* the storage keys never change: v1.2 only adds fields, old progress loads as-is */
  const META_KEY = 'crash_ring_meta_v1';
  const RUN_KEY = 'crash_ring_run_v1';
  G.ENDLESS = D.ARENAS.length;

  G.blankTrain = () => ({ hp: 0, dmg: 0, spd: 0 });
  G.blankTrainAll = () => {
    const o = {};
    D.CHARS.forEach((c) => { o[c.id] = G.blankTrain(); });
    return o;
  };

  G.defaultMeta = function () {
    return {
      v: 2, coins: 0, gym: {}, tp: 0, tpEarned: 0, tpSpent: 0, train: G.blankTrainAll(),
      unlocked: { blaze: true, volt: false, tank: false },
      arenaClear: { alley: false, roof: false, club: false, dock: false, ring: false }, endlessOpen: false,
      best: { endless: 0, daily: {} }, dailyDate: '', dailyBest: 0,
      codex: [], ach: [],
      total: { kills: 0, just: 0, runs: 0, dmg: 0, ults: 0, evos: 0, clears: 0, noHit: 0, bestCombo: 0, maxWave: 0, bossKills: {}, dailyDays: [] },
      settings: { sound: true, shake: true }
    };
  };
  G.meta = G.defaultMeta();

  G.loadMeta = function () {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) {
        const m = JSON.parse(raw);
        const d = G.defaultMeta();
        G.meta = Object.assign(d, m);
        G.meta.v = 2;
        G.meta.settings = Object.assign(d.settings, m.settings || {});
        G.meta.total = Object.assign(d.total, m.total || {});
        G.meta.total.bossKills = Object.assign({}, m.total && m.total.bossKills || {});
        G.meta.total.dailyDays = Array.isArray(m.total && m.total.dailyDays) ? m.total.dailyDays.slice() : [];
        G.meta.unlocked = Object.assign(d.unlocked, m.unlocked || {});
        G.meta.arenaClear = Object.assign(d.arenaClear, m.arenaClear || {});
        G.meta.best = Object.assign(d.best, m.best || {});
        G.meta.best.daily = G.meta.best.daily || {};
        const tr = G.blankTrainAll();
        Object.keys(tr).forEach((id) => {
          tr[id] = Object.assign(tr[id], (m.train && m.train[id]) || {});
          ['hp', 'dmg', 'spd'].forEach((k) => { tr[id][k] = Math.max(0, Math.min(5, tr[id][k] | 0)); });
        });
        G.meta.train = tr;
        G.meta.tp = Math.max(0, m.tp | 0);
        G.meta.tpEarned = Math.max(0, m.tpEarned | 0);
        G.meta.tpSpent = Math.max(0, m.tpSpent | 0);
        // v1.1's final arena was the colosseum: move its old clear3 badge to clear5
        if (m.arenaClear && m.arenaClear.ring && !G.meta.ach.includes('clear5')) {
          G.meta.ach = G.meta.ach.filter((a) => a !== 'clear3');
          G.meta.ach.push('clear5');
        }
      }
    } catch (e) { G.meta = G.defaultMeta(); }
  };
  G.saveMeta = function () {
    try { localStorage.setItem(META_KEY, JSON.stringify(G.meta)); } catch (e) { }
  };

  G.saveRun = function () {
    if (!G.run || G.mode === 'title' || G.mode === 'result') return;
    const p = G.player;
    if (!p || p.hp <= 0) return;
    try {
      localStorage.setItem(RUN_KEY, JSON.stringify({
        t: Date.now(), char: G.run.charId, arena: G.run.arenaIdx, arenaId: G.run.endless ? '' : G.arena().id, wave: G.run.waveIdx,
        hp: Math.round(p.hp), maxHp: Math.round(p.maxHp), coins: G.run.coins,
        skills: G.run.skills, time: G.time, kills: G.run.kills, endless: !!G.run.endless,
        daily: G.run.daily || null, waveKills: G.run.waveKills
      }));
    } catch (e) { }
  };
  G.loadRun = function () {
    try {
      const raw = localStorage.getItem(RUN_KEY);
      if (!raw) return null;
      const r = JSON.parse(raw);
      if (!r || !D.CHARS.find((c) => c.id === r.char)) return null;
      if (!r.arenaId && !r.endless) {
        // v1.1 had [alley, roof, ring]; the colosseum is now index 4
        const map = [0, 1, 4];
        r.arena = map[r.arena] != null ? map[r.arena] : r.arena;
        r.arenaId = (D.ARENAS[r.arena] || D.ARENAS[0]).id;
      }
      return r;
    } catch (e) { return null; }
  };
  G.clearRun = function () { try { localStorage.removeItem(RUN_KEY); } catch (e) { } };

  /* ---------------- layout ---------------- */
  /* v1.3 — the battlefield is the BAND between the top HUD and the thumb buttons.
     Everything the camera frames lives inside it, so the fight fills the screen and
     nothing can ever wind up an attack from under a panel. */
  G.measureUI = function (force) {
    const v = G.view;
    const H = v.h || (window.innerHeight || 640);
    const W = v.w || (window.innerWidth || 390);
    const portrait = H >= W * 1.15;
    const vis = (el) => el && el.getBoundingClientRect && !el.classList.contains('hidden');
    let hudBot = portrait ? 54 : 42;
    const hb = document.getElementById('hud');
    if (vis(hb)) {
      const r = hb.getBoundingClientRect();
      if (r.height > 8 && r.bottom > 0) hudBot = Math.max(hudBot, Math.min(H * 0.3, r.bottom));
    }
    const bb = document.getElementById('bossBar');
    if (vis(bb)) {
      const r = bb.getBoundingClientRect();
      if (r.height > 6 && r.bottom > hudBot) hudBot = Math.min(H * 0.36, r.bottom);
    }
    G.hudBotPx = hudBot;
    // in portrait the thumb buttons own the bottom of the screen; in landscape the
    // fight keeps the whole height and only the corner buttons sit on top of it.
    let bot = H - 18;
    if (portrait) {
      bot = H - 112;   // estimate even when the buttons are hidden (qa bot runs headless)
      const c = document.getElementById('controls');
      if (vis(c)) {
        const r = c.getBoundingClientRect();
        if (r.height > 4 && r.top > H * 0.4) bot = r.top - 6;
      }
      bot = Math.min(H - 40, Math.max(hudBot + 210, bot));
    }
    v.top = Math.round(hudBot + 2);
    v.bot = Math.round(Math.max(v.top + 160, Math.min(H, bot)));
    // a chip row appearing mid-wave must not jerk the frame: only follow a real change
    if (!force && v.measured && Math.abs(v.top - v.lastTop) < 7 && Math.abs(v.bot - v.lastBot) < 7) {
      v.top = v.lastTop; v.bot = v.lastBot;
    }
    v.lastTop = v.top; v.lastBot = v.bot; v.measured = true;
    v.cy = (v.top + v.bot) / 2;
    v.scale = v.scale || 0.5;
    v.wu = W / v.scale;
    v.hu = (v.bot - v.top) / v.scale;
    G.ctrlTopPx = v.bot;
    G.uiRects = [];
    G.ctrlRect = null;
    const push = (id) => { const el = document.getElementById(id); if (vis(el)) { const r = el.getBoundingClientRect(); if (r.width > 8 && r.height > 6) { const box = { x: r.left, y: r.top, w: r.width, h: r.height }; G.uiRects.push(box); if (id === 'controls') G.ctrlRect = box; } } };
    push('hud'); push('bossBar'); push('controls');
  };

  G.layout = function (w, h) {
    G.view.w = w; G.view.h = h;
    const base = clamp(Math.min(w / 640, h / 470), 0.46, 1.22);
    const portrait = h >= w * 1.15;
    G.view.scale = clamp(base * (portrait ? G.ZOOM : 1.06), 0.46, 1.46);
    G.view.measured = false;
    G.measureUI(true);
    // The arena is a fixed-size ring around the framed band: wide enough to back off
    // from a swing and to let enemies walk in from beyond the edge, tight enough that
    // a wave is always a few steps away (see the spawn radius in spawnPoint).
    G.W = Math.max(G.view.wu * (portrait ? 2.5 : 1.36), portrait ? 1200 : 900);
    G.H = Math.max(G.view.hu * (portrait ? 2.1 : 1.32), portrait ? 1750 : 700);
    if (G.player) {
      G.player.x = clamp(G.player.x, 62, G.W - 62);
      G.player.y = clamp(G.player.y, 62, G.H - 62);
    }
    G.clampCam();
  };

  G.clampCam = function () {
    const hw = G.view.wu / 2, hh = G.view.hu / 2;
    const portrait = (G.view.h || 0) >= (G.view.w || 0) * 1.15;
    const sx = Math.min(hw * 0.10, 40), sy = Math.min(hh * (portrait ? 0.12 : 0.55), portrait ? 56 : 170);
    G.cam.x = clamp(G.cam.x, hw - sx, Math.max(hw - sx, G.W - hw + sx));
    G.cam.y = clamp(G.cam.y, hh - sy, Math.max(hh - sy, G.H - hh + sy));
  };

  G.inView = function (x, y, pad) {
    pad = pad || 0;
    const v = G.view;
    const hw = v.wu / 2 + pad, hh = v.hu / 2 + pad;
    if (Math.abs(x - G.cam.x) >= hw || Math.abs(y - G.cam.y) >= hh) return false;
    // a body tucked under the HUD, the boss bar or a thumb button is not a fair target
    if (pad <= 120 && G.uiRects && G.uiRects.length) {
      const sx = (x - G.cam.x) * v.scale + v.w / 2, sy = (y - G.cam.y) * v.scale + v.cy;
      for (let i = 0; i < G.uiRects.length; i++) {
        const r = G.uiRects[i];
        if (sx > r.x - 2 && sx < r.x + r.w + 2 && sy > r.y - 2 && sy < r.y + r.h + 2) return false;
      }
    }
    return true;
  };
  G.viewRect = function () {
    return { x: G.cam.x - G.view.wu / 2, y: G.cam.y - G.view.hu / 2, w: G.view.wu, h: G.view.hu };
  };
  G.toScreen = function (x, y) {
    return { x: (x - G.cam.x) * G.view.scale + G.view.w / 2, y: (y - G.cam.y) * G.view.scale + G.view.cy };
  };
  G.lookPx = function () {
    const v = G.view;
    return v.top + (v.bot - v.top) * G.LOOK;
  };

  /* ---------------- run lifecycle ---------------- */
  G.charById = (id) => D.CHARS.find((c) => c.id === id) || D.CHARS[0];

  G.startRun = function (charId, arenaIdx, opts) {
    opts = opts || {};
    G.run = {
      charId, arenaIdx, waveIdx: 0, coins: 0, kills: 0, waveKills: 0,
      skills: [], endless: arenaIdx >= G.ENDLESS, daily: opts.daily || null,
      startT: Date.now(), cards: 0, picksLeft: 0, bossActive: false, cleared: false, spawnQueue: [], bossSpawned: false,
      evos: 0, tp: 0, dmg: 0, taken: 0, bossKills: 0, waveT: 0, gim: null, spot: null, pads: [], ultCount: 0
    };
    G.ents = []; G.projs = []; G.fx = []; G.pops = []; G.firePits = [];
    G.time = 0; G.timeScale = 1; G.hitstop = 0; G.slowmo = 0; G.paused = false;
    const c = G.charById(charId);
    const sp = G.spawnPoint(true);
    G.player = {
      kind: 'player', char: c, x: sp.x, y: sp.y, vx: 0, vy: 0, r: 22,
      hp: 1, maxHp: 100, facing: -Math.PI / 2, st: 'idle',
      atk: null, combo: 0, comboT: 0, holdT: 0, charging: false, charge: 0,
      dashT: 0, dashCd: 0, dashDX: 0, dashDY: 0, iframe: 0, justT: 0, justCount: 0,
      flash: 0, hurtT: 0, critNext: 0, aura: 0, auraT: 0, trail: [], comboCount: 0, comboTimer: 0,
      stats: {}, castFlash: 0, ult: 0, heat: 0, spot: 0, hookCd: 3, padCd: 0, mirrorT: 0, thornsT: 0, dmgTaken: 0
    };
    G.recalc(true);
    G.player.hp = G.player.maxHp;
    G.cam.x = G.player.x; G.cam.y = G.player.y;
    G.mode = 'battle';
    G.beginWave();
    G.banner = { text: G.arena().name, sub: G.run.endless ? '무한 아레나' : 'WAVE 1 / ' + (G.arena().waves + 1), t: 1.8, col: G.arena().tint };
    if (CR.UI && CR.UI.pauseToasts) CR.UI.pauseToasts();
    G.saveRun();
    if (!G.meta.ach.includes('first')) G.award('first');
    G.checkCodex('c_' + charId);
  };

  G.resumeRun = function (snap) {
    let idx = snap.arena;
    if (snap.endless) {
      idx = G.ENDLESS;
    } else if (snap.arenaId) {
      const f = D.ARENAS.findIndex((a) => a.id === snap.arenaId);
      if (f >= 0) idx = f;
    }
    G.startRun(snap.char, idx, { daily: snap.daily });
    G.run.waveIdx = snap.wave;
    G.run.coins = snap.coins || 0;
    G.run.kills = snap.kills || 0;
    G.run.skills = snap.skills || [];
    G.time = snap.time || 0;
    G.recalc(true);
    G.player.hp = Math.min(snap.hp || G.player.maxHp, G.player.maxHp);
    G.ents = []; G.projs = [];
    G.beginWave();
  };

  G.isEndless = (i) => (i == null ? !!(G.run && G.run.endless) : i >= G.ENDLESS);
  G.arena = function () {
    if (!G.run) return D.ARENAS[0];
    if (G.run.endless) return D.ARENAS[0];
    return D.ARENAS[G.run.arenaIdx] || D.ARENAS[0];
  };
  G.arenaFor = function (idx) { return idx >= G.ENDLESS ? D.ARENAS[0] : D.ARENAS[Math.max(0, Math.min(G.ENDLESS - 1, idx))]; };

  G.recalc = function (full) {
    const p = G.player; if (!p) return;
    const c = p.char, sk = G.skillCounts(), gm = G.meta.gym, run = G.run;
    const tr = G.trainFor(c.id);
    const daily = run && run.daily;
    const evol = (id) => ((sk[id] || 0) >= 3);
    let maxHp = c.hp + (gm.vital || 0) * 9 + (sk.regen || 0) * 18 + (tr.hp || 0) * 7;
    if (evol('regen')) maxHp += 14;
    if (daily && daily.mods.includes('iron')) maxHp = Math.round(maxHp * 1.4);
    const oldMax = p.maxHp;
    p.maxHp = Math.round(maxHp);
    p.speed = c.speed * (1 + (gm.speed || 0) * 0.04) * (1 + (tr.spd || 0) * 0.02) * (daily && daily.mods.includes('crowd') ? 1.12 : 1);
    p.dmgMul = (1 + (gm.power || 0) * 0.07) * (1 + (tr.dmg || 0) * 0.03);
    p.atkSpeed = c.atkSpeed * (1 + (sk.frenzy || 0) * 0.16) * (1 + (tr.spd || 0) * 0.02);
    p.crit = c.crit + (gm.crit || 0) * 0.03 + (sk.focus || 0) * 0.13 + (evol('focus') ? 0.08 : 0);
    p.critMul = evol('focus') ? 2.6 : 2.2;
    p.reach = c.reach + (evol('giant') ? 40 : (sk.giant || 0) * 22);
    p.takeMul = c.takeMul * (1 - Math.min(0.34, evol('iron') ? 0.30 : (sk.iron || 0) * 0.13)) * (daily && daily.mods.includes('glass') ? 1.25 : 1);
    p.dashCdMax = c.dashCd * (1 - (gm.dash || 0) * 0.07);
    p.dashDist = c.dashDist;
    p.kbMul = c.kbMul;
    p.arc = 1.35 + (sk.giant || 0) * 0.07;
    p.auraMax = evol('aura') ? 2 : (sk.aura ? 1 : 0);
    p.auraCd = evol('aura') ? 5 : 8;
    if (full && oldMax > 0 && p.maxHp > oldMax) p.hp += p.maxHp - oldMax;
    p.hp = Math.min(p.hp, p.maxHp);
    p.fistScale = 1 + (sk.giant || 0) * 0.17;
    p.aura = p.auraMax ? p.auraMax : 0;
    p.look = G.lookFor(c.id);
  };
  G.trainFor = function (id) {
    return (G.meta.train && G.meta.train[id]) || G.blankTrain();
  };
  G.trainTotal = function (id) {
    const t = G.trainFor(id);
    return (t.hp || 0) + (t.dmg || 0) + (t.spd || 0);
  };
  G.lookFor = function (id) {
    const lv = G.trainTotal(id);
    let best = D.LOOKS[0];
    D.LOOKS.forEach((l) => { if (lv >= l.lv) best = l; });
    return best;
  };
  G.trainCost = function (id, stat) {
    const t = D.TRAIN.find((x) => x.id === stat);
    const lv = G.trainFor(id)[stat] || 0;
    return lv >= t.max ? null : t.cost[lv];
  };
  G.buyTrain = function (id, stat) {
    const t = D.TRAIN.find((x) => x.id === stat);
    if (!t || !G.meta.train[id]) return false;
    const lv = G.meta.train[id][stat] || 0;
    if (lv >= t.max) return false;
    const cost = t.cost[lv];
    if (G.meta.tp < cost) { CR.S.play('deny'); return false; }
    const beforeLook = G.lookFor(id).title;
    G.meta.tp -= cost;
    G.meta.tpSpent += cost;
    G.meta.train[id][stat] = lv + 1;
    const total = G.trainTotal(id);
    if (total >= 5 && !G.meta.ach.includes('tp5')) G.award('tp5');
    if (total >= 12 && !G.meta.ach.includes('tp12')) G.award('tp12');
    if (G.lookFor(id).title !== beforeLook) G.award('look');
    G.saveMeta();
    CR.S.play('pick');
    if (G.player && G.run && G.run.charId === id) { G.recalc(true); G.player.look = G.lookFor(id); }
    return true;
  };

  G.fistColor = function () {
    const p = G.player; if (!p) return '#FFC93C';
    if (G.hasSkill('flame')) return '#FF7A2F';
    if (G.hasSkill('bolt')) return '#6BD5FF';
    if (G.hasSkill('frost')) return '#7CDFFF';
    if (G.hasSkill('blast')) return '#FF8A00';
    if (G.hasSkill('spin')) return '#FFB84D';
    return p.char.fist || '#FFC93C';
  };

  G.skillCounts = function () {
    const o = {};
    if (!G.run) return o;
    G.run.skills.forEach((id) => { o[id] = (o[id] || 0) + 1; });
    return o;
  };
  G.skLv = function (id) { return G.run ? G.run.skills.filter((x) => x === id).length : 0; };
  G.skEvo = function (id) { return G.skLv(id) >= 3; };
  /* one number the effects multiply by — the third copy evolves the card */
  G.skPow = function (id) {
    const n = G.skLv(id);
    return n ? n * (n >= 3 ? 1.6 : 1) : 0;
  };
  G.hasSkill = (id) => !!(G.run && G.run.skills.includes(id));

  /* ---------------- waves ---------------- */
  G.waveTable = function () {
    const a = G.run.endless ? D.ARENAS[Math.min(G.ENDLESS - 1, Math.floor(G.run.waveIdx / 5) % G.ENDLESS)] : G.arena();
    const w = G.run.waveIdx;
    if (!G.run.endless) {
      if (w < a.waves) {
        const mix = a.enemyMix[w];
        const out = [];
        for (let i = 0; i < mix.length; i += 2) out.push({ type: mix[i], n: mix[i + 1] });
        return out;
      }
      return [{ type: 'boss', n: 1, boss: a.boss }];
    }
    if ((w + 1) % 5 === 0) return [{ type: 'boss', n: 1, boss: G.endlessBossOrder(w) }];
    const pool = ['thug', 'runner', 'shield', 'bomber', 'brute', 'drone'];
    const n = 3 + Math.floor(w * 0.7);
    const out = [];
    for (let i = 0; i < n; i++) out.push({ type: pool[Math.floor(Math.random() * pool.length)], n: 1 });
    const groups = {};
    out.forEach((o) => { groups[o.type] = (groups[o.type] || 0) + 1; });
    return Object.keys(groups).map((t) => ({ type: t, n: groups[t] }));
  };
  G.endlessBossOrder = function (w) { return ['jo', 'rip', 'queen', 'crane', 'king'][Math.floor(w / 5) % G.ENDLESS]; };

  G.beginWave = function () {
    const a = G.arena();
    G.qa.offscreenTele = 0; G.qa.offscreenAttacks = 0;
    G.run.bossActive = false;
    const table = G.waveTable();
    const isBoss = table.length === 1 && table[0].type === 'boss';
    G.run.isBossWave = isBoss;
    let list = [];
    table.forEach((g) => {
      for (let i = 0; i < g.n; i++) list.push(g.type);
    });
    // daily rush
    if (G.run.daily && G.run.daily.mods.includes('rush')) {
      const extra = Math.ceil(list.length * 0.5);
      for (let i = 0; i < extra; i++) list.push(pick(['thug', 'runner', 'shield']));
    }
    if (isBoss) {
      const bosses = [table[0].boss];
      if (G.run.daily && G.run.daily.mods.includes('double')) bosses.push(pick(['jo', 'rip', 'queen', 'crane']));
      list = bosses.map((b) => 'boss:' + b);
    }
    G.run.spawnQueue = list;
    G.run.bossDown = false;
    G.run.waveClearT = 0;
    G.run.waveT = 0;
    G.run.pads = [];
    G.run.gim = null;
    G.run.spot = null;
    G.run.spawnTimer = 0.18;
    G.run.pending = list.length;
    G.run.waveStartKills = G.run.kills;
    G.banner = isBoss
      ? { text: D.BOSSES[table[0].boss].name, sub: D.BOSSES[table[0].boss].title + ' 등장', t: 2.0, col: '#FF3B5C', boss: true }
      : { text: 'WAVE ' + (G.run.waveIdx + 1), sub: a.name, t: 1.05, col: a.tint };
    if (CR.UI && CR.UI.pauseToasts) CR.UI.pauseToasts();
    CR.S.music(isBoss ? 'boss' : 'fight');
  };

  G.spawnPoint = function (anywhere) {
    if (anywhere) return { x: G.W / 2, y: G.H * 0.72 };
    const p = G.player, vr = G.viewRect();
    // step in from just beyond the visible band: never on screen, never a long walk
    const sides = [1, 3, 0, 1, 3, 2];
    for (let i = 0; i < 24; i++) {
      const side = sides[i % sides.length];
      const out = rnd(56, 128);
      let x, y;
      if (side === 0) { x = rnd(vr.x + 50, vr.x + vr.w - 50); y = vr.y - out; }
      else if (side === 2) { x = rnd(vr.x + 50, vr.x + vr.w - 50); y = vr.y + vr.h + out; }
      else if (side === 1) { x = vr.x + vr.w + out; y = rnd(vr.y + 40, vr.y + vr.h - 40); }
      else { x = vr.x - out; y = rnd(vr.y + 40, vr.y + vr.h - 40); }
      x = clamp(x, 76, G.W - 76); y = clamp(y, 76, G.H - 76);
      if (G.inView(x, y, 8)) continue;
      const dp = Math.hypot(x - p.x, y - p.y);
      if (dp > 235) return { x, y };
    }
    // last resort: the far corner of the band
    const cand = [[vr.x - 90, vr.y - 90], [vr.x + vr.w + 90, vr.y - 90], [vr.x - 90, vr.y + vr.h + 90], [vr.x + vr.w + 90, vr.y + vr.h + 90]];
    let best = cand[0], bd = -1;
    cand.forEach((c) => {
      const x = clamp(c[0], 76, G.W - 76), y = clamp(c[1], 76, G.H - 76);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d > bd) { bd = d; best = [x, y]; }
    });
    return { x: best[0], y: best[1] };
  };

  G.updateSpawns = function (dt) {
    const run = G.run;
    if (!run.spawnQueue.length) return;
    run.spawnTimer -= dt;
    if (run.spawnTimer > 0) return;
    const type = run.spawnQueue.shift();
    run.spawnTimer = type.startsWith('boss:') ? 0.55 : 0.15;
    if (type.startsWith('boss:')) {
      G.spawnBoss(type.slice(5));
      run.bossActive = true;
    } else {
      G.spawnEnemy(type, G.spawnPoint());
    }
    if (run.spawnQueue.length === 0) run.pending = 0;
  };

  G.aliveEnemies = function () {
    let n = 0;
    for (const e of G.ents) if (e.kind === 'enemy' && !e.dead) n++;
    return n;
  };

  G.spawnEnemy = function (type, pos) {
    const d = D.ENEMIES[type];
    if (!d) return null;
    let hp = d.hp * (1 + (G.run.endless ? G.run.waveIdx * 0.08 : 0));
    const ar = G.run.endless ? null : G.arena();
    if (ar && ar.hpMul) hp *= ar.hpMul;
    if (G.run.daily && G.run.daily.mods.includes('gold')) hp *= 1.25;
    if (G.run.daily && G.run.daily.mods.includes('rush')) hp *= 0.9;
    const e = {
      kind: 'enemy', type, def: d, x: pos.x, y: pos.y, vx: 0, vy: 0, r: d.r,
      hp, maxHp: hp, facing: Math.atan2(G.player.y - pos.y, G.player.x - pos.x),
      st: 'spawn', stT: 0.45, cd: rnd(0.3, 1.0), tel: null, flash: 0, hurtT: 0,
      slow: 0, burn: null, stun: 0, dash: 0, dead: false, deadT: 0, guard: !!d.guard,
      spawnFx: 0.45, hitLanded: false, orbit: Math.random() * 6, enterT: 1.6
    };
    G.ents.push(e);
    G.ring(pos.x, pos.y, 8, '#FFD23F', 0.35);
    G.puff(pos.x, pos.y, 8, '#EDE3D0');
    return e;
  };

  G.spawnBoss = function (id) {
    const d = D.BOSSES[id];
    let hp = d.hp;
    if (G.run.daily && G.run.daily.mods.includes('double')) hp *= 0.65;
    if (G.run.endless) hp *= 1 + G.run.waveIdx * 0.05;
    if (G.run.daily && G.run.daily.mods.includes('gold')) hp *= 1.2;
    const pos = G.spawnPoint();
    const e = {
      kind: 'boss', type: id, def: d, x: pos.x, y: pos.y, vx: 0, vy: 0, r: d.r,
      hp, maxHp: hp, facing: Math.atan2(G.player.y - pos.y, G.player.x - pos.x),
      st: 'spawn', stT: 0.9, cd: 1.2, tel: null, flash: 0, hurtT: 0, slow: 0, burn: null,
      stun: 0, dead: false, deadT: 0, phase: 1, rage: false, pattern: 0, sub: 0, hitLanded: false,
      spawnFx: 0.9
    };
    G.ents.push(e);
    G.lastBoss = e;
    G.cam.shake = Math.max(G.cam.shake, 3.4);
    CR.S.play('boss');
    G.ring(pos.x, pos.y, 20, '#FF3B5C', 0.6);
    G.puff(pos.x, pos.y, 18, '#F4E9D2');
    return e;
  };

  /* ---------------- fx ---------------- */
  G.popup = function (x, y, text, col, size, life, comic) {
    G.pops.push({ x, y, text, col: col || '#FFF6E2', size: size || 16, life: life || 0.7, t: 0, vy: -58, rot: rnd(-0.16, 0.16), stroke: '#141418', comic: !!comic });
  };
  G.ring = function (x, y, r, col, life, w) {
    G.fx.push({ k: 'ring', x, y, r0: r * 0.4, r1: r * 3.4, col, life: life || 0.3, t: 0, w: w || 4 });
  };
  G.rays = function (x, y, col, n, len) {
    G.fx.push({ k: 'rays', x, y, col, n: n || 10, len: len || 44, life: 0.22, t: 0, rot: Math.random() * TAU });
  };
  G.spark = function (x, y, n, col, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = rnd(spd * 0.4 || 60, spd || 220);
      G.fx.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, col: col || '#FFD23F', life: rnd(0.25, 0.55), t: 0, size: rnd(3, 6), grav: 420 });
    }
  };
  G.puff = function (x, y, n, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      G.fx.push({ k: 'p', x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 6, vx: Math.cos(a) * rnd(20, 90), vy: Math.sin(a) * rnd(10, 50) - 20, col: col || '#E8DCC4', life: rnd(0.3, 0.6), t: 0, size: rnd(6, 14), grav: -30, soft: true });
    }
  };
  G.lightning = function (x1, y1, x2, y2, col) {
    G.fx.push({ k: 'bolt', x: x1, y: y1, x2, y2, col: col || '#6BD5FF', life: 0.16, t: 0 });
  };

  /* ---------------- combat ---------------- */
  G.aimTarget = function (range, arc, fromAng) {
    let best = null, bestD = 1e9;
    const p = G.player;
    for (const e of G.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy) - e.r;
      if (d > range) continue;
      let da = Math.abs(angDiff(Math.atan2(dy, dx), fromAng));
      if (da > (arc || Math.PI)) continue;
      const score = d + da * 40;
      if (score < bestD) { bestD = score; best = e; }
    }
    return best;
  };
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  G.angDiff = angDiff;

  function e2reach(e, r) { return (e.r || 0) + r; }

  G.startPunch = function () {
    const p = G.player;
    if (!p || p.hp <= 0 || G.mode !== 'battle') return;
    if (p.dashT > 0) return;
    if (p.st === 'attack') {
      // chain window
      const a = p.atk;
      if (a.step < 2 && a.t > a.windup + a.active * 0.6 && !a.queued) {
        a.queued = true;
      }
      return;
    }
    G.doPunch(0);
  };

  G.doPunch = function (step) {
    const p = G.player;
    G.qa.punches++;
    const c = p.char;
    const sk = G.skillCounts();
    const reach = p.reach;
    const target = G.aimTarget(reach + 78, 2.2, p.facing);
    if (target) p.facing = Math.atan2(target.y - p.y, target.x - p.x);
    const heavyThird = step === 2;
    const wild = (sk.wild && p.comboCount >= 10) ? 1 + 0.12 * sk.wild : 1;
    const spot = p.spot ? 1.10 : 1;
    const spd = p.atkSpeed * wild * spot;
    const heatPassive = c.id === 'blaze' ? 1 + Math.min(0.24, (p.heat || 0) * 0.04) : 1;
    const heatCap = sk.heat >= 3 ? 0.45 : 0.10 + 0.15 * sk.heat;
    const heatSkill = sk.heat ? 1 + Math.min(heatCap, (G.run.waveT || 0) * (sk.heat >= 3 ? 0.025 : 0.015)) : 1;
    const lowHp = (c.id === 'tank' && p.hp < p.maxHp * 0.35) ? 1.2 : 1;
    p.st = 'attack';
    p.atk = {
      step, t: 0, hit: false, queued: false,
      windup: (heavyThird ? 0.09 : 0.045) / spd,
      active: (heavyThird ? 0.10 : 0.055) / spd,
      recover: (heavyThird ? 0.19 : 0.115) / spd,
      reach: reach + (heavyThird ? 8 : 0),
      arc: p.arc + (heavyThird ? 0.35 : 0),
      dmg: c.dmg[step] * p.dmgMul * heatPassive * heatSkill * lowHp,
      lunge: target ? 1 : 0
    };
    if (target) {
      const d = Math.hypot(target.x - p.x, target.y - p.y) || 1;
      const want = Math.min(d - e2reach(target, reach * 0.72), 52);
      if (want > 0) {
        p.x += ((target.x - p.x) / d) * want;
        p.y += ((target.y - p.y) / d) * want;
        p.x = clamp(p.x, 62, G.W - 62); p.y = clamp(p.y, 62, G.H - 62);
      }
      p.vx = ((target.x - p.x) / d) * 90;
      p.vy = ((target.y - p.y) / d) * 90;
    }
    CR.S.play(step === 2 ? 'punch2' : 'punch');
    G.fx.push({ k: 'swing', x: p.x, y: p.y, ang: p.facing, r: reach * 0.9, life: 0.12, t: 0, col: '#FFFFFF' });
  };

  G.resolvePunch = function () {
    const p = G.player, a = p.atk;
    const sk = G.skillCounts();
    const third = a.step === 2;
    let any = false;
    const allThird = third && ((sk.spin || 0) > 0);
    const twinN = (a.step === 0 && sk.twin) ? (G.skEvo('twin') ? 3 : 2) : 1;
    for (const e of G.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy) - e.r;
      if (d > a.reach) continue;
      let da = Math.abs(angDiff(Math.atan2(dy, dx), p.facing));
      if (!allThird && da > a.arc / 2) continue;
      let dmg = a.dmg;
      if (sk.frost && e.slow > 0) dmg *= 1.1;
      let crit = Math.random() < (p.crit + (p.spot ? 0.12 : 0)) || p.critNext > 0;
      if (p.critNext > 0) { dmg *= 1.14; p.critNext = 0; crit = true; }
      if (crit) dmg *= (p.critMul || 2.2);
      if (e.guard && da < 0.9 && !a.breakGuard) {
        dmg *= 0.12;
        G.popup(e.x, e.y - e.def.h * 0.9, '가드', '#B9C4D0', 13, 0.5);
        G.spark(e.x, e.y - 40, 4, '#B9C4D0', 120);
        any = true;
        continue;
      }
      for (let tk = 0; tk < twinN; tk++) {
        G.hitEnemy(e, tk === 0 ? dmg : dmg * 0.45, { crit: crit && tk === 0, kb: (third ? 1.7 : 1) * (allThird ? 1.6 : 1), from: p, step: a.step });
        if (e.dead) break;
      }
      any = true;
      if (sk.bolt) G.chainBolt(e, sk.bolt, dmg);
      if (sk.frost) { e.slow = Math.max(e.slow, G.skEvo('frost') ? 2.4 : 1.4); G.popup(e.x, e.y - e.def.h * 0.7, '냉동', '#7CDFFF', 12, 0.45); }
      if (sk.venom) { e.poison = { t: 2.5, dps: a.dmg * 0.16 * sk.venom, src: p }; }
    }
    if (!any) {
      // whiff — small air fx only
      return;
    }
    G.qa.hits++;
    if (third) G.thirdHitFx(a);
    if (p.auraShield) { }
  };

  G.thirdHitFx = function (a) {
    const p = G.player, sk = G.skillCounts();
    // the third punch shouts in the comic voice
    if (Math.random() < 0.55) {
      const wx = p.x + Math.cos(p.facing) * (a.reach * 0.95);
      const wy = p.y - 62 + Math.sin(p.facing) * (a.reach * 0.62);
      G.popup(wx, wy - 20, pick(D.COMIC_WORDS), '#FFFFFF', 24, 0.5, true);
    }
    if (sk.flame) {
      const pwr = G.skPow('flame');
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < a.reach + e.r + 10) e.burn = { t: 2.0, dps: a.dmg * 0.3 * pwr };
      }
      G.ring(p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, 26, '#FF7A2F', 0.32, 5);
      G.spark(p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, 10, '#FFB347', 200);
    }
    if (sk.shock) {
      const R = G.skEvo('shock') ? 190 : 118 + sk.shock * 12;
      G.ring(p.x, p.y, R * 0.7, '#FFFFFF', 0.36, 6);
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < R + e.r) {
          if (Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.facing)) < 1.6)
            G.hitEnemy(e, a.dmg * 0.40 * G.skPow('shock'), { kb: 2.2, from: p, noHitstop: true });
        }
      }
      G.cam.shake = Math.max(G.cam.shake, 1.4);
    }
    if (sk.blast) {
      const R = G.skEvo('blast') ? 150 : 96;
      const bx = p.x + Math.cos(p.facing) * (a.reach * 0.8), by = p.y + Math.sin(p.facing) * (a.reach * 0.8);
      G.ring(bx, by, R * 0.55, '#FF8A00', 0.34, 7);
      G.rays(bx, by, '#FFD23F', 10, 56);
      G.spark(bx, by, 12, '#FF8A00', 260);
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - bx, e.y - by) < R + e.r) G.hitEnemy(e, a.dmg * 0.45 * G.skPow('blast'), { kb: 1.8, from: p, noHitstop: true });
      }
      CR.S.play('boom');
    }
    if (sk.clone) {
      const n = G.skEvo('clone') ? 2 : 1;
      const t = G.aimTarget(a.reach + 40, 2.0, p.facing);
      for (let i = 0; i < n; i++) {
        const tgt = t || G.aimTarget(a.reach + 90, Math.PI, p.facing);
        if (tgt) G.hitEnemy(tgt, a.dmg * 0.55 * G.skPow('clone') / n, { kb: 0.8, from: p, noHitstop: true, clone: true });
        G.fx.push({ k: 'clone', x: p.x - Math.cos(p.facing) * (44 + i * 26) + (i ? 18 : 0), y: p.y - Math.sin(p.facing) * (44 + i * 26), life: 0.35, t: 0, ang: p.facing, col: '#9B6BFF' });
      }
    }
    if (sk.spin) {
      const R = G.skEvo('spin') ? 150 : 110;
      G.ring(p.x, p.y, 90, '#FFB84D', 0.3, 6);
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < R + e.r) G.hitEnemy(e, a.dmg * 0.6 * G.skPow('spin'), { kb: 2.4, from: p, noHitstop: true });
      }
    }
    if (sk.magnet) {
      const R = G.skEvo('magnet') ? 260 : 180;
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
        if (d < R && d > 1 && (e.def.r < 34 || G.skEvo('magnet'))) {
          e.vx += (dx / d) * 170 * G.skPow('magnet');
          e.vy += (dy / d) * 170 * G.skPow('magnet');
          G.lightning(e.x, e.y - 30, p.x, p.y - 30, '#FF5A5A');
        }
      }
    }
    if (sk.quake) {
      const evoQ = G.skEvo('quake');
      const [dx, dy] = [Math.cos(p.facing), Math.sin(p.facing)];
      const len = evoQ ? 360 : 230 + sk.quake * 30;
      const wide = evoQ ? 110 : 64;
      G.fx.push({ k: 'crack', x: p.x, y: p.y, ang: p.facing, len, w: wide, life: 0.5, t: 0, col: evoQ ? '#FFB347' : '#C9A227' });
      G.cam.shake = Math.max(G.cam.shake, 1.8);
      CR.S.play('boom');
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        const ex = e.x - p.x, ey = e.y - p.y;
        const along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx);
        if (along > -20 && along < len + e.r && side < wide / 2 + e.r) G.hitEnemy(e, a.dmg * 0.55 * G.skPow('quake'), { kb: 1.2, from: p, noHitstop: true });
      }
    }
    if (sk.drum) {
      const R = G.skEvo('drum') ? 190 : 130;
      G.ring(p.x, p.y, R * 0.55, '#FFD23F', 0.4, 7);
      G.rays(p.x, p.y - 30, '#E0A64B', 12, 60);
      CR.S.play('boom');
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < R + e.r) {
          G.hitEnemy(e, a.dmg * 0.25 * G.skPow('drum'), { kb: 1.4, from: p, noHitstop: true });
          if (e.kind === 'enemy') e.stun = Math.max(e.stun, G.skEvo('drum') ? 0.7 : 0.35);
        }
      }
    }
  };

  G.chainBolt = function (src, n, base) {
    const p = G.player;
    let from = src, hits = 0;
    const hit = new Set([src]);
    for (let i = 0; i < 2 && hits < n + 1; i++) {
      let best = null, bd = 150;
      for (const e of G.ents) {
        if (e.dead || hit.has(e) || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        const d = Math.hypot(e.x - from.x, e.y - from.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      G.lightning(from.x, from.y - 40, best.x, best.y - 40, '#6BD5FF');
      G.hitEnemy(best, base * 0.4, { noHitstop: true, from: p });
      hit.add(best); from = best; hits++;
    }
  };

  G.hitEnemy = function (e, dmg, o) {
    o = o || {};
    if (e.dead) return;
    dmg = Math.max(1, dmg);
    e.hp -= dmg;
    e.flash = 0.12;
    e.hurtT = 0.12;
    G.meta.total.dmg += dmg;
    if (G.run) G.run.dmg += dmg;
    G.addUlt(Math.min(4, dmg * 0.12 + (o.crit ? 1 : 0)));
    if (!o.noHitstop) G.hitstop = Math.max(G.hitstop, o.crit ? 0.055 : 0.03);
    const kb = (o.kb || 1) * (e.kind === 'boss' ? 0.18 : 1) * (G.player.kbMul || 1) * (e.def.kb != null ? e.def.kb : 1);
    if (o.from) {
      const dx = e.x - o.from.x, dy = e.y - o.from.y, d = Math.hypot(dx, dy) || 1;
      e.vx += (dx / d) * 210 * kb;
      e.vy += (dy / d) * 210 * kb;
    }
    const col = o.crit ? '#FFD23F' : '#FFF6E2';
    G.popup(e.x + rnd(-8, 8), e.y - e.def.h * 0.86, (o.crit ? '' : '') + Math.round(dmg) + (o.crit ? '!' : ''), col, o.crit ? 22 : 16, o.crit ? 0.85 : 0.6);
    if (o.crit) { G.rays(e.x, e.y - e.def.h * 0.4, '#FFD23F', 9, 40); CR.S.play('crit'); }
    if (o.crit && Math.random() < 0.42) G.popup(e.x + rnd(-10, 10), e.y - e.def.h * 1.14, pick(D.COMIC_WORDS), '#FFD23F', 22, 0.52, true);
    G.spark(e.x, e.y - e.def.h * 0.45, o.crit ? 9 : 5, o.crit ? '#FFD23F' : '#FFE9B8', o.crit ? 280 : 180);
    // lifesteal
    const sk = G.skillCounts();
    if (sk.blood) G.healPlayer(dmg * 0.07 * sk.blood);
    // combo counter
    const p = G.player;
    p.comboCount++; p.comboTimer = 1.4;
    if (p.char.id === 'blaze') p.heat = Math.min(6, (p.heat || 0) + 1);
    if (p.comboCount > (G.meta.total.bestCombo || 0)) G.meta.total.bestCombo = p.comboCount;
    if (p.comboCount === 20 && !G.meta.ach.includes('combo20')) G.award('combo20');
    if (p.comboCount === 50 && !G.meta.ach.includes('combo50')) G.award('combo50');
    if (p.comboCount >= 75 && !G.meta.ach.includes('combo75')) G.award('combo75');
    if (e.hp <= 0) G.killEnemy(e, o);
  };

  G.killEnemy = function (e, o) {
    o = o || {};
    if (e.dead) return;
    e.dead = true; e.deadT = 0.42;
    e.hp = 0;
    const coin = Math.round((e.def.coin || 3) * (1 + (G.meta.gym.purse || 0) * 0.12) * (G.run.daily && G.run.daily.mods.includes('gold') ? 2 : 1) * (G.run.daily && G.run.daily.mods.includes('glass') ? 1.4 : 1));
    G.run.coins += coin;
    G.run.kills++;
    if (e.kind === 'enemy') G.addUlt(4);
    G.meta.total.kills++;
    G.popup(e.x, e.y - e.def.h * 0.9, '+' + coin, '#FFD23F', 13, 0.55);
    G.puff(e.x, e.y - 20, 8, '#F4E9D2');
    G.spark(e.x, e.y - 40, 8, '#FFFFFF', 220);
    if (e.kind === 'enemy') {
      if (Math.random() < 0.45) G.popup(e.x, e.y - e.def.h * 1.1, pick(D.COMIC_WORDS), '#FFC93C', 22, 0.55, true);
      G.ring(e.x, e.y, 16, '#FFE9B8', 0.22, 3);
      CR.S.play('hit');
      G.checkCodex('e_' + e.type);
    }
    if (e.kind === 'boss') {
      e.deadT = 1.4;
      G.cam.shake = Math.max(G.cam.shake, 5.0);
      G.hitstop = Math.max(G.hitstop, 0.14);
      G.popup(e.x, e.y - e.def.h * 1.05, 'K.O.!', '#FF3B5C', 40, 1.6);
      G.ring(e.x, e.y, 70, '#FFFFFF', 0.7, 8);
      G.spark(e.x, e.y - 60, 30, '#FFD23F', 380);
      CR.S.play('boom');
      G.checkCodex('b_' + e.type);
      G.run.bossKills = (G.run.bossKills || 0) + 1;
      G.meta.total.bossKills[e.type] = (G.meta.total.bossKills[e.type] || 0) + 1;
      G.addUlt(10);
      const idx = ['jo', 'rip', 'queen', 'crane', 'king'].indexOf(e.type);
      if (idx === 0 && !G.meta.ach.includes('bossjo')) G.award('bossjo');
      if (idx === 1 && !G.meta.ach.includes('bossrip')) G.award('bossrip');
      if (idx === 2 && !G.meta.ach.includes('bossqueen')) G.award('bossqueen');
      if (idx === 3 && !G.meta.ach.includes('bosscrane')) G.award('bosscrane');
      if (idx === 4 && !G.meta.ach.includes('bossking')) G.award('bossking');
      const bk = G.meta.total.bossKills;
      if (['jo', 'rip', 'queen', 'crane', 'king'].every((k) => bk[k] > 0) && !G.meta.ach.includes('allboss')) G.award('allboss');
    }
    // bomb gloves: a fallen enemy takes his neighbours with him
    if (G.hasSkill('bomb') && !e.exploded && !o.noBomb) {
      e.exploded = true;
      const R = G.skEvo('bomb') ? 150 : 90;
      G.ring(e.x, e.y, R * 0.5, '#FF8A00', 0.32, 6);
      G.spark(e.x, e.y - 20, 8, '#FF8A00', 220);
      CR.S.play('boom');
      for (const o2 of G.ents) {
        if (o2 === e || o2.dead || (o2.kind !== 'enemy' && o2.kind !== 'boss')) continue;
        if (Math.hypot(o2.x - e.x, o2.y - e.y) < R + o2.r) G.hitEnemy(o2, G.player.char.dmg[1] * G.player.dmgMul * 0.55 * G.skPow('bomb'), { noHitstop: true, from: e, noBomb: true, kb: 1.4 });
      }
    }
    // venom evolution: the body leaves a poisoned cloud
    if (G.skEvo('venom') && e.poison) {
      G.ring(e.x, e.y, 60, '#8BE04E', 0.5, 5);
      for (const o2 of G.ents) {
        if (o2.dead || (o2.kind !== 'enemy' && o2.kind !== 'boss')) continue;
        if (Math.hypot(o2.x - e.x, o2.y - e.y) < 110 + o2.r) o2.poison = { t: 2, dps: G.player.char.dmg[1] * G.player.dmgMul * 0.3 };
      }
    }
    if (G.meta.total.kills === 100 && !G.meta.ach.includes('kill100')) G.award('kill100');
    if (G.meta.total.kills === 500 && !G.meta.ach.includes('kill500')) G.award('kill500');
  };

  G.healPlayer = function (v) {
    const p = G.player;
    if (!p || G.run.daily && G.run.daily.mods.includes('iron')) return;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + v);
    if (p.hp - before > 1) { G.popup(p.x, p.y - 118, '+' + Math.round(p.hp - before), '#6EE7A0', 14, 0.55); }
  };

  G.addUlt = function (v) {
    const p = G.player;
    if (!p || p.hp <= 0 || G.mode !== 'battle') return;
    p.ult = Math.max(0, Math.min(100, (p.ult || 0) + v));
  };

  /* ---------- ultimates ---------- */
  G.ultHit = function (x, y, r, dmg, o) {
    o = o || {};
    for (const e of G.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
      if (Math.hypot(e.x - x, e.y - y) < r + e.r) {
        G.hitEnemy(e, dmg, { from: o.from || { x, y }, kb: o.kb || 1.6, noHitstop: o.noHitstop, crit: o.crit });
        if (o.stun && e.kind === 'enemy') e.stun = Math.max(e.stun, o.stun);
      }
    }
  };

  G.castUlt = function () {
    const p = G.player;
    if (!p || p.hp <= 0 || G.mode !== 'battle' || G.paused) return false;
    if ((p.ult || 0) < 100) return false;
    p.ult = 0;
    const c = p.char;
    G.meta.total.ults++;
    if (G.run) G.run.ultCount = (G.run.ultCount || 0) + 1;
    if (!G.meta.ach.includes('ult1')) G.award('ult1');
    if (G.meta.total.ults >= 20 && !G.meta.ach.includes('ult20')) G.award('ult20');
    G.slowmo = 0.55; G.timeScale = 0.34;
    G.banner = { text: c.ult.name, sub: '궁극기 · ' + c.name, t: 1.2, col: c.ult.col };
    G.popup(p.x, p.y - 150, c.ult.name, c.ult.col, 30, 1.3);
    G.ring(p.x, p.y, 90, c.ult.col, 0.7, 9);
    G.rays(p.x, p.y - 40, c.ult.col, 16, 90);
    G.cam.shake = Math.max(G.cam.shake, 3.4);
    CR.S.play('ult');
    if (c.id === 'blaze') {
      p.iframe = Math.max(p.iframe, 1.5);
      for (let i = 0; i < 12; i++) {
        G.timers.push({
          t: 0.06 + i * 0.085, fn: () => {
            const G2 = G.player; if (!G2) return;
            const a = Math.random() * TAU, r = rnd(30, 150);
            const x = G2.x + Math.cos(a) * r, y = G2.y + Math.sin(a) * r * 0.7;
            G.ring(x, y, 26, i % 2 ? '#FF6A2F' : '#FFD23F', 0.3, 5);
            G.spark(x, y - 20, 6, '#FFB347', 220);
            G.ultHit(x, y, 66, G2.char.dmg[2] * G2.dmgMul * 0.9, { from: G2, kb: 1.2, noHitstop: true });
            if (i % 3 === 0) CR.S.play('punch2');
            if (i === 11) G.cam.shake = Math.max(G.cam.shake, 2.6);
          }
        });
      }
    } else if (c.id === 'volt') {
      p.iframe = Math.max(p.iframe, 1.5);
      for (let i = 0; i < 4; i++) {
        G.timers.push({
          t: 0.05 + i * 0.14, fn: () => {
            const G2 = G.player; if (!G2) return;
            const t = G.aimTarget(320, Math.PI, G2.facing);
            const ang = t ? Math.atan2(t.y - G2.y, t.x - G2.x) : G2.facing;
            const ox = G2.x, oy = G2.y;
            G2.x = clamp(G2.x + Math.cos(ang) * 130, 62, G.W - 62);
            G2.y = clamp(G2.y + Math.sin(ang) * 130, 62, G.H - 62);
            for (let k = 1; k <= 4; k++) G.lightning(lerp(ox, G2.x, k / 4), lerp(oy, G2.y, k / 4) - 40, lerp(ox, G2.x, (k + 1) / 4), lerp(oy, G2.y, (k + 1) / 4) - 40, '#8FE3FF');
            G.ring(G2.x, G2.y, 70, '#5AE0FF', 0.34, 7);
            G.ultHit(G2.x, G2.y, 110, G2.char.dmg[2] * G2.dmgMul * 0.85, { from: G2, kb: 1.8, noHitstop: true, stun: 0.25 });
            CR.S.play('just');
          }
        });
      }
    } else {
      p.iframe = Math.max(p.iframe, 1.2);
      for (let i = 0; i < 3; i++) {
        G.timers.push({
          t: 0.08 + i * 0.17, fn: () => {
            const G2 = G.player; if (!G2) return;
            const R = 130 + i * 100;
            G.ring(G2.x, G2.y, R, i === 2 ? '#FFD23F' : '#FFB347', 0.45, 8);
            G.spark(G2.x, G2.y, 14, '#FFD23F', 300);
            G.cam.shake = Math.max(G.cam.shake, 2.2 + i);
            G.ultHit(G2.x, G2.y, R, G2.char.dmg[2] * G2.dmgMul * 0.9, { from: G2, kb: 2.4, noHitstop: true, stun: 0.5 });
            CR.S.play('boom');
          }
        });
      }
    }
    return true;
  };

  G.ultReady = function () {
    return !!(G.player && G.player.ult >= 100 && G.mode === 'battle');
  };

  /* heavvy charge attack */
  G.startHeavy = function (charge) {
    const p = G.player;
    G.qa.heavies++;
    if (!p || p.hp <= 0) return;
    p.charging = false;
    const c = p.char;
    p.st = 'attack';
    p.atk = {
      step: 3, t: 0, hit: false, queued: false,
      windup: 0.16 / p.atkSpeed, active: 0.11, recover: 0.28 / p.atkSpeed,
      reach: p.reach * 1.35, arc: 2.3, breakGuard: true,
      dmg: c.dmg[2] * p.dmgMul * (1.5 + charge * 1.6) * (c.id === 'tank' && p.hp < p.maxHp * 0.35 ? 1.2 : 1),
      heavy: true, lunge: 0, charge
    };
    const target = G.aimTarget(p.reach + 110, 2.4, p.facing);
    if (target) {
      p.facing = Math.atan2(target.y - p.y, target.x - p.x);
      const d = Math.hypot(target.x - p.x, target.y - p.y) || 1;
      p.vx += ((target.x - p.x) / d) * 420;
      p.vy += ((target.y - p.y) / d) * 420;
    }
    CR.S.play('heavy');
    G.fx.push({ k: 'swing', x: p.x, y: p.y, ang: p.facing, r: p.reach * 1.3, life: 0.18, t: 0, col: '#FFD23F', big: true });
    const ch = charge || 0;
    G.fx.push({ k: 'rays', x: p.x + Math.cos(p.facing) * 26, y: p.y - 54 + Math.sin(p.facing) * 18, col: '#FFF6E2', n: 10, len: 36 + ch * 34, life: 0.2, t: 0, rot: p.facing });
    G.ring(p.x + Math.cos(p.facing) * 46, p.y + Math.sin(p.facing) * 24 - 18, 20 + ch * 18, '#FFD23F', 0.24, 5);
  };

  G.resolveHeavy = function () {
    const p = G.player, a = p.atk;
    let hit = false, broke = false;
    for (const e of G.ents) {
      if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
      if (d > a.reach) continue;
      if (Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.facing)) > a.arc / 2) continue;
      if (e.guard) broke = true;
      G.hitEnemy(e, a.dmg, { crit: true, kb: 3.2, from: p, step: 3 });
      e.stun = Math.max(e.stun, 0.35);
      hit = true;
    }
    const bx = p.x + Math.cos(p.facing) * a.reach * 0.72, by = p.y + Math.sin(p.facing) * a.reach * 0.72;
    G.ring(bx, by, 46, '#FFD23F', 0.34, 6);
    G.ring(bx, by, 22, '#FFFFFF', 0.2, 9);
    G.rays(bx, by, '#FFF6E2', 14, 66);
    G.spark(bx, by, 16, '#FFD23F', 320);
    G.cam.shake = Math.max(G.cam.shake, 1.8);
    G.hitstop = Math.max(G.hitstop, 0.07);
    CR.S.play('boom');
    if (hit) {
      G.popup(bx, by - 40, pick(['SMASH!', 'CRASH!', 'BOOM!']), '#FFD23F', 32, 0.62, true);
      if (broke) {
        G.popup(bx + 26, by - 108, 'GUARD BREAK!', '#FFFFFF', 17, 0.95);
        G.spark(bx, by - 10, 10, '#B9C4D0', 260);
        G.ring(bx, by, 34, '#B9C4D0', 0.4, 5);
      }
    }
    // comet kick: the heavy punch calls a meteor onto the impact point
    if (G.hasSkill('comet')) {
      const cx = bx, cy = by;
      G.timers.push({
        t: 0.16, fn: () => {
          const R = G.skEvo('comet') ? 170 : 110;
          G.ring(cx, cy, R * 0.7, '#FFB800', 0.5, 8);
          G.rays(cx, cy, '#FFF1A8', 14, 80);
          G.spark(cx, cy, 18, '#FF8A00', 330);
          G.cam.shake = Math.max(G.cam.shake, 2.6);
          G.ultHit(cx, cy, R, G.player.char.dmg[2] * G.player.dmgMul * 0.9 * G.skPow('comet'), { from: G.player, kb: 2.2 });
          CR.S.play('boom');
        }
      });
    }
  };

  G.dodge = function () {
    const p = G.player;
    G.qa.dodges++;
    if (!p || p.hp <= 0 || p.dashT > 0 || p.dashCd > 0) return false;
    const mv = G.inputVec();
    let a = Math.atan2(mv.y, mv.x);
    if (!mv.len) a = p.facing;
    p.dashT = 0.19;
    p.iframe = Math.max(p.iframe, 0.30);
    p.dashDX = Math.cos(a); p.dashDY = Math.sin(a);
    p.dashCd = p.dashCdMax;
    p.st = 'dash';
    p.atk = null;
    // JUST DODGE: a telegraph (or bullet) that lands within the last 0.22s
    let just = false;
    for (const e of G.ents) {
      if (e.dead || !e.tel) continue;
      const left = (e.tel.dur || 0) - (e.tel.t || 0);
      if (left > 0 && left <= G.JUST_WINDOW && G.inView(e.x, e.y, 120)) { just = true; break; }
    }
    if (!just) {
      for (const pr of G.projs) {
        if (!pr.hostile) continue;
        if (pr.kind === 'bomb') {
          const left = (pr.dur || 0) - (pr.t || 0);
          if (left > 0 && left <= G.JUST_WINDOW && Math.hypot(p.x - pr.tx, p.y - pr.ty) < 90) { just = true; break; }
          continue;
        }
        const vx = pr.vx || 0, vy = pr.vy || 0;
        const sp = Math.hypot(vx, vy);
        if (sp < 1) continue;
        const dx = p.x - pr.x, dy = (p.y - 42) - pr.y;
        const d = Math.hypot(dx, dy);
        if (d < 14) { just = true; break; }
        if ((dx * vx + dy * vy) / (d * sp) < 0.55) continue; // flying away
        if (d / sp <= G.JUST_WINDOW && G.inView(pr.x, pr.y, 60)) { just = true; break; }
      }
    }
    CR.S.play('dodge');
    G.fx.push({ k: 'dash', x: p.x, y: p.y, ang: a, life: 0.22, t: 0 });
    if (just) G.justDodge();
    // mirror afterimage: the shadow throws the counter for you
    if (G.hasSkill('mirror')) {
      const n = G.skEvo('mirror') ? 2 : 1;
      let t = G.aimTarget(170, Math.PI, p.facing);
      for (let i = 0; i < n && t; i++) {
        G.hitEnemy(t, p.char.dmg[1] * p.dmgMul * 0.4 * G.skPow('mirror') / n, { from: p, noHitstop: true, kb: 1.2, clone: true });
        G.lightning(p.x - Math.cos(p.facing) * 30, p.y - 50, t.x, t.y - 40, '#C08BFF');
        t = G.ents.find((e) => !e.dead && e !== t && (e.kind === 'enemy' || e.kind === 'boss') && Math.hypot(e.x - p.x, e.y - p.y) < 170 + e.r);
      }
      G.fx.push({ k: 'clone', x: p.x, y: p.y, life: 0.35, t: 0, ang: p.facing, col: '#C08BFF' });
    }
    return true;
  };

  G.justDodge = function () {
    const p = G.player;
    p.justT = 0.4; p.justCount++;
    p.critNext = 1;
    p.iframe = Math.max(p.iframe, 0.7);
    G.slowmo = 0.4; G.timeScale = 0.32;
    G.cam.shake = Math.max(G.cam.shake, 2.6);
    G.fx.push({ k: 'slow', life: 0.4, t: 0, col: '#8FE3FF' });
    G.popup(p.x, p.y - 130, pick(D.JUST_WORDS), '#8FE3FF', 30, 1.0);
    G.ring(p.x, p.y, 40, '#8FE3FF', 0.5, 5);
    CR.S.play('just');
    G.meta.total.just++;
    G.addUlt(7);
    if (G.meta.total.just >= 10 && !G.meta.ach.includes('just10')) G.award('just10');
    if (G.meta.total.just >= 100 && !G.meta.ach.includes('just100')) G.award('just100');
    if (G.meta.total.just >= 300 && !G.meta.ach.includes('just300')) G.award('just300');
    if (G.hasSkill('time')) {
      const dur = G.skEvo('time') ? 3.4 : 2.2;
      for (const e of G.ents) if (!e.dead) e.slow = Math.max(e.slow, dur);
    }
    // volt passive: the just dodge refunds the dash and zaps the crowd
    if (p.char.id === 'volt') {
      p.dashCd = 0;
      G.ring(p.x, p.y, 60, '#5AE0FF', 0.4, 6);
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < 130 + e.r) {
          G.hitEnemy(e, p.char.dmg[1] * p.dmgMul * 0.8, { from: p, noHitstop: true, kb: 0.6 });
          G.lightning(p.x, p.y - 40, e.x, e.y - 40, '#8FE3FF');
          if (e.kind === 'enemy') e.stun = Math.max(e.stun, 0.3);
        }
      }
    }
  };

  G.burnPlayer = function (dmg) {
    const p = G.player;
    if (!p || p.hp <= 0) return;
    p.hp -= dmg * p.takeMul;
    p.hurtT = Math.max(p.hurtT, 0.1);
    if (p.hp <= 0) G.endRun(false);
  };

  G.damagePlayer = function (dmg, fromX, fromY) {
    const p = G.player;
    if (!p || p.hp <= 0 || p.iframe > 0) return;
    if (p.aura > 0 && p.auraT <= 0) {
      p.auraT = p.auraCd || 8;
      p.aura--;
      if (p.aura <= 0) { p.aura = 0; }
      p.iframe = 0.5;
      G.popup(p.x, p.y - 120, '오라 방어', '#FFD23F', 18, 0.7);
      G.ring(p.x, p.y, 46, '#FFD23F', 0.4, 5);
      CR.S.play('ui');
      return;
    }
    let d = dmg * p.takeMul;
    if (p.char.id === 'tank' && p.charging) d *= 0.5;
    if (G.hasSkill('wild') && p.comboCount >= 10) d *= 1 + 0.10 * G.skLv('wild');
    p.hp -= d;
    p.dmgTaken = (p.dmgTaken || 0) + d;
    if (G.run) G.run.taken = (G.run.taken || 0) + d;
    G.addUlt(4);
    p.hurtT = 0.3; p.flash = 0.18;
    p.iframe = 0.6;
    p.comboCount = 0;
    p.heat = 0;
    G.hitstop = Math.max(G.hitstop, 0.05);
    G.cam.shake = Math.max(G.cam.shake, 2.6);
    G.fx.push({ k: 'hurt', life: 0.35, t: 0 });
    const ang = Math.atan2(p.y - fromY, p.x - fromX);
    p.vx += Math.cos(ang) * 240; p.vy += Math.sin(ang) * 240;
    G.popup(p.x, p.y - 120, '-' + Math.round(d), '#FF5A5A', 20, 0.7);
    G.spark(p.x, p.y - 60, 8, '#FF5A5A', 200);
    CR.S.play('hurt');
    // thorns: the armour bites back
    if (G.hasSkill('thorns')) {
      const R = G.skEvo('thorns') ? 150 : 90;
      for (const e of G.ents) {
        if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < R + e.r) G.hitEnemy(e, d * 0.35 * G.skPow('thorns'), { kb: 0.8, from: p, noHitstop: true });
      }
      G.ring(p.x, p.y, R * 0.6, '#B9C4D0', 0.35, 5);
    }
    if (p.hp <= 0) G.endRun(false);
  };

  /* ---------------- input ---------------- */
  G.input = { x: 0, y: 0, len: 0 };
  G.inputVec = function () { return G.input; };

  /* ---------------- updates ---------------- */
  G.update = function (dtRaw) {
    if (G.mode !== 'battle' && G.mode !== 'cards') return;
    if (G.paused) { G.updateCam(dtRaw); return; }
    if (G.slowmo > 0) {
      G.slowmo -= dtRaw;
      if (G.slowmo <= 0) { G.slowmo = 0; G.timeScale = 1; }
    }
    const dt = dtRaw * G.timeScale;
    G.time += dt;
    G.tickFx(dtRaw);
    G.updateCam(dtRaw);
    if (G.hitstop > 0) { G.hitstop -= dtRaw; return; }
    if (G.mode === 'cards') return;
    G.updatePlayer(dt, dtRaw);
    G.updateSpawns(dt);
    G.updateEnts(dt, dtRaw);
    G.updateProjs(dt, dtRaw);
    G.updateWaveState(dtRaw);
    G.updateDailyHazards(dtRaw);
    G.updateArenaFx(dtRaw);
  };

  /* ---------------- arena gimmicks ---------------- */
  G.updateArenaFx = function (dt) {
    const run = G.run, p = G.player;
    if (!run || !p) return;
    run.waveT = (run.waveT || 0) + dt;
    p.spot = 0;
    const a = G.arena();
    if (a.gimmick === 'spotlight' && !run.endless) {
      run.gim = run.gim || { cd: 5.5, x: 0, y: 0, t: 0, phase: 0 };
      const g = run.gim;
      if (g.phase === 0) {
        g.cd -= dt;
        if (g.cd <= 0) {
          g.phase = 1; g.t = 0; g.x = p.x; g.y = p.y;
          G.popup(g.x, g.y - 120, '스포트라이트!', '#FFD23F', 18, 0.9);
          CR.S.play('level');
        }
      } else if (g.phase === 1) {
        g.t += dt;
        if (g.t > 1.1) { g.phase = 2; g.t = 0; }
      } else {
        g.t += dt;
        const inside = Math.hypot(p.x - g.x, p.y - g.y) < 132;
        if (inside) {
          p.spot = 1;
          if (Math.random() < dt * 14) G.spark(p.x + rnd(-30, 30), p.y - rnd(10, 60), 1, '#FFD23F', 80);
        }
        if (g.t > 4.2) { g.phase = 0; g.cd = 6.5; }
      }
    } else if (a.gimmick === 'crane' && !run.endless) {
      run.gim = run.gim || { cd: 4.5, x: 0, y: 0, t: 0, phase: 0 };
      const g = run.gim;
      if (g.phase === 0) {
        g.cd -= dt;
        if (g.cd <= 0) {
          g.phase = 1; g.t = 0;
          g.x = clamp(p.x + p.vx * 0.25, 90, G.W - 90);
          g.y = clamp(p.y + p.vy * 0.25, 90, G.H - 90);
          CR.S.play('swish');
        }
      } else if (g.phase === 1) {
        g.t += dt;
        if (g.t > 1.15) {
          g.phase = 0; g.cd = 6.5;
          G.ring(g.x, g.y, 90, '#FF8A00', 0.5, 9);
          G.puff(g.x, g.y, 12, '#C9BBA0');
          G.cam.shake = Math.max(G.cam.shake, 2.4);
          CR.S.play('boom');
          if (Math.hypot(p.x - g.x, p.y - g.y) < 92 + p.r) G.damagePlayer(15, g.x, g.y);
        }
      }
    }
    // static pads tick
    if (run.pads && run.pads.length) {
      for (let i = run.pads.length - 1; i >= 0; i--) {
        const pd = run.pads[i];
        pd.t += dt;
        pd.tick -= dt;
        if (pd.tick <= 0) {
          pd.tick = 0.55;
          for (const e of G.ents) {
            if (e.dead || (e.kind !== 'enemy' && e.kind !== 'boss')) continue;
            if (Math.hypot(e.x - pd.x, e.y - pd.y) < pd.r + e.r) {
              G.hitEnemy(e, pd.dmg, { noHitstop: true, from: { x: pd.x, y: pd.y }, kb: 0.3 });
              if (e.kind === 'enemy') e.stun = Math.max(e.stun, 0.12);
            }
          }
        }
        if (pd.t > pd.life) run.pads.splice(i, 1);
      }
    }
  };

  G.updateDailyHazards = function (dt) {
    const run = G.run;
    if (!run || !run.daily || !run.daily.mods.includes('fire')) return;
    run.fireT = (run.fireT == null ? 6.5 : run.fireT - dt);
    if (run.fireT <= 0) {
      run.fireT = 9;
      const p = G.player;
      G.firePits = G.firePits || [];
      G.firePits.push({ x: p.x, y: p.y, t: 0, warn: 1.15, burn: 2.2, r: 72 });
    }
    if (G.firePits) {
      for (let i = G.firePits.length - 1; i >= 0; i--) {
        const f = G.firePits[i];
        f.t += dt;
        const burning = f.t > f.warn;
        if (burning && Math.random() < dt * 22) G.spark(f.x + rnd(-f.r, f.r) * 0.8, f.y + rnd(-20, 10), 1, '#FF7A2F', 90);
        if (burning) {
          const p = G.player;
          if (p && Math.hypot(p.x - f.x, p.y - f.y) < f.r) G.burnPlayer(10 * dt);
          for (const e of G.ents) {
            if (e.dead || e.kind === 'player') continue;
            if (Math.hypot(e.x - f.x, e.y - f.y) < f.r) {
              e.hp -= 11 * dt;
              if (e.hp <= 0) G.killEnemy(e);
            }
          }
        }
        if (f.t > f.warn + f.burn) G.firePits.splice(i, 1);
      }
    }
  };

  G.updateCam = function (dt) {
    const p = G.player;
    if (!p) return;
    const v = G.view, scale = v.scale || 1;
    const bandTop = v.top || 0, bandBot = v.bot || v.h;
    // the frame puts the fighter a little below the middle of the band, so the space
    // above him (where enemies and bosses come from) is what fills the screen
    const bias = (G.lookPx() - v.cy) / scale;
    const boss = G.ents.find((e) => e.kind === 'boss' && !e.dead);
    let tx = p.x, ty = p.y - bias;
    if (boss) {
      // frame both fighters, weighted to the player, centred on the band
      tx = p.x * 0.66 + boss.x * 0.34;
      ty = p.y * 0.60 + (boss.y - boss.def.h * 0.45) * 0.40;
    }
    // never let the fighter's feet sink behind [회피] / [타격]
    const low = boss && boss.y > p.y ? boss : p;
    let maxSy = bandBot - 12;
    const ctl = G.ctrlRect;
    if (ctl) {
      const sx = (low.x - G.cam.x) * scale + v.w / 2;
      if (sx > ctl.x - 24 && sx < ctl.x + ctl.w + 24) maxSy = Math.min(maxSy, ctl.y - 10);
    }
    const feetSy = (low.y - ty) * scale + v.cy;
    if (feetSy > maxSy) ty += (feetSy - maxSy) / scale;
    // and the tallest head on screen must stay below the HUD / boss bar
    const topWorld = boss ? Math.min(p.y - 112, boss.y - boss.def.h) : p.y - 112;
    const headSy = (topWorld - ty) * scale + v.cy;
    const minSy = bandTop + 8;
    if (headSy < minSy) ty -= (minSy - headSy) / scale;
    G.cam.x = lerp(G.cam.x, tx, Math.min(1, dt * 7));
    G.cam.y = lerp(G.cam.y, ty, Math.min(1, dt * 7));
    G.clampCam();
    if (G.cam.shake > 5) G.cam.shake = 5;
    if (G.cam.shake > 0) {
      G.cam.shake = Math.max(0, G.cam.shake - dt * 36);
    }
  };

  G.updatePlayer = function (dt, dtRaw) {
    const p = G.player;
    if (!p || p.hp <= 0) return;
    if (p.iframe > 0) p.iframe -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.flash > 0) p.flash -= dtRaw;
    if (p.hurtT > 0) p.hurtT -= dtRaw;
    if (p.justT > 0) { p.justT -= dtRaw; }
    if (p.charging) p.charge = Math.min(1, (p.charge || 0) + dtRaw * 1.05);
    if (p.auraT > 0) p.auraT -= dt;
    if (p.auraMax && p.aura < p.auraMax && p.auraT <= 0) {
      p.auraT = p.auraCd || 8;
      p.aura++;
    }
    if (p.castFlash > 0) p.castFlash -= dtRaw;
    if (p.comboTimer > 0) { p.comboTimer -= dt; if (p.comboTimer <= 0) { p.comboCount = 0; p.heat = 0; } }
    const mv = G.inputVec();
    if (mv.len > 0.12) {
      if (!p.atk && p.dashT <= 0) p.facing = Math.atan2(mv.y, mv.x);
    }
    // dash
    if (p.dashT > 0) {
      p.dashT -= dt;
      const sp = p.dashDist / 0.19;
      p.vx = p.dashDX * sp; p.vy = p.dashDY * sp;
      p.trail.push({ x: p.x, y: p.y, t: 0 });
      if (p.dashT <= 0) { p.st = 'idle'; p.vx *= 0.2; p.vy *= 0.2; }
    } else if (p.st === 'attack' && p.atk) {
      const a = p.atk;
      a.t += dt;
      const t0 = a.windup, t1 = a.windup + a.active, t2 = t1 + a.recover;
      if (!a.hit && a.t >= t0) {
        a.hit = true;
        if (a.step === 3) G.resolveHeavy(); else G.resolvePunch();
      }
      if (a.t >= t1 + a.recover * 0.55 && a.queued && a.step < 2) {
        const nx = a.step + 1;
        p.st = 'idle'; p.atk = null;
        G.doPunch(nx);
        return;
      }
      if (a.t >= t2) {
        p.st = 'idle'; p.atk = null;
        p.combo = 0;
      }
      p.vx *= Math.pow(0.001, dt);
      p.vy *= Math.pow(0.001, dt);
    } else {
      const sp = p.speed * (mv.len > 1 ? 1 : mv.len);
      const ax = mv.len ? mv.x * sp : 0, ay = mv.len ? mv.y * sp : 0;
      p.vx = lerp(p.vx, ax, Math.min(1, dt * 16));
      p.vy = lerp(p.vy, ay, Math.min(1, dt * 16));
    }
    if (p.holdT > 0) { }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = clamp(p.x, 62, G.W - 62); p.y = clamp(p.y, 62, G.H - 62);
    p.trail = p.trail.filter((t) => (t.t += dtRaw) < 0.2);
    const skU = G.skillCounts();
    // static pads: the ground you run over stays charged
    if (skU.static) {
      p.padCd = (p.padCd || 0) - dt;
      const moving = Math.hypot(p.vx, p.vy) > 70;
      if (moving && p.padCd <= 0) {
        p.padCd = 0.4;
        const evo = G.skEvo('static');
        G.run.pads.push({ x: p.x, y: p.y, r: 48, t: 0, life: evo ? 3.2 : 2.0, tick: 0, dmg: p.char.dmg[1] * p.dmgMul * 0.24 * G.skPow('static'), col: '#5AD7FF' });
        if (G.run.pads.length > (evo ? 5 : 3)) G.run.pads.shift();
      }
    }
    // chain hook: yank a far enemy into punching range
    if (skU.hook) {
      p.hookCd = (p.hookCd == null ? 2.5 : p.hookCd) - dt;
      if (p.hookCd <= 0) {
        p.hookCd = G.skEvo('hook') ? 2.2 : 3.5;
        const n = G.skEvo('hook') ? 2 : 1;
        const used = [];
        for (let i = 0; i < n; i++) {
          let best = null, bd = 340;
          for (const e of G.ents) {
            if (e.dead || used.includes(e) || e.kind !== 'enemy') continue;
            const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
            if (d < bd && d > 90) { bd = d; best = e; }
          }
          if (!best) break;
          used.push(best);
          const ang = Math.atan2(best.y - p.y, best.x - p.x);
          G.lightning(best.x, best.y - 46, p.x, p.y - 46, '#8C96A0');
          const want = Math.max(70, bd - 120);
          best.x = clamp(p.x + Math.cos(ang) * want, 58, G.W - 58);
          best.y = clamp(p.y + Math.sin(ang) * want, 58, G.H - 58);
          G.hitEnemy(best, p.char.dmg[1] * p.dmgMul * 0.25 * G.skPow('hook'), { from: p, noHitstop: true, kb: 0.4 });
          if (best.kind === 'enemy') best.stun = Math.max(best.stun, 0.35);
          G.ring(best.x, best.y, 22, '#C9C4C0', 0.3, 4);
        }
      }
    }
  };

  G.tickFx = function (dt) {
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i];
      f.t += dt;
      if (f.k === 'p') {
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.vy += (f.grav || 300) * dt;
        f.vx *= Math.pow(0.35, dt);
      }
      if (f.t >= f.life) G.fx.splice(i, 1);
    }
    for (let i = G.pops.length - 1; i >= 0; i--) {
      const q = G.pops[i];
      q.t += dt; q.y += q.vy * dt; q.vy *= Math.pow(0.12, dt);
      if (q.t >= q.life) G.pops.splice(i, 1);
    }
  };

  G.updateEnts = function (dt, dtRaw) {
    const p = G.player;
    for (let i = G.ents.length - 1; i >= 0; i--) {
      const e = G.ents[i];
      if (e.flash > 0) e.flash -= dtRaw;
      if (e.dead) {
        e.deadT -= dtRaw;
        e.x += e.vx * dt * 0.4; e.y += e.vy * dt * 0.4;
        e.vx *= 0.9; e.vy *= 0.9;
        if (e.deadT <= 0) G.ents.splice(i, 1);
        continue;
      }
      if (e.hurtT > 0) e.hurtT -= dtRaw;
      if (e.burn) { e.burn.t -= dt; e.hp -= e.burn.dps * dt; if (e.hp <= 0) { G.killEnemy(e); continue; } if (e.burn.t <= 0) e.burn = null; }
      if (e.poison) {
        e.poison.t -= dt;
        e.hp -= e.poison.dps * dt;
        if (Math.random() < dt * 8) G.spark(e.x + rnd(-10, 10), e.y - rnd(20, 70), 1, '#8BE04E', 60);
        if (e.hp <= 0) { G.killEnemy(e); continue; }
        if (e.poison.t <= 0) e.poison = null;
      }
      if (e.slow > 0) e.slow -= dt;
      if (e.stun > 0) { e.stun -= dt; }
      const spdM = (e.slow > 0 ? 0.55 : 1) * (e.stun > 0 ? 0.2 : 1) * (G.run.daily && G.run.daily.mods.includes('crowd') ? 0.92 : 1) * (G.run.daily && G.run.daily.mods.includes('fast') ? 1.2 : 1);
      if (e.summonCd > 0) e.summonCd -= dt;
      if (e.kind === 'boss') G.updateBoss(e, dt, dtRaw, spdM);
      else G.updateEnemy(e, dt, dtRaw, spdM);
      // integrate movement + friction
      e.x += e.vx * dt; e.y += e.vy * dt;
      const fr = Math.pow(0.0025, dt);
      e.vx *= fr; e.vy *= fr;
      e.x = clamp(e.x, 58, G.W - 58); e.y = clamp(e.y, 58, G.H - 58);
      // separation
      for (const o of G.ents) {
        if (o === e || o.dead) continue;
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), min = e.r + o.r;
        if (d > 0.01 && d < min) {
          const push = (min - d) / d * 0.5;
          e.x += dx * push; e.y += dy * push;
        }
      }
      if (e.tel) {
        e.tel.t += dt;
        if (e.tel.t >= e.tel.dur) {
          e.tel.landed = true;
        }
      }
    }
  };

  G.enemyTargetDist = function (e) {
    return Math.hypot(e.x - G.player.x, e.y - G.player.y) - e.r;
  };

  G.updateEnemy = function (e, dt, dtRaw, spdM) {
    const p = G.player, d = e.def;
    if (e.st === 'spawn') {
      e.stT -= dtRaw;
      if (e.stT <= 0) { e.st = 'idle'; e.cd = rnd(0.25, 0.8); }
      return;
    }
    e.enterT = Math.max(0, (e.enterT || 0) - dtRaw);
    const dist = G.enemyTargetDist(e);
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    if (!e.tel && e.st !== 'strike' && e.st !== 'recover' && e.hurtT <= 0) e.facing = lerp(e.facing, ang, Math.min(1, dt * 6));

    if (e.st === 'idle') {
      e.cd -= dt;
      // approach / spacing
      let desired = d.range ? d.range : (e.r + 30);
      let move = 0;
      if (dist > desired + 10) move = 1;
      else if (dist < desired - 30 && d.range) move = -1;
      else if (!d.range && dist < desired - 20) move = -0.4;
      const sp = d.speed * spdM * (e.enterT > 0 ? 1.45 : 1);   // jog in from the edge, then fight at normal pace
      e.vx = lerp(e.vx, Math.cos(ang) * sp * move, Math.min(1, dt * 6));
      e.vy = lerp(e.vy, Math.sin(ang) * sp * move, Math.min(1, dt * 6));
      // flying hover
      if (d.fly) { e.vy += Math.sin(G.time * 3 + e.orbit) * 6; }
      const canAct = e.cd <= 0 && G.inView(e.x, e.y, 30);
      if (!G.inView(e.x, e.y, 30) && e.cd <= 0) { /* wait off-screen: no attack */ }
      if (canAct) e.cd -= 0;
      if (canAct && (d.range ? dist < d.range + 60 : dist < d.reach + e.r + 26)) {
        G.beginTele(e, dt);
      }
      if (canAct && dist < d.reach + e.r + 26) { /* in range */ }
      return;
    }
    if (e.st === 'tele') {
      e.tel.t += 0;
      e.vx *= Math.pow(0.0001, dt); e.vy *= Math.pow(0.0001, dt);
      if (e.tel.landed) {
        e.tel = Object.assign(e.tel, { fired: true });
        G.executeEnemyAttack(e);
      }
      return;
    }
    if (e.st === 'strike') {
      // runner dash / brute shockwave travel
      e.stT -= dt;
      if (e.st === 'strike' && e.dash > 0) {
        e.vx = Math.cos(e.facing) * d.dash * spdM;
        e.vy = Math.sin(e.facing) * d.dash * spdM;
        if (dist < e.r + 30 && !e.hitLanded) {
          e.hitLanded = true;
          G.damagePlayer(d.dmg, e.x, e.y);
        }
      }
      if (e.stT <= 0) { e.st = 'recover'; e.stT = 0.55; e.tel = null; }
      return;
    }
    if (e.st === 'recover') {
      e.stT -= dt;
      if (e.stT <= 0) { e.st = 'idle'; e.cd = d.cd * rnd(0.85, 1.2); }
      return;
    }
  };

  G.beginTele = function (e, dt) {
    const p = G.player, d = e.def;
    if (!G.inView(e.x, e.y, 30)) { G.qa.offscreenTele++; e.cd = 0.4; return; }
    const budget = 2 + (G.run && G.run.arenaIdx >= 2 ? 1 : 0);
    let live = 0;
    for (const o of G.ents) if (!o.dead && o.tel) live++;
    if (live >= budget) { e.cd = 0.4; return; }
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    e.st = 'tele';
    e.hitLanded = false;
    if (e.type === 'runner') {
      e.tel = { kind: 'lane', t: 0, dur: d.tele, ang, len: 340, w: 46, fired: false };
      e.facing = ang;
    } else if (e.type === 'bomber') {
      const lead = 0.55;
      const tx = p.x + p.vx * lead * 0.5, ty = p.y + p.vy * lead * 0.5;
      e.tel = { kind: 'circle', t: 0, dur: d.tele, x: tx, y: ty, r: 62, fired: false };
    } else if (e.type === 'drone') {
      e.tel = { kind: 'sight', t: 0, dur: d.tele, ang, fired: false };
      e.facing = ang;
    } else if (e.type === 'brute') {
      e.tel = { kind: 'circle', t: 0, dur: d.tele, x: e.x + Math.cos(ang) * 60, y: e.y + Math.sin(ang) * 60, r: 104, fired: false };
      e.facing = ang;
    } else {
      e.tel = { kind: 'arc', t: 0, dur: d.tele, ang, r: d.reach + 24, arc: d.arc || 1.2, fired: false };
      e.facing = ang;
    }
    CR.S.play('swish');
  };

  G.executeEnemyAttack = function (e) {
    const p = G.player, d = e.def, t = e.tel;
    e.st = 'strike'; e.stT = 0.35;
    if (!G.inView(e.x, e.y, 40)) { G.qa.offscreenAttacks++; e.st = 'recover'; e.stT = 0.4; return; }
    if (t.kind === 'lane') {
      e.dash = d.dash; e.stT = 0.42;
      e.hitLanded = false;
      G.fx.push({ k: 'lane', x: e.x, y: e.y, ang: e.facing, len: 330, life: 0.2, t: 0, col: '#FF5A5A' });
      return;
    }
    if (t.kind === 'circle') {
      e.stT = 0.5;
      if (e.type === 'bomber') {
        G.projs.push({ hostile: true, kind: 'bomb', x: e.x, y: e.y - 40, tx: t.x, ty: t.y, t: 0, dur: 0.55, sx: e.x, sy: e.y - 40, r: 10 });
      } else {
        setTimeoutQ(() => {
          G.ring(t.x, t.y, t.r, '#FF8A00', 0.4, 7);
          G.puff(t.x, t.y, 10, '#C9BBA0');
          G.cam.shake = Math.max(G.cam.shake, 1.2);
          if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + p.r) G.damagePlayer(d.dmg, t.x, t.y);
          CR.S.play('boom');
        }, 0.28);
      }
      return;
    }
    if (t.kind === 'sight') {
      e.stT = 0.6;
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      for (let i = 0; i < 2; i++) {
        setTimeoutQ(() => {
          const a2 = ang + rnd(-0.04, 0.04);
          G.projs.push({ hostile: true, kind: 'bullet', x: e.x, y: e.y - 40, vx: Math.cos(a2) * 470, vy: Math.sin(a2) * 470, t: 0, life: 1.6, r: 7, dmg: d.dmg });
          CR.S.play('gun');
        }, i * 0.16);
      }
      return;
    }
    // arc swing
    e.stT = 0.3;
    G.fx.push({ k: 'swing', x: e.x, y: e.y, ang: e.facing, r: d.reach + 20, life: 0.16, t: 0, col: '#FF9C9C' });
    const dd = Math.hypot(p.x - e.x, p.y - e.y) - p.r;
    if (dd < d.reach + 20 && Math.abs(G.angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.facing)) < (d.arc || 1.2) / 2 + 0.12)
      G.damagePlayer(d.dmg, e.x, e.y);
    CR.S.play('swish');
  };

  /* deferred actions in game time */
  G.timers = [];
  function setTimeoutQ(fn, sec) { G.timers.push({ fn, t: sec }); }
  G.updateTimers = function (dt) {
    for (let i = G.timers.length - 1; i >= 0; i--) {
      G.timers[i].t -= dt;
      if (G.timers[i].t <= 0) { const f = G.timers[i].fn; G.timers.splice(i, 1); f(); }
    }
  };

  /* ---------------- bosses ---------------- */
  G.updateBoss = function (e, dt, dtRaw, spdM) {
    const p = G.player, d = e.def;
    if (e.st === 'spawn') {
      e.stT -= dtRaw;
      if (e.stT <= 0) { e.st = 'idle'; e.cd = 0.8; }
      if (Math.random() < dtRaw * 8) G.puff(e.x + rnd(-30, 30), e.y, 2, '#F4E9D2');
      return;
    }
    if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
      e.phase = 2;
      e.rage = true;
      e.cd = Math.min(e.cd, 0.5);
      G.slowmo = 0.5; G.timeScale = 0.36;
      G.banner = { text: '2 PHASE', sub: e.def.name + ' 격노', t: 1.5, col: '#FF3B5C', boss: true };
      G.cam.shake = Math.max(G.cam.shake, 4.4);
      G.popup(e.x, e.y - d.h * 1.05, '2페이즈!', '#FF3B5C', 30, 1.3);
      G.ring(e.x, e.y, 80, '#FF3B5C', 0.7, 10);
      G.spark(e.x, e.y - 50, 24, '#FF3B5C', 360);
      // shove everyone back, no cheap damage
      for (const o of G.ents) {
        if (o.dead || o === e) continue;
        const dx = o.x - e.x, dy = o.y - e.y, dd = Math.hypot(dx, dy) || 1;
        o.vx += (dx / dd) * 340; o.vy += (dy / dd) * 340;
      }
      const pd = Math.hypot(p.x - e.x, p.y - e.y) || 1;
      p.vx += ((p.x - e.x) / pd) * 300; p.vy += ((p.y - e.y) / pd) * 300;
      CR.S.play('roar');
    }
    const dist = G.enemyTargetDist(e);
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    if (e.st === 'idle') {
      e.cd -= dt * (e.rage ? 1.5 : 1);
      const sp = d.speed * spdM;
      const want = e.type === 'rip' ? 260 : (e.type === 'queen' ? 150 : (e.type === 'crane' ? 120 : 90));
      const mv = dist > want ? 1 : dist < want - 80 ? -0.5 : 0;
      e.vx = lerp(e.vx, Math.cos(ang) * sp * mv, Math.min(1, dt * 4));
      e.vy = lerp(e.vy, Math.sin(ang) * sp * mv, Math.min(1, dt * 4));
      if (!e.tel) e.facing = lerp(e.facing, ang, Math.min(1, dt * 4));
      if (e.cd <= 0) {
        if (!G.inView(e.x, e.y, 60)) { e.cd = 0.5; return; }
        G.bossAttack(e, dt);
      }
      return;
    }
    if (e.st === 'tele') {
      if (e.tel.landed) { e.tel.fired = true; G.bossExecute(e); }
      return;
    }
    if (e.st === 'strike') {
      e.stT -= dt;
      if (e.dash > 0) {
        e.vx = Math.cos(e.facing) * e.dash * spdM;
        e.vy = Math.sin(e.facing) * e.dash * spdM;
        if (!e.hitLanded && Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r + 14) {
          e.hitLanded = true;
          G.damagePlayer(G.BOSS_DMG[e.type] || 16, e.x, e.y);
        }
        if (Math.random() < dt * 30) G.puff(e.x, e.y, 1, '#D9C9AE');
      }
      if (e.stT <= 0) { e.st = 'recover'; e.stT = 0.5; e.tel = null; e.dash = 0; }
      return;
    }
    if (e.st === 'recover') {
      e.stT -= dt;
      if (e.stT <= 0) { e.st = 'idle'; e.cd = (e.rage ? 0.7 : 1.1); if (Math.random() < 0.5) G.bossSummon(e); }
      return;
    }
  };

  G.bossAttack = function (e, dt) {
    const p = G.player, ang = Math.atan2(p.y - e.y, p.x - e.x);
    const ph2 = e.phase === 2;
    e.pattern++;
    e.facing = ang;
    e.st = 'tele';
    if (e.type === 'jo') {
      const pat = e.pattern % 3;
      if (pat === 0) {
        e.tel = { kind: 'bossLane', t: 0, dur: ph2 ? 0.58 : 0.85, ang, len: 900, w: 90, fired: false, dash: 560 };
      } else if (pat === 1) {
        e.tel = { kind: 'bossArc', t: 0, dur: ph2 ? 0.48 : 0.7, ang, r: 132, arc: ph2 ? 3.0 : 2.6, fired: false };
      } else {
        const pts = [[p.x, p.y]];
        if (ph2) pts.push([p.x + rnd(-150, 150), p.y + rnd(-150, 150)]);
        e.tel = { kind: 'bossCircles', t: 0, dur: 0.8, pts, r: 70, fired: false };
      }
    } else if (e.type === 'rip') {
      const pat = e.pattern % 3;
      if (pat === 0) {
        e.tel = { kind: 'bossFan', t: 0, dur: ph2 ? 0.58 : 0.8, ang, n: ph2 ? 9 : 5, spread: 1.65, fired: false };
      } else if (pat === 1) {
        e.tel = { kind: 'bossBurst', t: 0, dur: 0.75, n: ph2 ? 16 : 9, fired: false };
      } else {
        e.tel = { kind: 'bossCircles', t: 0, dur: 0.7, pts: [[p.x, p.y]], r: 78, fired: false };
      }
      if (ph2 && e.pattern % 4 === 0) {
        // blink to the other side before the fan lands — always inside the frame
        const vr = G.viewRect(), dd = 250;
        e.x = clamp(p.x + (Math.random() < 0.5 ? -dd : dd), Math.max(80, vr.x + 90), Math.min(G.W - 80, vr.x + vr.w - 90));
        e.y = clamp(p.y - 200, Math.max(80, vr.y + 90), Math.min(G.H - 80, vr.y + vr.h - 120));
        G.ring(e.x, e.y, 40, '#FF7BD5', 0.4, 5);
        e.tel.ang = Math.atan2(p.y - e.y, p.x - e.x);
        e.facing = e.tel.ang;
      }
    } else if (e.type === 'queen') {
      const pat = ph2 ? e.pattern % 4 : e.pattern % 3;
      if (pat === 0) {
        e.tel = { kind: 'bossArc', t: 0, dur: ph2 ? 0.5 : 0.66, ang, r: ph2 ? 175 : 158, arc: 2.5, fired: false };
      } else if (pat === 1) {
        e.tel = { kind: 'bossLane', t: 0, dur: ph2 ? 0.6 : 0.8, ang, len: 560, w: 74, fired: false, dash: ph2 ? 760 : 660 };
      } else if (pat === 2) {
        e.tel = { kind: 'bossBurst', t: 0, dur: 0.8, n: ph2 ? 18 : 10, pink: true, fired: false };
      } else {
        // blink, then both sides get lashed
        const vr2 = G.viewRect();
        e.x = clamp(p.x - Math.cos(ang) * 210, Math.max(80, vr2.x + 90), Math.min(G.W - 80, vr2.x + vr2.w - 90));
        e.y = clamp(p.y - Math.sin(ang) * 210, Math.max(80, vr2.y + 90), Math.min(G.H - 80, vr2.y + vr2.h - 120));
        G.ring(e.x, e.y, 46, '#B07BFF', 0.4, 6);
        const ang2 = Math.atan2(p.y - e.y, p.x - e.x);
        e.facing = ang2;
        e.tel = { kind: 'bossArc', t: 0, dur: 0.55, ang: ang2, r: 190, arc: 3.4, fired: false, twin: true };
      }
    } else if (e.type === 'crane') {
      const pat = ph2 ? e.pattern % 4 : e.pattern % 3;
      if (pat === 0) {
        const pts = [[p.x, p.y]];
        if (ph2) pts.push([p.x + rnd(-120, 120), p.y + rnd(-120, 120)]);
        e.tel = { kind: 'bossSlam', t: 0, dur: ph2 ? 0.7 : 0.95, r: 130, pts, hook: true, fired: false };
      } else if (pat === 1) {
        e.tel = { kind: 'bossCircles', t: 0, dur: 0.9, pts: [[p.x, p.y], [p.x + rnd(-180, 180), p.y + rnd(-180, 180)], [p.x + rnd(-180, 180), p.y + rnd(-180, 180)]], r: 72, crates: true, fired: false };
      } else if (pat === 2) {
        e.tel = { kind: 'bossLane', t: 0, dur: ph2 ? 0.65 : 0.9, ang, len: 760, w: 128, fired: false, dash: 470 };
      } else {
        const pts = [];
        for (let i = 0; i < 3; i++) pts.push([p.x + Math.cos(i * 2.1) * 150, p.y + Math.sin(i * 2.1) * 110]);
        e.tel = { kind: 'bossSlam', t: 0, dur: 0.8, r: 170, pts, hook: true, fired: false };
      }
    } else {
      const pat = e.pattern % 3;
      if (pat === 0) {
        e.tel = { kind: 'bossSlam', t: 0, dur: ph2 ? 0.68 : 0.95, r: 190, fired: false };
      } else if (pat === 1) {
        e.tel = { kind: 'bossLane', t: 0, dur: ph2 ? 0.6 : 0.9, ang, len: 700, w: 120, fired: false, dash: 620 };
      } else {
        e.tel = { kind: 'bossArc', t: 0, dur: 0.6, ang, r: 165, arc: 3.4, fired: false, twin: ph2 };
      }
    }
    CR.S.play('boss');
  };

  G.BOSS_DMG = { jo: 20, rip: 14, queen: 15, crane: 19, king: 18 };

  G.bossExecute = function (e) {
    const p = G.player, t = e.tel;
    if (!G.inView(e.x, e.y, 80)) { G.qa.offscreenAttacks++; e.st = 'recover'; e.stT = 0.5; return; }
    const bd = G.BOSS_DMG[e.type] || 16;
    e.st = 'strike'; e.stT = 0.4;
    if (t.kind === 'bossLane') {
      e.dash = t.dash || 560; e.stT = 0.62; e.hitLanded = false;
      G.fx.push({ k: 'lane', x: e.x, y: e.y, ang: e.facing, len: t.len || 900, life: 0.25, t: 0, col: '#FF3B5C', thick: true });
      G.cam.shake = Math.max(G.cam.shake, 2.0);
      return;
    }
    if (t.kind === 'bossArc') {
      const R = t.r || 150, arc = t.arc || 2.6;
      const swing = () => {
        G.ring(e.x + Math.cos(e.facing) * R * 0.5, e.y + Math.sin(e.facing) * R * 0.4, R * 0.5, '#FFB347', 0.4, 8);
        G.rays(e.x + Math.cos(e.facing) * 40, e.y - 30, '#FFD23F', 12, 64);
        G.spark(e.x + Math.cos(e.facing) * R * 0.6, e.y - 20, 14, '#FFB347', 300);
        G.cam.shake = Math.max(G.cam.shake, 2.8);
        CR.S.play('swish');
        const dd = Math.hypot(p.x - e.x, p.y - e.y);
        if (dd < R + p.r && Math.abs(G.angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.facing)) < arc / 2 + 0.1) G.damagePlayer(e.type === 'queen' ? bd - 2 : bd, e.x, e.y);
      };
      swing();
      if (t.twin) G.timers.push({ t: 0.24, fn: swing });
      return;
    }
    if (t.kind === 'bossSlam') {
      const pts = t.pts && t.pts.length ? t.pts : [[e.x, e.y]];
      pts.forEach((pt, i) => {
        const run = () => {
          const R = t.r || 170;
          G.ring(pt[0], pt[1], R * 0.6, '#FFB347', 0.4, 8);
          G.rays(pt[0], pt[1], '#FFD23F', 12, 70);
          G.spark(pt[0], pt[1] - 10, 16, '#C9BBA0', 340);
          G.puff(pt[0], pt[1], 8, '#C9BBA0');
          G.cam.shake = Math.max(G.cam.shake, 3.0);
          if (Math.hypot(p.x - pt[0], p.y - pt[1]) < R + p.r) G.damagePlayer(bd, pt[0], pt[1]);
          CR.S.play('boom');
        };
        if (i === 0) run(); else G.timers.push({ t: i * 0.2, fn: run });
      });
      if (e.type === 'king') {
        // the champion's slam keeps rolling outward in rings
        for (let i = 1; i <= 2; i++) {
          G.timers.push({
            t: i * 0.35, fn: () => {
              G.ring(e.x, e.y, 130 + i * 90, '#FFD23F', 0.4, 6);
              const dd = Math.hypot(p.x - e.x, p.y - e.y);
              if (dd > i * 90 - 40 && dd < i * 90 + 80) G.damagePlayer(12, e.x, e.y);
            }
          });
        }
      }
      return;
    }
    if (t.kind === 'bossFan') {
      const fire = () => {
        for (let i = 0; i < t.n; i++) {
          const a = t.ang + (i - (t.n - 1) / 2) * (t.spread / (t.n - 1));
          G.projs.push({ hostile: true, kind: 'bullet', x: e.x, y: e.y - 60, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, t: 0, life: 1.8, r: 8, dmg: 9, pink: true });
        }
        CR.S.play('gun');
      };
      fire();
      if (e.phase === 2) G.timers.push({ t: 0.22, fn: fire });
      return;
    }
    if (t.kind === 'bossBurst') {
      const n = t.n, off = Math.random() * TAU;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU;
        G.projs.push({ hostile: true, kind: 'bullet', x: e.x, y: e.y - 60, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, t: 0, life: 2.0, r: 8, dmg: 8, pink: true });
      }
      G.ring(e.x, e.y, 50, t.pink ? '#B07BFF' : '#FF7BD5', 0.4, 5);
      CR.S.play('gun');
      return;
    }
    if (t.kind === 'bossCircles') {
      t.pts.forEach((pt, i) => {
        G.timers.push({
          t: 0.3 + i * 0.25, fn: () => {
            if (t.crates) {
              // crane crates: a real bomb falls onto the marked spot
              G.projs.push({ hostile: true, kind: 'bomb', x: e.x, y: e.y - 60, tx: pt[0], ty: pt[1], t: 0, dur: 0.45, sx: e.x, sy: e.y - 60, r: 10, dmg: 16 });
              return;
            }
            G.ring(pt[0], pt[1], t.r, '#FF8A00', 0.4, 7);
            G.puff(pt[0], pt[1], 10, '#C9BBA0');
            if (Math.hypot(p.x - pt[0], p.y - pt[1]) < t.r + p.r) G.damagePlayer(14, pt[0], pt[1]);
            G.cam.shake = Math.max(G.cam.shake, 1.6);
            CR.S.play('boom');
          }
        });
      });
      return;
    }
    e.st = 'recover'; e.stT = 0.5;
  };

  G.bossSummon = function (e) {
    if (e.summonCd > 0) return;
    const n = e.phase === 2 ? 2 : 1;
    if (G.aliveEnemies() > 7) return;
    const minion = { rip: 'drone', king: 'runner', queen: 'runner', crane: 'thug', jo: 'thug' }[e.type] || 'thug';
    for (let i = 0; i < n; i++) G.spawnEnemy(minion, G.spawnPoint());
    e.summonCd = 6;
    G.popup(e.x, e.y - e.def.h * 0.9, '호출!', '#FFB347', 18, 0.8);
  };

  /* ---------------- projectiles ---------------- */
  G.updateProjs = function (dt) {
    const p = G.player;
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const q = G.projs[i];
      q.t += dt;
      if (q.kind === 'bomb') {
        const k = q.t / q.dur;
        q.x = lerp(q.sx, q.tx, k); q.y = lerp(q.sy, q.ty, k) - Math.sin(k * Math.PI) * 90;
        if (q.t >= q.dur) {
          G.projs.splice(i, 1);
          G.ring(q.tx, q.ty, 62, '#FF8A00', 0.4, 7);
          G.puff(q.tx, q.ty, 10, '#C9BBA0');
          if (Math.hypot(p.x - q.tx, p.y - q.ty) < 62 + p.r) G.damagePlayer(12, q.tx, q.ty);
          CR.S.play('boom');
        }
        continue;
      }
      if (q.kind === 'bullet') {
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.t > q.life || q.x < 0 || q.y < 0 || q.x > G.W || q.y > G.H) { G.projs.splice(i, 1); continue; }
        if (Math.hypot(p.x - q.x, p.y - q.y) < q.r + p.r) {
          G.projs.splice(i, 1);
          G.damagePlayer(q.dmg, q.x, q.y);
        }
      }
    }
  };

  /* ---------------- wave state ---------------- */
  G.updateWaveState = function (dtRaw) {
    if (G.mode !== 'battle') return;
    G.updateTimers(dtRaw * G.timeScale);
    const run = G.run;
    if (run.cleared) return;
    const alive = G.aliveEnemies();
    const spawning = run.spawnQueue.length > 0;
    if (run.isBossWave) {
      const boss = G.ents.find((e) => e.kind === 'boss' && !e.dead);
      if (run.bossActive && !boss && !run.bossDown) {
        run.bossDown = true;
        G.timers.push({ t: 1.3, fn: () => (run.endless ? G.endlessContinue() : G.clearArena()) });
      }
      return;
    }
    if (!spawning && alive === 0) {
      if (!run.waveClearT) run.waveClearT = 0.55;
      run.waveClearT -= dtRaw;
      if (run.waveClearT <= 0) {
        run.waveClearT = 0;
        G.onWaveClear();
      }
    }
  };

  G.onWaveClear = function () {
    const run = G.run;
    const a = G.arena();
    G.healPlayer(4);
    run.coins += 12;
    CR.S.play('clear');
    G.popup(G.player.x, G.player.y - 140, '웨이브 클리어!', '#FFD23F', 22, 1.2);
    G.ring(G.player.x, G.player.y, 70, '#FFD23F', 0.6, 6);
    run.waveKills = run.kills;
    const lastWave = !run.endless && run.waveIdx >= a.waves - 1;
    const nextIsBoss = !run.endless && run.waveIdx === a.waves - 1;
    if (nextIsBoss) {
      run.waveIdx++;
      G.beginWave();
      return;
    }
    run.picksLeft = 2;
    G.openCards();
  };

  G.openCards = function () {
    const counts = G.skillCounts();
    const pool = D.SKILLS.filter((s) => (counts[s.id] || 0) < s.max);
    const picks = [];
    const bag = [];
    pool.forEach((s) => {
      const owned = counts[s.id] || 0;
      const weight = owned ? 3 : 1;   // owned cards come back around so a third copy is reachable
      for (let i = 0; i < weight; i++) bag.push(s);
    });
    while (picks.length < 3 && bag.length) {
      const i = Math.floor(Math.random() * bag.length);
      const s = bag.splice(i, 1)[0];
      if (!picks.includes(s)) picks.push(s);
    }
    G.pendingCards = picks;
    G.mode = 'cards';
    CR.S.play('card');
    CR.UI.showCards(picks);
  };

  G.chooseCard = function (id) {
    const s = D.SKILL_BY[id];
    if (!s) return;
    const before = G.run.skills.filter((x) => x === id).length;
    G.run.skills.push(id);
    G.run.cards++;
    G.recalc(false);
    G.checkCodex('s_' + id);
    const n = before + 1;
    const evolved = n >= 3;
    CR.S.play(evolved ? 'level' : 'pick');
    const p = G.player;
    p.hp = Math.min(p.maxHp, Math.max(p.hp, p.hp + p.maxHp * 0.18));
    p.castFlash = 0.6;
    G.fx.push({ k: 'apply', life: 0.7, t: 0, col: evolved ? '#FFD23F' : s.col });
    G.ring(p.x, p.y, 56, evolved ? '#FFD23F' : s.col, 0.6, 6);
    G.rays(p.x, p.y - 40, evolved ? '#FFD23F' : s.col, 12, 70);
    if (evolved) {
      G.run.evos = (G.run.evos || 0) + 1;
      G.meta.total.evos++;
      if (!G.meta.ach.includes('evo1')) G.award('evo1');
      if (G.meta.total.evos >= 5 && !G.meta.ach.includes('evo5')) G.award('evo5');
      if (G.run.evos >= 3 && !G.meta.ach.includes('evoall')) G.award('evoall');
      G.checkCodex('v_' + id);
      G.popup(p.x, p.y - 150, '진화! ' + s.evo, '#FFD23F', 26, 1.5);
      G.cam.shake = Math.max(G.cam.shake, 2.2);
      CR.UI.toast('진화 — ' + s.evo, s.name + ' ×3');
    } else {
      G.popup(p.x, p.y - 150, '적용 — ' + s.name + ' ' + n, s.col, 20, 1.2);
      CR.UI.toast('적용 — ' + s.name, (s.cur || '') + ' · ' + n + '중첩');
    }
    if (G.run.skills.length >= 8 && !G.meta.ach.includes('skill8')) G.award('skill8');
    if (G.run.skills.length >= 12 && !G.meta.ach.includes('skill12')) G.award('skill12');
    if (G.run.picksLeft > 1) {
      G.run.picksLeft--;
      G.openCards();
      CR.UI.syncHud();
      G.saveRun();
      return;
    }
    G.run.picksLeft = 0;
    G.mode = 'battle';
    G.run.waveIdx++;
    G.run.bossDown = false;
    G.beginWave();
    G.saveRun();
    CR.UI.hideCards();
    CR.UI.syncHud();
  };

  G.endlessContinue = function () {
    const run = G.run;
    run.bossActive = false;
    run.bossDown = false;
    run.coins += 90;
    G.meta.best.endless = Math.max(G.meta.best.endless || 0, run.waveIdx + 1);
    G.meta.total.maxWave = Math.max(G.meta.total.maxWave || 0, run.waveIdx + 1);
    G.meta.coins += 90;
    G.saveMeta();
    if (!G.meta.ach.includes('endless10') && run.waveIdx + 1 >= 10) G.award('endless10');
    if (!G.meta.ach.includes('endless20') && run.waveIdx + 1 >= 20) G.award('endless20');
    G.popup(G.player.x, G.player.y - 140, '웨이브 ' + (run.waveIdx + 1) + ' 돌파!', '#FFD23F', 22, 1.3);
    G.healPlayer(G.player.maxHp * 0.2);
    run.waveIdx++;
    G.beginWave();
    G.saveRun();
  };

  G.clearArena = function () {
    const run = G.run;
    run.cleared = true;
    if (run.endless) { /* handled as wave continue */ }
    CR.S.play('clear');
    CR.S.music(null);
    const a = G.arena();
    const bonus = 60 + (run.endless ? 0 : (run.arenaIdx) * 40) + Math.floor(G.time * 0.4);
    run.coins += bonus;
    run.clearBonus = bonus;
    if (!run.endless) {
      G.meta.arenaClear[a.id] = true;
      G.meta.total.clears++;
      if (a.id === 'alley') { G.meta.unlocked.volt = true; if (!G.meta.ach.includes('clear1')) G.award('clear1'); }
      if (a.id === 'roof') { G.meta.unlocked.tank = true; if (!G.meta.ach.includes('clear2')) G.award('clear2'); }
      if (a.id === 'club' && !G.meta.ach.includes('clear3')) G.award('clear3');
      if (a.id === 'dock' && !G.meta.ach.includes('clear4')) G.award('clear4');
      if (a.id === 'ring') { if (!G.meta.ach.includes('clear5')) G.award('clear5'); }
      const all = D.ARENAS.every((ar) => G.meta.arenaClear[ar.id]);
      if (all) {
        G.meta.endlessOpen = true;
        if (!G.meta.ach.includes('allarena')) G.award('allarena');
      }
      if (!run.taken && !G.meta.ach.includes('nohit')) G.award('nohit');
      if (!run.taken) G.meta.total.noHit++;
    }
    const tp = G.tpForRun(true);
    run.tp = tp;
    G.meta.tp += tp;
    G.meta.tpEarned += tp;
    G.meta.coins += run.coins;
    G.meta.total.runs++;
    if (run.daily) {
      const d = run.daily.key;
      G.meta.best.daily[d] = Math.max(G.meta.best.daily[d] || 0, run.endless ? run.waveIdx : (G.arena().waves + 1));
      if (!G.meta.ach.includes('daily')) G.award('daily');
      if (!G.meta.total.dailyDays.includes(d)) G.meta.total.dailyDays.push(d);
      if (G.meta.total.dailyDays.length >= 5 && !G.meta.ach.includes('daily5')) G.award('daily5');
    }
    G.meta.best.endless = Math.max(G.meta.best.endless, run.endless ? run.waveIdx : 0);
    G.checkTotals();
    G.saveMeta();
    G.clearRun();
    G.mode = 'result';
    CR.S.play('win');
    CR.UI.showResult(true);
  };

  G.endRun = function () {
    if (!G.run) return;
    const run = G.run;
    CR.S.music(null);
    CR.S.play('deny');
    const tp = G.tpForRun(false);
    run.tp = tp;
    G.meta.tp += tp;
    G.meta.tpEarned += tp;
    G.meta.coins += Math.floor(run.coins * 0.7);
    if (run.daily) {
      const d = run.daily.key;
      G.meta.best.daily[d] = Math.max(G.meta.best.daily[d] || 0, run.waveIdx);
    }
    G.meta.best.endless = Math.max(G.meta.best.endless, run.endless ? run.waveIdx : 0);
    G.meta.total.maxWave = Math.max(G.meta.total.maxWave || 0, run.endless ? run.waveIdx : 0);
    G.checkTotals();
    G.saveMeta();
    G.clearRun();
    G.mode = 'result';
    CR.UI.showResult(false);
  };

  G.tpForRun = function (win) {
    const run = G.run;
    if (!run) return 0;
    let tp = Math.floor(run.kills / 10) + (run.bossKills || 0) * 2 + (win ? 5 : 0);
    if (run.endless) tp += Math.floor(run.waveIdx / 3);
    if (run.daily) tp += 1;
    return Math.max(0, tp);
  };

  G.checkTotals = function () {
    const t = G.meta.total;
    if (t.kills >= 1000 && !G.meta.ach.includes('kill1000')) G.award('kill1000');
    if (t.dmg >= 5000 && !G.meta.ach.includes('dmg5k')) G.award('dmg5k');
    if (t.dmg >= 20000 && !G.meta.ach.includes('dmg20k')) G.award('dmg20k');
    if (G.meta.codex.length >= 40 && !G.meta.ach.includes('codex40')) G.award('codex40');
    if (G.meta.codex.length >= 55 && !G.meta.ach.includes('codexall')) G.award('codexall');
    if (Object.keys(G.meta.unlocked).filter((k) => G.meta.unlocked[k]).length >= 3 && !G.meta.ach.includes('allchars')) G.award('allchars');
    const gymTotal = Object.values(G.meta.gym).reduce((a, b) => a + b, 0);
    if (gymTotal >= 12 && !G.meta.ach.includes('gym12')) G.award('gym12');
  };

  /* ---------------- codex / achievements ---------------- */
  G.checkCodex = function (id) {
    if (!G.meta.codex.includes(id)) {
      G.meta.codex.push(id);
      const entry = D.CODEX.find((c) => c.id === id);
      if (entry) CR.UI.toast('도감 — ' + entry.name, '새로 발견');
      G.checkTotals();
      G.saveMeta();
    }
  };
  G.award = function (id) {
    if (G.meta.ach.includes(id)) return;
    G.meta.ach.push(id);
    const a = D.ACHIEVEMENTS.find((x) => x.id === id);
    if (a) CR.UI.toast('업적 — ' + a.name, a.desc);
    CR.S.play('coin');
    G.saveMeta();
  };

  /* ---------------- daily ---------------- */
  G.dailyOf = function (dateStr) {
    let h = 2166136261;
    const s = 'crashring:' + dateStr;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rnd2 = (n) => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return Math.abs(h) % n; };
    const arena = rnd2(G.ENDLESS);
    const mods = [];
    const bag = D.DAILY_MODS.slice();
    for (let i = 0; i < 2; i++) mods.push(bag.splice(rnd2(bag.length), 1)[0].id);
    return { key: dateStr, arena, mods };
  };
  G.todayKey = function () {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  /* ---------------- gym ---------------- */
  G.gymCost = function (id) {
    const g = D.GYM.find((x) => x.id === id);
    const lv = G.meta.gym[id] || 0;
    return Math.round(g.base * Math.pow(g.mul, lv));
  };
  G.buyGym = function (id) {
    const g = D.GYM.find((x) => x.id === id);
    const lv = G.meta.gym[id] || 0;
    if (lv >= g.max) return false;
    const cost = G.gymCost(id);
    if (G.meta.coins < cost) { CR.S.play('deny'); return false; }
    G.meta.coins -= cost;
    G.meta.gym[id] = lv + 1;
    const total = Object.values(G.meta.gym).reduce((a, b) => a + b, 0);
    if (total >= 6 && !G.meta.ach.includes('gym6')) G.award('gym6');
    G.saveMeta();
    CR.S.play('pick');
    return true;
  };

  window.CR = window.CR || {};
  CR.G = G;
})();
