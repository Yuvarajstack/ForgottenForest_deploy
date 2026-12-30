/* levels1.js: chapters 1 to 5 */
'use strict';
(() => {
const T = THREE;
const M = () => FF.mats;
const PI = Math.PI;

/* ============ 1. THE UNKNOWN ENTRANCE ============ */
FF.levels.push({
  title: 'The Unknown Entrance', root: 220,
  twist: 'The photograph on the table is of you, standing in front of this cabin. You have never been here. The ink on the back says: “Visit 9.”',
  theme: { seed: 11, size: 120, time: 16.8, timeSpeed: 0.012, fog: 0.015, wind: 0.5 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 54], [0, 30], [-18, 22], [-8, 8], [12, 11], [6, -3], [15, -14], [9, -24], [22, -30]], 4.5);
    w.path([[-8, 8], [-22, -4], [-32, -12]], 2.6);
    w.pad(-20, 22, 4); w.pad(13, 12, 5); w.pad(0, 50, 5);
    /* entrance arch */
    for (const x of [-3, 3]) L.world.wall(x, 40, 0.5, 0.5, 3.4, M().darkwood());
    const sign = FF.geo.box(6.8, 0.6, 0.25, M().wood(), 0, 0, 0); w.add(sign, 0, 40, w.heightAt(0, 40) + 3.5);
    L.note('warning', { x: 2.2, z: 37, title: 'Notice on the arch', text: 'RESTRICTED WOODLAND. Survey closed by order of the CANOPY Research Trust. Do not follow voices. Do not stay after dark.' });

    L.item('backpack', { x: -20, z: 22, model: 'backpack', label: 'Missing backpack', verb: 'Search', action: s => {
      L.give('cabinkey'); g.keyItems.cabinkey = { name: 'Cabin key', icon: '⚿', desc: 'Tagged “north cabin”. It was in the lost backpack.' };
      if (s) return;
      FF.audio.sfx('pickup'); L.notify('Found: cabin key and a handheld radio');
      L.say([['think', 'This pack is new. The name tag says “{name}”.'], ['sam', 'Hello? Anyone on this channel? My name is Sam. I am a ranger on the far side of the ridge.'], ['sam', 'If you found that pack, take the light from the old camp. You do not want to be out here without one.'], ['you', 'How do you know there is a light?'], ['sam', '...Every camp has one. Hurry.']]);
    } });
    w.add(FF.models.tent(), 16, 14); w.circle(16, 14, 1.4, 2); w.add(FF.models.campfire(), 12, 14); w.lamp(12, w.heightAt(12, 14) + 1, 14, 0xff8030, 1.6, 12, { flicker: true });
    L.item('flashlight', { x: 13, z: 10, model: 'flashlight', label: 'Flashlight', verb: 'Take', action: s => {
      if (s) return; g.inv.flashlight = 1; g.player.hasLight = true; FF.audio.sfx('pickup'); L.notify(FF.isTouch ? 'Flashlight taken. Tap Light to use it.' : 'Flashlight taken. Press F to use it.');
    } });
    const prints = [[6, -3, 0.6], [15, -14, -0.4], [9, -24, -0.9]];
    prints.forEach((p, i) => L.item('print' + i, { x: p[0], z: p[1], ry: -p[2], model: 'footprint', stays: true, label: 'Footprints', verb: 'Inspect', range: 2.8, action: s => {
      if (s) return; FF.audio.sfx('click');
      L.say([[['think', 'Boot prints. Fresh. The same tread as mine.'], ['think', 'Whoever made these was walking calmly. As if they knew the way.'], ['think', 'They lead to a cabin. And there is a second set, much larger, following.']][i]]);
      if (i === 2) L.sfx('howl', { x: -20, y: 2, z: -40 });
    } }));

    const h = w.house(22, -37, 9, 8, 's', { lit: true });
    const door = w.door(h.doorX, h.doorZ, true, { y: h.y });
    L.item('cabindoor', { x: h.doorX, z: h.doorZ + 0.9, invisible: true, label: 'Cabin door', verb: 'Unlock', requires: 'cabinkey', lockedText: 'Locked. There must be a key somewhere.', action: s => { door.open(s); L.sfx('door', { x: h.doorX, y: 1, z: h.doorZ }); L.take('cabinkey'); } });
    w.add(FF.models.table(), 22, -39, h.y); w.boxCol(22, -39, 1.5, 0.85, h.y - 1, h.y + 0.85);
    w.add(FF.models.bed(), 19, -39, h.y); w.boxCol(19, -39, 1, 2, h.y - 1, h.y + 0.6);
    w.add(FF.models.shelf(), 25.8, -38, h.y, -PI / 2); w.boxCol(25.9, -38, 0.4, 1.4, h.y - 1, h.y + 1.8);
    w.lamp(22, h.y + 2.4, -37, 0xffa850, 1.3, 9, { flicker: true });
    L.item('photo', { x: 22, z: -38.6, y: h.y + 0.87, model: 'photo', glow: false, range: 2.6, label: 'Photograph', verb: 'Look at', action: s => {
      if (s) return; FF.audio.sfx('whisper');
      L.twist('A photograph of you');
      L.say([['think', 'That is me. That is my jacket. Taken right outside this door.'], ['think', 'On the back, in my own handwriting: “Visit nine. Do not trust the voice.”'], ['sam', 'What did you find? ...Hello? You are breaking up.']]);
    } });

    L.tape(-32, -12, 'My name is {name}. If you are hearing this, you came back. I always come back.');
    L.supply('bar', -5, 34); L.supply('medkit', -22, 19, 1); L.supply('battery', 17, 10, 1); L.supply('stone', 3, 20); L.supply('bar', 20, -26, 2);

    return {
      spawn: [0, 50, PI],
      intro: [['think', 'The last bus driver would not come any closer than the road.'], ['think', 'Three hikers missing this season. One of them left a backpack somewhere on this trail.']],
      events: [{ near: [6, -3, 7], run: () => { L.sfx('whisper', { x: 0, y: 2, z: -12 }); L.say([['whisper', 'You came back.']]); } }, { step: 'door', after: 3, run: () => g.runEvent('figure') }],
      steps: [
        { id: 'explore', text: 'Explore the forest. Follow the trail past the arch.', reach: { x: 0, z: 28, r: 5 } },
        { id: 'pack', text: 'Find the missing backpack', need: ['backpack'] },
        { id: 'light', text: 'Collect a flashlight from the old camp', need: ['flashlight'] },
        { id: 'prints', text: 'Follow and inspect the mysterious footprints', need: ['print0', 'print1', 'print2'] },
        { id: 'door', text: 'Unlock the first abandoned cabin', need: ['cabindoor'] },
        { id: 'photo', text: 'Search inside the cabin', need: ['photo'] }
      ]
    };
  }
});

