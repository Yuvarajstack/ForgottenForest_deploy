/* core.js: namespace, math, settings, save data, input */
'use strict';
const FF = window.FF = { levels: [] };

FF.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
FF.lerp = (a, b, t) => a + (b - a) * t;
FF.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
FF.dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
FF.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
FF.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
FF.noise2 = (x, y) => {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return FF.lerp(FF.lerp(h(xi, yi), h(xi + 1, yi), u), FF.lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
};

/* ---------- settings ---------- */
FF.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
FF.DIFF = {
  easy:   { label: 'Easy',   damage: 0.55, sight: 0.7, speed: 0.86, supplies: 2, drain: 0.6, regen: 1.4, hunt: 0.7 },
  normal: { label: 'Normal', damage: 1,    sight: 1,   speed: 1,    supplies: 1, drain: 1,   regen: 0.5, hunt: 1 },
  hard:   { label: 'Hard',   damage: 1.5,  sight: 1.25, speed: 1.1, supplies: 0, drain: 1.45, regen: 0,  hunt: 1.3 }
};
const SAVE_KEY = 'forgotten-forest-v1';
FF.defaultSave = () => ({
  name: 'Alex', difficulty: 'normal', unlocked: 1, checkpoint: null, tapes: {}, ach: {}, endings: {},
  settings: { master: 0.8, music: 0.55, sfx: 0.8, voice: 0.9, speech: true, quality: FF.isTouch ? 'low' : 'medium', sens: 1, bright: 1, invertY: false, markers: true, camera: 'third' }
});
FF.save = FF.defaultSave();
FF.loadSave = () => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw), def = FF.defaultSave();
      FF.save = Object.assign(def, d, { settings: Object.assign(def.settings, d.settings || {}) });
    }
    if (FF.isTouch) FF.save.settings.quality = 'low';
  } catch (e) { /* storage unavailable: keep in-memory save */ }
};
FF.persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(FF.save)); return true; } catch (e) { return false; } };
FF.diff = () => FF.DIFF[FF.save.difficulty] || FF.DIFF.normal;

/* ---------- input ---------- */
FF.input = {
  keys: {}, actions: [], lookX: 0, lookY: 0, joyX: 0, joyY: 0, sprintToggle: false, crouchToggle: false, jumpHeld: false,
  press(a) { this.actions.push(a); },
  take(a) { const i = this.actions.indexOf(a); if (i >= 0) { this.actions.splice(i, 1); return true; } return false; },
  clear() { this.keys = {}; this.actions.length = 0; this.lookX = this.lookY = this.joyX = this.joyY = 0; this.jumpHeld = false; },
  axis() {
    const k = this.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joyX;
    let y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joyY;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  },
  sprint() { return this.keys.ShiftLeft || this.keys.ShiftRight || this.sprintToggle; },
  crouch() { return this.keys.ControlLeft || this.keys.ControlRight || this.keys.KeyC || this.crouchToggle; },
  jumping() { return this.keys.Space || this.jumpHeld; }
};

FF.bindInput = canvas => {
  const I = FF.input;
  const MAP = { KeyE: 'interact', Space: 'jump', KeyF: 'flash', KeyR: 'reload', Tab: 'inv', KeyI: 'inv', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyV: 'view', KeyQ: 'throw' };
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (FF.game && FF.game.running && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || e.ctrlKey)) e.preventDefault();
    I.keys[e.code] = true;
    if (!e.repeat && MAP[e.code]) I.press(MAP[e.code]);
    if (!e.repeat && FF.game) FF.game.onKey(e.code);
  });
  addEventListener('keyup', e => { I.keys[e.code] = false; });
  addEventListener('blur', () => I.clear());

  let dragging = false, lx = 0, ly = 0;
  canvas.addEventListener('mousedown', e => {
    FF.audio.unlock();
    dragging = true; lx = e.clientX; ly = e.clientY;
    if (FF.game.playing() && !FF.isTouch && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* drag-look fallback */ }
    }
  });
  addEventListener('mouseup', () => dragging = false);
  addEventListener('mousemove', e => {
    if (document.pointerLockElement === canvas) { I.lookX += e.movementX; I.lookY += e.movementY; }
    else if (dragging) { I.lookX += (e.clientX - lx) * 1.4; I.lookY += (e.clientY - ly) * 1.4; lx = e.clientX; ly = e.clientY; }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && FF.game.playing() && !FF.ui.blocking() && !FF.game.lockReleasedOnPurpose) I.press('pause');
    FF.game.lockReleasedOnPurpose = false;
  });
};

FF.bindTouch = () => {
  const I = FF.input, joy = document.getElementById('joy'), knob = document.getElementById('knob'), look = document.getElementById('lookpad');
  let jid = null, lid = null, lx = 0, ly = 0;
  const moveJoy = t => {
    const r = joy.getBoundingClientRect(), R = r.width / 2;
    let dx = t.clientX - (r.left + R), dy = t.clientY - (r.top + R);
    const l = Math.hypot(dx, dy), max = R * 0.7;
    if (l > max) { dx *= max / l; dy *= max / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    I.joyX = dx / max; I.joyY = -dy / max;
  };
  joy.addEventListener('touchstart', e => { e.preventDefault(); FF.audio.unlock(); const t = e.changedTouches[0]; jid = t.identifier; moveJoy(t); }, { passive: false });
  look.addEventListener('touchstart', e => { e.preventDefault(); FF.audio.unlock(); const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: false });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === jid) { e.preventDefault(); moveJoy(t); }
      else if (t.identifier === lid) { e.preventDefault(); I.lookX += (t.clientX - lx) * 2.2; I.lookY += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === jid) { jid = null; I.joyX = I.joyY = 0; knob.style.transform = ''; }
      if (t.identifier === lid) lid = null;
    }
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end);

  document.querySelectorAll('[data-act]').forEach(b => {
    const act = b.dataset.act;
    const down = e => {
      e.preventDefault(); FF.audio.unlock();
      if (act === 'sprint') I.sprintToggle = !I.sprintToggle;
      else if (act === 'crouch') I.crouchToggle = !I.crouchToggle;
      else if (act === 'jump') { I.jumpHeld = true; I.press('jump'); }
      else I.press(act);
      b.classList.toggle('on', act === 'sprint' ? I.sprintToggle : act === 'crouch' ? I.crouchToggle : true);
    };
    const up = () => { if (act === 'jump') I.jumpHeld = false; if (act !== 'sprint' && act !== 'crouch') b.classList.remove('on'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });
};
