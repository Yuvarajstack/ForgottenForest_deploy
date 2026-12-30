/* levels2.js: chapters 6 to 10 and the three endings */
'use strict';
(() => {
const T = THREE;
const M = () => FF.mats;
const PI = Math.PI;

/* ============ 6. THE FLOODED FOREST ============ */
const ISLES = [[0, 46, 12, 0.3], [-25, 26, 9, 0.3], [0, 7, 9, 0.3], [30, -4, 9, 0.3], [4, -32, 14, 0.3], [-34, -34, 11, 1.5]];
FF.levels.push({
  title: 'The Flooded Forest', root: 164.8,
  twist: 'Maya is certain you have rescued her before: same water, same words. She even knows which valve you will reach for first.',
  theme: { seed: 61, size: 120, time: 8.2, timeSpeed: 0.008, fog: 0.024, rain: 0.65, wind: 0.9, ground: 'swamp', trees: 0.75, deadRatio: 0.3, amp: 1 },
  heightMod: (x, z) => {
    let h = -2.4 + (FF.noise2(x * 0.1, z * 0.1) - 0.5) * 0.5;
    for (const [ix, iz, r, top] of ISLES) { const d = Math.hypot(x - ix, z - iz); if (d < r + 4) h = Math.max(h, d <= r ? top : FF.lerp(top, -2.4, (d - r) / 4)); }
    return h;
  },
  build(L) {
    const w = L.world, g = L.g;
    const water = w.water(0, 0, 180, 180, 0, true);
    for (const [x, z, r] of ISLES) w.clear(x, z, Math.min(4, r * 0.4));
    /* plank walkways between islands */
    const walk = (ax, az, bx, bz) => {
      const out = [], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1.3);
      for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (w.rawHeight(x, z) > 0.25) continue; const c = w.platform(x, z, 2.2, 2.2, 0.3); c.mesh.rotation.y = (i % 3 - 1) * 0.04; out.push(c); }
      w.path([[ax, az], [bx, bz]], 3); return out;
    };
    const direct = walk(0, 36, 0, 14);
    walk(-9, 42, -22, 30); walk(-19, 21, -7, 11); walk(8, 5, 23, -3); walk(27, -12, 13, -26); walk(-8, -34, -26, -34);
    let fallen = false;
    const collapse = silent => {
      if (fallen) return; fallen = true;
      const mid = direct.filter(c => c.minz > 17 && c.maxz < 33);
      mid.forEach((c, i) => { c.off = true; if (silent) { c.mesh.visible = false; return; } let v = 0, t = -i * 0.08; w.spinners.push(dt => { t += dt; if (t > 0 && c.mesh.position.y > -3) { v += dt * 9; c.mesh.position.y -= v * dt; c.mesh.rotation.x += dt; } }); });
      if (!silent) { FF.audio.sfx('crash', { x: 0, y: 0, z: 25 }); FF.audio.sfx('splash', { x: 0, y: 0, z: 25 }); g.player.shake = 0.35; L.notify('The bridge collapses. Find another way round, or swim.'); }
    };

    w.add(FF.models.tent(), 33, -6); w.circle(33, -6, 1.4, 2); w.add(FF.models.campfire(), 29, -7); w.lamp(29, 1.3, -7, 0xff8030, 1.6, 12, { flicker: true });
    const maya = L.npc('maya', 'maya', 30, -3, { yaw: -PI / 2 });
    L.item('maya', { x: 30, z: -3, invisible: true, range: 2.6, label: 'Injured explorer', verb: 'Help', action: s => {
      maya.follow = true; if (s) return;
      L.say([['maya', 'You found me. You always do. Third piling, left of the dead oak, right?'], ['you', 'We have never met.'], ['maya', '{name}, you pulled me out of this water already. Last week. Last year. You drown the pumps wrong once, then you get it right.'], ['maya', 'The pump station is the only way past the ridge. Valves: blue, then red, then white.'], ['sam', 'She has been out here too long. Humour her.']]);
    } });

    const st = w.house(4, -34, 13, 10, 's', { stone: true, h: 3.4 });
    const door = w.door(st.doorX, st.doorZ, true, { y: st.y, mat: M().metal() }); door.open(true);
    for (let i = 0; i < 3; i++) w.add(FF.models.valve(), 1 + i * 3, -38, st.y);
    for (const x of [-1, 9]) { w.add(FF.geo.cyl(0.8, 0.8, 2.4, M().metal(), 0, 1.2, 0, 16), x, -36.6, st.y); w.circle(x, -36.6, 0.85, 3); }
    w.lamp(4, st.y + 2.8, -34, 0x70d8ff, 1.4, 13);
    L.item('pumps', { x: 4, z: -37, invisible: false, model: 'terminal', stays: true, label: 'Pump controls', verb: 'Operate', when: 'pumps', puzzle: { type: 'order', title: 'Pump station valves', clue: 'Open the three valves in the order Maya gave you.', hardClue: '“Sky, then blood, then bone.”', options: [{ label: 'Red valve', color: '#e04030' }, { label: 'White valve', color: '#e8e8e8' }, { label: 'Blue valve', color: '#3080e0' }], answer: [2, 0, 1] }, action: s => { L.sfx('powerup'); } });

    /* the refuge tower on the high island */
    for (const [x, z] of [[-37, -37], [-37, -31], [-31, -37]]) w.wall(x, z, 0.4, 0.4, 3, M().darkwood(), 1.5);
    w.lamp(-34, 4.5, -34, 0x9affc0, 2.2, 18);
    w.add(FF.geo.cyl(0.08, 0.08, 6, M().glow(0x40ff90)), -35.5, -35.5, 4.5);

    L.tape(-27, 29, 'Maya cries at the same moment every time. I have started to cry just before she does.');
    L.supply('bar', 3, 44); L.supply('medkit', -23, 24, 1); L.supply('bar', 2, 8); L.supply('battery', 33, -1, 1); L.supply('medkit', 9, -31); L.supply('stone', -3, 4);

    let rise = false;
    w.hazards.push({ update(dt) { if (rise && water.y < 0.95) w.setWaterLevel(water, water.y + dt * 0.022); } });
    return {
      spawn: [0, 50, PI],
      intro: [['sam', 'The river broke its banks in the night. Or something broke them.'], ['sam', 'The bridge south of you should still hold. A woman called Maya went missing on the far side.']],
      events: [{ near: [0, 31, 4.5], run: () => collapse(false) }],
      steps: [
        { id: 'cross', text: 'Cross the flooded forest to the middle island', reach: { x: 0, z: 6, r: 7 }, done: s => collapse(true) },
        { id: 'find', text: 'Locate the missing explorer', need: ['maya'], enter: s => { if (FF.save.difficulty !== 'easy') L.enemy('hollow', 2, 6, { route: [[2, 6], [-4, 10], [5, 10]] }); }, done: () => L.twist('You have done this before') },
        { id: 'pumps', text: 'Lead Maya to the pump station and open the valves', need: ['pumps'], enter: s => { maya.follow = true; }, done: s => { rise = true; if (s) return; door.close(); L.after(0.9, () => door.open()); L.say([['maya', 'Wrong! No, right, you did it right, but the seals are gone. The water is coming up.'], ['maya', 'The high ground, west. The green light. Run!']]); L.shake(0.3); L.sfx('crash'); if (FF.diff().supplies < 2) L.enemy('hollow', 18, -22, { route: [[18, -22], [-6, -34]] }); } },
        { id: 'escape', text: 'Escape the water facility: reach the high ground', reach: { x: -34, z: -34, r: 6 }, limit: 75, fail: 'The water closed over the walkways.', enter: () => { rise = true; }, done: () => { rise = false; } }
      ]
    };
  }
});