/* ============ 2. THE WHISPERING TREES ============ */
FF.levels.push({
  title: 'The Whispering Trees', root: 207.65,
  twist: 'The voice in the trees knows your name. It did not guess it. It sounds exactly like you.',
  theme: { seed: 23, size: 120, time: 21.5, timeSpeed: 0.006, fog: 0.033, wind: 0.8, trees: 1.15 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[-52, 40], [-30, 30], [-20, 6], [-30, -20], [-8, -28], [10, -8]], 4);
    w.path([[-20, 6], [-44, -2]], 2.6); w.path([[-8, -28], [0, -46]], 2.6); w.path([[10, -8], [25, 14]], 2.6);
    w.path([[10, -8], [27, -14], [38, -26], [50, -42]], 4.5);
    w.pad(10, -8, 8); w.pad(-50, 40, 4);
    const syms = [['moon', '☾', -44, -2], ['tree', '♣', 0, -46], ['eye', '◉', 25, 14]];
    syms.forEach(([k, s, x, z]) => L.item('sym_' + k, { x, z, model: 'symbol', arg: s, label: `Carved symbol: ${k}`, verb: 'Trace', stays: true, action: q => { if (q) return; FF.audio.sfx('pickup'); L.say([['think', { moon: 'A moon. Scratched beneath it: “I wake first.”', eye: 'An eye. Beneath it: “I open after the moon.”', tree: 'A tree. Beneath it: “I grow only when watched.”' }[k]]]); } }));

    const ring = [['moon', '☾', 6, -10], ['tree', '♣', 13, -12], ['star', '✶', 14, -4], ['eye', '◉', 7, -3]];
    const pressed = [], order = ['moon', 'eye', 'tree'], glows = {};
    ring.forEach(([k, s, x, z]) => {
      const m = FF.models.standing(s); w.circle(x, z, 0.55, 2.4);
      const halo = FF.geo.mesh(new T.RingGeometry(0.75, 0.95, 24), new T.MeshBasicMaterial({ color: 0x6affd0, transparent: true, opacity: 0, side: T.DoubleSide }), 0, 0.1, 0, false); halo.rotation.x = -PI / 2; m.add(halo); glows[k] = halo;
      L.item('s_' + k, { x, z, mesh: m, label: 'Standing stone', verb: 'Press', once: false, stays: true, glow: false, when: 'ring', show: () => !g.flags.ring, action: q => {
        if (q) return; FF.audio.sfx('bell', pressed.length); pressed.push(k); halo.material.opacity = 0.85;
        if (order[pressed.length - 1] !== k) { pressed.length = 0; Object.values(glows).forEach(h => h.material.opacity = 0); FF.audio.sfx('wrong'); L.notify('The stones go dark. That was not the order.'); g.noise(x, z, 20); return; }
        if (pressed.length === order.length) { g.flags.ring = true; g.puzzleSolved(); }
      } });
    });

    /* swinging deadfalls across the last path */
    const logs = [[22, -12.2], [31, -18], [43, -33]];
    logs.forEach(([x, z], i) => {
      const dirx = 0.68, dirz = 0.73; /* across the path */
      const log = FF.geo.mesh(new T.CylinderGeometry(0.34, 0.34, 2.6, 10), M().bark()); log.rotation.z = PI / 2; const holder = FF.geo.group(log); holder.rotation.y = -Math.atan2(dirz, dirx); w.root.add(holder);
      const hz = { t: i * 1.7, cd: 0, update(dt, P) {
        this.t += dt * (FF.save.difficulty === 'hard' ? 2.1 : 1.6); this.cd -= dt;
        const off = Math.sin(this.t) * 3.6, hx = x + dirx * off, hz2 = z + dirz * off, y = w.heightAt(hx, hz2) + 0.9 + Math.cos(this.t) ** 2 * 0.15;
        holder.position.set(hx, y, hz2);
        if (this.cd <= 0 && FF.dist(P.x, P.z, hx, hz2) < 1.25 && P.y < y + 0.25) { this.cd = 1.6; g.hurt(14 * FF.diff().damage, null); P.vx = dirx * Math.cos(this.t) * 9; P.vz = dirz * Math.cos(this.t) * 9; FF.audio.sfx('crash', { x: hx, y, z: hz2 }); }
      } };
      w.hazards.push(hz);
    });

    L.tape(-33, -26, 'The trees repeat what they have heard. Ninety days of me, saying my own name in the dark.');
    L.supply('bar', -40, 34); L.supply('medkit', -22, 3, 1); L.supply('battery', -6, -30, 1); L.supply('stone', 11, -17); L.supply('medkit', 27, -12);

    let t = 0;
    const calls = [[-30, 30], [-20, 6], [-30, -20]];
    const callTick = i => dt => { if ((t -= dt) <= 0) { t = 4.5; FF.audio.sfx('whisper', { x: calls[i][0], y: 1.6, z: calls[i][1] }); } };
    if (FF.save.difficulty === 'hard') L.enemy('hollow', 40, -30, { route: [[40, -30], [25, -12], [28, 8]] });
    return {
      spawn: [-50, 40, PI / 2 + 0.45],
      intro: [['sam', 'You are still there? Good. Listen. The trees carry sound strangely here.'], ['sam', 'If you hear someone calling, do not answer. Just... follow it. It knows things.']],
      events: [{ step: 'ring', after: 25, run: () => g.runEvent('weather') }],
      steps: [
        { id: 'w1', text: 'Follow the mysterious sound', reach: { x: -30, z: 30, r: 5 }, tick: callTick(0), done: () => L.say([['whisper', 'Closer.']]) },
        { id: 'w2', text: 'Follow the sound deeper into the trees', reach: { x: -20, z: 6, r: 5 }, tick: callTick(1), done: () => L.say([['whisper', 'Closer. You know the way.']]) },
        { id: 'w3', text: 'Find where the whisper is coming from', reach: { x: -30, z: -20, r: 5 }, tick: callTick(2), done: () => { L.twist('It knows your name'); L.say([['whisper', '{name}.'], ['you', 'Who is that? How do you know my name?'], ['whisper', 'Three marks. Then the stones. Hurry, {name}.']]); } },
        { id: 'syms', text: 'Find the three hidden symbols', need: ['sym_moon', 'sym_tree', 'sym_eye'] },
        { id: 'ring', text: 'Wake the stone ring in the order the symbols describe', flag: 'ring', mark: [10, -8], hint: 'Moon, then eye, then tree.', done: () => { g.flags.ring = true; Object.entries(glows).forEach(([k, h]) => h.material.opacity = order.includes(k) ? 0.85 : 0); L.sfx('solve'); L.say([['whisper', 'Good. You were always quick.'], ['sam', 'Whatever you just did, the eastern path is open. Watch the deadfalls.']]); } },
        { id: 'cross', text: 'Cross the dangerous eastern path', reach: { x: 49, z: -41, r: 5 } }
      ]
    };
  }
});

