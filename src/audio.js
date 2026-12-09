/* CRASH RING — WebAudio arcade synth: BGM moods + SFX */
(function () {
  const S = {};
  let ctx = null, master = null, sfxBus = null, musBus = null, comp = null;
  A: S.enabled = true;
  S.ready = false;
  S.mood = null;

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 14; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    master = ctx.createGain(); master.gain.value = 0.85;
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9;
    musBus = ctx.createGain(); musBus.gain.value = 0.34;
    sfxBus.connect(comp); musBus.connect(comp); comp.connect(master); master.connect(ctx.destination);
    S.ready = true;
    return ctx;
  }
  S.init = init;
  S.resume = function () {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };
  S.setEnabled = function (v) {
    S.enabled = !!v;
    if (master) master.gain.value = v ? 0.85 : 0;
  };

  const now = () => (ctx ? ctx.currentTime : 0);
  function osc(type, f, t, dur, gain, bus, detune) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  function noise(t, dur, gain, filt, bus, q) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = filt || 'bandpass';
    bp.frequency.value = 1200; bp.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(bus || sfxBus);
    src.start(t);
    return bp;
  }

  const SFX = {
    punch: (t) => { osc('square', 190, t, 0.07, 0.22); noise(t, 0.09, 0.32, 'bandpass', null, 1.6); osc('sine', 96, t, 0.1, 0.3); },
    punch2: (t) => { osc('square', 230, t, 0.06, 0.2); noise(t, 0.08, 0.3, 'bandpass', null, 2.0); osc('sine', 110, t, 0.09, 0.28); },
    heavy: (t) => { osc('sawtooth', 70, t, 0.22, 0.34); noise(t, 0.24, 0.4, 'lowpass', null, 0.8); osc('sine', 52, t, 0.28, 0.45); },
    hit: (t) => { noise(t, 0.06, 0.24, 'highpass', null, 1); osc('triangle', 320, t, 0.05, 0.12); },
    crit: (t) => { osc('sawtooth', 640, t, 0.12, 0.24); osc('square', 960, t + 0.03, 0.1, 0.16); noise(t, 0.1, 0.25, 'highpass', null, 1.2); },
    hurt: (t) => { osc('sawtooth', 160, t, 0.2, 0.3); osc('sine', 70, t + 0.03, 0.24, 0.32); noise(t, 0.16, 0.2, 'lowpass', null, 1); },
    dodge: (t) => { const o = osc('sine', 420, t, 0.16, 0.14); o.frequency.exponentialRampToValueAtTime(900, t + 0.14); noise(t + 0.02, 0.14, 0.12, 'highpass', null, 0.8); },
    just: (t) => {
      osc('square', 880, t, 0.1, 0.18); osc('square', 1320, t + 0.06, 0.1, 0.16);
      osc('sine', 1760, t + 0.12, 0.22, 0.14); osc('triangle', 660, t, 0.3, 0.1);
    },
    card: (t) => { [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, t + i * 0.055, 0.16, 0.16)); },
    pick: (t) => { [784, 1046].forEach((f, i) => osc('square', f, t + i * 0.06, 0.16, 0.14)); },
    coin: (t) => { osc('square', 1046, t, 0.06, 0.12); osc('square', 1568, t + 0.05, 0.1, 0.1); },
    gun: (t) => { noise(t, 0.1, 0.34, 'highpass', null, 0.7); osc('square', 260, t, 0.06, 0.16); },
    boom: (t) => { noise(t, 0.36, 0.5, 'lowpass', null, 0.6); osc('sine', 60, t, 0.4, 0.5); osc('sawtooth', 44, t, 0.3, 0.2); },
    level: (t) => { [392, 523, 659, 784].forEach((f, i) => osc('square', f, t + i * 0.07, 0.2, 0.14)); },
    clear: (t) => { [523, 659, 784, 1046, 1318].forEach((f, i) => osc('triangle', f, t + i * 0.09, 0.3, 0.18)); },
    boss: (t) => { osc('sawtooth', 55, t, 0.6, 0.32); osc('sawtooth', 82.5, t + 0.1, 0.6, 0.24); noise(t, 0.7, 0.3, 'lowpass', null, 0.6); },
    roar: (t) => { const o = osc('sawtooth', 120, t, 0.7, 0.3); o.frequency.exponentialRampToValueAtTime(60, t + 0.65); noise(t, 0.6, 0.22, 'lowpass', null, 0.7); },
    ui: (t) => { osc('square', 660, t, 0.05, 0.1); },
    deny: (t) => { osc('square', 180, t, 0.12, 0.16); osc('square', 130, t + 0.08, 0.14, 0.14); },
    swish: (t) => { noise(t, 0.14, 0.14, 'highpass', null, 0.9); },
    ult: (t) => {
      osc('sawtooth', 90, t, 0.5, 0.32); osc('square', 180, t + 0.06, 0.4, 0.2);
      osc('triangle', 720, t + 0.12, 0.5, 0.16); osc('sine', 1080, t + 0.2, 0.6, 0.12);
      noise(t, 0.5, 0.3, 'lowpass', null, 0.5);
    }
  };

  S.play = function (name) {
    if (!S.enabled) return;
    init();
    if (!ctx || ctx.state === 'suspended') return;
    const f = SFX[name];
    if (f) { try { f(now() + 0.005); } catch (e) { } }
  };

  /* ---------- music ---------- */
  const BPM = { title: 104, fight: 132, boss: 148 };
  const SCALE = { title: [0, 3, 5, 7, 10], fight: [0, 2, 3, 7, 8, 10], boss: [0, 1, 3, 6, 7, 10] };
  const ROOT = { title: 45, fight: 41, boss: 38 };
  let seqTimer = null, step = 0, nextTime = 0, curMood = null;

  function patternFor(mood, st) {
    const sc = SCALE[mood], r = ROOT[mood];
    const bar = Math.floor(st / 16) % 4;
    const s = st % 16;
    const out = [];
    // bass: 8th note driving
    if (s % 2 === 0) {
      const n = sc[(s / 2 + bar) % sc.length];
      out.push({ t: 'bass', f: midi(r + n), d: 0.16, g: 0.22 });
    }
    // arp lead on 16ths, sparse
    if (s % 4 === 2 || s % 8 === 5) {
      const n = sc[(s + bar * 2) % sc.length] + 24;
      out.push({ t: 'lead', f: midi(r + n), d: 0.10, g: 0.10 });
    }
    // pad chord on bar start
    if (s === 0) {
      [0, sc[2], sc[4] || 12].forEach((n, i) => out.push({ t: 'pad', f: midi(r + 12 + n), d: 1.4, g: 0.055 }));
    }
    // drums
    if (s === 0 || s === 6 || s === 10) out.push({ t: 'kick' });
    if (mood !== 'title' && (s === 4 || s === 12)) out.push({ t: 'snare' });
    if (mood !== 'title' && s % 2 === 1) out.push({ t: 'hat', g: 0.06 });
    if (mood === 'boss' && s === 14) out.push({ t: 'snare' });
    return out;
  }
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function playEvent(e, t) {
    if (e.t === 'bass') {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = e.f;
      f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(260, t + e.d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(e.g, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + e.d);
      o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + e.d + 0.02);
    } else if (e.t === 'lead') {
      osc('square', e.f, t, e.d, e.g, musBus);
      osc('triangle', e.f * 2, t, e.d * 0.8, e.g * 0.4, musBus);
    } else if (e.t === 'pad') {
      osc('triangle', e.f, t, e.d, e.g, musBus);
      osc('sine', e.f * 1.005, t, e.d, e.g * 0.7, musBus);
    } else if (e.t === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.2);
    } else if (e.t === 'snare') {
      noise(t, 0.12, 0.16, 'bandpass', musBus, 0.9);
    } else if (e.t === 'hat') {
      noise(t, 0.04, e.g, 'highpass', musBus, 1.2);
    }
  }

  function tick() {
    if (!ctx || !curMood) return;
    const spb = 60 / BPM[curMood];
    const stepDur = spb / 4;
    while (nextTime < ctx.currentTime + 0.16) {
      const evs = patternFor(curMood, step);
      evs.forEach((e) => playEvent(e, nextTime));
      step++;
      nextTime += stepDur;
    }
  }

  S.music = function (mood) {
    if (!S.enabled) { S.stopMusic(); return; }
    init();
    if (!ctx) return;
    if (curMood === mood && seqTimer) return;
    S.stopMusic();
    if (!mood) return;
    curMood = mood; step = 0; nextTime = ctx.currentTime + 0.08;
    if (musBus) {
      musBus.gain.cancelScheduledValues(ctx.currentTime);
      musBus.gain.setValueAtTime(0.0001, ctx.currentTime);
      musBus.gain.linearRampToValueAtTime(0.34, ctx.currentTime + 0.6);
    }
    seqTimer = setInterval(tick, 40);
  };
  S.stopMusic = function () {
    if (seqTimer) { clearInterval(seqTimer); seqTimer = null; }
    curMood = null;
  };
  S.moodNow = () => curMood;

  window.CR = window.CR || {};
  CR.S = S;
})();