/* ============ 7. THE NIGHTMARE ============ */
FF.levels.push({
  title: 'The Nightmare', root: 155.6, quiet: true,
  twist: 'The fog rebuilt your week from the inside of your own head, and got small things wrong. It is learning. Soon it will not get anything wrong.',
  theme: { seed: 66, size: 116, time: 1.2, timeSpeed: 0, fog: 0.064, wind: 0.4, ground: 'ash', tint: 0x3a1030, deadRatio: 0.45, trees: 0.9 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 52], [0, 16], [0, -28], [0, -52]], 4.5); w.path([[0, 22], [-26, 22], [-26, 14]], 3.5); w.path([[0, 12], [24, 14]], 3.5);
    w.path([[0, -12], [-13, -24]], 3.5); w.path([[0, -18], [30, -28]], 3.5);
    w.pad(0, -28, 6);
    /* memories, rebuilt wrong */
    const cab = w.house(-26, 9, 9, 8, 's'); const cd = w.door(cab.doorX, cab.doorZ, true, { y: cab.y }); cd.open(true);
    const flipped = FF.models.table(); flipped.rotation.z = PI; w.add(flipped, -26, 7, cab.y + 3); /* the table is on the ceiling */
    for (let i = 0; i < 7; i++) { const p = FF.models.photo(); w.add(p, -29.5 + i * 1.15, 5.4, cab.y + 1.1 + (i % 2) * 0.5); }
    [['☾', 20, 12], ['☾', 27, 11], ['☾', 28, 18], ['◉', 21, 19]].forEach(([s, x, z]) => { const m = FF.models.standing(s); m.rotation.z = 0.12; w.add(m, x, z); w.circle(x, z, 0.55, 2.4); });
    const vh = w.house(-19, -26, 9, 8, 'e', { lit: true }); const vd = w.door(vh.doorX, vh.doorZ, false, { y: vh.y, mat: M().flat(0x2a4a70) }); vd.open(true);
    for (let i = 0; i < 5; i++) w.add(FF.models.chair(), -22 + i * 0.4, -28 + i, vh.y + i * 0.5);
    w.lamp(-19, vh.y + 2.4, -26, 0xff2040, 1.6, 12, { flicker: true }); w.lamp(-26, cab.y + 2.4, 9, 0x6040ff, 1.4, 10, { flicker: true }); w.lamp(24, 3, 14, 0x40ffd0, 1.3, 14, { flicker: true }); w.lamp(30, 3, -28, 0xffc040, 1.4, 12);

    const obj = (id, x, z, model, label, line, y) => L.item(id, { x, z, y, model, label, verb: 'Take', action: s => { if (s) return; FF.audio.sfx('pickup'); FF.audio.sfx('whisper'); L.say([['think', line]]); } });
    obj('m_boot', -24, 8, 'backpack', 'A familiar backpack', 'My backpack. It is wet on the inside.', cab.y);
    obj('m_photo', 24, 15, 'photo', 'A photograph', 'The same photograph. This time my eyes are closed.');
    obj('m_radio', -20, -25, 'battery', 'A radio', 'The radio. It is playing my voice saying “Come closer.”', vh.y);
    obj('m_compass', 30, -28, 'core', 'A compass', 'The needle points at me.');

    const all = [
      { q: 'What was really on the table in the first cabin?', a: ['A photograph of you', 'A candle still burning', 'Sam’s ranger badge'], ok: 0 },
      { q: 'Which symbol woke first in the stone ring?', a: ['The tree', 'The moon', 'The eye'], ok: 1 },
      { q: 'What did the Hunter leave for you to find?', a: ['His own journal pages in your house', 'Your own belongings', 'Children’s toys'], ok: 1 },
      { q: 'What did Maya tell you in the flood?', a: ['That you had rescued her before', 'That Tomas had drowned', 'That the pumps were new'], ok: 0 }];
    L.item('mirror', { x: 0, z: 0, mesh: FF.geo.group(FF.geo.box(1.8, 2.8, 0.14, M().darkwood(), 0, 1.4, 0), FF.geo.box(1.5, 2.45, 0.18, new T.MeshStandardMaterial({ color: 0x8aa0b0, metalness: 0.9, roughness: 0.12, emissive: 0x101828 }), 0, 1.4, 0)), stays: true, range: 2.8, label: 'The mirror', verb: 'Face', when: 'real', puzzle: { type: 'quiz', title: 'Which of these really happened?', clue: 'The mirror offers you memories. Choose only the true ones.', questions: all.slice(0, FF.save.difficulty === 'easy' ? 3 : 4) }, action: () => { L.sfx('crash'); } });
    w.boxCol(0, 0, 1.8, 0.3, -5, 5);

    w.add(FF.geo.group(FF.geo.box(2.4, 1, 1.2, M().stone(), 0, 0.5, 0)), 0, -30); w.boxCol(0, -30, 2.4, 1.2, -3, 3);
    for (let i = 0; i < 4; i++) w.add(FF.geo.mesh(new T.ConeGeometry(0.22, 0.34, 12, 1, true), M().flat(0xb08a30)), -0.9 + i * 0.6, -30, w.heightAt(0, -30) + 1.4);
    L.item('bells', { x: 0, z: -28.6, invisible: true, range: 2.4, label: 'Altar bells', verb: 'Ring', when: 'bells', puzzle: { type: 'simon', title: 'The altar bells', clue: 'Listen, then ring the same sequence.', answer: [2, 0, 3, 1, 2] }, action: () => {} });

    L.tape(9, -44, 'I dreamed the forest made a copy of me, and the copy was better at being frightened.');
    L.supply('medkit', 2, 30); L.supply('battery', -26, 24); L.supply('battery', 22, 9, 1); L.supply('medkit', -15, -22, 1); L.supply('bar', 3, -8); L.supply('stone', 4, 18); L.supply('battery', 4, -26);

    const wake = () => {
      if (g.enemies.length) return;
      L.enemy('double', 14, -10, { route: [[0, -14], [14, -8], [2, 14], [-12, -6]] });
      if (FF.save.difficulty !== 'easy') L.enemy('hollow', -34, -8, { route: [[-34, -8], [-14, -34], [-6, -12]] });
      if (FF.save.difficulty === 'hard') L.enemy('hollow', 30, 2, { route: [[30, 2], [34, -30], [8, -34]] });
    };
    return {
      spawn: [0, 48, PI],
      intro: [['think', 'I do not remember falling asleep. The fog is warm, like breath.'], ['whisper', 'Stay a while. We made it just how you remember.']],
      events: [{ near: [-26, 16, 5], run: () => { L.say([['whisper', 'You never locked this door. Did you?']]); L.sfx('door'); } }, { after: 40, run: () => g.runEvent('figure') }, { near: [24, 14, 8], run: () => L.say([['think', 'Three moons. There was only ever one.']]) }],
      steps: [
        { id: 'fog', text: 'Navigate the thick fog', reach: { x: 0, z: 14, r: 6 }, done: () => wake() },
        { id: 'objects', text: 'Find the four hidden objects in your broken memories', need: ['m_boot', 'm_photo', 'm_radio', 'm_compass'], enter: wake },
        { id: 'real', text: 'Return to the mirror and decide which events are real', need: ['mirror'], done: s => { if (!s) L.say([['think', 'The mirror cracks. Behind the cracks, altar bells.']]); g.enemies.forEach(e => e.cool = 4); } },
        { id: 'bells', text: 'Solve the sequence of the altar bells', need: ['bells'] },
        { id: 'wake', text: 'Walk into the light and wake up', reach: { x: 0, z: -50, r: 5 }, enter: () => { w.lamp(0, 3, -50, 0xffffff, 3, 22); w.add(FF.geo.mesh(new T.CylinderGeometry(1.2, 1.2, 14, 16, 1, true), new T.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })), 0, -52, 5); }, done: () => L.twist('The forest is learning you') }
      ]
    };
  }
});