/* ============ 3. THE ABANDONED VILLAGE ============ */
FF.levels.push({
  title: 'The Abandoned Village', root: 196,
  twist: 'The one normal house rearranged itself the moment you looked away. It was not abandoned. It was waiting for you to leave.',
  theme: { seed: 37, size: 120, time: 16.2, timeSpeed: 0.008, fog: 0.022, wind: 0.6, ground: 'autumn', trees: 0.85 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 56], [0, 16], [0, -30]], 5); w.path([[-13, 12], [13, 12]], 4); w.path([[-13, -12], [13, -14]], 4); w.path([[0, -30], [-12, -42]], 2.6);
    w.pad(0, 0, 9); w.pad(0, -30, 6);
    const houses = { red: w.house(-19, 12, 9, 8, 'e'), blue: w.house(19, 12, 9, 8, 'w'), green: w.house(-19, -12, 9, 8, 'e', { stone: true }), lit: w.house(19, -14, 9, 8, 'w', { lit: true }) };
    const doors = {};
    for (const k in houses) {
      const h = houses[k]; doors[k] = w.door(h.doorX, h.doorZ, h.horiz, { y: h.y, mat: k === 'red' ? M().flat(0x7a2a24) : k === 'blue' ? M().flat(0x2a4a70) : k === 'green' ? M().flat(0x3a5a32) : M().wood() });
      L.item('door_' + k, { x: h.out[0] * 0.5 + h.doorX * 0.5, z: h.doorZ, invisible: true, keepEffect: true, label: { red: 'Red door', blue: 'Blue door', green: 'Green door', lit: 'The lit house' }[k], verb: 'Open', action: s => { doors[k].open(s); L.sfx('door', { x: h.doorX, y: 1, z: h.doorZ }); } });
    }
    const furnish = (h, s) => {
      w.add(FF.models.bed(), h.x + s * 3.2, h.z - 2.4, h.y); w.boxCol(h.x + s * 3.2, h.z - 2.4, 1, 2, h.y - 1, h.y + 0.6);
      w.add(FF.models.shelf(), h.x + s * 2.5, h.z + 3.5, h.y, PI); w.boxCol(h.x + s * 2.5, h.z + 3.5, 1.4, 0.4, h.y - 1, h.y + 1.8);
      w.lamp(h.x, h.y + 2.3, h.z, 0x8090b0, 0.5, 8);
    };
    furnish(houses.red, -1); furnish(houses.blue, 1); furnish(houses.green, -1);
    const plaque = (id, h, digit, colour, s) => L.item(id, { x: h.x + s * 3.6, z: h.z + 1, y: h.y, mesh: (() => { const p = FF.geo.signPlane(String(digit), 0.9, colour); p.position.y = 1.5; return FF.geo.group(FF.geo.box(0.1, 1, 1, M().darkwood(), s * 0.3, 1.5, 0), p); })(), ry: 0, stays: true, range: 2.8, glow: false, label: 'Number painted in the house', verb: 'Note', action: q => { if (q) return; FF.audio.sfx('click'); L.say([['think', `A number, painted carefully: ${digit}.`]]); } });
    plaque('n_red', houses.red, 4, '#ff6a5a', -1); plaque('n_blue', houses.blue, 1, '#6ab4ff', 1); plaque('n_green', houses.green, 7, '#8aff7a', -1);

    /* the well */
    w.add(FF.geo.group(FF.geo.cyl(1.2, 1.3, 1, M().stone(), 0, 0.5, 0, 14), FF.geo.cyl(0.9, 0.9, 0.05, M().flat(0x020304), 0, 1.02, 0, 14)), -3.5, -2); w.circle(-3.5, -2, 1.3, 1);
    L.item('n_well', { x: -3.5, z: -0.4, invisible: true, range: 2.2, label: 'Carving on the well', verb: 'Read', action: q => { if (q) return; L.say([['think', 'Scratched into the stone: “Dry since the year ending in 9.”']]); } });
    const hg = houses.green;
    L.note('diary', { x: hg.x - 1, z: hg.z - 2, y: hg.y + 0.02, model: 'book', title: 'Missing diary', text: 'They came for the children at night, so we hid the way down beneath the chapel.\n\nThe lock takes four numbers: the RED house, then the GREEN, then the BLUE, and last the year the well ran dry.\n\nIf {name} comes asking again, tell them nothing. It only makes them go sooner.' });

    const tomas = L.npc('tomas', 'tomas', 4, 5, { yaw: PI });
    L.item('tomas', { x: 4, z: 5, invisible: true, once: false, label: 'Old man', verb: 'Talk', show: () => tomas.visible, action: s => { if (s) return; L.say([['tomas', 'You again. No, no... first time. I keep forgetting which of us forgets.'], ['tomas', 'Four numbers open the chapel floor. Three are painted in the houses. The well remembers the fourth.'], ['tomas', 'Stay out of the lit house. Or do not. You never listen.']]); } });

    /* chapel ruin with the hatch */
    for (const [x, z, ww, dd, h] of [[-6, -34, 0.6, 10, 2.6], [6, -34, 0.6, 10, 1.7], [0, -39, 12.6, 0.6, 3.4]]) w.wall(x, z, ww, dd, h, M().stone());
    const hatch = FF.geo.group(FF.geo.box(2, 0.16, 2, M().metal(), 0, 0.08, 0), FF.geo.box(0.5, 0.2, 0.12, M().glow(0xd0a030), 0, 0.2, 0.4));
    L.item('hatch', { x: 0, z: -34, mesh: hatch, stays: true, label: 'Locked underground entrance', verb: 'Open', when: 'hatch', puzzle: { type: 'code', title: 'Combination lock', answer: '4719', clue: 'Four dials. The diary gives the order: red house, green house, blue house, then the well.', hardClue: 'Four dials. “As the diary tells it.”' }, action: () => { hatch.children[0].position.x = 1.6; L.sfx('door', { x: 0, y: 0, z: -34 }); } });

    /* the normal house: two interiors */
    const hl = houses.lit, A = new T.Group(), B = new T.Group();
    const put = (grp, m, dx, dz, ry) => { m.position.set(hl.x + dx, hl.y, hl.z + dz); if (ry) m.rotation.y = ry; grp.add(m); };
    put(A, FF.models.table(), 1, 0); put(A, FF.models.chair(), 1, -1); put(A, FF.models.chair(), 1, 1, PI); put(A, FF.models.shelf(), 0, -3.5); put(A, FF.models.bed(), 3.2, -2.3);
    for (const dx of [0.6, 1, 1.4]) { const loaf = FF.geo.mesh(new T.SphereGeometry(0.12, 8, 6), M().flat(0xb87a38), hl.x + dx, hl.y + 0.95, hl.z); A.add(loaf); }
    const t2 = FF.models.table(); t2.rotation.z = PI; t2.position.set(hl.x + 1.4, hl.y + 0.9, hl.z + 1.6); B.add(t2);
    for (let i = 0; i < 4; i++) put(B, FF.models.chair(), 2.6, -2.4 + i * 1.1, -PI / 2);
    for (let i = 0; i < 6; i++) { const p = FF.models.photo(); p.position.set(hl.x - 1.5 + i * 0.95, hl.y + 1.4, hl.z - 3.7); B.add(p); }
    const nm = FF.geo.canvasTex('wall' + FF.save.name, 512, c => { c.fillStyle = '#d8402c'; c.font = 'bold 54px serif'; c.textAlign = 'center'; c.fillText(FF.save.name.toUpperCase(), 256, 200); c.fillText('LEFT AGAIN', 256, 290); });
    const writing = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), new T.MeshBasicMaterial({ map: nm, transparent: true })); writing.position.set(hl.x + 4.3, hl.y + 1.6, hl.z); writing.rotation.y = -PI / 2; B.add(writing);
    B.visible = false; w.root.add(A, B);
    const lamp = w.lamp(hl.x, hl.y + 2.4, hl.z, 0xffb060, 1.5, 10);
    w.boxCol(hl.x + 3.2, hl.z - 2.3, 1, 2, hl.y - 1, hl.y + 0.6);
    const change = () => { A.visible = false; B.visible = true; lamp.color = 0xff3020; lamp.flicker = true; };
    L.item('drawing', { x: hl.x + 1, z: hl.z - 1, y: hl.y, model: 'paper', label: 'A child’s drawing', verb: 'Pick up', when: 'changed', action: s => { if (s) return; L.say([['think', 'A crayon drawing of a man and a flashlight, in front of nine identical cabins.'], ['think', 'I drew like this when I was six.']]); } });

    L.tape(-12, -42, 'Tomas was young when I first met him. I was not any younger.');
    L.supply('bar', 2, 30); L.supply('medkit', -22, 9, 1); L.supply('battery', 22, 9); L.supply('stone', 6, -6); L.supply('medkit', 3, -36, 2);

    return {
      spawn: [0, 50, PI],
      intro: [['sam', 'There is a village on the old maps. Nobody has lived in it for thirty years.'], ['sam', 'Someone down there kept a diary. Find it. It will get you underground, where it is safe.']],
      events: [{ step: 'hatch', after: 4, run: () => { L.notify('A hidden cellar door creaks open behind the chapel.'); L.supply('medkit', -9, -40, 0); } }],
      steps: [
        { id: 'houses', text: 'Explore the abandoned houses and read their numbers', need: ['n_red', 'n_blue', 'n_green'] },
        { id: 'diary', text: 'Find the missing diary', need: ['diary'], done: s => { if (!s) { L.say([['think', 'My name is in it. The pages are decades old.'], ['sam', 'Do not read too much into a damp book.']]); } L.enemy('hollow', -30, -30, { route: [[-30, -30], [-8, -24], [8, 2], [30, 0], [10, -26]] }); if (FF.save.difficulty === 'hard') L.enemy('hollow', 32, 30, { route: [[32, 30], [8, 24], [-30, 28]] }); } },
        { id: 'enter', text: 'One house still has a light on. Go inside.', reach: { x: hl.x, z: hl.z, r: 2.6 }, done: () => L.say([['think', 'Warm bread. A made bed. As if someone just stepped out.']]) },
        { id: 'leave', text: 'Something feels wrong. Step back outside to the square.', reach: { x: 6, z: -12, r: 4.5 }, done: s => { change(); if (!s) { doors.lit.close(); const it = g.items.get('door_lit'); g.used.delete('door_lit'); it.mesh.visible = true; FF.audio.sfx('door', { x: hl.doorX, y: 1, z: hl.doorZ }); L.notify('Behind you, the door slams shut.'); } } },
        { id: 'changed', text: 'Go back into the lit house', need: ['drawing'], enter: s => { if (!s) L.say([['think', 'The light in the window just turned red.']]); }, done: () => L.twist('The house changed') },
        { id: 'nums', text: 'Read the number the well remembers', need: ['n_well'] },
        { id: 'hatch', text: 'Solve the combination lock at the chapel', need: ['hatch'] }
      ]
    };
  }
});

