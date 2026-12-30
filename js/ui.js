/* ui.js: HUD, dialogue, puzzles, inventory, map and every menu */
'use strict';
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

FF.ITEMS = {
  medkit: { name: 'Med kit', icon: '✚', desc: 'Restores 50 health.', use: g => { if (g.player.health >= 100) return 'You are not hurt.'; g.player.health = Math.min(100, g.player.health + 50); } },
  bar: { name: 'Energy bar', icon: '▰', desc: 'Restores all stamina and 10 health.', use: g => { g.player.stamina = 100; g.player.exhausted = false; g.player.health = Math.min(100, g.player.health + 10); } },
  battery: { name: 'Battery', icon: '▮', desc: 'Fresh power for the flashlight (R).', use: g => { if (g.player.battery > 90) return 'The flashlight is still charged.'; g.player.battery = 100; } },
  flashlight: { name: 'Flashlight', icon: '☼', desc: 'Press F. Its beam drives back the Hollowed. A hand dynamo slowly recharges a flat battery.' }
};
FF.ACH = {
  first: ['Into the Trees', 'Complete Level 1'], ghost: ['Unseen', 'Finish The Hunter without being caught'], light: ['Bearer of Light', 'Stagger a creature with the flashlight'],
  solver: ['Pattern Reader', 'Solve 5 puzzles'], swim: ['Cold Water', 'Swim in the flooded forest'], half: ['Archivist', 'Recover 6 subject tapes'], all: ['Total Recall', 'Recover all 9 subject tapes'],
  side: ['Good Instincts', 'Complete a sudden mission'], hard: ['Iron Nerves', 'Complete any level on Hard'],
  good: ['The Truth Gets Out', 'Reach the Good ending'], dark: ['Root and Branch', 'Reach the Dark ending'], secret: ['Subject Zero', 'Reach the Secret ending']
};