/* ============ 8. THE BETRAYAL ============ */
FF.levels.push({
  title: 'The Betrayal', root: 146.8,
  twist: 'Sam is Director Elias Voss. There was never a ranger. Every instruction since the first backpack was part of the trial, and you followed all of them.',
  theme: { seed: 80, size: 124, time: 13.5, timeSpeed: 0.01, fog: 0.022, rain: 0.55, wind: 1.1, ground: 'grass' },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 56], [0, 24], [0, -40], [0, -56]], 5); w.path([[0, 24], [-32, 18]], 3.6); w.path([[0, 12], [32, 4]], 3.6); w.path([[0, -10], [14, -24]], 3.6);
    w.pad(32, 4, 6); w.pad(14, -26, 6); w.pad(0, -40, 7); w.pad(0, -50, 6);
    const sam = L.npc('sam', 'sam', 3, 45, { yaw: PI });
    g.keyItems.cell = { name: 'Power cell', icon: '⬢', desc: 'One of three that drive the ancient gate.' };
    const cell = (id, x, z, y, extra) => L.item(id, Object.assign({ x, z, y, model: 'core', label: 'Power component', verb: 'Take', action: s => { if (!s) { g.inv.cell = (g.inv.cell || 0) + 1; FF.audio.sfx('pickup'); } } }, extra));
    /* 1: generator shed, sealed until Sam holds the lever */
    const sh = w.house(-34, 12, 9, 8, 's', { stone: true });
    const sd = w.door(sh.doorX, sh.doorZ, true, { y: sh.y, mat: M().metal() });
    L.item('lever', { x: -28, z: 17.5, model: 'panel', stays: true, label: 'Shutter lever', verb: 'Pull, with Sam', when: 'lever', action: s => { sd.open(s); sam.follow = false; sam.goal = [-28, 18.6]; if (!s) { L.sfx('door'); L.say([['sami', 'I will hold it. It drops the moment I let go. Get the cell, {name}.']]); } } });
    cell('cell1', -34, 11, sh.y, { when: 'cell1' });
    /* 2: crashed survey drone */
    const drone = FF.geo.group(FF.geo.box(2.4, 0.4, 0.5, M().metal(), 0, 0.5, 0), FF.geo.box(0.5, 0.2, 3, M().metal(), 0, 0.5, 0), FF.geo.cyl(0.7, 0.7, 0.04, M().flat(0x222222), 1.2, 0.8, 0, 16));
    drone.rotation.z = 0.25; w.add(drone, 34.5, 3); w.boxCol(34.5, 3, 2.2, 1, -3, w.heightAt(34.5, 3) + 0.8);
    cell('cell2', 31, 5, undefined, { when: 'cells' });
    /* 3: signal mast platform with a ladder */
    const base = w.heightAt(14, -26), top = base + 4.4;
    for (const [dx, dz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) w.wall(14 + dx, -26 + dz, 0.3, 0.3, 4.4, M().metal(), base);
    w.platform(14, -26, 4, 4, top, M().metal(), 'metal');
    w.ladder(14, -23.75, base, top); Object.assign(w.ladders[0], { top: [14, -24.8], face: PI }); w.clear(14, -21, 3);
    w.add(FF.geo.cyl(0.07, 0.12, 6, M().metal()), 14, -27.6, top + 3);
    cell('cell3', 14, -26.4, top, { when: 'cells', range: 2 });

    /* the ancient gate spanning the valley */
    for (const [x, ww] of [[-33.5, 61], [33.5, 61]]) w.wall(x, -40, ww, 1.6, 6.5, M().stone(), -2);
    for (const x of [-3.6, 3.6]) { w.wall(x, -40, 1.6, 2.4, 8, M().stone(), w.heightAt(0, -40) - 1); const s = FF.geo.signPlane('☍', 1.4); w.add(s, x, -38.7, w.heightAt(0, -40) + 4); }
    const gate = w.door(0, -40, true, { w: 5.6, h: 6, mat: M().darkwood() });
    L.item('gate', { x: 0, z: -37.8, invisible: true, range: 3, label: 'Ancient gate', verb: 'Power', when: 'gate', locked: () => (g.inv.cell || 0) < 3, lockedText: 'Three sockets. The gate needs all three cells.', action: s => { gate.open(s); L.take('cell'); L.sfx('powerup'); L.sfx('crash', { x: 0, y: 2, z: -40 }); L.shake(0.4); } });

    L.note('dossier', { x: 0, z: -47, model: 'terminal', stays: true, when: 'who', title: 'Gatehouse terminal', text: 'PERSONNEL FILE\nVOSS, ELIAS. Director, Project CANOPY.\nField alias for subject handling: “Sam, ridge ranger”.\n\nHandler note, trial 10: subject accepts radio guidance without challenge. Maintain the friendly register. Subject will open the gate for us. We cannot open it ourselves: the Root only answers to what it has already copied.' });

    L.tape(36, -2, 'I liked Sam. That is the part I cannot forgive, in either of us.');
    L.supply('bar', 3, 34); L.supply('medkit', -31, 15, 1); L.supply('battery', 28, 7); L.supply('medkit', 11, -20); L.supply('stone', -3, -16); L.supply('medkit', 4, -46);

    const patrol = () => { if (g.enemies.length) return; if (FF.save.difficulty !== 'easy') L.enemy('hollow', -18, -14, { route: [[-18, -14], [-4, -28], [-24, 0]] }); L.enemy('hollow', 30, -20, { route: [[30, -20], [20, -4], [8, -18]] }); };
    return {
      spawn: [0, 50, PI],
      intro: [['sami', 'Finally. Face to face. I am Sam. You look like you have been through it.'], ['sami', 'Three power cells will open the old gate. Beyond it is the only road out. We do this together.']],
      events: [{ step: 'cells', after: 14, run: () => { g.runEvent('enemy'); } }],
      steps: [
        { id: 'lever', text: 'Work with Sam: open the generator shed', need: ['lever'], enter: () => { sam.follow = true; } },
        { id: 'cell1', text: 'Take the power cell while Sam holds the shutter', need: ['cell1'], done: () => { sam.follow = true; sam.goal = null; } },
        { id: 'cells', text: 'Find the other two power components', need: ['cell2', 'cell3'], enter: s => { sam.follow = true; patrol(); }, done: s => { if (!s) L.say([['sami', 'That is all three. You are remarkable. Truly. Better every time.'], ['you', 'Every time?'], ['sami', '...The gate, {name}.']]); } },
        { id: 'gate', text: 'Open the ancient forest gate', need: ['gate'], enter: () => { sam.follow = true; patrol(); } },
        { id: 'who', text: 'Discover Sam’s real identity at the gatehouse', need: ['dossier'], done: s => {
          sam.set(false); const v = L.npc('voss', 'voss', 5, -46, { yaw: -PI / 2 });
          if (s) { v.set(false); return; }
          L.twist('Sam is the director');
          L.say([['voss', 'Elias Voss. I was going to tell you at the core. I usually do.'], ['voss', 'I am not your enemy. You died out here, {name}, the first time. I have spent years giving you back.'], ['you', 'You lied to me from the first word.'], ['voss', 'From the first word of the tenth time. Come to the heart and see what I am offering.'], ['hunter', 'Do not listen. Go through. I will hold what he sends after you.']], () => { v.set(false); });
        } },
        { id: 'out', text: 'Go through, to the entrance of the Heart', reach: { x: 0, z: -56, r: 4 } }
      ]
    };
  }
});