/* ============ 4. THE HUNTER ============ */
FF.levels.push({
  title: 'The Hunter', root: 185, quiet: true,
  twist: 'The watch, the ID card and the knife are all yours. The card is dated six years from now. The Hunter has been collecting you.',
  theme: { seed: 53, size: 120, time: 19.4, timeSpeed: 0.006, fog: 0.026, rain: 0.25, wind: 0.8, trees: 1.05 },
  build(L) {
    const w = L.world, g = L.g;
    w.path([[0, 54], [-6, 24], [-6, 10], [-34, -4], [-16, -20], [6, -26], [30, -34]], 3.6);
    w.path([[-6, 10], [28, 6], [30, -34]], 3.6); w.path([[-16, -20], [-30, -40]], 3.6);
    w.pad(30, -34, 5); w.pad(-30, -42, 6);
    const h = w.house(-6, 16, 8, 7, 's', { stone: true });
    const door = w.door(h.doorX, h.doorZ, true, { y: h.y });
    const dIt = L.item('hutdoor', { x: h.doorX, z: h.doorZ + 0.7, invisible: true, once: false, keepEffect: true, label: 'Shelter door', verb: 'Open / close', range: 2.6, action: s => { door.opened ? door.close() : door.open(s); L.sfx('door', { x: h.doorX, y: 1, z: h.doorZ }); } });
    w.add(FF.models.bed(), -8.6, 14.6, h.y); w.boxCol(-8.6, 14.6, 1, 2, h.y - 1, h.y + 0.6);
    w.lamp(-6, h.y + 2.4, 16, 0xffa040, 0.9, 8, { flicker: true });
    L.supply('medkit', -3.6, 14, 1, h.y);

    const clue = (id, x, z, model, label, line) => L.item(id, { x, z, model, label, verb: 'Pick up', when: 'clues', action: s => { if (s) return; FF.audio.sfx('pickup'); g.inv[id] = 1; L.say([['think', line]]); if (g.enemies[0]) g.enemies[0].hear(x, z, 40); } });
    g.keyItems.watch = { name: 'Your watch', icon: '◷', desc: 'Engraved to you. You are also still wearing it.' };
    g.keyItems.idcard = { name: 'Your ID card', icon: '▭', desc: 'CANOPY RESEARCH. SUBJECT 10. Issued six years from now.' };
    g.keyItems.knife = { name: 'Your knife', icon: '🗡', desc: 'The handle is worn to the shape of your grip.' };
    clue('watch', -34, -4, 'key', 'A wristwatch', 'My watch. My initials. But my watch is on my wrist.');
    clue('idcard', 28, 6, 'card', 'A plastic card', 'My face. “Subject 10.” This has not been printed yet.');
    clue('knife', 6, -26, 'key', 'A folding knife', 'I lost this knife years ago. It should not be here.');

    w.add(FF.models.tent(), 33, -36); w.circle(33, -36, 1.4, 2); w.add(FF.models.campfire(), 29, -37); w.lamp(29, w.heightAt(29, -37) + 1, -37, 0xff7020, 1.8, 13, { flicker: true });
    L.note('camp', { x: 30, z: -33, title: 'The Hunter’s journal', text: 'Kabir Rathore. Former head of security, CANOPY Research Trust.\n\nEvery cycle, {name} walks in. Every cycle, the voice on the radio leads them to the core. Every cycle the forest keeps what is left.\n\nI cannot make them listen. So I frighten them away from the path. I leave their own things where they will find them, so they know.\n\nIf they reach the core again I will not be able to stop it.' });

    /* watchtower */
    const bx = -30, bz = -42, base = w.heightAt(bx, bz), top = base + 5.6;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) w.wall(bx + dx, bz + dz, 0.35, 0.35, 5.6, M().darkwood(), base);
    w.platform(bx, bz, 4.6, 4.6, top);
    for (const [x, z, ww, dd] of [[bx, bz - 2.25, 4.6, 0.15], [bx - 2.25, bz, 0.15, 4.6], [bx + 2.25, bz, 0.15, 4.6]]) w.wall(x, z, ww, dd, 1, M().wood(), top, { nav: false });
    w.ladder(bx, bz + 2.55, base, top); Object.assign(w.ladders[0], { top: [bx, bz + 1.1], face: PI });
    w.lamp(bx, top + 2, bz, 0x80c0ff, 1.4, 12);
    w.clear(bx, bz + 4, 3);

    L.tape(31, -40, 'Kabir told me to run. I thought he was the thing to run from.');
    L.supply('bar', -4, 32); L.supply('stone', -4, 8); L.supply('stone', -26, -10); L.supply('stone', 24, -8); L.supply('battery', 32, -31, 1); L.supply('medkit', -14, -22);

    let hunter = null;
    const wake = () => {
      if (hunter) return;
      hunter = L.enemy('hunter', 22, 26, { route: [[-6, 26], [16, 20], [28, 6], [20, -16], [6, -26], [-16, -20], [-34, -4], [-18, 10]] });
      if (FF.save.difficulty === 'hard') L.enemy('hollow', 10, -44, { route: [[10, -44], [-14, -34], [18, -18]] });
    };
    return {
      spawn: [0, 50, PI],
      intro: [['sam', 'Stop. Do not move. There is someone on the ridge behind you.'], ['sam', 'Big. Hooded. I have seen him take people. Get to the stone shelter on the trail, now.']],
      events: [{ step: 'wait', after: 9, run: () => { L.sfx('crash', { x: h.doorX, y: 1, z: h.doorZ + 1 }); L.shake(0.3); L.say([['hunter', 'Walls will not help you. They never have.'], ['sam', 'The shelter is not safe any more. When he moves off, run.']]); } }],
      steps: [
        { id: 'find', text: 'Find shelter before he finds you', reach: { x: -6, z: 16, r: 2.6 }, done: s => { if (!s) { door.close(); FF.audio.sfx('door'); } wake(); } },
        { id: 'wait', text: 'Stay hidden while the Hunter searches', wait: 24, enter: () => wake(), tick: () => { if (hunter && hunter.state === 'patrol' && g.stepTime < 14) { hunter.state = 'investigate'; hunter.goal = [h.doorX, h.doorZ + 3]; hunter.timer = 6; } } },
        { id: 'clues', text: 'Gather what the Hunter leaves behind. Avoid being seen.', need: ['watch', 'idcard', 'knife'], enter: s => { wake(); if (!s) L.say([['think', 'He dropped something on the trail. Crouch in the brush. Throw a stone to draw him away.']]); }, done: () => L.twist('These are your belongings') },
        { id: 'who', text: 'Find the Hunter’s camp and learn who he is', need: ['camp'], done: s => { if (!s) L.say([['sam', 'Do not believe anything that man writes. He is sick.'], ['think', 'Sam did not ask what it said.']]); } },
        { id: 'safe', text: 'Reach safety: climb the old watchtower', reach: { x: bx, z: bz, r: 2.8, minY: top - 0.4 }, enter: s => { if (!s && hunter) { hunter.state = 'investigate'; hunter.goal = [bx, bz + 14]; hunter.timer = 10; } } }
      ]
    };
  }
});

