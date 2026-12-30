/* game.js: main loop, level flow, objectives, interactions, checkpoints, events and endings */
'use strict';
(() => {
const T = THREE, $ = id => document.getElementById(id), ui = FF.ui;

const G = FF.game = {
  mode: 'menu', running: false, clock: 0, inv: {}, keyItems: {}, explored: new Set(),

  init() {
    FF.loadSave();
    const canvas = $('view');
    try { this.renderer = new T.WebGLRenderer({ canvas, antialias: FF.save.settings.quality !== 'low', powerPreference: 'high-performance' }); }
    catch (e) { $('nogl').style.display = 'flex'; return; }
    const R = this.renderer; R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    R.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(64, 1, 0.1, 900);
    this.player = new FF.Player(this.scene, this.camera);
    FF.bindInput(canvas); FF.bindTouch(); ui.bind(); this.applyQuality();
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !ui.blocking()) this.pause(); });
    if (FF.isTouch) document.body.classList.add('touch');
    this.toMenu();
    let last = performance.now();
    const frame = now => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!this.manual) { this.update(dt); this.adapt(dt); }
      R.toneMappingExposure = 1.15 * (FF.save.settings.bright || 1);
      if (this.world) R.render(this.scene, this.camera);
    };
    requestAnimationFrame(frame);
  },
  applyQuality() {
    const q = FF.save.settings.quality, R = this.renderer;
    this.ratio = (q === 'low' ? Math.min(1, devicePixelRatio) * (FF.isTouch ? 0.7 : 0.85) : q === 'medium' ? Math.min(1.4, devicePixelRatio) : Math.min(2, devicePixelRatio));
    R.setPixelRatio(this.ratio);
    R.shadowMap.enabled = q !== 'low'; this.scale = 1; this.resize();
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  },
  /* lower the render resolution on devices that cannot keep up, raise it again when they can */
  adapt(dt) {
    this.ft = (this.ft || 0) + dt; this.fn = (this.fn || 0) + 1;
    if (this.ft < 3) return;
    const avg = this.ft / this.fn; this.ft = this.fn = 0;
    const next = avg > 0.036 ? Math.max(0.55, this.scale - 0.15) : avg < 0.02 ? Math.min(1, this.scale + 0.15) : this.scale;
    if (next !== this.scale) { this.scale = next; this.renderer.setPixelRatio(this.ratio * next); this.resize(); }
  },
  resize() {
    const w = innerWidth || 800, h = innerHeight || 600;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },
  playing() { return this.mode === 'play' && !ui.blocking(); },

  /* ================= level construction ================= */
  unload() {
    ui.clearDialogue(); if (this.world) this.world.destroy(); this.world = null;
    this.items = new Map(); this.enemies = []; this.npcs = {}; this.timers = []; this.events = []; this.flags = {}; this.used = new Set(); this.side = null; this.figure = null; this.speedBoost = 0; this.pool = [];
  },
  build(n) {
    this.unload();
    const def = FF.levels[n - 1];
    this.level = def; this.levelNo = n;
    const world = this.world = new FF.World(this.scene, def.theme);
    if (def.heightMod) world.heightMod = def.heightMod;
    world.buildSky();
    const L = this.makeContext();
    const spec = def.build(L);
    this.spec = spec; this.steps = spec.steps; this.events = (spec.events || []).map(e => Object.assign({ t: e.after }, e));
    if (!def.theme.indoor) { world.buildTerrain(); if (!def.noForest) world.forest(def.forest); }
    /* terrain is built after the level, so settle everything onto it */
    for (const it of this.items.values()) if (it.y === undefined) it.mesh.position.y = world.heightAt(it.x, it.z) + (it.lift || 0);
    this.lights = this.lights || [];
    this.lights.forEach(l => this.scene.remove(l)); this.lights = [];
    for (let i = 0; i < (FF.save.settings.quality === 'low' ? 3 : 6); i++) { const l = new T.PointLight(0xffaa55, 0, 12, 2); this.scene.add(l); this.lights.push(l); }
    return spec;
  },

  /* the toolkit that level files use */
  makeContext() {
    const g = this, w = this.world;
    const L = {
      world: w, g,
      get silent() { return g.silent; },
      item(id, o) {
        let mesh = o.mesh || (o.model ? FF.models[o.model](o.arg) : new T.Group());
        const y = o.y === undefined ? w.heightAt(o.x, o.z) + (o.lift || 0) : o.y;
        mesh.position.set(o.x, y, o.z); if (o.ry !== undefined) mesh.rotation.y = o.ry; w.root.add(mesh);
        const it = Object.assign({ id, range: 2.4, verb: 'Examine', once: true }, o, { mesh });
        g.items.set(id, it); w.clear(o.x, o.z, o.clear || 1.6);
        if (o.glow !== false && !o.invisible) { const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 20), new T.MeshBasicMaterial({ color: 0xffd47a, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; mesh.add(ring); it.ring = ring; }
        return it;
      },
      /* common item kinds */
      note(id, o) {
        return L.item(id, Object.assign({ model: 'paper', label: o.title, verb: 'Read', action: silent => { g.keyItems[id] = { name: o.title, icon: '✎', desc: 'A document you recovered.', read: o.text }; if (!silent) { g.inv[id] = 1; ui.panel('note', `<h2>${FF.esc(o.title)}</h2><p class="note">${FF.esc(o.text).replace(/\{name\}/g, FF.esc(FF.save.name))}</p>`, () => {}); FF.audio.sfx('pickup'); } } }, o));
      },
      key(id, name, desc, o) {
        g.keyItems[id] = { name, icon: o.icon || '⚿', desc };
        return L.item(id, Object.assign({ label: name, verb: 'Take', action: silent => { if (!silent) { g.inv[id] = 1; FF.audio.sfx('pickup'); ui.toast('Collected: ' + name); } if (o.after) o.after(silent); } }, o));
      },
      supply(kind, x, z, tier = 0, y) {
        if (FF.diff().supplies < tier) return;
        const id = `sup_${kind}_${Math.round(x)}_${Math.round(z)}`;
        const stones = kind === 'stone';
        L.item(id, { x, z, y, model: stones ? undefined : kind, mesh: stones ? FF.geo.group(...[[0, 0], [0.22, 0.1], [-0.1, 0.2]].map(p => FF.geo.mesh(new T.DodecahedronGeometry(0.13), FF.mats.rock(), p[0], 0.12, p[1]))) : undefined, label: stones ? 'Throwing stones' : FF.ITEMS[kind].name, verb: 'Take', action: silent => { if (silent) return; if (stones) g.player.stones += 3; else g.inv[kind] = (g.inv[kind] || 0) + 1; FF.audio.sfx('pickup'); ui.toast(stones ? '+3 stones' : 'Collected: ' + FF.ITEMS[kind].name); } });
      },
      tape(x, z, text, y) {
        const n = g.levelNo;
        const it = L.item('tape', { x, z, y, model: 'tape', label: 'Subject tape ' + n, verb: 'Recover', action: silent => {
          if (silent) return; FF.save.tapes[n] = true; FF.persist(); FF.audio.sfx('pickup');
          ui.toast(`Subject tape ${n} recovered (${Object.keys(FF.save.tapes).length}/9)`, 'gold');
          ui.say([['note', `TAPE ${n}. ${text}`]]);
          const c = Object.keys(FF.save.tapes).length; if (c >= 6) g.award('half'); if (c >= 9) g.award('all');
        } });
        if (FF.save.tapes[n]) it.mesh.visible = false, it.gone = true;
        return it;
      },
      give(kind, n = 1) { if (!g.silent) g.inv[kind] = (g.inv[kind] || 0) + n; },
      take(id) { if (!g.silent) delete g.inv[id]; },
      npc(key, look, x, z, o) { const n = new FF.Npc(w, look, x, z, o); g.npcs[key] = n; w.clear(x, z, 1.5); return n; },
      enemy(kind, x, z, o) { const e = new FF.Enemy(w, kind, x, z, o); g.enemies.push(e); return e; },
      clearEnemies() { g.enemies.forEach(e => e.destroy()); g.enemies = []; },
      say(lines, after) { if (g.silent) return; ui.say(lines, after); },
      notify(t) { if (!g.silent) ui.toast(t); },
      sfx(n, a) { if (!g.silent) FF.audio.sfx(n, a); },
      twist(text) { g.twistText = text; if (!g.silent) { ui.toast('A discovery changes everything', 'twist'); FF.audio.sfx('whisper'); FF.audio.sfx('heartbeat'); g.player.shake = 0.25; } },
      after(sec, fn) { if (g.silent) return fn(); g.timers.push({ t: sec, fn }); },
      shake(a) { if (!g.silent) g.player.shake = a; }
    };
    return L;
  },

  /* ================= start / restore / checkpoint ================= */
  startLevel(n, checkpoint) {
    FF.audio.unlock(); FF.audio.suspend(false);
    ui.closeScreen(); ui.closePanel();
    this.silent = false; this.inv = {}; this.keyItems = {}; this.explored = new Set(); this.twistText = '';
    const spec = this.build(n), P = this.player;
    const [sx, sz, syaw] = spec.spawn;
    P.reset(sx, sz, syaw, this.world);
    P.health = 100; P.stamina = 100; P.battery = 100; P.stones = 2 + FF.diff().supplies * 2;
    if (n > 1) { this.inv.flashlight = 1; this.inv.medkit = Math.max(1, FF.diff().supplies); this.inv.bar = 1; this.inv.battery = FF.diff().supplies; }
    P.hasLight = !!this.inv.flashlight;
    this.stepIndex = 0; this.stepTime = 0; this.hits = 0; this.playTime = 0; this.nextRandom = 35 + Math.random() * 20;
    const cp = checkpoint && checkpoint.level === n ? checkpoint : null;
    if (cp) {
      this.silent = true;
      const apply = id => { const it = this.items.get(id); if (it) { if (it.action) it.action(true); this.markUsed(it); } };
      for (let i = 0; i < cp.step && i < this.steps.length; i++) { const s = this.steps[i]; this.stepIndex = i; if (s.enter) s.enter(true); (s.need || []).forEach(apply); if (s.done) s.done(true); }
      this.stepIndex = cp.step; const s = this.steps[cp.step];
      if (s && s.enter) s.enter(true);
      cp.used.forEach(id => { if (this.used.has(id)) return; const it = this.items.get(id); if (!it) return; if (s && (s.need || []).includes(id)) apply(id); else { if (it.keepEffect && it.action) it.action(true); this.markUsed(it); } });
      this.silent = false;
      this.inv = Object.assign({}, cp.inv); P.stones = cp.stones; P.health = Math.max(55, cp.health); P.battery = Math.max(40, cp.battery); this.explored = new Set(cp.explored);
      this.flags = Object.assign(this.flags, cp.flags); this.hits = cp.hits || 0;
      P.reset(cp.pos[0], cp.pos[1], cp.yaw, this.world); P.health = Math.max(55, cp.health); P.hasLight = !!this.inv.flashlight;
      this.enemies.forEach(e => { if (FF.dist(e.x, e.z, P.x, P.z) < 14) e.cool = 5; });
      this.updateObjective();
      ui.title(this.level.title, 'Checkpoint restored');
      this.mode = 'play';
    } else {
      this.enterStep(); this.checkpoint();
      this.beginIntro(spec);
    }
    this.running = true; document.body.classList.add('playing');
    FF.audio.setMood(this.level.root || 220, false);
    this.updateHud(0);
  },
  beginIntro(spec) {
    this.mode = 'cine'; this.cine = { t: 0, dur: 7, kind: 'intro' };
    document.body.classList.add('cine');
    ui.title(this.level.title, `Level ${this.levelNo} of 10`);
    ui.say(spec.intro || []);
  },
  endCine() {
    if (this.mode !== 'cine') return;
    this.mode = 'play'; this.cine = null; document.body.classList.remove('cine'); FF.input.clear();
    this.player.updateCamera(0.016);
  },
  checkpoint() {
    const P = this.player;
    if (P.health <= 0) return;
    const safe = P.onGround && !P.swimming && !P.climbing;
    const prev = FF.save.checkpoint;
    const pos = safe || !prev || prev.level !== this.levelNo ? [P.x, P.z] : prev.pos;
    FF.save.checkpoint = { level: this.levelNo, step: this.stepIndex, used: [...this.used], inv: Object.assign({}, this.inv), stones: P.stones, health: P.health, battery: P.battery, pos, yaw: P.camYaw, flags: Object.assign({}, this.flags), explored: [...this.explored], hits: this.hits };
    FF.persist();
  },
  continueGame() { const c = FF.save.checkpoint; if (c) this.startLevel(c.level, c); },
  restartCheckpoint() { const c = FF.save.checkpoint; if (c && c.level === this.levelNo) this.startLevel(c.level, c); else this.startLevel(this.levelNo); },
  unstick() {
    const P = this.player, c = FF.save.checkpoint, pos = c && c.level === this.levelNo ? c.pos : this.spec.spawn;
    P.reset(pos[0], pos[1], P.camYaw, this.world); this.enemies.forEach(e => { e.cool = 4; e.state = 'patrol'; e.aware = 0; });
    ui.toast('Moved to your last checkpoint.');
  },
  toMenu() {
    FF.audio.hush(); this.running = false; this.mode = 'menu'; ui.closePanel(); document.body.classList.remove('playing', 'cine');
    this.backdrop();
    ui.mainMenu();
  },
  /* a quiet living scene behind the main menu */
  backdrop() {
    this.unload(); this.items = new Map();
    const w = this.world = new FF.World(this.scene, { size: 90, seed: 41, time: 18.6, timeSpeed: 0, fog: 0.028, amp: 2 });
    w.buildSky(); w.path([[0, 45], [3, 10], [-2, -12], [0, -45]], 5); w.pad(0, 0, 6); w.buildTerrain(); w.forest();
    this.player.actor.root.visible = false; this.player.spot.intensity = 0; this.player.fill.intensity = 0;
    this.menuT = 0;
  },

  /* ================= objectives ================= */
  step() { return this.steps && this.steps[this.stepIndex]; },
  enterStep() {
    const s = this.step(); if (!s) return;
    this.stepTime = 0;
    if (s.enter) s.enter(false);
    this.updateObjective();
  },
  updateObjective() {
    const s = this.step(); if (!s) return;
    let detail = '';
    if (s.need && s.need.length > 1) detail = `${s.need.filter(id => this.used.has(id)).length} / ${s.need.length}`;
    else if (s.wait) detail = `${Math.max(0, Math.ceil(s.wait - this.stepTime))}s`;
    else if (s.limit) detail = `${Math.max(0, Math.ceil(s.limit * (FF.save.difficulty === 'easy' ? 1.5 : FF.save.difficulty === 'hard' ? 0.85 : 1) - this.stepTime))}s remaining`;
    this.detail = detail;
    ui.objective(`Level ${this.levelNo} · ${this.level.title}`, s.text.replace(/\{name\}/g, FF.save.name), detail);
  },
  stepComplete() {
    const s = this.step();
    if (s.done) s.done(false);
    this.stepIndex++;
    if (this.stepIndex >= this.steps.length) return this.levelComplete();
    FF.audio.sfx('solve'); ui.toast('Objective complete', 'gold');
    this.enterStep(); this.checkpoint();
  },
  checkStep(dt) {
    const s = this.step(); if (!s) return;
    this.stepTime += dt;
    const P = this.player;
    if (s.need) { if (s.need.every(id => this.used.has(id))) return this.stepComplete(); }
    else if (s.reach) { const r = s.reach; if (FF.dist(P.x, P.z, r.x, r.z) < r.r && (r.minY === undefined || P.y > r.minY)) return this.stepComplete(); }
    else if (s.flag) { if (this.flags[s.flag]) return this.stepComplete(); }
    else if (s.wait) { if (this.stepTime >= s.wait) return this.stepComplete(); if (Math.floor(this.stepTime) !== Math.floor(this.stepTime - dt)) this.updateObjective(); }
    if (s.limit) {
      const lim = s.limit * (FF.save.difficulty === 'easy' ? 1.5 : FF.save.difficulty === 'hard' ? 0.85 : 1);
      if (this.stepTime > lim) return this.die(s.fail || 'You ran out of time.');
      if (Math.floor(this.stepTime) !== Math.floor(this.stepTime - dt)) this.updateObjective();
    }
    if (s.tick) s.tick(dt);
  },
  /* where the current objective wants you */
  targets() {
    const s = this.step(); if (!s) return [];
    if (s.need) return s.need.filter(id => !this.used.has(id)).map(id => this.items.get(id)).filter(Boolean).map(it => ({ x: it.x, z: it.z, y: it.mesh.position.y, id: it.id }));
    if (s.mark) return [{ x: s.mark[0], z: s.mark[1], y: this.world.heightAt(s.mark[0], s.mark[1]) }];
    if (s.reach) return [{ x: s.reach.x, z: s.reach.z, y: s.reach.minY !== undefined ? s.reach.minY + 0.5 : this.world.heightAt(s.reach.x, s.reach.z) }];
    return [];
  },

  /* ================= interaction ================= */
  available(it) {
    if (it.gone || this.used.has(it.id)) return false;
    if (it.when) { const i = this.steps.findIndex(s => s.id === it.when); if (this.stepIndex < i) return false; }
    if (it.show && !it.show()) return false;
    return true;
  },
  nearestItem() {
    const P = this.player; let best = null, bd = 1e9;
    for (const it of this.items.values()) {
      if (!this.available(it)) continue;
      const d = FF.dist(P.x, P.z, it.x, it.z);
      if (d > it.range || Math.abs(it.mesh.position.y - P.y) > 2.6) continue;
      const score = d + Math.abs(FF.angDiff(P.camYaw, Math.atan2(it.x - P.x, it.z - P.z))) * 0.35;
      if (score < bd) { bd = score; best = it; }
    }
    return best;
  },
  markUsed(it) { if (!it.once) return; this.used.add(it.id); if (!it.stays) it.mesh.visible = false; if (it.ring) it.ring.visible = false; if (it.col) it.col.off = true; },
  interact(it) {
    if (!it) return;
    if (it.requires && !this.inv[it.requires]) { FF.audio.sfx('locked'); ui.toast(it.lockedText || 'Something is needed here.'); return; }
    if (it.locked && it.locked()) { FF.audio.sfx('locked'); ui.toast(it.lockedText || 'Not yet.'); return; }
    if (it.puzzle) { ui.puzzle(it.puzzle, () => { this.markUsed(it); if (it.action) it.action(false); if (this.mode === 'play') this.updateObjective(); this.checkpoint(); }); return; }
    this.markUsed(it);
    if (it.action) it.action(false);
    if (this.mode !== 'play') return;
    this.updateObjective();
    if (it.once) this.checkpoint();
  },
  puzzleSolved() { this.solved = (this.solved || 0) + 1; if (this.solved >= 5) this.award('solver'); },

  /* ================= damage, noise, alerts ================= */
  noise(x, z, r) { for (const e of this.enemies) e.hear(x, z, r); },
  alert(e) { ui.toast(e.K.label + ' has seen you!', 'danger'); },
  flag(n) { if (n === 'stunned') { this.award('light'); ui.toast('The light drives it back'); } },
  hurt(amount, from, quiet) {
    const P = this.player;
    if (this.mode !== 'play' || this.invincible) return;
    if (from && P.invuln > 0) return;
    P.health -= amount;
    if (!quiet) { P.invuln = 1.2; this.hits++; P.shake = 0.35; FF.audio.sfx('hurt'); $('damage').classList.add('show'); setTimeout(() => $('damage').classList.remove('show'), 250); }
    if (from) { const d = FF.dist(from.x, from.z, P.x, P.z) || 1; [P.x, P.z] = this.world.resolve(P.x + (P.x - from.x) / d * 1.2, P.z + (P.z - from.z) / d * 1.2, 0.36, P.y, 1.7); }
    if (P.health <= 0) this.die(from ? from.K.label + ' took you.' : 'The forest took you.');
  },
  die(reason) {
    if (this.mode === 'dead') return;
    this.mode = 'dead'; ui.closePanel(); ui.clearDialogue(); FF.audio.sfx('growl'); document.body.classList.remove('playing');
    ui.screen('dead', `<h2 class="red">You did not make it</h2><p>${FF.esc(reason)}</p>${ui.btn('restart', 'Restart checkpoint')}${ui.btn('quit', 'Main menu')}`, 'dim');
  },
  award(id) {
    if (FF.save.ach[id] || !FF.ACH[id]) return;
    FF.save.ach[id] = true; FF.persist(); ui.toast('Achievement: ' + FF.ACH[id][0], 'gold');
  },
  pause() { if (this.mode !== 'play' && this.mode !== 'cine') return; this.paused = this.mode; this.mode = 'pause'; ui.closePanel(); FF.audio.hush(); document.body.classList.remove('playing'); ui.pause(); },
  resume() { ui.closeScreen(); this.mode = this.paused || 'play'; document.body.classList.add('playing'); this.player.hasLight = !!this.inv.flashlight; },
  onKey(code) {
    if (this.mode === 'cine' && (code === 'Enter' || code === 'Space' || code === 'KeyE') && this.cine && this.cine.kind === 'intro' && this.cine.t > 0.4) { this.endCine(); ui.clearDialogue(); }
    else if (this.mode === 'pause' && (code === 'Escape' || code === 'KeyP') && ui.screenOpen === 'pause') { FF.input.actions.length = 0; this.resume(); }
    else if (code === 'Enter' && ui.line) ui.nextLine();
  },

  levelComplete() {
    const n = this.levelNo;
    this.mode = 'done'; this.stepIndex = this.steps.length;
    if (n === 1) this.award('first');
    if (n === 4 && !this.hits) this.award('ghost');
    if (n === 9) this.award('survivor');
    if (FF.save.difficulty === 'hard') this.award('hard');
    FF.save.unlocked = Math.max(FF.save.unlocked, Math.min(10, n + 1));
    FF.save.checkpoint = n < 10 ? { level: n + 1, step: 0, used: [], inv: { flashlight: 1, medkit: Math.max(1, this.inv.medkit || 0), bar: Math.max(1, this.inv.bar || 0), battery: this.inv.battery || 0 }, stones: Math.max(2, this.player.stones), health: 100, battery: 100, pos: null, yaw: 0, flags: {}, explored: [], hits: 0 } : null;
    FF.persist();
    ui.clearDialogue(); ui.closePanel(); document.body.classList.remove('playing'); FF.audio.sfx('solve');
    const mins = Math.floor(this.playTime / 60), secs = Math.floor(this.playTime % 60);
    ui.screen('complete', `<p class="eyebrow">Level ${n} complete · ${mins}:${String(secs).padStart(2, '0')}</p><h2>${FF.esc(this.level.title)}</h2><p class="twist">${FF.esc(this.level.twist).replace(/\{name\}/g, FF.esc(FF.save.name))}</p>${ui.btn('next:' + (n + 1), 'Continue to Level ' + (n + 1))}${ui.btn('quit', 'Main menu')}`, 'dim');
  },

  /* ================= endings ================= */
  offerChoice() {
    const tapes = Object.keys(FF.save.tapes).length, secret = tapes >= 6;
    this.mode = 'choice'; ui.clearDialogue(); document.body.classList.remove('playing');
    ui.screen('choice', `<p class="eyebrow">The decision</p><h2>The Root is waiting, ${FF.esc(FF.save.name)}</h2>
      ${ui.btn('choose:good', 'Sever the Root and carry the evidence out<small>Tell the world what happened here.</small>')}
      ${ui.btn('choose:dark', 'Take Voss’s offer and join the forest<small>Never be afraid, or alone, again.</small>')}
      ${ui.btn('choose:secret', secret ? 'Play back the tapes into the Root<small>Ask who has been running the experiment.</small>' : `??? <small>Recover at least 6 subject tapes to unlock (${tapes}/9). Use Level Selection to find the rest.</small>`, secret ? '' : 'disabled')}`, 'dim');
  },
  choose(k) {
    if (k === 'secret' && Object.keys(FF.save.tapes).length < 6) return;
    ui.closeScreen(); $('titlecard').classList.remove('show'); this.ending = k; this.mode = 'cine'; this.cine = { t: 0, dur: 1e9, kind: 'ending' };
    document.body.classList.add('cine'); this.enemies.forEach(e => e.destroy()); this.enemies = [];
    const E = FF.endings[k], w = this.world;
    E.stage(this.makeContext());
    ui.say(E.lines, () => this.showEnding(k));
    FF.audio.setMood(E.root, true);
    w.rain = k === 'good' ? 0 : w.rain;
  },
  showEnding(k) {
    const E = FF.endings[k];
    FF.save.endings[k] = true; FF.save.checkpoint = null; FF.persist(); this.award(k);
    this.mode = 'end'; document.body.classList.remove('cine');
    ui.screen('end', `<p class="eyebrow">${E.tag}</p><h2>${E.title}</h2><p class="twist">${FF.esc(E.text).replace(/\{name\}/g, FF.esc(FF.save.name))}</p><p class="clue">Endings found: ${Object.keys(FF.save.endings).length}/3. Level 10 can be replayed from Level Selection.</p>${ui.btn('level:10', 'Replay the final level')}${ui.btn('quit', 'Main menu')}`, 'dim');
  },

  /* ================= unexpected events ================= */
  randomEvent() {
    const w = this.world, P = this.player, ind = w.theme.indoor, sneaky = this.level.quiet;
    const pool = ['side'];
    if (ind) pool.push('power'); else pool.push('weather', 'weather');
    if (this.enemies.length) pool.push('enemy');
    if (!this.pool.length) this.pool = pool.sort(() => Math.random() - 0.5);
    const k = this.pool.pop();
    if (sneaky && k === 'enemy') return;
    this.runEvent(k);
  },
  spotNear(min, max) {
    const P = this.player;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28, d = min + Math.random() * (max - min), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
      if (!this.world.walkable(x, z, 0.6)) continue;
      if (this.world.findPath(P.x, P.z, x, z, { max: 2500 })) return [x, z];
    }
    return null;
  },
  runEvent(k) {
    const w = this.world, P = this.player;
    if (k === 'weather') {
      const to = w.rain > 0.4 ? 0.05 : 0.85; this.weatherTo = to;
      ui.toast(to > 0.5 ? 'The sky turns. A storm is coming.' : 'The rain dies away. It is suddenly very quiet.');
      if (to > 0.5) { w.flash = 1; setTimeout(() => FF.audio.sfx('thunder'), 600); }
    } else if (k === 'whisper') {
      const x = P.x - Math.sin(P.camYaw) * 4, z = P.z - Math.cos(P.camYaw) * 4;
      FF.audio.sfx('whisper', { x, y: P.y + 1.6, z });
      const l = ['{name}... behind you.', 'You left us here.', 'Not this path. You tried this one.', 'How many times, {name}?'];
      ui.say([['whisper', l[Math.floor(Math.random() * l.length)]]]);
    } else if (k === 'figure') {
      const spot = this.spotNear(12, 20); if (!spot) return;
      const a = FF.creature.hollow(); w.root.add(a.root); a.root.position.set(spot[0], w.heightAt(...spot), spot[1]); a.root.rotation.y = Math.atan2(P.x - spot[0], P.z - spot[1]);
      this.figure = { a, t: 3.5, x: spot[0], z: spot[1] }; FF.audio.sfx('owl', { x: spot[0], y: 2, z: spot[1] }); ui.toast('Something is standing between the shadows.');
    } else if (k === 'power') {
      if (!w.power) return;
      w.power = false; this.blackout = 9; FF.audio.sfx('powerdown'); ui.toast('Power failure. Use your flashlight.', 'danger');
    } else if (k === 'enemy') {
      this.enemies.forEach(e => e.route.reverse()); this.boost = 14; this.enemyBoost = true;
      this.enemies.forEach(e => { if (e.state === 'patrol') { const s = this.spotNear(8, 14); if (s) { e.state = 'investigate'; e.goal = s; e.timer = 9; } } });
      ui.toast('The hunters change their pattern. They are searching near you.', 'danger'); FF.audio.sfx('howl', { x: P.x + 20, y: 2, z: P.z });
    } else if (k === 'side') {
      if (this.side) return;
      const spot = this.spotNear(12, 26); if (!spot) return;
      const L = this.makeContext(), id = 'side' + Math.floor(this.clock);
      const it = L.item(id, { x: spot[0], z: spot[1], mesh: FF.geo.group(FF.models.crate(), FF.geo.mesh(new T.CylinderGeometry(0.06, 0.06, 7, 6), FF.mats.glow(0xff5030), 0, 4.4, 0, false)), label: 'Emergency cache', verb: 'Open', action: s => { if (s) return; L.give('medkit'); L.give('battery'); L.give('bar'); this.player.stones += 3; this.side = null; this.award('side'); FF.audio.sfx('pickup'); ui.toast('Sudden mission complete: supplies recovered', 'gold'); } });
      this.side = { it, t: 80 };
      ui.toast('SUDDEN MISSION: a flare marks an emergency cache. Reach it in 80 seconds.', 'twist'); FF.audio.sfx('powerup');
    }
  },

  /* ================= frame ================= */
  update(dt) {
    this.clock += dt;
    const w = this.world; if (!w) return;
    const I = FF.input, P = this.player;
    if (this.mode === 'menu') {
      this.menuT += dt; const a = this.menuT * 0.045;
      this.camera.position.set(Math.sin(a) * 4, 3.2 + Math.sin(a * 2) * 0.4, 14 - (this.menuT * 0.25) % 20);
      this.camera.lookAt(0, 2.6, this.camera.position.z - 10);
      w.update(dt, this.camera, this.camera.position);
      FF.audio.update(dt, { wind: 0.6, rain: 0, water: 0, tension: 0 });
      I.actions.length = 0; return;
    }
    /* actions */
    if (I.take('pause')) {
      if (ui.panelOpen) ui.closePanel();
      else if (this.mode === 'play' || this.mode === 'cine') { if (this.cine && this.cine.kind === 'ending') return; return this.pause(); }
    }
    if (ui.panelOpen) {
      if (I.take('inv')) { if (ui.panelOpen === 'inv') ui.closePanel(); else ui.inventory(); }
      else if (I.take('map')) { if (ui.panelOpen === 'map') ui.closePanel(); else ui.map(); }
      else if (I.take('interact') && ui.panelOpen === 'note') ui.closePanel();
      I.actions.length = 0; I.lookX = I.lookY = 0;
      FF.audio.update(dt, this.ambience());
      return;
    }
    if (this.mode === 'cine') return this.updateCine(dt);
    if (this.mode !== 'play') { I.actions.length = 0; return; }

    this.playTime += dt;
    if (I.take('inv')) return ui.inventory();
    if (I.take('map')) return ui.map();
    if (I.take('view')) { FF.save.settings.camera = P.first ? 'third' : 'first'; FF.persist(); ui.toast(P.first ? 'First person' : 'Third person'); }
    if (I.take('flash')) {
      if (!this.inv.flashlight) ui.toast('You have no flashlight yet.');
      else if (!P.flashOn && P.battery <= 2) ui.toast('Battery flat. Press R, or wait for the dynamo.');
      else { P.flashOn = !P.flashOn; FF.audio.sfx('click'); }
    }
    if (I.take('reload')) {
      if (this.inv.battery > 0 && P.battery < 90) { this.inv.battery--; P.battery = 100; FF.audio.sfx('pickup'); ui.toast('Flashlight reloaded'); }
      else ui.toast(this.inv.battery > 0 ? 'The battery is still good.' : 'No spare batteries.');
    }
    if (I.take('throw')) P.throwStone(this);
    P.hasLight = !!this.inv.flashlight;
    const near = this.nearestItem();
    if (I.take('interact')) { if (near) this.interact(near); else if (ui.line) ui.nextLine(); if (this.mode !== 'play' || ui.panelOpen) return; }

    P.update(dt, this);
    I.take('jump');
    w.update(dt, this.camera, P);

    const frozen = !!ui.line && ui.line.who !== 'whisper';
    let tension = 0, aware = 0;
    for (const e of this.enemies) {
      if (!frozen) e.update(dt, P, this); else e.actor.anim(dt, { speed: 0 });
      if (this.mode !== 'play') return;
      const d = FF.dist(e.x, e.z, P.x, P.z);
      if (e.state === 'chase') tension = 1; else if (d < 14) tension = Math.max(tension, 0.3 + (e.aware > 0.2 ? 0.3 : 0));
      aware = Math.max(aware, e.state === 'chase' ? 1 : e.aware);
    }
    this.tension = tension; this.aware = aware;
    for (const k in this.npcs) if (this.npcs[k].visible) this.npcs[k].update(dt, P);
    for (const h of w.hazards) h.update(dt, P, this);
    if (this.mode !== 'play') return;

    for (const t of this.timers) t.t -= dt;
    const due = this.timers.filter(t => t.t <= 0); this.timers = this.timers.filter(t => t.t > 0); due.forEach(t => t.fn());

    /* items bob and glow */
    for (const it of this.items.values()) {
      const vis = this.available(it);
      if (!it.stays) it.mesh.visible = vis && !it.invisible;
      if (it.ring) { it.ring.visible = vis; it.ring.material.opacity = 0.35 + 0.3 * Math.sin(this.clock * 3 + it.x); }
    }

    /* scripted and random events */
    for (const e of this.events) {
      if (e.fired) continue;
      if (e.step && (!this.step() || this.step().id !== e.step)) continue;
      if (e.near && FF.dist(P.x, P.z, e.near[0], e.near[1]) > e.near[2]) continue;
      if (e.after !== undefined) { e.t -= dt; if (e.t > 0) continue; }
      e.fired = true; e.run();
    }
    if (!frozen && !this.level.noRandom && (this.nextRandom -= dt) <= 0) { this.nextRandom = 38 + Math.random() * 35; this.randomEvent(); }
    if (this.weatherTo !== undefined) { w.rain = FF.damp(w.rain, this.weatherTo, 0.35, dt); if (Math.abs(w.rain - this.weatherTo) < 0.02) this.weatherTo = undefined; w.wind = 0.5 + w.rain; }
    if (this.blackout > 0 && (this.blackout -= dt) <= 0) { w.power = true; FF.audio.sfx('powerup'); ui.toast('Power restored'); }
    if (this.enemyBoost && (this.boost -= dt) <= 0) this.enemyBoost = false;
    if (this.figure) {
      const f = this.figure; f.t -= dt; f.a.anim(dt, { speed: 0 });
      if (f.t <= 0 || FF.dist(P.x, P.z, f.x, f.z) < 8) { w.root.remove(f.a.root); this.figure = null; FF.audio.sfx('whisper', { x: f.x, y: 1.6, z: f.z }); }
    }
    if (this.side) { this.side.t -= dt; if (this.used.has(this.side.it.id)) this.side = null; else if (this.side.t <= 0) { this.side.it.gone = true; this.side.it.mesh.visible = false; this.side = null; ui.toast('The flare burns out. The cache is lost.'); } }

    this.checkStep(dt);
    if (this.mode !== 'play') return;

    const H = w.half, ci = Math.floor((P.x + H) / (H * 2) * 24), cj = Math.floor((P.z + H) / (H * 2) * 24);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) < 4) this.explored.add((ci + i) + ',' + (cj + j));

    ui.tickDialogue(dt);
    this.updateLights(dt);
    this.updateHud(dt, near);
    const fx = Math.sin(P.camYaw), fz = Math.cos(P.camYaw);
    FF.audio.listener(P, fx, fz);
    FF.audio.update(dt, this.ambience());
    this.wildlife(dt);
  },
  ambience() {
    const w = this.world, P = this.player;
    let water = 0; for (const a of w.waters) { const dx = Math.max(a.x0 - P.x, 0, P.x - a.x1), dz = Math.max(a.z0 - P.z, 0, P.z - a.z1); water = Math.max(water, 1 - Math.hypot(dx, dz) / 16); }
    return { wind: w.theme.indoor ? 0.12 : w.wind, rain: w.rain, indoor: w.theme.indoor, water: Math.max(0, water), tension: this.tension || 0 };
  },
  wildlife(dt) {
    if ((this.wildT = (this.wildT || 3) - dt) > 0) return;
    this.wildT = 2.5 + Math.random() * 5;
    const w = this.world, P = this.player, a = Math.random() * 6.28, pos = { x: P.x + Math.sin(a) * 18, y: 3, z: P.z + Math.cos(a) * 18 };
    if (w.theme.indoor) FF.audio.sfx(Math.random() < 0.6 ? 'creak' : 'spark', pos);
    else if (w.night > 0.5) FF.audio.sfx(['owl', 'howl', 'creak'][Math.floor(Math.random() * 3)], pos);
    else if (w.rain < 0.3) FF.audio.sfx(['bird', 'bird', 'bird', 'creak'][Math.floor(Math.random() * 4)], pos);
  },
  updateCine(dt) {
    const c = this.cine, w = this.world, P = this.player, cam = this.camera;
    c.t += dt;
    if (c.kind === 'intro') {
      const k = Math.min(1, c.t / c.dur), e = k * k * (3 - 2 * k), a = P.camYaw + (1 - e) * 2.2, d = FF.lerp(16, 4.3, e), ind = w.theme.indoor;
      const y = ind ? Math.min(w.ceiling - 0.3, P.y + 2.6) : P.y + FF.lerp(11, 2.4, e);
      const dd = ind ? Math.min(d, 3) : d;
      cam.position.set(P.x - Math.sin(a) * dd, Math.max(y, w.heightAt(P.x - Math.sin(a) * dd, P.z - Math.cos(a) * dd) + 1), P.z - Math.cos(a) * dd);
      cam.lookAt(P.x, P.y + 1.3, P.z);
      P.animate(dt);
      if (FF.input.take('interact') || FF.input.take('jump') || c.t >= c.dur) this.endCine();
    } else {
      const a = c.t * 0.12, E = FF.endings[this.ending];
      cam.position.set(P.x + Math.sin(a) * E.orbit, P.y + E.height + c.t * E.rise, P.z + Math.cos(a) * E.orbit);
      cam.lookAt(P.x, P.y + 1.5 + c.t * E.rise * 0.6, P.z);
      P.animate(dt); if (E.tick) E.tick(this, dt, c.t);
      for (const k in this.npcs) if (this.npcs[k].visible) this.npcs[k].update(dt, P);
      if (FF.input.take('interact') || FF.input.take('jump')) ui.nextLine();
    }
    FF.input.actions.length = 0; FF.input.lookX = FF.input.lookY = 0;
    w.update(dt, cam, P);
    ui.tickDialogue(dt);
    this.updateLights(dt);
    FF.audio.update(dt, this.ambience());
  },
  updateLights(dt) {
    const w = this.world, P = this.player;
    const list = w.lamps.filter(l => !l.powered || w.power).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    this.lights.forEach((light, i) => {
      const l = list[i];
      if (!l) { light.intensity = 0; return; }
      light.position.set(l.x, l.y, l.z); light.color.setHex(l.color); light.distance = l.dist;
      light.intensity = l.intensity * (l.flicker ? 0.8 + 0.2 * Math.sin(this.clock * 13 + i * 3) * Math.sin(this.clock * 7) : 1);
    });
  },
  updateHud(dt, near) {
    const P = this.player;
    $('hp').style.width = Math.max(0, P.health) + '%'; $('hpn').textContent = Math.max(0, Math.ceil(P.health));
    $('st').style.width = P.stamina + '%'; $('bt').style.width = P.battery + '%';
    $('batrow').style.display = this.inv.flashlight ? '' : 'none';
    $('prompt').style.display = near ? 'block' : 'none';
    if (near) $('prompt').innerHTML = `<kbd>${FF.isTouch ? 'USE' : 'E'}</kbd> ${FF.esc(near.verb)}: ${FF.esc(near.label)}`;
    else if (P.climbing) { $('prompt').style.display = 'block'; $('prompt').textContent = 'Climbing'; }
    const aw = this.aware || 0;
    $('aware').style.opacity = aw > 0.03 ? 1 : 0; $('awarefill').style.width = aw * 100 + '%';
    $('awaretext').textContent = aw >= 1 ? 'HUNTED' : P.crouching && P.inBush ? 'HIDDEN' : 'NOTICED';
    $('hidden').style.display = P.crouching && P.inBush && this.enemies.length && aw <= 0.03 ? 'block' : 'none';
    document.body.classList.toggle('tense', (this.tension || 0) > 0.8);
    document.body.classList.toggle('lowhp', P.health < 30);
    /* objective marker */
    const m = $('marker'), ts = this.targets();
    if (FF.save.settings.markers && ts.length && this.mode === 'play') {
      let t = ts[0], bd = 1e9; for (const x of ts) { const d = FF.dist(x.x, x.z, P.x, P.z); if (d < bd) { bd = d; t = x; } }
      const v = new T.Vector3(t.x, (t.y || 0) + 1.8, t.z), cam = this.camera; cam.updateMatrixWorld();
      v.applyMatrix4(cam.matrixWorldInverse); const behind = v.z > 0; v.applyMatrix4(cam.projectionMatrix);
      let x = v.x, y = v.y;
      if (behind) { x = -x; y = -0.9; if (Math.abs(x) < 0.3) x = x < 0 ? -0.9 : 0.9; }
      x = FF.clamp(x, -0.86, 0.86); y = FF.clamp(y, -0.55, 0.55);
      m.style.display = 'block'; m.style.left = (x + 1) * 50 + '%'; m.style.top = (1 - y) * 50 + '%';
      m.lastElementChild.textContent = Math.round(bd) + ' m';
    } else m.style.display = 'none';
  }
};
})();