/* ============ 9. THE HEART OF THE FOREST ============ */
const MAP9 = [
  '###############',
  '#..#.......#..#',
  '#..#.......#..#',
  '#..####.####..#',
  '#.............#',
  '###.##...##.###',
  '#...#.....#...#',
  '#.............#',
  '#...#.....#...#',
  '###.##...##.###',
  '#.............#',
  '#.##.##.##.##.#',
  '#....#...#....#',
  '######...######',
  '###############'];
FF.levels.push({
  title: 'The Heart of the Forest', root: 138.6, noRandom: false,
  twist: 'The creatures are the earlier explorers, played back badly. Nine of the pods carry your name. The forest is not a place. It is everyone it has kept.',
  theme: { indoor: true, fog: 0.035, floorSurface: 'stone', seed: 90 },
  build(L) {
    const w = L.world, g = L.g;
    const { at } = w.interior(MAP9, 4, { wall: M().rock(), floor: M().stone(), ceil: M().rock(), h: 4.4 });
    const P = (c, r) => ({ x: at(c, r)[0], z: at(c, r)[1] });
    for (const [c, r] of [[1, 1], [13, 1], [7, 2], [2, 4], [12, 4], [7, 7], [2, 7], [12, 7], [2, 10], [7, 10], [12, 10], [2, 12], [7, 12], [12, 12]]) { const [x, z] = at(c, r); w.lamp(x, 3.4, z, (c + r) % 3 ? 0x40ffb0 : 0x80a0ff, 1.15, 14, { flicker: (c * r) % 4 === 0 }); }
    const R = FF.rng(9);
    for (let i = 0; i < 90; i++) { const c = 1 + Math.floor(R() * 13), r = 1 + Math.floor(R() * 12); if (MAP9[r][c] !== '.') continue; const [x, z] = at(c, r); const root = FF.geo.cyl(0.03, 0.14, 1 + R() * 2, M().bark()); root.position.set(x + (R() - 0.5) * 3, 4.4 - 0.7, z + (R() - 0.5) * 3); root.rotation.set((R() - 0.5), 0, (R() - 0.5)); w.root.add(root); if (i % 5 === 0) w.add(FF.geo.mesh(new T.OctahedronGeometry(0.14), M().glow(0x30e0a0)), x + 1.5, z + 1.2, 0.14); }
    const mural = (id, c, r, sym, text) => { const [x, z] = at(c, r); const m = FF.geo.group(FF.geo.box(2.4, 2.2, 0.2, M().stone(), 0, 1.5, 0)); const p = FF.geo.signPlane(sym, 1.6); p.position.set(0, 1.5, 0.12); m.add(p); L.item(id, { x, z: z - 1.2, mesh: m, stays: true, range: 3, glow: false, label: 'Ancient mural', verb: 'Read', action: s => { if (s) return; FF.audio.sfx('bell', c % 4); L.say([['note', text]]); } }); };
    mural('mural1', 1, 1, '☄', 'THE FIRST CARVING: Something fell from the sky and slept under the soil. Its mark is the falling star.');
    mural('mural2', 13, 1, '☍', 'THE SECOND CARVING: It woke and drank what walked above it, root joined to root. Its mark is the joined rings.');
    mural('mural3', 1, 12, '☉', 'THE LAST CARVING: It gave the walkers back, wrong and hungry. The one who returns is marked by the sun.');

    const gate = w.door(at(7, 3)[0], at(7, 3)[1], true, { w: 4, h: 4.4, y: 0, mat: M().rock() });
    w.add(FF.geo.group(FF.geo.cyl(0.9, 1.2, 1, M().stone(), 0, 0.5, 0, 8), FF.geo.mesh(new T.IcosahedronGeometry(0.45), M().glow(0x40ffb0), 0, 1.5, 0)), at(7, 7)[0], at(7, 7)[1], 0); w.circle(at(7, 7)[0], at(7, 7)[1], 1.15, 2);
    L.item('heart', { x: at(7, 7)[0], z: at(7, 7)[1] + 1.8, invisible: true, range: 2.2, label: 'Heart stone', verb: 'Turn the rings', when: 'rings', puzzle: { type: 'dials', title: 'The three rings', clue: 'Tell the story in order: what fell, what it did, and how the walker is marked.', hardClue: 'The walls tell it from the beginning.', symbols: ['☾', '☄', '♣', '☍', '◉', '☉'], names: ['Outer ring', 'Middle ring', 'Inner ring'], answer: [1, 3, 5] }, action: s => { gate.open(s); L.sfx('door'); L.sfx('crash'); L.shake(0.4); } });

    for (let i = 0; i < 6; i++) { const [x, z] = at(4 + i + (i > 2 ? 1 : 0), 1); w.add(FF.models.pod(), x, z - 0.8, 0); w.circle(x, z - 0.8, 0.65, 3); }
    w.lamp(at(7, 1)[0], 3.6, at(7, 1)[1], 0xc0ffe0, 1.8, 14);
    L.item('pods', { x: at(7, 2)[0], z: at(7, 2)[1] - 1, model: 'terminal', stays: true, range: 2.6, label: 'Pod register', verb: 'Read', when: 'origin', action: s => { if (s) return; ui_note(); } });
    function ui_note() { FF.ui.panel('note', `<h2>Pod register</h2><p class="note">EXPLORER 1 to 14: retained.\n${FF.esc(FF.save.name)}, trial 1: retained.\n${FF.esc(FF.save.name)}, trial 2: retained.\n...\n${FF.esc(FF.save.name)}, trial 9: retained.\n${FF.esc(FF.save.name)}, trial 10: PENDING.\n\nPlayback errors present as the creatures you call the Hollowed.</p>`, () => {}); FF.audio.sfx('whisper'); }

    L.tape(at(13, 7)[0], at(13, 7)[1], 'I looked into the nearest pod. It opened its eyes before I did.');
    L.supply('battery', ...at(1, 4), 0); L.supply('battery', ...at(13, 10), 0); L.supply('medkit', ...at(1, 7), 0); L.supply('medkit', ...at(13, 4), 1); L.supply('bar', ...at(8, 12), 0); L.supply('battery', ...at(9, 2), 0); L.supply('medkit', ...at(5, 2), 0); L.supply('stone', ...at(10, 4), 0);

    const spawns = [at(2, 10), at(12, 10), at(2, 4), at(12, 4)];
    let wave = 0;
    const spawn = n => { for (let i = 0; i < n; i++) { const p = spawns[wave++ % 4]; const e = L.enemy('hollow', p[0], p[1], { aggressive: true }); e.cool = 2 + i; } };
    let extra = false;
    return {
      spawn: [at(7, 13)[0], at(7, 13)[1], PI],
      intro: [['think', 'The gate opens onto stairs made of living root. It is warm down here. Something is breathing.'], ['rao', 'I can still reach you on this band. Three carvings tell what this thing is. Read all of them.']],
      events: [{ step: 'survive', after: 4, run: () => L.say([['rao', 'They cannot bear light. Hold the beam on each one until it breaks away!']]) }],
      steps: [
        { id: 'murals', text: 'Enter the structure and read the three carvings', need: ['mural1', 'mural2', 'mural3'] },
        { id: 'rings', text: 'Solve the final ancient puzzle at the heart stone', need: ['heart'], done: s => { if (!s) L.enemy('hollow', ...at(12, 4), { route: [at(12, 4), at(2, 4), at(2, 10), at(12, 10)] }).cool = 5; } },
        { id: 'origin', text: 'Discover the origin of the creatures', need: ['pods'], done: () => L.twist('You are in those pods') },
        { id: 'survive', text: 'Survive! Drive them back with your light', wait: 50, enter: s => { if (s) return; L.clearEnemies(); spawn(FF.save.difficulty === 'easy' ? 1 : 2); FF.audio.sfx('roar'); extra = false; }, tick: () => { if (!extra && g.stepTime > 24) { extra = true; spawn(FF.save.difficulty === 'hard' ? 2 : 1); FF.ui.toast('More of them are coming', 'danger'); } }, done: s => { L.clearEnemies(); if (!s) L.say([['think', 'They have stopped. They are all looking up, toward the surface. Toward the facility.']]); } },
        { id: 'leave', text: 'Take the root passage to the surface', reach: { x: at(13, 12)[0], z: at(13, 12)[1], r: 3 } }
      ]
    };
  }
});