/* ============ 5. THE UNDERGROUND SECRET ============ */
const MAP5 = [
  '###############',
  '#...#.....#...#',
  '#...#.....#...#',
  '#.............#',
  '###.###.###.###',
  '#.............#',
  '#.###.##.##.#.#',
  '#.....#...#...#',
  '#.....#...#...#',
  '###.###.#####.#',
  '#.....#...#...#',
  '#.###.#####.#.#',
  '#.............#',
  '###############'];
FF.levels.push({
  title: 'The Underground Secret', root: 174.6,
  twist: 'The documents are a growth log. The forest is an experiment called CANOPY: a living network that records people and plays them back. Your file says trial number ten.',
  theme: { indoor: true, fog: 0.03, floorSurface: 'metal' },
  build(L) {
    const w = L.world, g = L.g;
    const { at } = w.interior(MAP5, 4, { wall: M().concrete(), floor: M().metal(), ceil: M().concrete() });
    w.power = false;
    const P = (c, r) => ({ x: at(c, r)[0], z: at(c, r)[1] });
    for (const [c, r] of [[2, 2], [7, 2], [12, 2], [3, 5], [11, 5], [3, 8], [8, 8], [12, 8], [8, 10], [3, 12], [11, 12]]) {
      const [x, z] = at(c, r); w.lamp(x, 3.2, z, 0xd8f0ff, 1.25, 16, { powered: true });
      w.add(FF.geo.box(1.4, 0.08, 0.3, M().glow(0x506070)), x, z, 3.55);
    }
    for (const [c, r] of [[7, 12], [7, 5], [7, 1]]) { const [x, z] = at(c, r); w.lamp(x, 2.8, z, 0xff3020, 0.8, 11, { flicker: true }); }
    const fuse = (id, c, r) => L.item(id, Object.assign({ model: 'fuse', label: 'Power fuse', verb: 'Take', action: s => { if (!s) { g.inv.fuse = (g.inv.fuse || 0) + 1; FF.audio.sfx('pickup'); } } }, P(c, r)));
    g.keyItems.fuse = { name: 'Fuse', icon: '⚡', desc: 'For the breaker panel.' };
    fuse('fuse1', 1, 1); fuse('fuse2', 13, 1); fuse('fuse3', 2, 10);
    const n = FF.save.difficulty === 'hard' ? 6 : 4;
    L.item('breaker', Object.assign({ model: 'panel', label: 'Breaker panel', verb: 'Operate', stays: true, when: 'power', puzzle: { type: 'switches', title: 'Breaker panel', n, start: n === 6 ? [1, 0, 0, 1, 0, 1] : [0, 1, 0, 0], clue: 'All breakers must read ON. Each switch also flips its neighbours.' }, action: s => { w.power = true; L.take('fuse'); L.sfx('powerup'); } }, { x: at(7, 1)[0], z: at(7, 1)[1] - 1.4 }));

    const lab = w.door(at(8, 6)[0], at(8, 6)[1], true, { w: 4, h: 3.6, y: 0, mat: M().metal() });
    g.keyItems.cardA = { name: 'Blue access card', icon: '▭', desc: 'Laboratory clearance, half of two.' }; g.keyItems.cardB = { name: 'Amber access card', icon: '▭', desc: 'Laboratory clearance, half of two.' };
    const card = (id, c, r, col) => L.item(id, Object.assign({ model: 'card', arg: col, label: g.keyItems[id].name, verb: 'Take', when: 'cards', action: s => { if (!s) { g.inv[id] = 1; FF.audio.sfx('pickup'); } } }, P(c, r)));
    card('cardA', 2, 7, 0x2090ff); card('cardB', 13, 10, 0xffa020);
    L.item('labdoor', { x: at(8, 6)[0], z: at(8, 6)[1] - 2.2, invisible: true, range: 3, label: 'Laboratory door', verb: 'Unlock', locked: () => !(g.inv.cardA && g.inv.cardB), lockedText: 'The reader wants two access cards.', when: 'labopen', action: s => { lab.open(s); L.sfx('door'); } });

    const rao = L.npc('rao', 'rao', at(9, 8)[0], at(9, 8)[1], { yaw: PI });
    w.add(FF.models.table(), at(9, 7)[0], at(9, 7)[1] - 0.4, 0); w.boxCol(at(9, 7)[0], at(9, 7)[1] - 0.4, 1.5, 0.85, -1, 0.85);
    for (let i = 0; i < 4; i++) w.add(FF.geo.cyl(0.07, 0.09, 0.3, M().glow([0x30d0ff, 0xff5040, 0x60ff70, 0xd070ff][i])), at(9, 7)[0] - 0.5 + i * 0.33, at(9, 7)[1] - 0.4, 1.02);
    L.note('labnote', { x: at(7, 8)[0], z: at(7, 8)[1], title: 'Whiteboard notes', text: 'SEQUENCE TO UNSEAL THE ARCHIVE:\nBuffer goes in first. The Sample goes in last, always.\nCoolant before Catalyst, or you lose your eyebrows.' });
    const hidden = w.door(at(7, 9)[0], at(7, 9)[1], true, { w: 4, h: 3.6, y: 0, mat: M().concrete() });
    L.item('mixer', { x: at(9, 7)[0] - 0.2, z: at(9, 7)[1] + 0.7, model: 'terminal', stays: true, label: 'Reagent station', verb: 'Use', when: 'lab', puzzle: { type: 'order', title: 'Reagent station', clue: 'Buffer first. Sample last. Coolant goes in before Catalyst.', hardClue: 'The whiteboard knows the order.', options: [{ label: 'Catalyst', color: '#60ff70' }, { label: 'Sample', color: '#d070ff' }, { label: 'Buffer', color: '#30d0ff' }, { label: 'Coolant', color: '#ff5040' }], answer: [2, 3, 0, 1] }, action: s => { hidden.open(s); L.sfx('door'); L.notify('A hidden room grinds open.'); } });

    L.note('docs', { x: at(8, 10)[0], z: at(8, 10)[1], model: 'book', title: 'Secret research documents', text: 'PROJECT CANOPY. Director: E. Voss.\n\nThe mycelial network beneath the forest stores whatever walks across it: voice, gait, memory. Under stimulus it plays them back.\n\nObjective: a person who can be restored from the Root after death.\n\nSubject: {name}. Trials completed: 9. The subject must believe each visit is the first, or the recording degrades.\n\nThe forest is not the site of the experiment. The forest is the apparatus.' });

    L.tape(at(13, 8)[0], at(13, 8)[1], 'Dr. Rao erased me because I asked her to. Knowing made it unbearable.');
    L.supply('battery', ...at(1, 5), 0); L.supply('medkit', ...at(5, 1), 1); L.supply('bar', ...at(11, 7), 1); L.supply('battery', ...at(1, 12), 1); L.supply('medkit', ...at(7, 10), 0); L.supply('stone', ...at(9, 12), 0);

    return {
      spawn: [at(7, 12)[0], at(7, 12)[1], PI],
      intro: [['think', 'The ladder under the chapel goes down much further than a cellar should.'], ['think', 'No power. Red emergency lamps. Three fuse sockets are empty on the board upstairs.']],
      events: [{ step: 'cards', after: 18, run: () => g.runEvent('power') }],
      steps: [
        { id: 'fuses', text: 'Find three fuses in the dark tunnels', need: ['fuse1', 'fuse2', 'fuse3'], enter: s => { if (!s) L.notify(FF.isTouch ? 'Tap Light to see.' : 'Press F for your flashlight.'); } },
        { id: 'power', text: 'Restore electrical power at the breaker panel', need: ['breaker'], done: s => { w.power = true; L.enemy('hollow', ...at(1, 5), { route: [at(1, 5), at(13, 5), at(13, 3), at(3, 3)] }); if (FF.save.difficulty !== 'easy') L.enemy('hollow', ...at(13, 12), { route: [at(13, 12), at(1, 12), at(1, 10), at(3, 8)] }); if (!s) { g.enemies.forEach(e => e.cool = 6); L.say([['rao', 'Hello? Who turned the lights on? Oh. Oh no. It is you.'], ['rao', 'I am locked in the laboratory. Bring both access cards. And keep your light on those things.']]); } } },
        { id: 'cards', text: 'Find the two access cards', need: ['cardA', 'cardB'] },
        { id: 'labopen', text: 'Open the laboratory', need: ['labdoor'], done: s => { if (!s) L.say([['rao', 'Ten times. I have watched you open that door ten times.'], ['rao', 'The reagent station unseals the archive. Do it, then read for yourself. You will not believe it from me.']]); } },
        { id: 'lab', text: 'Solve the laboratory puzzle', need: ['mixer'] },
        { id: 'docs', text: 'Discover the secret research documents', need: ['docs'], done: s => { L.twist('The forest is an experiment'); L.say([['rao', 'Sam, on your radio... how long has he been talking to you?'], ['sam', 'She is confused. Come back up. I will meet you by the river.']]); } }
      ]
    };
  }
});
})();
