/* CRASH RING — DOM UI */
(function () {
  const UI = {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const D = CR.D;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const src = (k) => (window.CR_ASSETS && window.CR_ASSETS[k]) || '';
  // dark ink on light skill colours, paper on dark ones
  const inkOn = (hex) => {
    const c = String(hex || '#FFC93C').replace('#', '');
    if (c.length !== 6) return '#141418';
    const r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 168 ? '#141418' : '#FFFFFF';
  };

  UI.selChar = 'blaze';
  UI.codexTab = '파이터';

  const SCREENS = ['scrTitle', 'scrSelect', 'scrMap', 'scrCards', 'scrPause', 'scrResult', 'scrGym', 'scrTrain', 'scrCodex'];

  UI.show = function (name) {
    const map = { title: 'scrTitle', select: 'scrSelect', map: 'scrMap', cards: 'scrCards', pause: 'scrPause', result: 'scrResult', gym: 'scrGym', train: 'scrTrain', codex: 'scrCodex' };
    SCREENS.forEach((id) => $('#' + id).classList.add('hidden'));
    const id = map[name];
    if (id) $('#' + id).classList.remove('hidden');
    const battle = (name === 'battle' || name === 'cards');
    $('#hud').classList.toggle('hidden', !battle);
    $('#controls').classList.toggle('hidden', !battle);
    if (name !== 'battle') $('#joy').classList.add('hidden');
    // toasts: thin strip under the HUD while fighting, foot of the sheet elsewhere, hidden while a modal is up
    const strip = $('#toasts');
    const held = (name === 'cards' || name === 'pause' || name === 'select' || name === 'map');
    strip.classList.toggle('hud-strip', name === 'battle' || name === 'cards');
    strip.classList.toggle('foot-strip', !(name === 'battle' || name === 'cards'));
    strip.classList.toggle('toasts-held', held);
    UI.syncToastFont();
    if (!held) UI.pumpToasts();
    if (CR.G && CR.G.measureUI && (name === 'battle' || name === 'cards')) { CR.G.measureUI(true); CR.G.clampCam(); }
    if (name === 'title') UI.renderTitle();
    if (name === 'select') UI.renderSelect();
    if (name === 'map') UI.renderMap();
    if (name === 'gym') UI.renderGym();
    if (name === 'train') UI.renderTrain();
    if (name === 'codex') UI.renderCodex();
    if (name === 'pause') UI.renderPause();
  };

  /* one line at a time — compact chip in battle, full toast on sheets */
  UI.toastQueue = [];
  UI.toastBusy = false;
  UI.toastWait = 0;

  UI.syncToastFont = function () {
    const strip = $('#toasts');
    if (!strip) return;
    strip.querySelectorAll('.toast').forEach((el) => el.classList.toggle('compact', strip.classList.contains('hud-strip')));
  };

  UI.toast = function (title, sub) {
    if (!title) return;
    const q = UI.toastQueue;
    if (q.length && q[q.length - 1].title === title && q[q.length - 1].sub === (sub || '')) return;
    q.push({ title: String(title), sub: sub ? String(sub) : '' });
    while (q.length > 4) q.shift();
    UI.pumpToasts();
  };

  /* a wave banner is about to be drawn over that spot — put the chip back in line */
  UI.pauseToasts = function () {
    const strip = $('#toasts');
    if (!strip) return;
    const el = strip.querySelector('.toast');
    if (!el) return;
    const item = { title: el.dataset.title || el.textContent || '', sub: el.dataset.sub || '' };
    el.remove();
    UI.toastBusy = false;
    if (item.title) UI.toastQueue.unshift(item);
    while (UI.toastQueue.length > 4) UI.toastQueue.pop();
  };

  UI.pumpToasts = function () {
    const strip = $('#toasts');
    if (!strip || UI.toastBusy || !UI.toastQueue.length) return;
    if (strip.classList.contains('toasts-held')) return;
    const G = CR.G;
    if (G && G.mode === 'battle' && G.banner) {
      clearTimeout(UI.toastWait);
      UI.toastWait = setTimeout(UI.pumpToasts, 350);
      return;
    }
    const item = UI.toastQueue.shift();
    UI.toastBusy = true;
    const compact = strip.classList.contains('hud-strip');
    const sub = item.sub && (!compact || item.sub.length <= 18) ? item.sub : '';
    const el = document.createElement('div');
    el.className = 'toast' + (compact ? ' compact' : '');
    el.dataset.title = item.title;
    el.dataset.sub = item.sub;
    el.innerHTML = '<b>' + esc(item.title) + '</b>' + (sub ? (compact ? '<span>' + esc(sub) + '</span>' : esc(sub)) : '');
    el.title = item.sub || '';
    while (strip.firstChild) strip.removeChild(strip.firstChild);
    strip.appendChild(el);
    const life = compact ? 1900 : 2900;
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .35s'; }, life);
    setTimeout(() => {
      if (el.parentNode) el.remove();
      UI.toastBusy = false;
      UI.pumpToasts();
    }, life + 420);
  };

  UI.flash = function () {
    const f = $('#flash');
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 90);
  };

  /* ---------- title ---------- */
  UI.renderTitle = function () {
    const m = CR.G.meta;
    $('#titleCoins').textContent = '$ ' + m.coins.toLocaleString();
    $('#titleAch').textContent = '업적 ' + m.ach.length + '/' + D.ACHIEVEMENTS.length;
    const tpEl = $('#titleTp');
    if (tpEl) tpEl.textContent = 'TP ' + (m.tp || 0);
    const save = CR.G.loadRun();
    const btn = $('#btnContinue');
    if (save) {
      btn.classList.remove('hidden');
      const an = save.arenaId ? (D.ARENAS.find((a) => a.id === save.arenaId) || {}).name : (D.ARENAS[save.arena] || {}).name;
      btn.textContent = '이어서 · ' + (save.endless ? '무한 ' + (save.wave + 1) + '웨이브' : (an || '') + ' ' + (save.wave + 1) + '웨이브');
    } else {
      btn.classList.add('hidden');
    }
    const dk = CR.G.todayKey();
    const dBest = (m.best.daily || {})[dk] || 0;
    const dbtn = document.querySelector('[data-act="daily"]');
    if (dbtn) dbtn.textContent = dBest ? '오늘의 시합 · 최고 ' + dBest : '오늘의 시합';
    $('[data-act="sound"]').textContent = '소리 ' + (CR.G.meta.settings.sound ? '켜짐' : '꺼짐');
    const cleared = D.ARENAS.filter((a) => m.arenaClear[a.id]).length;
    if (!$('#titleProg')) {
      const d = document.createElement('div');
      d.id = 'titleProg';
      d.style.cssText = 'font-size:10px;color:#FFD23F;margin-left:auto';
      $('.titleFoot').appendChild(d);
    }
    $('#titleProg').textContent = '아레나 ' + cleared + '/' + D.ARENAS.length;
    const ver = $('#titleVer');
    if (ver) ver.textContent = 'v' + D.VERSION;
  };

  /* ---------- character select ---------- */
  UI.renderSelect = function () {
    const m = CR.G.meta;
    const box = $('#charList');
    box.innerHTML = D.CHARS.map((c) => {
      const unlocked = !!m.unlocked[c.id];
      const need = c.id === 'volt' ? '네온 뒷골목 클리어' : c.id === 'tank' ? '옥상 헬기장 클리어' : '';
      const sel = UI.selChar === c.id;
      return '<div class="charCard' + (unlocked ? '' : ' locked') + (sel ? ' sel' : '') + '" data-act="' + (unlocked ? 'pick:' + c.id : 'locked') + '">' +
        '<div class="charArt"><img src="' + src(c.port) + '" alt=""></div>' +
        '<div class="charMeta">' +
        '<div class="charName">' + esc(c.name) + '<small>' + esc(c.en) + '</small></div>' +
        '<div class="charTag">' + esc(c.tag) + '</div>' +
        '<div class="charBlurb">' + esc(c.blurb) + '</div>' +
        '<div class="charSkill"><b>' + esc(c.passive.name) + '</b> ' + esc(c.passive.desc) + '</div>' +
        '<div class="charSkill ult"><b>궁극 ' + esc(c.ult.name) + '</b> ' + esc(c.ult.desc) + '</div>' +
        '<div class="statRow"><span>체력 ' + c.hp + '</span><span>속도 ' + c.speed + '</span><span>주먹 ' + c.dmg[2] + '</span><span>치명 ' + Math.round(c.crit * 100) + '%</span><span class="lookTag" style="border-color:' + CR.G.lookFor(c.id).aura + '">' + esc(CR.G.lookFor(c.id).title) + ' ' + CR.G.trainTotal(c.id) + '</span></div>' +
        '</div>' +
        (unlocked ? (sel ? '<div class="charPick">선택 ▸</div>' : '') : '<div class="lockTag">' + esc(need) + ' 필요</div>') +
        '</div>';
    }).join('');
  };

  /* ---------- arena map ---------- */
  UI.renderMap = function () {
    const m = CR.G.meta;
    const box = $('#arenaList');
    let html = '';
    const prevCleared = (i) => i === 0 || !!m.arenaClear[D.ARENAS[i - 1].id];
    const arenaLocked = (i) => !(prevCleared(i) || m.arenaClear[D.ARENAS[i].id]);
    D.ARENAS.forEach((a, i) => {
      const locked = arenaLocked(i);
      const cleared = m.arenaClear[a.id];
      const gim = a.gimmick === 'spotlight' ? '스포트라이트' : (a.gimmick === 'crane' ? '크레인 낙하' : '');
      html += '<div class="arenaCard' + (locked ? ' locked' : '') + '" data-act="' + (locked ? 'locked' : 'arena:' + i) + '">' +
        '<img src="' + src(a.vista || a.bg) + '" alt="">' +
        '<div class="acIn">' +
        '<div class="acEn">' + esc(a.en) + '</div>' +
        '<div class="acName">' + esc(a.name) + '</div>' +
        '<div class="acSub">' + esc(a.sub) + '</div>' +
        '<div class="acFoot"><b>보스 ' + esc(D.BOSSES[a.boss].name) + '</b><span>' + (a.waves + 1) + ' 웨이브</span>' +
        (gim ? '<span class="acGim">' + gim + '</span>' : '') +
        (cleared ? '<span style="color:#6EE7A0">클리어</span>' : '') + (locked ? '<span>' + esc(D.ARENAS[i - 1].name) + ' 클리어 필요</span>' : '') +
        '</div></div>' +
        (!locked ? '<div class="acGo">입장 ▸</div>' : '') +
        '</div>';
    });
    const eOpen = m.endlessOpen;
    html += '<div class="arenaCard' + (eOpen ? '' : ' locked') + '" data-act="' + (eOpen ? 'arena:' + D.ARENAS.length : 'locked') + '">' +
      '<img src="' + src('vista_ring') + '" alt="" style="filter:hue-rotate(230deg) brightness(.55)">' +
      '<div class="acIn"><div class="acEn">ENDLESS</div><div class="acName">무한 아레나</div>' +
      '<div class="acSub">' + (eOpen ? '다섯 아레나가 한 웨이브씩 번갈아 돌아온다. 5웨이브마다 보스.' : '다섯 아레나를 모두 클리어하면 열린다.') + '</div>' +
      '<div class="acFoot"><b>최고 ' + (m.best.endless || 0) + ' 웨이브</b></div></div>' +
      (eOpen ? '<div class="acGo">입장 ▸</div>' : '') + '</div>';
    box.innerHTML = html;
    const head = $('#scrMap .sheetHead h2');
    if (head) head.textContent = CR.G.charById(UI.selChar).name + ' · 아레나';
  };

  /* ---------- HUD ---------- */
  UI.syncHud = function () {
    const G = CR.G, p = G.player, run = G.run;
    if (!p || !run) return;
    $('#hudArena').textContent = run.endless ? '무한 아레나' : G.arena().name;
    $('#hudWave').textContent = run.isBossWave ? 'BOSS' : 'WAVE ' + (run.waveIdx + 1) + (run.endless ? '' : '/' + (G.arena().waves + 1));
    const pct = Math.max(0, p.hp / p.maxHp) * 100;
    const fill = $('#hpFill');
    fill.style.width = pct + '%';
    fill.classList.toggle('low', pct < 34);
    $('#hpText').textContent = Math.max(0, Math.ceil(p.hp)) + ' / ' + p.maxHp;
    $('#hudCoins').textContent = run.coins;
    const counts = G.skillCounts();
    const ids = Object.keys(counts);
    const row = $('#skillRow');
    const sig = ids.map((k) => k + counts[k]).join(',');
    if (row.dataset.sig !== sig) {
      row.dataset.sig = sig;
      row.innerHTML = ids.map((id) => {
        const s = D.SKILL_BY[id];
        const lv = counts[id];
        const evo = lv >= 3;
        return '<div class="skillchip' + (evo ? ' evo' : '') + '" title="' + esc((evo ? s.evo : s.name) + ' Lv' + lv) + '"><img src="' + src(s.icon) + '" alt=""><b>' + (evo ? 'MAX' : lv) + '</b></div>';
      }).join('');
    }
    const dc = $('#dailyChips');
    if (run.daily) {
      dc.classList.remove('hidden');
      const sig2 = run.daily.key;
      if (dc.dataset.sig !== sig2) {
        dc.dataset.sig = sig2;
        dc.innerHTML = run.daily.mods.map((id) => {
          const m = D.DAILY_MODS.find((x) => x.id === id);
          return '<span>' + esc(m ? m.name : id) + '</span>';
        }).join('');
      }
    } else if (dc) dc.classList.add('hidden');
    const cd = p.dashCd / (p.dashCdMax || 1);
    const el = $('#dodgeCd');
    if (el) el.style.transform = 'scaleY(' + Math.max(0, Math.min(1, cd)) + ')';
    $('#btnDodge').style.opacity = p.dashCd > 0 ? 0.55 : 1;
    const boss = G.ents.find((e) => e.kind === 'boss' && !e.dead);
    const bbar = $('#bossBar');
    // during a boss the bar sits right under the HP bar: step the skill/daily chips aside
    const bossOn = !!(boss && run.isBossWave);
    const srow = $('#skillRow'), dchips = $('#dailyChips');
    if (srow) srow.style.display = bossOn ? 'none' : '';
    if (dchips && !run.daily) dchips.style.display = '';
    else if (dchips) dchips.style.display = bossOn ? 'none' : '';
    if (bossOn) row.dataset.sig = '';
    if (boss && run.isBossWave) {
      bbar.classList.remove('hidden');
      $('#bossName').textContent = boss.def.name + ' · ' + (boss.phase === 2 ? '2페이즈' : boss.def.title);
      $('#bossFill').style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
      bbar.classList.toggle('rage', boss.phase === 2);
    } else if (bbar) bbar.classList.add('hidden');
    // ultimate gauge on its own button
    const ub = $('#btnUlt');
    if (ub) {
      const u = Math.max(0, Math.min(100, p.ult || 0));
      ub.style.setProperty('--ult', (u * 3.6) + 'deg');
      ub.classList.toggle('ready', u >= 100);
      const lbl = ub.querySelector('.ultPct');
      if (lbl) lbl.textContent = u >= 100 ? 'ULT' : String(Math.floor(u));
    }
    const b = $('#btnPause');
    if (b) b.textContent = 'II';
    // the HUD grows with the skill chips and the boss bar owns a strip while a boss lives:
    // keep the framed band on the real UI so the fight never slides under a panel
    if (G.measureUI) G.measureUI();
  };

  /* ---------- cards ---------- */
  UI.showCards = function (picks) {
    UI.show('cards');
    const run = CR.G.run;
    $('#cardList').innerHTML = picks.map((s) => {
      const have = run.skills.filter((x) => x === s.id).length;
      const next = have + 1;
      const evoNext = next >= 3;
      return '<button class="card' + (evoNext ? ' evoNextCard' : '') + '" data-act="card:' + s.id + '" style="--cc:' + s.col + ';--ci:' + inkOn(s.col) + '">' +
        '<div class="ci"><img src="' + src(s.icon) + '" alt=""></div>' +
        '<div class="cm">' +
        '<div class="cn">' + esc(s.name) + '<i>' + (have ? have + ' → ' + next : 'NEW') + '</i>' + (evoNext ? '<em>진화</em>' : '') + '</div>' +
        '<div class="cl">' + esc(s.line) + '</div>' +
        '<div class="cv">' + esc(evoNext ? s.evoTxt : s.cur) + '</div>' +
        (evoNext ? '<div class="evoNext">다음 형태 — ' + esc(s.evo) + '</div>' : '') +
        '</div></button>';
    }).join('');
    $('#cardFoot').textContent = '보유 스킬 ' + run.skills.length + '개 · 고르면 바로 주먹에 적용된다' + (run.picksLeft > 1 ? ' · 이번 웨이브 카드 ' + run.picksLeft + '장' : '');
  };
  UI.hideCards = function () { $('#scrCards').classList.add('hidden'); };

  /* ---------- pause ---------- */
  UI.renderPause = function () {
    const G = CR.G, run = G.run, p = G.player;
    if (!run) return;
    $('#pauseInfo').innerHTML = '<b>' + esc(G.arena().name) + '</b> · ' + (run.isBossWave ? '보스' : '웨이브 ' + (run.waveIdx + 1)) + '<br>' +
      '처치 ' + run.kills + ' · 코인 ' + run.coins + ' · 스킬 ' + run.skills.length +
      '<br><span style="font-size:10px;color:#6A5A62">판을 포기하면 코인의 70%만 남는다.</span>';
    $('[data-act="sound"]').textContent = '소리 ' + (G.meta.settings.sound ? '켜짐' : '꺼짐');
    $('[data-act="shake"]').textContent = '흔들림 ' + (G.meta.settings.shake ? '켜짐' : '꺼짐');
  };

  /* ---------- result ---------- */
  UI.showResult = function (win) {
    UI.show('result');
    const G = CR.G, run = G.run;
    const head = $('#resultHead');
    head.textContent = win ? (run.endless ? 'ENDLESS OVER' : 'WIN!') : 'K.O.';
    head.classList.toggle('lose', !win);
    const counts = {};
    (run.skills || []).forEach((s) => { counts[s] = (counts[s] || 0) + 1; });
    const mins = Math.floor(G.time / 60), secs = Math.floor(G.time % 60);
    const nextArena = run.endless ? -1 : run.arenaIdx + 1;
    const canNext = win && !run.endless && nextArena < G.ENDLESS;
    const look = G.lookFor(run.charId);
    $('#resultBody').innerHTML =
      '<div class="rRow"><span>아레나</span><b>' + esc(run.endless ? '무한 아레나' : G.arena().name) + '</b></div>' +
      '<div class="rRow"><span>' + (run.endless ? '도달 웨이브' : '진행') + '</span><b>' + (run.waveIdx + 1) + (run.endless ? ' 웨이브' : ' / ' + (G.arena().waves + 1)) + '</b></div>' +
      '<div class="rRow"><span>처치</span><b>' + run.kills + '</b></div>' +
      '<div class="rRow"><span>시간</span><b>' + mins + ':' + String(secs).padStart(2, '0') + '</b></div>' +
      '<div class="rRow"><span>획득 코인</span><b>' + (win ? run.coins : Math.floor(run.coins * 0.7)) + (win ? '' : ' (70%)') + '</b></div>' +
      '<div class="rRow"><span>훈련 포인트</span><b style="color:#B07BFF">+' + (run.tp || 0) + ' TP</b></div>' +
      '<div class="rRow"><span>저스트 회피</span><b>' + (G.player ? G.player.justCount : 0) + '</b></div>' +
      '<div class="rRow"><span>진화</span><b>' + (run.evos || 0) + '회</b></div>' +
      '<div class="rRow"><span>단련 외형</span><b style="color:' + look.aura + '">' + esc(look.title) + ' Lv.' + G.trainTotal(run.charId) + '</b></div>' +
      (run.daily ? '<div class="rRow"><span>오늘의 최고</span><b>' + ((G.meta.best.daily || {})[run.daily.key] || 0) + ' 웨이브</b></div>' : '') +
      (run.skills.length ? '<div class="rSkills">' + Object.keys(counts).map((id) => {
        const s = D.SKILL_BY[id];
        const evo = counts[id] >= 3;
        return '<span' + (evo ? ' class="evo"' : '') + '>' + esc(evo ? s.evo : s.name) + (!evo && counts[id] > 1 ? ' ×' + counts[id] : '') + '</span>';
      }).join('') + '</div>' : '');
    const btns = [];
    if (canNext) btns.push('<button class="btn big primary" data-act="nextarena">다음 아레나 — ' + esc(D.ARENAS[nextArena].name) + '</button>');
    if (win && run.endless) btns.push('<button class="btn big primary" data-act="endlessRetry">무한 아레나 다시</button>');
    btns.push('<button class="btn big" data-act="retry">다시 싸운다</button>');
    btns.push('<button class="btn" data-act="title">타이틀로</button>');
    $('#resultBtns').innerHTML = btns.join('');
  };

  /* ---------- gym ---------- */
  UI.renderGym = function () {
    const G = CR.G;
    $('#gymCoins').textContent = G.meta.coins.toLocaleString();
    $('#gymList').innerHTML = D.GYM.map((g) => {
      const lv = G.meta.gym[g.id] || 0;
      const max = lv >= g.max;
      const cost = G.gymCost(g.id);
      const afford = G.meta.coins >= cost;
      return '<div class="gymRow">' +
        '<div class="gi"><img src="' + src(g.icon) + '" alt=""></div>' +
        '<div class="gm"><div class="gn">' + esc(g.name) + '<span>' + lv + ' / ' + g.max + '</span></div>' +
        '<div class="gd">' + esc(g.step) + '</div>' +
        '<div class="pips">' + Array.from({ length: g.max }).map((_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div></div>' +
        '<button class="gymBuy" ' + (max || !afford ? 'disabled' : '') + ' data-act="' + (max ? '' : 'buy:' + g.id) + '">' + (max ? '완료' : '$' + cost) + '</button>' +
        '</div>';
    }).join('');
  };

  /* ---------- permanent training (TP) ---------- */
  UI.trainChar = 'blaze';
  UI.renderTrain = function () {
    const G = CR.G;
    if (!G.meta.unlocked[UI.trainChar]) UI.trainChar = 'blaze';
    $('#trainTp').textContent = (G.meta.tp || 0) + ' TP';
    const tabs = D.CHARS.map((c) => {
      const on = UI.trainChar === c.id;
      return '<button class="tab' + (on ? ' on' : '') + '" data-act="trainpick:' + c.id + '" ' + (G.meta.unlocked[c.id] ? '' : 'disabled') + '>' + esc(c.name) + (G.meta.unlocked[c.id] ? '' : ' 🔒') + '</button>';
    }).join('');
    $('#trainTabs').innerHTML = tabs;
    const c = G.charById(UI.trainChar);
    const look = G.lookFor(c.id);
    const total = G.trainTotal(c.id);
    const nextLook = D.LOOKS.find((l) => l.lv > total);
    $('#trainLook').innerHTML = '<span class="sw" style="background:' + look.glove + '"></span><span class="sw" style="background:' + look.trunks + '"></span><span class="sw" style="background:' + look.aura + '"></span>' +
      '<b>' + esc(look.title) + ' Lv.' + total + '</b><span>' + (nextLook ? '다음 외형까지 ' + (nextLook.lv - total) + '</span>' : '최종 외형</span>') +
      '<small>글러브·트렁크스 색과 오라가 링 위에서 바뀐다</small>';
    $('#trainList').innerHTML = D.TRAIN.map((t) => {
      const lv = G.trainFor(c.id)[t.id] || 0;
      const max = lv >= t.max;
      const cost = max ? 0 : t.cost[lv];
      const afford = G.meta.tp >= cost;
      return '<div class="gymRow">' +
        '<div class="gi"><img src="' + src(t.icon) + '" alt=""></div>' +
        '<div class="gm"><div class="gn">' + esc(t.name) + '<span>' + lv + ' / ' + t.max + '</span></div>' +
        '<div class="gd">' + esc(t.step) + '</div>' +
        '<div class="pips">' + Array.from({ length: t.max }).map((_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div></div>' +
        '<button class="gymBuy tp" ' + (max || !afford ? 'disabled' : '') + ' data-act="' + (max ? '' : 'tstat:' + c.id + ':' + t.id) + '">' + (max ? '완료' : cost + ' TP') + '</button>' +
        '</div>';
    }).join('');
    $('#trainNow').innerHTML = '<div class="rRow"><span>기본 체력</span><b>' + (c.hp + (G.trainFor(c.id).hp || 0) * 7) + '</b></div>' +
      '<div class="rRow"><span>공격력 보정</span><b>+' + Math.round((G.trainFor(c.id).dmg || 0) * 3) + '%</b></div>' +
      '<div class="rRow"><span>이동·공속 보정</span><b>+' + Math.round((G.trainFor(c.id).spd || 0) * 2) + '%</b></div>';
  };

  /* ---------- codex ---------- */
  UI.renderCodex = function () {
    const m = CR.G.meta;
    const cats = ['파이터', '적', '보스', '스킬', '진화', '아레나'];
    if (!cats.includes(UI.codexTab)) UI.codexTab = '파이터';
    $('#codexTabs').innerHTML = cats.map((c) => '<button class="tab' + (UI.codexTab === c ? ' on' : '') + '" data-act="tab:' + c + '">' + c + '</button>').join('');
    $('#codexGrid').innerHTML = D.CODEX.filter((c) => c.cat === UI.codexTab).map((c) => {
      const known = m.codex.includes(c.id);
      return '<div class="codexCard' + (known ? '' : ' unk') + '" data-act="' + (known ? 'codexinfo:' + c.id : '') + '">' +
        '<img src="' + src(c.img) + '" alt="">' +
        '<b>' + esc(known ? c.name : '???') + '</b>' +
        '<small>' + esc(known ? c.sub : '미발견') + '</small></div>';
    }).join('');
    const found = D.CODEX.filter((c) => m.codex.includes(c.id)).length;
    $('#achCount').textContent = m.ach.length + '/' + D.ACHIEVEMENTS.length + ' · 도감 ' + found + '/' + D.CODEX.length;
    $('#achList').innerHTML = D.ACHIEVEMENTS.map((a) => {
      const done = m.ach.includes(a.id);
      return '<div class="achRow' + (done ? ' done' : '') + '"><b>' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div>';
    }).join('');
  };

  UI.codexInfo = function (id) {
    const c = D.CODEX.find((x) => x.id === id);
    if (c) UI.toast(c.name, c.desc);
  };

  window.CR = window.CR || {};
  CR.UI = UI;
})();