/* ============ 10. THE FINAL TRUTH ============ */
FF.levels.push({
  title: 'The Final Truth', root: 130.8, quiet: true,
  twist: '',
  theme: { seed: 101, size: 124, time: 3.6, timeSpeed: 0.008, fog: 0.022, rain: 0.85, wind: 1.3, ground: 'ash', deadRatio: 0.2 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 58], [-10, 30], [4, 12], [0, -6], [0, -36]], 5);
    w.pad(0, -26, 26, 0); w.pad(0, 2, 6, 0);
    w.clear(0, -26, 27);
    const cx = 0, cz = -27, hw = 21, hd = 19;
    w.wall(cx, cz - hd, hw * 2, 1, 4.5, M().concrete(), -0.5); w.wall(cx - hw, cz, 1, hd * 2, 4.5, M().concrete(), -0.5); w.wall(cx + hw, cz, 1, hd * 2, 4.5, M().concrete(), -0.5);
    for (const s of [-1, 1]) w.wall(cx + s * (hw + 3) / 2, cz + hd, hw - 3, 1, 4.5, M().concrete(), -0.5);
    const gate = w.door(0, cz + hd, true, { w: 6, h: 4.5, y: 0, mat: M().metal() });
    for (const x of [-hw, -8, 8, hw]) { w.add(FF.models.lamp(0xd0f0ff), x, cz + hd + 1.2); w.lamp(x, 3, cz + hd + 1.6, 0xd0f0ff, 1.1, 14); }
    w.platform(0, -26, 40, 36, 0.06, M().concrete(), 'stone', 0.3);

    const kabir = L.npc('kabir', 'hunter', 4.5, -3, { yaw: 0 });
    L.item('fgate', { x: 0, z: -6, model: 'panel', stays: true, label: 'Facility gate', verb: 'Open with Kabir', when: 'gate', action: s => { gate.open(s); L.sfx('door'); L.sfx('powerup'); if (!s) kabir.goal = [3, -12]; } });

    /* central building and core */
    for (const [x, z, ww, dd] of [[-7, -40, 0.6, 9], [7, -40, 0.6, 9], [0, -44.5, 14.6, 0.6]]) w.wall(x, z, ww, dd, 5, M().metal(), 0);
    w.add(FF.geo.group(FF.geo.cyl(2, 2.6, 0.7, M().metal(), 0, 0.35, 0, 8), FF.geo.cyl(0.25, 1.1, 5, M().bark(), 0, 3, 0, 9)), 0, -41, 0); w.circle(0, -41, 1.5, 6);
    const heart = FF.geo.mesh(new T.IcosahedronGeometry(0.9, 1), new T.MeshStandardMaterial({ color: 0x0a2018, emissive: 0x30ffa0, emissiveIntensity: 1.2, flatShading: true }), 0, 5.6, -41); w.root.add(heart);
    w.spinners.push(dt => { heart.rotation.y += dt * 0.5; heart.scale.setScalar(1 + Math.sin(performance.now() / 420) * 0.08); });
    w.lamp(0, 5, -39, 0x30ffa0, 2.4, 22, { flicker: true });

    L.note('mainframe', { x: -4.5, z: -38, model: 'terminal', stays: true, when: 'secret', title: 'The final file', text: 'CANOPY, closing report (unsigned).\n\nVoss believes he runs this trial. He does not. Elias Voss died in the first winter. The man giving orders is the Root’s own playback of him, faithfully repeating his obsession.\n\nIt keeps restarting the experiment because the experiment is the last thing its director was thinking about.\n\nOnly a returned subject can reach the core and end it, or continue it.\n\nThere is no one else left to decide, {name}.' });

    const pylonPos = [[-15, -16], [15, -16], [15, -38]], pylons = [];
    pylonPos.forEach(([x, z], i) => {
      const m = FF.models.pylon(); w.circle(x, z, 0.6, 3.5); pylons.push(m);
      const light = () => { m.children[2].material = M().glow(0xfff0b0); w.lamp(x, 3.2, z, 0xfff0b0, 2, 16); };
      L.item('py' + i, { x, z, mesh: m, stays: true, glow: false, range: 2.4, label: 'Light pylon', verb: 'Ignite', when: 'warden', action: s => { light(); if (s) return; L.sfx('powerup'); const boss = g.enemies.find(e => e.kind === 'warden'); if (boss) { boss.stun = 5; boss.aware = 0; FF.audio.sfx('roar', { x: boss.x, y: 3, z: boss.z }); L.notify('The Warden reels from the light'); } } });
    });
    L.item('core', { x: 0, z: -38.4, invisible: true, range: 2.8, once: false, label: 'The core of the Root', verb: 'Touch', when: 'core', action: s => { if (!s) g.offerChoice(); } });

    L.supply('medkit', -3, 26); L.supply('battery', 5, 8, 0); L.supply('medkit', -18, -30); L.supply('battery', 18, -28); L.supply('medkit', 12, -12, 1); L.supply('battery', -12, -42, 1); L.supply('bar', 3, -12); L.supply('stone', -4, -12);
    L.supply('medkit', 18, -42, 0); L.supply('bar', -18, -13, 0);

    let boss = null;
    return {
      spawn: [0, 55, PI],
      intro: [['rao', 'Dawn is an hour off. The Root resets at dawn, and you with it.'], ['rao', 'The central facility is south of you. Kabir will meet you at the gate. This is the last time, one way or the other.']],
      events: [{ near: [-10, 30, 6], run: () => { g.runEvent('whisper'); } }, { step: 'reach', after: 8, run: () => { w.flash = 1; L.sfx('thunder'); L.say([['voss', 'You are tired, {name}. You are always so tired by now. Come in and rest.']]); } }],
      steps: [
        { id: 'reach', text: 'Reach the central forest facility', reach: { x: 0, z: 0, r: 7 }, done: () => L.say([['hunter', 'My name is Kabir. I am sorry about the knives and the watches. It was all I could think of.'], ['hunter', 'Pull the gate lever. I will keep it from closing.']]) },
        { id: 'gate', text: 'Open the facility gate', need: ['fgate'] },
        { id: 'secret', text: 'Discover the final secret in the central building', need: ['mainframe'], done: () => L.twist('The director is a recording too') },
        { id: 'warden', text: 'Face the Warden: ignite all three light pylons', need: ['py0', 'py1', 'py2'], enter: s => {
          boss = L.enemy('warden', 0, -30, { aggressive: true }); boss.cool = s ? 4 : 5;
          if (!s) { FF.audio.sfx('roar'); g.player.shake = 0.5; L.say([['voss', 'I cannot let you end it. It is all that is left of either of us.'], ['warden', 'STAY.'], ['rao', 'Keep your beam on its chest to stagger it, then get to a pylon!']]); }
        }, done: s => { L.clearEnemies(); if (!s) { FF.audio.sfx('roar'); g.player.shake = 0.6; L.say([['warden', '...remember... us...'], ['think', 'It folds down into the floor like a tree falling in reverse. The core is open.']]); } } },
        { id: 'core', text: 'Go to the core and make your decision', need: ['core'] }
      ]
    };
  }
});

