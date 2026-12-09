/* CRASH RING — bootstrap, input, loop */
(function () {
  const G = CR.G, UI = CR.UI, S = CR.S;
  const $ = (s) => document.querySelector(s);
  let last = 0, acc = 0, running = false, booted = false;
  let rafHandle = 0;

  function fit() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    const app = $('#app');
    app.style.height = h + 'px';
    CR.R.resize();
    G.layout(CR.R && $('#cv').getBoundingClientRect().width, h);
  }

  function start() {
    if (booted) return; booted = true;
    CR.R.init($('#cv'));
    fit();
    G.loadMeta();
    S.setEnabled(G.meta.settings.sound !== false);
    G.layout($('#cv').getBoundingClientRect().width || window.innerWidth, window.innerHeight);
    UI.show('title');
    if (!running) { running = true; rafHandle = requestAnimationFrame(loop); }
    bindInput();
    bindActions();
  }

  function loop(ts) {
    rafHandle = requestAnimationFrame(loop);
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    try {
      G.update(dt);
      CR.R.frame();
    } catch (err) {
      window.__crashErr = String(err && err.stack || err);
      console.error(err);
    }
    acc += dt;
    if (acc > 0.1) { acc = 0; if (G.mode === 'battle' || G.mode === 'cards') UI.syncHud(); }
  }

  /* ---------------- input ---------------- */
  const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let charging = false, chargeStart = 0, holdTimer = 0, punchHeld = false;

  function setJoyUI(on, ox, oy, dx, dy) {
    const el = $('#joy');
    if (!on) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.style.left = ox + 'px';
    el.style.top = oy + 'px';
    el.querySelector('.joyKnob').style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }

  function moveVec() {
    const dead = 8;
    if (!joy.active) return { x: 0, y: 0, len: 0 };
    let dx = joy.x - joy.ox, dy = joy.y - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d < dead) return { x: 0, y: 0, len: 0 };
    const max = 58;
    const k = Math.min(1, (d - dead) / (max - dead));
    return { x: dx / d, y: dy / d, len: k };
  }

  function updateInput() {
    const v = moveVec();
    G.input.x = v.x; G.input.y = v.y; G.input.len = v.len;
    if (joy.active) setJoyUI(true, joy.ox, joy.oy, Math.max(-58, Math.min(58, joy.x - joy.ox)), Math.max(-58, Math.min(58, joy.y - joy.oy)));
    else setJoyUI(false);
  }

  const KEYS = {};
  function keyMove() {
    let x = 0, y = 0;
    if (KEYS['a'] || KEYS['arrowleft']) x -= 1;
    if (KEYS['d'] || KEYS['arrowright']) x += 1;
    if (KEYS['w'] || KEYS['arrowup']) y -= 1;
    if (KEYS['s'] || KEYS['arrowdown']) y += 1;
    const l = Math.hypot(x, y);
    if (l > 0) return { x: x / l, y: y / l, len: 1 };
    return null;
  }

  function onDown(e) {
    S.resume();
    if (G.mode !== 'battle' || G.paused) return;
    const t = e.target;
    if (t.closest('#controls') || t.closest('.hud')) return;
    const r = $('#cv').getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (joy.active) return;
    joy.active = true; joy.id = e.pointerId;
    joy.ox = x; joy.oy = y; joy.x = x; joy.y = y;
    $('#moveHint').classList.add('hidden');
    updateInput();
    try { $('#cv').setPointerCapture(e.pointerId); } catch (err) { }
  }
  function onMove(e) {
    if (!joy.active || e.pointerId !== joy.id) return;
    const r = $('#cv').getBoundingClientRect();
    joy.x = e.clientX - r.left; joy.y = e.clientY - r.top;
    updateInput();
  }
  function onUp(e) {
    if (joy.active && e.pointerId === joy.id) {
      joy.active = false; joy.id = null;
      updateInput();
    }
  }

  function bindInput() {
    const cv = $('#cv');
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    window.addEventListener('pointerup', onUp);

    const bp = $('#btnPunch'), bd = $('#btnDodge');
    bp.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      S.resume();
      if (G.mode !== 'battle' || G.paused) return;
      punchHeld = true; charging = false; chargeStart = performance.now();
      bp.classList.add('down');
      G.startPunch();
      holdTimer = setTimeout(() => {
        if (!punchHeld) return;
        charging = true;
        if (G.player) { G.player.charging = true; G.player.charge = 0; }
        $('#chargeRing').classList.add('on');
        bp.classList.add('charging');
      }, 190);
    });
    const endPunch = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!punchHeld) return;
      punchHeld = false;
      clearTimeout(holdTimer);
      bp.classList.remove('down', 'charging');
      $('#chargeRing').classList.remove('on');
      if (charging) {
        const held = (performance.now() - chargeStart) / 1000;
        const charge = Math.max(0.2, Math.min(1, (held - 0.19) / 0.75));
        charging = false;
        if (G.player) G.player.charging = false;
        if (G.mode === 'battle' && !G.paused) G.startHeavy(charge);
      }
    };
    bp.addEventListener('pointerup', endPunch);
    bp.addEventListener('pointercancel', endPunch);
    bp.addEventListener('pointerleave', endPunch);

    bd.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      S.resume();
      if (G.mode !== 'battle' || G.paused) return;
      bd.classList.add('down');
      G.dodge();
    });
    const endDodge = () => bd.classList.remove('down');
    bd.addEventListener('pointerup', endDodge);
    bd.addEventListener('pointercancel', endDodge);
    bd.addEventListener('pointerleave', endDodge);

    const bu = $('#btnUlt');
    if (bu) {
      bu.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        S.resume();
        if (G.mode !== 'battle' || G.paused) return;
        if (!G.castUlt()) S.play('deny');
      });
    }

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      KEYS[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      S.resume();
      if (k === 'j' || k === ' ') { if (G.mode === 'battle' && !G.paused) G.startPunch(); }
      if (k === 'k' || k === 'shift') { if (G.mode === 'battle' && !G.paused) G.dodge(); }
      if (k === 'l') { if (G.mode === 'battle' && !G.paused) G.startHeavy(0.8); }
      if (k === 'u') { if (G.mode === 'battle' && !G.paused) G.castUlt(); }
      if (k === 'p' || k === 'escape') { togglePause(); }
    });
    window.addEventListener('keyup', (e) => { KEYS[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });

    // keyboard overrides joystick
    setInterval(() => {
      const km = keyMove();
      if (km) { G.input.x = km.x; G.input.y = km.y; G.input.len = km.len; }
      else if (!joy.active && G.input.len) { G.input.x = 0; G.input.y = 0; G.input.len = 0; }
    }, 30);

    window.addEventListener('resize', fit);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.mode === 'battle' && !G.paused) { G.saveRun(); }
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    $('#moveHint').classList.remove('hidden');
    setTimeout(() => $('#moveHint').classList.add('hidden'), 7000);
  }

  /* ---------------- actions ---------------- */
  function togglePause() {
    if (G.mode !== 'battle' && !(G.mode === 'battle' && G.paused)) return;
    G.paused = !G.paused;
    if (G.paused) { UI.show('pause'); UI.renderPause(); G.saveRun(); }
    else { UI.show('battle'); }
  }

  function bindActions() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (!act) return;
      S.resume();
      const [a, v] = act.split(':');
      const parts = act.split(':');
      switch (a) {
        case 'newrun':
          UI.selChar = G.meta.unlocked.blaze ? (UI.selChar || 'blaze') : 'blaze';
          if (!G.meta.unlocked[UI.selChar]) UI.selChar = 'blaze';
          UI.show('select'); G.mode = 'select'; S.play('ui'); break;
        case 'continue': {
          const snap = G.loadRun();
          if (snap) { G.resumeRun(snap); UI.show('battle'); S.music('fight'); }
          break;
        }
        case 'daily': {
          const d = G.dailyOf(G.todayKey());
          UI.selChar = G.meta.unlocked[UI.selChar] ? UI.selChar : 'blaze';
          G.startRun(UI.selChar, d.arena, { daily: d });
          UI.show('battle');
          UI.toast('오늘의 시합', CR.D.MODS_TEXT(d));
          break;
        }
        case 'pick':
          UI.selChar = v; UI.show('map'); G.mode = 'map'; S.play('ui'); break;
        case 'arena':
          G.startRun(UI.selChar, parseInt(v, 10));
          UI.show('battle'); break;
        case 'locked': S.play('deny'); break;
        case 'card':
          G.chooseCard(v);
          if (G.mode === 'cards') CR.UI.showCards(G.pendingCards);
          else { UI.hideCards(); UI.show('battle'); }
          break;
        case 'resume': G.paused = false; UI.show('battle'); break;
        case 'pause': togglePause(); break;
        case 'quit':
          G.paused = false; G.endRun(); break;
        case 'retry': {
          const run = G.run;
          const r = { char: run.charId, arena: run.arenaIdx, daily: run.daily };
          UI.show('battle');
          G.startRun(r.char, r.arena, { daily: r.daily });
          break;
        }
        case 'nextarena': {
          const run = G.run;
          UI.show('battle');
          G.startRun(run.charId, Math.min(G.ENDLESS - 1, run.arenaIdx + 1));
          break;
        }
        case 'endlessRetry': UI.show('battle'); G.startRun(G.run.charId, G.ENDLESS); break;
        case 'title': G.paused = false; G.clearRun(); UI.show('title'); G.mode = 'title'; S.music('title'); break;
        case 'gym': UI.show('gym'); G.mode = 'gym'; break;
        case 'train': UI.show('train'); G.mode = 'train'; break;
        case 'trainpick': UI.trainChar = v; UI.renderTrain(); break;
        case 'tstat':
          if (G.buyTrain(parts[1], parts[2])) { UI.renderTrain(); UI.toast('단련 완료', CR.D.CHARS.find((c) => c.id === parts[1]).name + ' · ' + CR.D.TRAIN.find((t) => t.id === parts[2]).name); }
          else S.play('deny');
          break;
        case 'codex': UI.show('codex'); G.mode = 'codex'; break;
        case 'tab': UI.codexTab = v; UI.renderCodex(); break;
        case 'codexinfo': UI.codexInfo(v); break;
        case 'buy':
          if (G.buyGym(v)) { UI.renderGym(); UI.toast('훈련 완료', CR.D.GYM.find((g) => g.id === v).name); }
          else S.play('deny');
          break;
        case 'sound':
          G.meta.settings.sound = !G.meta.settings.sound;
          G.saveMeta(); S.setEnabled(G.meta.settings.sound);
          if (G.meta.settings.sound) S.music(G.mode === 'battle' ? 'fight' : 'title');
          document.querySelectorAll('[data-act="sound"]').forEach((b) => b.textContent = '소리 ' + (G.meta.settings.sound ? '켜짐' : '꺼짐'));
          break;
        case 'shake':
          G.meta.settings.shake = !G.meta.settings.shake;
          G.saveMeta();
          document.querySelectorAll('[data-act="shake"]').forEach((b) => b.textContent = '흔들림 ' + (G.meta.settings.shake ? '켜짐' : '꺼짐'));
          break;
        case 'select': UI.show('select'); G.mode = 'select'; break;
      }
    });
  }

  /* daily modifier text helper */
  CR.D.MODS_TEXT = function (d) {
    return d.mods.map((id) => {
      const m = CR.D.DAILY_MODS.find((x) => x.id === id);
      return m ? m.name : id;
    }).join(' · ');
  };

  /* autosave */
  setInterval(() => { if (G.mode === 'battle' && !G.paused) G.saveRun(); }, 7000);

  /* qa api */
  function botRun(char, arena, maxSec, gymLv) {
    const G = CR.G;
    if (gymLv) { CR.D.GYM.forEach((g) => { G.meta.gym[g.id] = gymLv; }); }
    G.startRun(char, arena);
    let t = 0, atkCd = 0, dodgeCd = 0, heavyCd = 0;
    const dt = 1 / 60;
    let cards = 0;
    while (t < maxSec) {
      if (G.mode === 'cards') { G.chooseCard(G.pendingCards[0].id); cards++; continue; }
      if (G.mode === 'result') break;
      const p = G.player;
      if (!p || p.hp <= 0) break;
      if (p.ult >= 100) G.castUlt();
      let best = null, bd = 1e9;
      for (const e of G.ents) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
        if (d < bd) { bd = d; best = e; }
      }
      let mx = 0, my = 0;
      if (best) {
        const ang = Math.atan2(best.y - p.y, best.x - p.x);
        const ideal = p.reach * 0.75 + best.r;
        // in reach: square up to the target (so the punch arc faces him) and strike
        if (bd < p.reach + 12) {
          mx = Math.cos(ang) * 0.6; my = Math.sin(ang) * 0.6;
          if (atkCd <= 0) { G.startPunch(); atkCd = 0.13; }
        } else if (bd > ideal) { mx = Math.cos(ang); my = Math.sin(ang); }
        else if (bd < ideal * 0.55) { mx = -Math.cos(ang); my = -Math.sin(ang); }
        // dodge away from a landing telegraph — timed for the just window (~0.22s)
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
      t += dt;
      atkCd -= dt; dodgeCd -= dt; heavyCd -= dt;
    }
    const p = G.player;
    return {
      char, arena, cleared: !!(G.run && G.run.cleared), mode: G.mode, t: +t.toFixed(1),
      wave: G.run ? G.run.waveIdx : -1, hp: p ? +p.hp.toFixed(0) : 0, maxHp: p ? p.maxHp : 0,
      kills: G.run ? G.run.kills : 0, just: p ? p.justCount : 0, skills: G.run ? G.run.skills.length : 0,
      cards, coins: G.run ? G.run.coins : 0
    };
  }
  window.CR_QA = {
    bot: botRun,
    start(char, arena, opts) { G.startRun(char || 'blaze', arena || 0, opts || {}); UI.show('battle'); },
    state() {
      const p = G.player;
      return {
        mode: G.mode, paused: G.paused, time: +G.time.toFixed(2), hp: p ? +p.hp.toFixed(1) : null,
        maxHp: p ? p.maxHp : null, wave: G.run ? G.run.waveIdx : null, boss: G.run ? !!G.run.isBossWave : null,
        enemies: G.aliveEnemies(), ents: G.ents.length, skills: G.run ? G.run.skills.slice() : [],
        coins: G.run ? G.run.coins : 0, kills: G.run ? G.run.kills : 0, shake: +G.cam.shake.toFixed(2),
        combo: p ? p.comboCount : 0, arena: G.run ? G.run.arenaIdx : null, endless: G.run ? !!G.run.endless : false,
        ult: p ? +(p.ult || 0).toFixed(1) : null, evos: G.run ? (G.run.evos || 0) : 0, tp: G.meta.tp || 0,
        look: p ? p.look.title : null, spot: p ? !!p.spot : false, gim: G.run && G.run.gim ? G.run.gim.phase : null,
        pads: G.run && G.run.pads ? G.run.pads.length : 0, taken: G.run ? +(G.run.taken || 0).toFixed(1) : 0,
        offscreenTele: G.qa.offscreenTele, offscreenAttacks: G.qa.offscreenAttacks,
        banner: G.banner ? G.banner.text : null, char: p ? p.char.id : null,
        porder: G.ents.filter((e) => !e.dead).map((e) => ({ t: e.type, x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp), st: e.st, tel: !!e.tel }))
      };
    },
    setHp(v) { if (G.player) G.player.hp = v; },
    setPos(x, y) { if (G.player) { G.player.x = x; G.player.y = y; G.cam.x = x; G.cam.y = y; } },
    punch(step) { G.startPunch(); if (step != null) { G.player.st='idle'; G.player.atk=null; G.doPunch(step); } },
    heavy(c) { G.startHeavy(c == null ? 0.9 : c); },
    dodge(forceJust) {
      const r = G.dodge();
      if (forceJust) G.justDodge();
      return r;
    },
    just() { G.justDodge(); },
    heal(v) { G.healPlayer(v || 999); },
    time() { return G.time; },
    freeze() { G.ents.forEach((e) => { e.cd = 999; e.stun = 0; if (e.tel) { e.tel = null; e.st = 'idle'; } }); },
    counters() { return Object.assign({}, G.qa); },
    hits() { return G.qa.hits; },
    bossNow(id) { G.run.waveIdx = G.arena().waves; G.ents.forEach((e)=>{ if(!e.dead) G.killEnemy(e); }); G.run.spawnQueue = []; G.beginWave(); },
    skipWave() {
      G.ents.forEach((e) => { if (!e.dead) G.killEnemy(e); });
      G.run.spawnQueue = [];
    },
    toBoss() {
      if (!G.run) return;
      G.run.waveIdx = G.arena().waves - 1;
      G.ents.forEach((e) => { if (!e.dead) G.killEnemy(e); });
      G.run.spawnQueue = [];
    },
    give(id) {
      if (!G.run) return;
      G.run.skills.push(id); G.recalc(false); UI.syncHud();
    },
    spawn(type) { return G.spawnEnemy(type || 'thug', { x: G.player.x + 200, y: G.player.y }); },
    spawnAt(type, x, y) { return G.spawnEnemy(type || 'thug', { x, y }); },
    spawnBoss(id) { return G.spawnBoss(id || 'jo'); },
    shake(v) { G.cam.shake = v; },
    step(n, dt) { for (let i = 0; i < (n || 1); i++) G.update(dt || 0.016); },
    view() { return { cam: G.cam, W: G.W, H: G.H, view: G.view, vr: G.viewRect() }; },
    cards() { return G.pendingCards ? G.pendingCards.map((s) => s.id) : []; },
    choose(id) { G.chooseCard(id); if (G.mode === 'cards') UI.showCards(G.pendingCards); else UI.show('battle'); },
    ult() { return G.castUlt(); },
    ultFill(v) { if (G.player) G.player.ult = v == null ? 100 : v; },
    look(id) { return G.lookFor(id || (G.player && G.player.char.id) || 'blaze'); },
    addTp(n) { G.meta.tp += (n == null ? 20 : n); G.saveMeta(); },
    train(id, stat, n) { for (let i = 0; i < (n || 1); i++) G.buyTrain(id || 'blaze', stat || 'hp'); UI.renderTrain(); },
    bossPhase() { const b = G.ents.find((e) => e.kind === 'boss' && !e.dead); return b ? b.phase : 0; },
    setBossHp(f) { const b = G.ents.find((e) => e.kind === 'boss' && !e.dead); if (b) b.hp = b.maxHp * f; },
    evolve(id) { G.run.skills.push(id, id, id); G.recalc(false); UI.syncHud(); },
    fxCount() { return G.fx.length; },
    player() { const p = G.player; return p ? { x: p.x, y: p.y, hp: p.hp, st: p.st, dashCd: p.dashCd, just: p.justCount, critNext: p.critNext, atk: !!p.atk } : null; }
  };

  window.addEventListener('load', () => {
    CR.A.load(() => { start(); });
    // safety: if assets hang
    setTimeout(() => { if (!CR.A.ready) { start(); } }, 4000);
  });
  if (document.readyState === 'complete') {
    CR.A.load(() => { start(); });
  }
})();
