/* audio.js: every sound is synthesised with WebAudio; dialogue uses the browser's speech voices */
'use strict';
FF.audio = (() => {
  let ctx = null, master, musicBus, sfxBus, noiseBuf, amb = {}, music = {}, listenerPos = { x: 0, z: 0 };
  const S = () => FF.save.settings;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    musicBus.connect(master); sfxBus.connect(master); master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes(); startAmbience(); startMusic(); startRain();
  }
  ['pointerdown', 'touchend', 'click'].forEach(ev => addEventListener(ev, () => unlock(), true));
  function volumes() { if (!ctx) return; master.gain.value = S().master; musicBus.gain.value = S().music; sfxBus.gain.value = S().sfx; }

  function loopNoise(type, freq, q, gain, dest) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(dest || sfxBus); src.start(0, Math.random());
    return { f, g };
  }
  function startRain() {
    const raw = atob(FF.RAIN), u = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
    ctx.decodeAudioData(u.buffer, buf => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      amb.real = ctx.createGain(); amb.real.gain.value = 0; src.connect(amb.real); amb.real.connect(sfxBus); src.start();
    });
  }
  function startAmbience() {
    amb.wind = loopNoise('bandpass', 380, 0.7, 0);
    amb.rain = loopNoise('highpass', 2200, 0.4, 0);
    amb.water = loopNoise('lowpass', 700, 1, 0);
  }

  /* a PannerNode placed in the world, for 3D positional sound */
  function panner(pos) {
    const p = ctx.createPanner();
    p.panningModel = FF.isTouch ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.1; p.maxDistance = 90;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y || 1.5; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y || 1.5, pos.z);
    p.connect(sfxBus); return p;
  }
  function listener(pos, fx, fz) {
    listenerPos = pos; if (!ctx) return;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y + 1.6; l.positionZ.value = pos.z;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else if (l.setPosition) { l.setPosition(pos.x, pos.y + 1.6, pos.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tone(freq, dur, type, vol, o = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    env(g, t, o.attack || 0.01, vol, dur);
    osc.connect(g); g.connect(o.pos ? panner(o.pos) : (o.bus || sfxBus)); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function burst(freq, dur, type, vol, o = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = o.q || 1;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    env(g, t, o.attack || 0.005, vol, dur);
    src.connect(f); f.connect(g); g.connect(o.pos ? panner(o.pos) : sfxBus); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  const SFX = {
    step: s => {
      const m = { grass: [900, 0.11, 0.16], dirt: [500, 0.1, 0.18], wood: [260, 0.09, 0.3], stone: [1500, 0.06, 0.2], water: [1100, 0.28, 0.3], metal: [2600, 0.07, 0.14], mud: [320, 0.16, 0.28] }[s] || [700, 0.1, 0.16];
      burst(m[0] * (0.85 + Math.random() * 0.3), m[1], s === 'water' ? 'bandpass' : 'lowpass', m[2]);
      if (s === 'wood') tone(110, 0.08, 'sine', 0.12);
      if (s === 'metal') tone(820, 0.12, 'triangle', 0.04);
    },
    jump: () => burst(600, 0.15, 'lowpass', 0.2), land: () => { burst(240, 0.18, 'lowpass', 0.4); },
    pickup: () => { tone(660, 0.12, 'sine', 0.2); tone(990, 0.25, 'sine', 0.16, { delay: 0.08 }); },
    click: () => tone(500, 0.05, 'square', 0.08),
    door: o => { tone(90, 0.7, 'sawtooth', 0.14, { to: 55, pos: o }); burst(400, 0.5, 'bandpass', 0.15, { to: 180, q: 6, pos: o }); },
    locked: () => { tone(130, 0.08, 'square', 0.2); tone(110, 0.1, 'square', 0.2, { delay: 0.1 }); },
    solve: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, { delay: i * 0.11 })),
    wrong: () => tone(160, 0.45, 'sawtooth', 0.16, { to: 90 }),
    bell: (n = 0) => { const f = [392, 494, 587, 698][n % 4]; tone(f, 1.1, 'sine', 0.25); tone(f * 2.76, 0.5, 'sine', 0.07); },
    hurt: () => { tone(190, 0.25, 'sawtooth', 0.25, { to: 80 }); burst(900, 0.15, 'lowpass', 0.3); },
    heartbeat: () => { tone(58, 0.14, 'sine', 0.5); tone(52, 0.16, 'sine', 0.38, { delay: 0.2 }); },
    thunder: () => { burst(900, 3.2, 'lowpass', 0.9, { to: 60, attack: 0.04 }); burst(150, 4, 'lowpass', 0.6, { delay: 0.3, attack: 0.4 }); },
    splash: o => burst(1200, 0.5, 'bandpass', 0.35, { to: 400, pos: o }),
    stone: o => { burst(1800, 0.09, 'bandpass', 0.5, { pos: o }); tone(240, 0.1, 'triangle', 0.3, { pos: o }); },
    creak: o => tone(140, 1.4, 'sawtooth', 0.09, { to: 70, pos: o, attack: 0.3 }),
    crash: o => { burst(800, 1.3, 'lowpass', 0.9, { to: 120, pos: o }); tone(70, 0.8, 'sine', 0.5, { pos: o }); },
    powerdown: () => tone(440, 1.3, 'sawtooth', 0.18, { to: 35 }),
    powerup: () => tone(40, 1.4, 'sawtooth', 0.16, { to: 420 }),
    growl: o => { tone(72, 1.1, 'sawtooth', 0.4, { to: 48, pos: o, attack: 0.15 }); burst(300, 0.9, 'bandpass', 0.3, { pos: o, q: 4, attack: 0.2 }); },
    screech: o => { tone(900, 0.8, 'sawtooth', 0.16, { to: 260, pos: o }); tone(940, 0.8, 'square', 0.08, { to: 300, pos: o }); },
    roar: o => { tone(55, 2.2, 'sawtooth', 0.6, { to: 34, pos: o, attack: 0.3 }); burst(500, 2, 'lowpass', 0.6, { to: 90, pos: o, attack: 0.2 }); },
    whisper: o => SFX.howl(o),
    howl: o => { tone(330, 1.8, 'sine', 0.22, { to: 520, pos: o, attack: 0.5 }); tone(500, 1.3, 'sine', 0.16, { to: 300, pos: o, delay: 1.4 }); },
    owl: o => { tone(370, 0.35, 'sine', 0.2, { pos: o, attack: 0.08 }); tone(350, 0.6, 'sine', 0.2, { pos: o, delay: 0.5, attack: 0.08 }); },
    bird: o => { const f = 2200 + Math.random() * 1600; for (let i = 0; i < 3; i++) tone(f, 0.09, 'sine', 0.1, { to: f * 1.35, delay: i * 0.13, pos: o }); },
    cricket: o => { for (let i = 0; i < 6; i++) tone(4300, 0.03, 'sine', 0.05, { delay: i * 0.055, pos: o }); },
    sting: () => { [233, 247, 466, 494].forEach(f => tone(f, 1.4, 'sawtooth', 0.14, { to: f * 0.7 })); tone(48, 1.6, 'sine', 0.8); burst(2500, 0.7, 'bandpass', 0.5, { to: 200 }); },
    gust: () => burst(250, 3.5, 'lowpass', 0.22, { to: 650, attack: 1.6 }),
    drip: () => { for (let i = 0; i < 9; i++) burst(1800 + Math.random() * 1500, 0.05, 'bandpass', 0.07, { q: 4, delay: Math.random() * 0.5 }); },
    spark: o => burst(5000, 0.12, 'highpass', 0.3, { pos: o })
  };
  const sfx = (name, arg) => { if (ctx && SFX[name]) SFX[name](arg); };

  /* ---------- generative score: drone, sparse melody, tension percussion ---------- */
  function startMusic() {
    const g = ctx.createGain(); g.gain.value = 0.035; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    g.connect(f); f.connect(musicBus);
    music.drones = [55, 82.4, 110.3].map(fr => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr * 2; o.connect(g); return o; });
    music.filter = f; music.next = 0; music.beat = 0; music.tension = 0; music.root = 220; music.cine = false;
  }
  const SCALE = [0, 2, 3, 5, 7, 8, 11, 12, 15];
  function setMood(root, cine) {
    if (!ctx) return; music.root = root; music.cine = !!cine;
    music.drones.forEach((o, i) => o.frequency.setTargetAtTime(root / [2, 1.333, 1][i], ctx.currentTime, 1.5));
  }
  function update(dt, st) {
    if (!ctx) return;
    const t = ctx.currentTime;
    amb.wind.g.gain.value = 0;
    amb.wind.f.frequency.setTargetAtTime(280 + 300 * (0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17)), t, 0.4);
    amb.rain.g.gain.value = 0; if (!st.indoor && st.rain > 0.2 && performance.now() > (FF.nextThunder || 0)) { FF.nextThunder = performance.now() + 9000 + Math.random() * 12000; FF.audio.sfx("thunder"); }
    if (amb.real) amb.real.gain.setTargetAtTime(FF.snowing || st.indoor ? 0 : Math.min(1, st.rain) * 0.3, t, 0.8);
    amb.water.g.gain.value = 0;
    music.tension = FF.damp(music.tension, st.tension, 1.5, dt);
    music.filter.frequency.setTargetAtTime(420 + music.tension * 900 + (music.cine ? 600 : 0), t, 0.3);
    music.next -= dt;
    if (music.next <= 0) {
      music.next = 2.4;
      [0, 0.35, 1.2].forEach((d, i) => tone(i ? 52 : 68, 0.7, 'sine', i === 1 ? 0.12 : 0.22, { to: 36, delay: d, bus: musicBus }));
      const n = [0, 1, 6, 7][Math.floor(Math.random() * 4)], f = music.root / 4 * Math.pow(2, n / 12);
      tone(f, 5, 'sine', 0.07, { bus: musicBus, attack: 2 });
      tone(f * 1.5 * 1.06, 4, 'sine', 0.025, { bus: musicBus, attack: 2, delay: 0.8 });
    }
  }

  const VOICES = {
    you: [0.95, 1.0], sam: [1.05, 1.02], maya: [1.35, 1.04], rao: [1.15, 0.95], tomas: [0.75, 0.85],
    hunter: [0.55, 0.88], voss: [0.85, 0.92], warden: [0.2, 0.7], whisper: [1.6, 0.7]
  };
  function speak(who, text) {
    const syn = window.speechSynthesis;
    if (who === 'whisper' || !syn || !S().speech || S().voice <= 0 || !window.SpeechSynthesisUtterance) return;
    try {
      syn.cancel();
      const u = new SpeechSynthesisUtterance(text), v = VOICES[who] || [1, 1];
      u.pitch = v[0]; u.rate = v[1]; u.volume = S().voice * S().master * (who === 'whisper' ? 0.6 : 1);
      const list = syn.getVoices().filter(x => /^en/i.test(x.lang));
      if (list.length) u.voice = list[Object.keys(VOICES).indexOf(who) % list.length] || list[0];
      syn.speak(u);
    } catch (e) { /* subtitles remain */ }
  }
  const hush = () => { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} };
  const suspend = on => { if (!ctx) return; (on ? ctx.suspend() : ctx.resume()).catch(() => {}); };

  return { unlock, volumes, sfx, speak, hush, update, listener, setMood, suspend, get ready() { return !!ctx; } };
})();