/* ============ ENDINGS ============ */
FF.endings = {
  good: {
    tag: 'Good ending', title: 'The truth gets out', root: 261.6, orbit: 9, height: 3, rise: 0.25,
    text: 'You drive the flashlight into the heart of the Root and hold it there until the battery is nearly gone. The forest goes quiet, then merely becomes a forest.\n\nThree weeks later the CANOPY files are on every front page. Fourteen families finally have an answer. Maya testifies first. You testify last, and you remember all of it.',
    lines: [['you', 'This is the last time anyone walks in here for the first time.'], ['voss', 'You would forget me? After everything I did to keep you?'], ['you', 'No. I am going to remember you. Out loud, to everyone.'], ['maya', 'The fog is lifting. I can see the road!']],
    stage(L) { const w = L.world; w.theme.timeSpeed = 0; w.time = 7; w.rain = 0; w.fogDensity = 0.01; w.lamps.length = 0; FF.audio.sfx('powerdown'); FF.audio.sfx('solve'); L.g.player.x = 0; L.g.player.z = 2; L.g.player.y = 0.1; L.g.player.yaw = 0; L.npc('maya2', 'maya', 2, 3); L.npc('rao2', 'rao', -2, 3); }
  },
  dark: {
    tag: 'Dark ending', title: 'Kept', root: 116.5, orbit: 5, height: 2, rise: 0,
    text: 'You put your hand to the core. It is warm, and it knows your name, and you are not tired any more.\n\nSome weeks later a hiker finds a backpack on the trail. A voice on the radio introduces itself as a ranger from the far side of the ridge. It is your voice. It is very friendly.',
    lines: [['you', 'No more running. Show me all of them.'], ['voss', 'Welcome home. I knew one of you would.'], ['whisper', 'Stay, stay, stay.'], ['you', '...Hello? Anyone on this channel?']],
    stage(L) { const w = L.world; w.theme.timeSpeed = 0; w.time = 1; w.rain = 0.2; w.fogDensity = 0.09; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, e = FF.creature.hollow(); w.add(e.root, Math.sin(a) * 4.5, -37 + Math.cos(a) * 4.5, 0.06, a + PI); } L.g.player.x = 0; L.g.player.z = -37; L.g.player.y = 0.06; FF.audio.sfx('whisper'); FF.audio.sfx('roar'); }
  },
  secret: {
    tag: 'Secret ending', title: 'Subject Zero', root: 185, orbit: 4, height: 6, rise: 0.5,
    text: 'The tapes play into the Root in your own voice. Under them is an older one you never found. It is you, calm, in a lab coat: “If this is playing, run it again without my memories. I have to know if the person who comes back is still me.”\n\nThere was no Director Voss before there was you. You designed CANOPY. You volunteered to be its subject, ten times. The screen in front of you asks one question: BEGIN TRIAL 11?\n\nFor the first time, you know what you are answering.',
    lines: [['note', 'TAPE ZERO. Recorded before trial one. Principal investigator: {name}.'], ['you', 'That is my voice.'], ['rao', 'I promised you I would never say it. You made me promise.'], ['you', 'Voss was my assistant. The experiment was mine.']],
    stage(L) { const w = L.world; w.rain = 0; w.fogDensity = 0.015; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = FF.humanoid('you'); w.add(c.root, Math.sin(a) * 6, -26 + Math.cos(a) * 6, 0.06, a + PI); c.anim(1, { speed: 0 }); } L.g.player.x = 0; L.g.player.z = -26; L.g.player.y = 0.06; FF.audio.sfx('powerup'); }
  }
};
})();