const ui = FF.ui = {
  panelOpen: null, screenOpen: null, queue: [], line: null, lineT: 0,
  blocking() { return !!(this.panelOpen || this.screenOpen); },
  releasePointer() { if (document.pointerLockElement) { FF.game.lockReleasedOnPurpose = true; document.exitPointerLock(); } },

  /* ---------- transient HUD ---------- */
  toast(text, cls) {
    const t = document.createElement('div'); t.className = 'toast ' + (cls || ''); t.textContent = text; $('toasts').appendChild(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), 4600);
  },
  objective(level, text, detail) { $('objLevel').textContent = level; $('objText').textContent = text; $('objDetail').textContent = detail || ''; const o = $('objective'); o.classList.remove('flashin'); void o.offsetWidth; o.classList.add('flashin'); },
  title(big, small) { const t = $('titlecard'); t.innerHTML = `<small>${esc(small)}</small><b>${esc(big)}</b>`; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); },

  /* ---------- dialogue ---------- */
  say(lines, after) { this.queue.push(...lines.map(l => ({ who: l[0], text: l[1] }))); if (after) this.queue.push({ fn: after }); if (!this.line) this.nextLine(); },
  nextLine() {
    this.line = null;
    while (this.queue.length) {
      const q = this.queue.shift();
      if (q.fn) { q.fn(); if (this.line) return; continue; }
      this.line = q; break;
    }
    const box = $('dialogue');
    if (!this.line) { box.style.display = 'none'; return; }
    const who = this.line.who, text = this.line.text.replace(/\{name\}/g, FF.save.name);
    const names = { you: FF.save.name, sam: 'Sam (radio)', sami: 'Sam', maya: 'Maya Sen', rao: 'Dr. Anika Rao', tomas: 'Old Tomas', hunter: 'The Hunter', voss: 'Director Voss', warden: 'The Warden', whisper: '???', note: 'Journal', think: FF.save.name + ' (thinking)' };
    box.style.display = 'block'; box.className = who;
    $('speaker').textContent = names[who] || who; $('line').textContent = text;
    this.lineT = 2.4 + text.length * 0.058;
    if (who !== 'note' && who !== 'think') FF.audio.speak(who === 'sami' ? 'sam' : who, text);
    if (who === 'whisper') FF.audio.sfx('whisper');
  },
  tickDialogue(dt) { if (this.line && (this.lineT -= dt) <= 0) this.nextLine(); },
  clearDialogue() { this.queue.length = 0; this.line = null; $('dialogue').style.display = 'none'; FF.audio.hush(); },

  /* ---------- modal panel (puzzles, inventory, map, notes) ---------- */
  panel(kind, html, onClick) {
    this.releasePointer(); FF.input.clear();
    this.panelOpen = kind; const p = $('panel'); p.style.display = 'flex';
    $('panelBody').innerHTML = html + '<button class="btn close" data-k="close">Close</button>';
    this.panelClick = onClick;
  },
  closePanel() { this.panelOpen = null; $('panel').style.display = 'none'; FF.input.clear(); },

  /* ---------- puzzles ---------- */
  puzzle(P, onSolve) {
    const hard = FF.save.difficulty === 'hard', easy = FF.save.difficulty === 'easy';
    const done = () => { FF.audio.sfx('solve'); this.closePanel(); FF.game.puzzleSolved(); onSolve(); };
    const head = `<h2>${esc(P.title)}</h2><p class="clue">${esc(hard && P.hardClue ? P.hardClue : P.clue)}</p>`;
    const state = P.state || (P.state = {});
    if (P.type === 'code') {
      const d = state.d || (state.d = P.answer.split('').map(() => 0));
      const draw = () => this.panel('puzzle', head + '<div class="row">' + d.map((v, i) => `<div class="dial"><button class="btn" data-k="u${i}">▲</button><b>${v}</b><button class="btn" data-k="d${i}">▼</button></div>`).join('') + '</div><button class="btn big" data-k="try">Try the lock</button>', k => {
        if (k === 'try') { if (d.join('') === P.answer) done(); else { FF.audio.sfx('wrong'); this.toast('The lock does not move.'); } return; }
        const i = +k.slice(1); d[i] = (d[i] + (k[0] === 'u' ? 1 : 9)) % 10; FF.audio.sfx('click'); draw();
      });
      draw();
    } else if (P.type === 'order') {
      const entered = [];
      const draw = () => this.panel('puzzle', head + '<div class="row wrap">' + P.options.map((o, i) => `<button class="btn tile" data-k="o${i}"${entered.includes(i) ? ' disabled' : ''} style="${o.color ? 'border-color:' + o.color : ''}">${esc(o.label)}</button>`).join('') + `</div><p class="slots">${P.answer.map((_, i) => entered[i] === undefined ? '○' : '●').join(' ')}</p>`, k => {
        const i = +k.slice(1); entered.push(i); FF.audio.sfx('click');
        if (entered.length === P.answer.length) {
          if (entered.every((v, j) => v === P.answer[j])) done(); else { FF.audio.sfx('wrong'); this.toast('Wrong order. It resets.'); FF.game.noise(FF.game.player.x, FF.game.player.z, 14); entered.length = 0; draw(); }
        } else draw();
      });
      draw();
    } else if (P.type === 'switches') {
      const n = P.n, s = state.s || (state.s = P.start.slice());
      const draw = () => this.panel('puzzle', head + '<div class="row">' + s.map((v, i) => `<button class="btn sw ${v ? 'lit' : ''}" data-k="s${i}">${i + 1}<span>${v ? 'ON' : 'OFF'}</span></button>`).join('') + '</div>', k => {
        const i = +k.slice(1); for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) s[j] ^= 1;
        FF.audio.sfx('spark'); if (s.every(v => v)) done(); else draw();
      });
      draw();
    } else if (P.type === 'dials') {
      const d = state.d || (state.d = P.answer.map(() => 0));
      const draw = () => this.panel('puzzle', head + '<div class="rings">' + d.map((v, i) => `<button class="btn ring" data-k="r${i}">${esc(P.names[i])}<b>${P.symbols[v]}</b></button>`).join('') + '</div><button class="btn big" data-k="try">Press the heart stone</button>', k => {
        if (k === 'try') { if (d.every((v, i) => v === P.answer[i])) done(); else { FF.audio.sfx('wrong'); this.toast('The stone stays cold.'); } return; }
        const i = +k.slice(1); d[i] = (d[i] + 1) % P.symbols.length; if (easy && d[i] === P.answer[i]) FF.audio.sfx('pickup'); else FF.audio.sfx('stone'); draw();
      });
      draw();
    } else if (P.type === 'simon') {
      const len = hard ? P.answer.length : easy ? P.answer.length - 2 : P.answer.length - 1, seq = P.answer.slice(0, len);
      let input = [], playing = false;
      const names = ['Ash', 'Birch', 'Cedar', 'Elm'];
      const draw = () => this.panel('puzzle', head + '<div class="row wrap">' + names.map((nm, i) => `<button class="btn tile bell b${i}" data-k="b${i}">${nm}</button>`).join('') + `</div><p class="slots">${seq.map((_, i) => i < input.length ? '●' : '○').join(' ')}</p><button class="btn big" data-k="play">Listen again</button>`, k => {
        if (k === 'play') return play();
        if (playing) return;
        const i = +k.slice(1); FF.audio.sfx('bell', i); input.push(i);
        if (seq[input.length - 1] !== i) { FF.audio.sfx('wrong'); this.toast('The bells fall silent. Listen again.'); input = []; draw(); setTimeout(play, 700); return; }
        if (input.length === seq.length) return done();
        draw();
      });
      const play = () => {
        if (playing) return; playing = true; input = []; draw();
        seq.forEach((v, j) => setTimeout(() => { if (this.panelOpen !== 'puzzle') return; FF.audio.sfx('bell', v); const b = document.querySelector(`[data-k="b${v}"]`); if (b) { b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), 420); } if (j === seq.length - 1) setTimeout(() => playing = false, 300); }, 600 * j + 350));
      };
      draw(); play();
    } else if (P.type === 'quiz') {
      let q = state.q || 0;
      const draw = () => { const Q = P.questions[q]; this.panel('puzzle', head + `<p class="q">${q + 1} / ${P.questions.length}. ${esc(Q.q)}</p><div class="col">` + Q.a.map((a, i) => `<button class="btn wide" data-k="a${i}">${esc(a)}</button>`).join('') + '</div>', k => {
        if (+k.slice(1) === Q.ok) { FF.audio.sfx('pickup'); q++; state.q = q; if (q >= P.questions.length) return done(); draw(); }
        else { FF.audio.sfx('wrong'); FF.audio.sfx('whisper'); this.toast('That memory is a lie. The fog bites.'); FF.game.hurt(6 * FF.diff().damage, null); draw(); }
      }); };
      draw();
    }
  },

  inventory() {
    const g = FF.game, inv = g.inv;
    const rows = Object.keys(inv).filter(k => inv[k]).map(k => {
      const d = FF.ITEMS[k] || g.keyItems[k] || { name: k, icon: '◆', desc: '' };
      return `<div class="slot"><i>${d.icon}</i><div><b>${esc(d.name)}${typeof inv[k] === 'number' && inv[k] > 1 ? ' ×' + inv[k] : ''}</b><small>${esc(d.desc || '')}</small></div>${d.use || d.read ? `<button class="btn" data-k="use:${k}">${d.read ? 'Read' : 'Use'}</button>` : ''}</div>`;
    }).join('') || '<p>Empty.</p>';
    const tapes = Object.keys(FF.save.tapes).length;
    this.panel('inv', `<h2>Inventory</h2><div class="slots-list">${rows}</div><p class="clue">Stones: ${g.player.stones} (Q or Throw) · Flashlight battery: ${Math.round(g.player.battery)}% · Subject tapes: ${tapes}/9</p>`, k => {
      if (!k.startsWith('use:')) return;
      const id = k.slice(4), d = FF.ITEMS[id] || g.keyItems[id];
      if (d.read) { this.panel('note', `<h2>${esc(d.name)}</h2><p class="note">${esc(d.read).replace(/\{name\}/g, esc(FF.save.name))}</p>`, () => {}); return; }
      const msg = d.use(g); if (msg) this.toast(msg); else { g.inv[id]--; FF.audio.sfx('pickup'); this.inventory(); }
    });
  },

  map() {
    const g = FF.game, w = g.world;
    this.panel('map', `<h2>${esc(g.level.title)}</h2><canvas id="mapc" width="640" height="640"></canvas><p class="clue">Gold marks: current objective. Arrow: you. Dark areas are unexplored.</p>`, () => {});
    const c = $('mapc').getContext('2d'), H = w.half, s = 640 / (H * 2), X = x => (x + H) * s, Z = z => (z + H) * s;
    c.fillStyle = w.theme.indoor ? '#1a2024' : '#1c2a1a'; c.fillRect(0, 0, 640, 640);
    for (const p of w.paths) { c.strokeStyle = '#6b5a3a'; c.lineWidth = p.w * s; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.pts.forEach(([x, z], i) => i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))); c.stroke(); }
    for (const m of w.mapShapes) {
      if (m.c && m.c.off) continue;
      c.fillStyle = m.type === 'water' ? 'rgba(40,110,140,.85)' : m.type === 'floor' ? '#8a7050' : w.theme.indoor ? '#56626a' : '#c9bda4';
      c.fillRect(X(m.x - m.w / 2), Z(m.z - m.d / 2), Math.max(2, m.w * s), Math.max(2, m.d * s));
    }
    if (!w.theme.indoor) { c.fillStyle = '#3f5a34'; for (const k of w.colliders) if (k.type === 'circle' && !k.off && k.r < 0.6) { c.beginPath(); c.arc(X(k.x), Z(k.z), Math.max(2, 1.1 * s), 0, 7); c.fill(); } }
    c.fillStyle = 'rgba(4,8,10,.82)';
    const n = 24, cell = H * 2 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!g.explored.has(i + ',' + j)) c.fillRect(i * cell * s, j * cell * s, cell * s + 1, cell * s + 1);
    if (FF.save.settings.markers) { c.fillStyle = '#ffcf5a'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const t of g.targets()) c.fillText('★', X(t.x), Z(t.z)); }
    const P = g.player;
    c.save(); c.translate(X(P.x), Z(P.z)); c.rotate(-P.camYaw + Math.PI); c.fillStyle = '#ff6a4a'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
  },

  /* ---------- full screen menus ---------- */
  screen(name, html, cls) {
    this.releasePointer(); FF.input.clear();
    this.screenOpen = name; const s = $('screen'); s.className = cls || ''; s.style.display = 'flex'; s.innerHTML = `<div class="menu">${html}</div>`; s.scrollTop = 0;
  },
  closeScreen() { this.screenOpen = null; $('screen').style.display = 'none'; FF.input.clear(); },
  btn: (k, label, extra = '') => `<button class="btn wide" data-m="${k}" ${extra}>${label}</button>`,

  mainMenu() {
    const c = FF.save.checkpoint, b = this.btn;
    this.screen('main', `<p class="eyebrow">A survival mystery in ten chapters</p><h1>The Forgotten Forest<span>10 Levels of Fear</span></h1>
      ${b('new', 'New Game')}${b('continue', c ? `Continue <small>Level ${c.level}: ${esc(FF.levels[c.level - 1].title)}</small>` : 'Continue', c ? '' : 'disabled')}
      ${b('levels', 'Level Selection')}${b('settings', 'Settings')}${b('ach', 'Achievements')}${b('how', 'How to Play')}${b('credits', 'Credits')}${b('exit', 'Exit')}`, 'main');
  },
  newGame() {
    const d = FF.save.difficulty;
    this.screen('new', `<h2>New Game</h2><label class="field">Your name<input id="pname" maxlength="16" value="${esc(FF.save.name)}" autocomplete="off"></label>
      <div class="col">${Object.entries(FF.DIFF).map(([k, v]) => `<button class="btn wide diff ${k === d ? 'sel' : ''}" data-m="diff:${k}">${v.label}<small>${{ easy: 'More supplies, forgiving enemies', normal: 'Balanced survival and exploration', hard: 'Scarce supplies, sharper enemies, longer puzzles' }[k]}</small></button>`).join('')}</div>
      ${this.btn('start', 'Enter the forest')}${FF.save.checkpoint ? '<p class="clue">Starting over replaces your current checkpoint. Unlocked levels and tapes are kept.</p>' : ''}${this.btn('main', 'Back')}`);
  },
  levelSelect() {
    this.screen('levels', `<h2>Level Selection</h2><div class="grid">${FF.levels.map((l, i) => {
      const open = i < FF.save.unlocked;
      return `<button class="btn lvl" data-m="level:${i + 1}" ${open ? '' : 'disabled'}><b>${i + 1}</b>${open ? esc(l.title) : 'Locked'}<small>${FF.save.tapes[i + 1] ? 'tape found' : open && i < 9 ? 'tape hidden' : ''}</small></button>`;
    }).join('')}</div><p class="clue">A level unlocks when you finish the one before it.</p>${this.btn('main', 'Back')}`);
  },
  settings(back) {
    this.backTo = back || this.backTo || 'main';
    const s = FF.save.settings;
    const range = (k, label, min, max, step) => `<label class="field">${label}<input type="range" data-s="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"></label>`;
    const choice = (k, label, opts, cur) => `<div class="field">${label}<div class="row">${opts.map(([v, t]) => `<button class="btn ${String(cur) === String(v) ? 'sel' : ''}" data-m="set:${k}:${v}">${t}</button>`).join('')}</div></div>`;
    this.screen('settings', `<h2>Settings</h2><h3>Sound</h3>${range('master', 'Master volume', 0, 1, 0.05)}${range('music', 'Music', 0, 1, 0.05)}${range('sfx', 'Effects', 0, 1, 0.05)}${range('voice', 'Voices', 0, 1, 0.05)}
      ${choice('speech', 'Spoken dialogue', [[true, 'On'], [false, 'Subtitles only']], s.speech)}
      <h3>Graphics</h3>${range('bright', 'Brightness', 0.7, 1.9, 0.1)}${choice('quality', 'Quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], s.quality)}<p class="clue">Quality changes to shadows and vegetation apply when a level or checkpoint loads.</p>
      <h3>Gameplay</h3>${choice('difficulty', 'Difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], FF.save.difficulty)}
      ${choice('camera', 'Camera', [['third', 'Third person'], ['first', 'First person']], s.camera)}${choice('markers', 'Objective markers', [[true, 'On'], [false, 'Off']], s.markers)}
      ${choice('invertY', 'Invert look up/down', [[false, 'Off'], [true, 'On']], s.invertY)}${range('sens', 'Look sensitivity', 0.3, 2.5, 0.1)}
      ${this.btn('back', 'Back')}`);
  },
  howTo() {
    this.screen('how', `<h2>How to Play</h2><table><tr><th></th><th>Keyboard and mouse</th><th>Touch</th></tr>
      ${[['Move', 'W A S D', 'Left stick'], ['Look', 'Mouse (click to lock) or drag', 'Drag right side'], ['Sprint', 'Shift', 'Sprint'], ['Jump / swim up', 'Space', 'Jump'], ['Crouch', 'C or Ctrl', 'Crouch'], ['Interact', 'E', 'Use'], ['Flashlight', 'F', 'Light'], ['Reload battery', 'R', 'Reload'], ['Throw stone', 'Q', 'Throw'], ['Inventory', 'Tab', 'Bag'], ['Map', 'M', 'Map'], ['First / third person', 'V', 'View'], ['Pause', 'Esc or P', 'Pause']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>
      <p class="clue">Crouch inside bushes to hide. A thrown stone draws enemies to where it lands. Hold the flashlight beam on a shadow creature to drive it off. Walk into a ladder and hold forward to climb. Ctrl+W closes a browser tab, so C is the safer crouch key.</p>${this.btn('main', 'Back')}`);
  },
  achievements() {
    this.screen('ach', `<h2>Achievements</h2><div class="col">${Object.entries(FF.ACH).map(([k, a]) => `<div class="ach ${FF.save.ach[k] ? 'got' : ''}"><b>${FF.save.ach[k] ? '★' : '☆'} ${a[0]}</b><small>${a[1]}</small></div>`).join('')}</div>${this.btn('main', 'Back')}`);
  },
  credits() { this.screen('credits', `<h2>Credits</h2><p><b>The Forgotten Forest: 10 Levels of Fear</b></p><p>Design brief and direction: you.<br>Code, levels, story, procedural art and synthesised sound: Claude, an AI model by Anthropic.<br>3D rendering: three.js (MIT licence).<br>Spoken lines: your device's built-in speech voices.</p>${this.btn('main', 'Back')}`); },
  exit() {
    FF.audio.suspend(true);
    this.screen('exit', `<h2>You step out of the trees</h2><p>Your progress is saved in this browser. Close this tab to leave. The forest will wait.</p>${this.btn('main', 'Return')}`);
  },
  pause() {
    const b = this.btn;
    this.screen('pause', `<h2>Paused</h2><p class="clue">${esc(FF.game.level.title)} · ${FF.diff().label}</p>${b('resume', 'Resume')}${b('restart', 'Restart checkpoint')}${b('unstick', 'I am stuck: move me to safety')}${b('pset', 'Settings')}${b('quit', 'Main menu')}`, 'dim');
  },

  bind() {
    $('screen').addEventListener('click', e => {
      const t = e.target.closest('[data-m]'); if (!t || t.disabled) return;
      FF.audio.unlock(); FF.audio.sfx('click');
      const [k, a, v] = t.dataset.m.split(':'), g = FF.game;
      if (k === 'new') this.newGame();
      else if (k === 'diff') { FF.save.difficulty = a; FF.save.name = $('pname').value.trim() || 'Alex'; this.newGame(); }
      else if (k === 'start') { FF.save.name = $('pname').value.trim() || 'Alex'; FF.save.checkpoint = null; FF.persist(); g.startLevel(1); }
      else if (k === 'continue') g.continueGame();
      else if (k === 'levels') this.levelSelect();
      else if (k === 'level') g.startLevel(+a);
      else if (k === 'settings') this.settings('main');
      else if (k === 'pset') this.settings('pause');
      else if (k === 'back') { if (this.backTo === 'pause') this.pause(); else this.mainMenu(); }
      else if (k === 'set') { if (a === 'difficulty') FF.save.difficulty = v; else FF.save.settings[a] = v === 'true' ? true : v === 'false' ? false : v; FF.persist(); if (a === 'quality') g.applyQuality(); this.settings(); }
      else if (k === 'ach') this.achievements();
      else if (k === 'how') this.howTo();
      else if (k === 'credits') this.credits();
      else if (k === 'exit') this.exit();
      else if (k === 'main') { FF.audio.suspend(false); this.mainMenu(); }
      else if (k === 'resume') g.resume();
      else if (k === 'restart') g.restartCheckpoint();
      else if (k === 'unstick') { g.resume(); g.unstick(); }
      else if (k === 'quit') g.toMenu();
      else if (k === 'next') g.startLevel(+a);
      else if (k === 'choose') g.choose(a);
    });
    $('screen').addEventListener('input', e => {
      const k = e.target.dataset.s; if (!k) return;
      FF.save.settings[k] = +e.target.value; FF.audio.volumes(); FF.persist();
    });
    $('panel').addEventListener('click', e => {
      const t = e.target.closest('[data-k]'); if (!t || t.disabled) return;
      if (t.dataset.k === 'close') { FF.audio.sfx('click'); this.closePanel(); return; }
      this.panelClick && this.panelClick(t.dataset.k);
    });
    $('dialogue').addEventListener('pointerdown', e => { e.preventDefault(); this.nextLine(); });
  }
};
FF.esc = esc;
})();
