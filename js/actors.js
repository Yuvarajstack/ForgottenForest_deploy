/* actors.js: jointed characters, their animation, enemy AI and companions */
'use strict';
(() => {
const T = THREE, { mesh, box, cyl, group } = FF.geo;
const stdCache = {};
const std = (c, e) => stdCache[c + '|' + (e || 0)] || (stdCache[c + '|' + (e || 0)] = new T.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: e || 0 }));

FF.LOOKS = {
  you:    { skin: 0xc48a66, shirt: 0x3f5a46, pants: 0x2f3440, hair: 0x241a12, boots: 0x2b1f16, pack: 0x7a4a2a, stubble: true },
  maya:   { skin: 0xb9805c, shirt: 0x9a3f34, pants: 0x34423a, hair: 0x140d0a, boots: 0x3a2a1c, ponytail: true, scale: 0.95, pack: 0x394a55 },
  rao:    { skin: 0xa8704e, shirt: 0xb9c2bf, pants: 0x2b2f36, hair: 0x6a6a6a, boots: 0x222222, coat: 0xd5dbd6, glasses: true, bun: true, scale: 0.96 },
  tomas:  { skin: 0xb98a70, shirt: 0x5a4a36, pants: 0x3a332a, hair: 0xb8b4aa, boots: 0x2a2018, beard: 0xb8b4aa, hat: 0x3f3426, coat: 0x4c3f2e, stoop: 0.28 },
  hunter: { skin: 0x8a6650, shirt: 0x1c201a, pants: 0x171a16, hair: 0x0c0a08, boots: 0x0e0c0a, coat: 0x222a1e, hood: 0x1a2016, mask: 0x0c0c0c, scale: 1.1, eyes: 0xc02a18 },
  sam:    { skin: 0xd09a78, shirt: 0x2f5578, pants: 0x4a4438, hair: 0x5a3a1c, boots: 0x3a2616, hat: 0x6a5430, pack: 0x4a5a32 },
  voss:   { skin: 0xd09a78, shirt: 0xe4e0d4, pants: 0x14161a, hair: 0x5a3a1c, boots: 0x08080a, coat: 0x14161c, glasses: true }
};

function humanoid(look) {
  const L = typeof look === 'string' ? FF.LOOKS[look] : look, root = new T.Group(), rig = {};
  const limb = (r1, r2, len, material) => { const g = new T.Group(); g.add(cyl(r1, r2, len, material, 0, -len / 2, 0, 9)); g.add(mesh(new T.SphereGeometry(r1, 8, 6), material, 0, 0, 0)); return g; };
  const hips = rig.hips = new T.Group(); hips.position.y = 0.95; root.add(hips);
  hips.add(cyl(0.2, 0.18, 0.18, std(L.pants), 0, 0.02, 0));
  const torso = rig.torso = new T.Group(); hips.add(torso);
  torso.add(cyl(0.26, 0.2, 0.55, std(L.shirt), 0, 0.37, 0, 12));
  torso.add(mesh(new T.SphereGeometry(0.26, 12, 8, 0, 6.3, 0, 1.57), std(L.shirt), 0, 0.645, 0));
  torso.add(cyl(0.21, 0.21, 0.07, std(0x171310), 0, 0.12, 0));
  if (L.coat) { const c = mesh(new T.CylinderGeometry(0.285, 0.37, 0.98, 12, 1, true), new T.MeshStandardMaterial({ color: L.coat, side: T.DoubleSide, roughness: 0.9 }), 0, 0.18, 0); torso.add(c); rig.coat = c; }
  if (L.pack) { torso.add(box(0.36, 0.44, 0.2, std(L.pack), 0, 0.4, -0.31)); torso.add(cyl(0.09, 0.09, 0.4, std(0x4a5438), 0, 0.67, -0.3)); torso.children[torso.children.length - 1].rotation.z = 1.57; }
  const head = rig.head = new T.Group(); head.position.y = 0.82; torso.add(head);
  head.add(cyl(0.07, 0.08, 0.1, std(L.skin), 0, -0.05, 0));
  const skull = mesh(new T.SphereGeometry(0.16, 16, 12), std(L.skin), 0, 0.12, 0); skull.scale.set(0.92, 1.08, 0.96); head.add(skull);
  head.add(box(0.035, 0.06, 0.05, std(L.skin), 0, 0.09, 0.158));
  for (const sx of [-0.058, 0.058]) { head.add(mesh(new T.SphereGeometry(0.021, 8, 6), std(L.eyes || 0x1a120c, L.eyes), sx, 0.14, 0.144, false)); head.add(box(0.07, 0.018, 0.02, std(L.hair), sx, 0.18, 0.15)); head.add(box(0.03, 0.07, 0.05, std(L.skin), sx * 2.6, 0.11, 0)); }
  head.add(box(0.07, 0.014, 0.01, std(0x6a3a30), 0, 0.035, 0.152));
  const hair = mesh(new T.SphereGeometry(0.172, 16, 10, 0, 6.3, 0, 1.75), std(L.hair), 0, 0.135, -0.012); hair.rotation.x = -0.38; head.add(hair);
  if (L.ponytail) head.add(cyl(0.06, 0.02, 0.36, std(L.hair), 0, 0, -0.19));
  if (L.bun) head.add(mesh(new T.SphereGeometry(0.075, 10, 8), std(L.hair), 0, 0.2, -0.17));
  if (L.stubble) head.add(box(0.12, 0.05, 0.02, std(0x6a4634), 0, -0.01, 0.125));
  if (L.beard) { const b = mesh(new T.ConeGeometry(0.11, 0.26, 10), std(L.beard), 0, -0.06, 0.1); b.rotation.x = Math.PI + 0.25; head.add(b); }
  if (L.glasses) for (const sx of [-0.058, 0.058]) head.add(mesh(new T.TorusGeometry(0.038, 0.007, 6, 16), std(0x101010), sx, 0.14, 0.166, false));
  if (L.hat) { head.add(cyl(0.25, 0.25, 0.02, std(L.hat), 0, 0.25, 0, 18)); head.add(cyl(0.13, 0.17, 0.13, std(L.hat), 0, 0.31, 0, 14)); }
  if (L.hood) head.add(mesh(new T.SphereGeometry(0.215, 16, 10, 2.2, 5.0, 0, 2.2), new T.MeshStandardMaterial({ color: L.hood, side: T.DoubleSide }), 0, 0.13, 0));
  if (L.mask) head.add(box(0.2, 0.1, 0.06, std(L.mask), 0, 0.06, 0.135));
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const sh = rig['arm' + n] = limb(0.075, 0.062, 0.33, std(L.coat || L.shirt)); sh.position.set(s * 0.31, 0.6, 0); torso.add(sh);
    const fore = rig['fore' + n] = limb(0.06, 0.048, 0.3, std(L.coat || L.shirt)); fore.position.y = -0.33; sh.add(fore);
    fore.add(mesh(new T.SphereGeometry(0.055, 8, 8), std(L.skin), 0, -0.34, 0));
    const th = rig['leg' + n] = limb(0.11, 0.085, 0.45, std(L.pants)); th.position.set(s * 0.12, 0, 0); hips.add(th);
    const sn = rig['shin' + n] = limb(0.082, 0.065, 0.43, std(L.pants)); sn.position.y = -0.45; th.add(sn);
    sn.add(box(0.14, 0.11, 0.27, std(L.boots), 0, -0.45, 0.055));
    sn.add(cyl(0.085, 0.08, 0.16, std(L.boots), 0, -0.38, 0));
  }
  root.scale.setScalar(L.scale || 1);
  const actor = { root, rig, phase: 0, blend: {}, stoop: L.stoop || 0 };
  actor.anim = (dt, st) => animate(actor, dt, st);
  return actor;
}

/* procedural animation: idle, walk, run, jump, crouch, climb, swim, aim */
function animate(a, dt, st) {
  const r = a.rig, speed = st.speed || 0, moving = speed > 0.15, run = speed > 4.2;
  a.phase += dt * (st.climb ? (moving ? 7 : 0) : st.swim ? 4 + speed : moving ? 3.2 + speed * 1.55 : 1.6);
  const p = a.phase, s = Math.sin(p), c = Math.cos(p);
  const P = { hipY: 0.95, lean: a.stoop + 0.02, twist: 0, head: 0, aLx: 0, aRx: 0, aLz: -0.09, aRz: 0.09, fL: -0.12, fR: -0.12, lL: 0, lR: 0, sL: 0.03, sR: 0.03 };
  if (st.swim) { P.lean = moving ? 1.2 : 0.35; P.hipY = 0.9; P.head = -P.lean * 0.8; P.aLx = -2.2 + s * 1.3; P.aRx = -2.2 - s * 1.3; P.fL = P.fR = -0.5; P.lL = s * 0.45; P.lR = -s * 0.45; P.sL = P.sR = 0.35; }
  else if (st.climb) { P.hipY = 0.95; P.aLx = -2.6 + s * 0.5; P.aRx = -2.6 - s * 0.5; P.fL = P.fR = -0.6; P.lL = -0.7 + s * 0.6; P.lR = -0.7 - s * 0.6; P.sL = 1.1 - s * 0.5; P.sR = 1.1 + s * 0.5; }
  else if (st.air) { P.aLx = -1.1; P.aRx = -0.7; P.aLz = -0.4; P.aRz = 0.4; P.lL = -0.8; P.lR = -0.25; P.sL = 1.2; P.sR = 0.7; P.lean = 0.15; }
  else if (moving) {
    const amp = run ? 0.95 : 0.55;
    P.lL = s * amp; P.lR = -s * amp; P.sL = Math.max(0, -c) * amp * 1.5 + 0.05; P.sR = Math.max(0, c) * amp * 1.5 + 0.05;
    P.aLx = -s * amp * 0.85; P.aRx = s * amp * 0.85; P.fL = P.fR = run ? -1.35 : -0.3; P.hipY = 0.93 + Math.abs(c) * (run ? 0.075 : 0.035); P.lean += run ? 0.24 : 0.06; P.twist = s * 0.09;
  } else { P.hipY = 0.95 + Math.sin(p) * 0.006; P.aLx = Math.sin(p) * 0.03; P.aRx = -P.aLx; P.head = Math.sin(p * 0.37) * 0.04; }
  if (st.crouch && !st.swim) { P.hipY = 0.62; P.lean += 0.42; P.lL = P.lL * 0.6 - 1.05; P.lR = P.lR * 0.6 - 1.05; P.sL += 1.7; P.sR += 1.7; P.head -= 0.35; }
  if (st.aim) { P.aRx = -1.35; P.fR = -0.18; }
  if (st.attack) { P.aRx = -2.4 + Math.sin(st.attack * 9) * 1.2; P.aLx = -1.4; }
  const k = 1 - Math.exp(-14 * dt), B = a.blend;
  for (const key in P) B[key] = B[key] === undefined ? P[key] : B[key] + (P[key] - B[key]) * k;
  r.hips.position.y = B.hipY; r.torso.rotation.set(B.lean, B.twist, 0); r.head.rotation.x = B.head;
  r.armL.rotation.set(B.aLx, 0, B.aLz); r.armR.rotation.set(B.aRx, 0, B.aRz); r.foreL.rotation.x = B.fL; r.foreR.rotation.x = B.fR;
  r.legL.rotation.x = B.lL; r.legR.rotation.x = B.lR; r.shinL.rotation.x = B.sL; r.shinR.rotation.x = B.sR;
}

/* the Hollowed: thin shadow-bodies with pale eyes */
function hollow() {
  const a = humanoid({ skin: 0x07090a, shirt: 0x090b0c, pants: 0x07090a, hair: 0x050606, boots: 0x050606, eyes: 0xd8fff0 });
  const r = a.rig; r.armL.scale.set(0.7, 1.55, 0.7); r.armR.scale.set(0.7, 1.55, 0.7); r.torso.scale.set(0.7, 1.05, 0.65); r.head.scale.set(1.1, 1.25, 1); a.stoop = 0.35;
  for (let i = 0; i < 5; i++) { const t = mesh(new T.ConeGeometry(0.03, 0.5, 4), std(0x07090a), (i - 2) * 0.07, 0.6, -0.16); t.rotation.x = -0.9; t.rotation.z = (i - 2) * -0.3; r.torso.add(t); }
  return a;
}
/* the Warden: a towering figure of roots and antlers */
function warden() {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const bark = FF.mats.bark(), glow = FF.mats.glow(0x49ffb0);
  const branch = (x, y, z, rx, rz, len, r) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, 0, rz); g.add(cyl(r * 0.45, r, len, bark, 0, len / 2, 0, 6)); body.add(g); return g; };
  const legs = [branch(-0.6, 2.2, 0, Math.PI, -0.18, 2.3, 0.38), branch(0.6, 2.2, 0, Math.PI, 0.18, 2.3, 0.38)];
  body.add(cyl(0.95, 0.45, 2.2, bark, 0, 3.2, 0, 9));
  for (let i = 0; i < 9; i++) branch(Math.sin(i * 2.1) * 0.6, 2.4 + i * 0.22, Math.cos(i * 2.1) * 0.5, Math.cos(i) * 0.8, Math.sin(i * 2.1) * -1, 0.9, 0.14);
  const arms = [branch(-0.85, 4, 0, -0.2, 2.6, 2.9, 0.28), branch(0.85, 4, 0, -0.2, -2.6, 2.9, 0.28)];
  body.add(mesh(new T.DodecahedronGeometry(0.55, 0), bark, 0, 4.75, 0.1));
  for (const s of [-1, 1]) { body.add(mesh(new T.SphereGeometry(0.09, 8, 6), glow, s * 0.2, 4.8, 0.6, false)); const h = branch(s * 0.3, 5.1, 0, -0.1, s * -0.6, 1.7, 0.13); for (let i = 1; i < 4; i++) { const t = cyl(0.02, 0.07, 0.8, bark, s * 0.2, i * 0.42, 0, 5); t.rotation.z = s * -0.9; h.add(t); } }
  body.add(mesh(new T.IcosahedronGeometry(0.34, 0), glow, 0, 3.4, 0.72, false));
  let p = 0;
  return { root, anim: (dt, st) => { p += dt * (st.speed > 0.2 ? 3.4 : 1.2); const s = Math.sin(p), m = st.speed > 0.2 ? 1 : 0.15; legs[0].rotation.x = Math.PI + s * 0.45 * m; legs[1].rotation.x = Math.PI - s * 0.45 * m; arms[0].rotation.x = -0.2 + s * 0.3 - (st.attack ? 1.4 : 0); arms[1].rotation.x = -0.2 - s * 0.3 - (st.attack ? 1.4 : 0); body.position.y = Math.abs(Math.cos(p)) * 0.1 * m; body.rotation.z = st.stunned ? Math.sin(p * 9) * 0.06 : 0; } };
}

let halo;
function beast(fur, s) {
  if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, '#fff3b0'); r.addColorStop(0.25, '#ff8a10'); r.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, blending: THREE.AdditiveBlending }); }
  const root = new T.Group(), body = new T.Group(), legs = []; root.add(body); body.scale.setScalar(s);
  const m = new T.MeshStandardMaterial({ color: fur, roughness: 1, flatShading: true }), eye = new T.MeshBasicMaterial({ color: 0xffc020, fog: false });
  const part = (g, mt, x, y, z, p = body) => { const o = new T.Mesh(g, mt); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const ball = (r, x, y, z, sx, sy, sz) => part(new T.IcosahedronGeometry(r, 1), m, x, y, z).scale.set(sx, sy, sz);
  ball(0.45, 0, 0.85, 0.3, 0.9, 1, 1.15); ball(0.4, 0, 0.82, -0.35, 0.85, 0.9, 1.2); ball(0.27, 0, 1.15, 0.9, 1, 1, 1.05);
  part(new T.BoxGeometry(0.2, 0.17, 0.36), m, 0, 1.08, 1.22);
  for (const k of [-1, 1]) { part(new T.ConeGeometry(0.09, 0.24, 4), m, k * 0.15, 1.45, 0.86); part(new T.SphereGeometry(0.04, 8, 6), eye, k * 0.11, 1.21, 1.14); const h = new T.Sprite(halo); h.position.set(k * 0.11, 1.21, 1.2); h.scale.setScalar(0.55); body.add(h);
    for (const z of [0.5, -0.6]) { const hip = new T.Group(); hip.position.set(k * 0.25, 0.75, z); body.add(hip); part(new T.CylinderGeometry(0.11, 0.07, 0.75, 6), m, 0, -0.37, 0, hip); legs.push(hip); } }
  part(new T.ConeGeometry(0.13, 0.75, 6), m, 0, 0.95, -1.05).rotation.x = -2;
  let p = 0;
  return { root, anim: (dt, st) => { p += dt * st.speed * 3; const a = st.speed > 0.2 ? 0.7 : 0; legs.forEach((l, i) => l.rotation.x = Math.sin(p + (i === 1 || i === 2 ? Math.PI : 0)) * a); body.position.z = st.attack > 0 ? 0.45 : 0; } };
}

const KINDS = {
  tiger: { make: () => { const b = beast(0xc2661a, 1.5), dark = new T.MeshStandardMaterial({ color: 0x150c06 }); for (let i = 0; i < 6; i++) { const t = new T.Mesh(new T.TorusGeometry(0.4 - Math.abs(i - 3) * 0.015, 0.035, 5, 16), dark); t.position.set(0, 0.85, -0.65 + i * 0.22); b.root.children[0].add(t); } return b; }, walk: 1.8, run: 4.6, sight: 17, hear: 1.4, damage: 30, label: 'A tiger', voice: 'roar', lightFear: true },
  wolf: { make: () => beast(0x565b63, 1), walk: 2, run: 4.4, sight: 15, hear: 1.6, damage: 14, label: 'A wolf', voice: 'growl', lightFear: true },
  bear: { make: () => beast(0x3a2618, 1.7), walk: 1.3, run: 3.7, sight: 12, hear: 1.1, damage: 28, label: 'A bear', voice: 'roar', lightFear: true },
  hunter: { make: () => humanoid('hunter'), walk: 1.7, run: 4.7, sight: 16, hear: 1.2, damage: 28, label: 'The Hunter', voice: 'growl' },
  hollow: { make: () => beast(0x20222a, 1.15), walk: 1.5, run: 4.3, sight: 13, hear: 1, damage: 20, label: 'A black panther', voice: 'screech', lightFear: true },
  double: { make: () => beast(0x8a7048, 1.35), walk: 1.6, run: 4.5, sight: 14, hear: 1, damage: 24, label: 'A lion', voice: 'screech', lightFear: true },
  warden: { make: () => beast(0x1c120c, 3), walk: 2.1, run: 3.9, sight: 40, hear: 3, damage: 34, label: 'The giant bear', voice: 'roar', lightFear: true, big: true }
};

class Enemy {
  constructor(world, kind, x, z, o = {}) {
    this.K = KINDS[kind]; this.kind = kind; this.world = world;
    this.actor = this.K.make(); world.root.add(this.actor.root);
    this.x = x; this.z = z; this.yaw = 0; this.home = [x, z];
    this.route = o.route || [[x, z]]; this.ri = 0;
    this.state = 'patrol'; this.aware = 0; this.timer = 0; this.stun = 0; this.beam = 0; this.cool = 0; this.path = null; this.repath = 0; this.speed = 0;
    this.aggressive = !!o.aggressive; this.stuckT = 0; this.voiceT = 3 + Math.random() * 6;
    this.place();
  }
  place() { const y = this.world.heightAt(this.x, this.z); this.y = this.world.groundAt(this.x, this.z, y + 0.5); this.actor.root.position.set(this.x, this.y, this.z); this.actor.root.rotation.y = this.yaw; }
  destroy() { this.world.root.remove(this.actor.root); }
  hear(x, z, radius) {
    if (this.state === 'chase' || this.stun > 0 || this.cool > 0) return;
    if (FF.dist(x, z, this.x, this.z) < radius * this.K.hear * FF.diff().hunt) { this.state = 'investigate'; this.goal = [x, z]; this.timer = 8; this.path = null; this.aware = Math.max(this.aware, 0.3); }
  }
  canSee(P) {
    const D = FF.diff(), d = FF.dist(this.x, this.z, P.x, P.z);
    let range = this.K.sight * D.sight * (P.crouching ? 0.55 : 1) * (P.flashOn ? 1.3 : 1) * (this.world.fogDensity > 0.04 ? 0.7 : 1);
    if (P.crouching && P.inBush) range *= 0.18;
    if (d > range) return false;
    if (d > 2.4 && this.state !== 'chase' && Math.abs(FF.angDiff(this.yaw, Math.atan2(P.x - this.x, P.z - this.z))) > 1.05) return false;
    return !this.world.blocked(this.x, this.y + 1.6, this.z, P.x, P.y + (P.crouching ? 0.9 : 1.5), P.z);
  }
  moveTo(tx, tz, speed, dt) {
    const w = this.world, rad = this.K.big ? 0.8 : 0.42;
    let gx = tx, gz = tz;
    this.repath -= dt;
    if (this.repath <= 0) {
      this.repath = 0.7 + Math.random() * 0.3;
      this.path = w.blocked(this.x, this.y + 0.9, this.z, tx, w.heightAt(tx, tz) + 0.9, tz) ? w.findPath(this.x, this.z, tx, tz, { max: 3500 }) : null;
    }
    if (this.path && this.path.length > 1) {
      while (this.path.length > 1 && FF.dist(this.x, this.z, this.path[0][0], this.path[0][1]) < 0.8) this.path.shift();
      [gx, gz] = this.path[0];
    }
    const d = FF.dist(this.x, this.z, gx, gz);
    if (d < 0.15) return true;
    const want = Math.atan2(gx - this.x, gz - this.z);
    this.yaw += FF.angDiff(this.yaw, want) * Math.min(1, dt * 8);
    const step = Math.min(d, speed * dt), ox = this.x, oz = this.z;
    [this.x, this.z] = w.resolve(this.x + (gx - this.x) / d * step, this.z + (gz - this.z) / d * step, rad, this.y, 1.7);
    const moved = FF.dist(ox, oz, this.x, this.z);
    this.speed = moved / Math.max(dt, 1e-4);
    this.stuckT = moved < step * 0.3 ? this.stuckT + dt : 0;
    if (this.stuckT > 1.5) { this.stuckT = 0; this.repath = 0; this.ri++; if (this.state !== 'patrol') this.state = 'patrol'; }
    return FF.dist(this.x, this.z, tx, tz) < 0.9;
  }
  update(dt, P, game) {
    const K = this.K, D = FF.diff();
    this.speed = 0; this.cool = Math.max(0, this.cool - dt);
    const d = FF.dist(this.x, this.z, P.x, P.z);
    /* light repels the Hollowed and staggers the Warden */
    if (K.lightFear && P.flashOn && this.stun <= 0 && d < (K.big ? 16 : 10) && !this.world.blocked(P.x, P.y + 1.4, P.z, this.x, this.y + 1.4, this.z)) {
      const aim = Math.abs(FF.angDiff(P.lookYaw, Math.atan2(this.x - P.x, this.z - P.z)));
      this.beam = aim < (K.big ? 0.4 : 0.34) ? this.beam + dt : Math.max(0, this.beam - dt);
      if (this.beam > (K.big ? 1.1 : 0.55)) { this.beam = 0; this.stun = K.big ? 4.5 : 3.5; FF.audio.sfx(K.voice, { x: this.x, y: 2, z: this.z }); game.flag('stunned'); }
    }
    let sees = false, attack = 0;
    if (this.stun > 0) { this.stun -= dt; this.aware = 0; if (!K.big && d < 12) { this.moveTo(this.x + (this.x - P.x), this.z + (this.z - P.z), K.walk * 1.4, dt); } if (this.stun <= 0) { this.state = 'patrol'; this.cool = 1.5; } }
    else if (this.cool > 0) { this.moveTo(this.home[0], this.home[1], K.walk, dt); }
    else {
      sees = this.canSee(P);
      if (sees) this.aware = Math.min(1, this.aware + dt * (d < 5 ? 2.6 : d < 9 ? 1.1 : 0.6) * D.hunt);
      else this.aware = Math.max(0, this.aware - dt * 0.25);
      if (this.aggressive) { this.aware = 1; }
      if (this.aware >= 1 && this.state !== 'chase') { this.state = 'chase'; this.repath = 0; FF.audio.sfx(K.voice, { x: this.x, y: 2, z: this.z }); game.alert(this); }
      if (this.state === 'chase') {
        if (sees || this.aggressive) { this.last = [P.x, P.z]; this.timer = 4; } else this.timer -= dt;
        const at = this.moveTo(this.last ? this.last[0] : P.x, this.last ? this.last[1] : P.z, K.run * D.speed, dt);
        if (d < (K.big ? 2.2 : 1.25) && Math.abs(this.y - P.y) < 1.6) {
          attack = 1; game.hurt(K.damage * D.damage, this); this.cool = K.big ? 3.5 : 4.5; this.state = 'patrol'; this.aware = 0;
        } else if (!this.aggressive && (this.timer <= 0 || (at && !sees))) { this.state = 'search'; this.timer = 7; this.goal = this.last; this.aware = 0.4; }
      } else if (this.state === 'investigate' || this.state === 'search') {
        this.timer -= dt;
        if (this.moveTo(this.goal[0], this.goal[1], K.walk * 1.35 * D.speed, dt)) {
          if (this.state === 'search') this.goal = [this.goal[0] + (Math.random() - 0.5) * 8, this.goal[1] + (Math.random() - 0.5) * 8];
          else { this.state = 'search'; }
        }
        if (this.timer <= 0) this.state = 'patrol';
      } else {
        const p = this.route[this.ri % this.route.length];
        if (this.route.length > 1) { if (this.moveTo(p[0], p[1], K.walk * D.speed, dt)) this.ri++; }
        else if (FF.dist(this.x, this.z, p[0], p[1]) > 1.5) this.moveTo(p[0], p[1], K.walk, dt);
        else this.yaw += dt * 0.5;
      }
    }
    if ((this.voiceT -= dt) <= 0) { this.voiceT = 7 + Math.random() * 9; if (d < 28) FF.audio.sfx(K.voice === 'roar' ? 'growl' : K.voice, { x: this.x, y: 2, z: this.z }); }
    if (attack) this.attackT = 0.6;
    this.attackT = Math.max(0, (this.attackT || 0) - dt);
    this.place();
    this.actor.anim(dt, { speed: this.speed, attack: this.attackT, stunned: this.stun > 0, crouch: this.state === 'search' && this.kind === 'hunter' && this.speed < 0.2 });
  }
}

/* a friendly or story character who stands, talks, or follows the player */
class Npc {
  constructor(world, look, x, z, o = {}) {
    this.world = world; this.actor = humanoid(look); world.root.add(this.actor.root);
    this.x = x; this.z = z; this.yaw = o.yaw || 0; this.follow = false; this.goal = null; this.speed = 0; this.repath = 0; this.path = null; this.stuckT = 0; this.visible = true; this.facePlayer = true;
    this.y = world.groundAt(x, z, world.heightAt(x, z) + 0.5); this.update(0, null);
  }
  set(v) { this.visible = v; this.actor.root.visible = v; }
  update(dt, P) {
    const w = this.world; this.speed = 0;
    let tgt = this.goal;
    if (this.follow && P) { const d = FF.dist(this.x, this.z, P.x, P.z); if (d > 3) tgt = [P.x, P.z]; if (d > 30) { this.x = P.x - Math.sin(P.yaw) * 2; this.z = P.z - Math.cos(P.yaw) * 2;[this.x, this.z] = w.resolve(this.x, this.z, 0.4, P.y, 1.7); } }
    if (tgt && dt > 0) {
      let [gx, gz] = tgt; this.repath -= dt;
      if (this.repath <= 0) { this.repath = 0.8; this.path = w.findPath(this.x, this.z, gx, gz, { max: 3000, tol: 1.6, swim: true }); }
      if (this.path && this.path.length > 1) { while (this.path.length > 1 && FF.dist(this.x, this.z, this.path[0][0], this.path[0][1]) < 0.8) this.path.shift(); [gx, gz] = this.path[0]; }
      const d = FF.dist(this.x, this.z, gx, gz);
      if (d > 0.3) {
        const spd = this.follow && d > 8 ? 5.4 : 3.2, step = Math.min(d, spd * dt), ox = this.x, oz = this.z;
        this.yaw = Math.atan2(gx - this.x, gz - this.z);
        [this.x, this.z] = w.resolve(this.x + (gx - this.x) / d * step, this.z + (gz - this.z) / d * step, 0.38, this.y, 1.7);
        this.speed = FF.dist(ox, oz, this.x, this.z) / dt;
      } else if (this.goal && FF.dist(this.x, this.z, this.goal[0], this.goal[1]) < 0.6) this.goal = null;
    } else if (P && this.facePlayer && FF.dist(this.x, this.z, P.x, P.z) < 8) this.yaw += FF.angDiff(this.yaw, Math.atan2(P.x - this.x, P.z - this.z)) * Math.min(1, dt * 4);
    let y = w.groundAt(this.x, this.z, this.y + 0.3); const wl = w.waterAt(this.x, this.z), swim = wl - y > 1.1; if (swim) y = wl - 1.25;
    this.y = y;
    this.actor.root.position.set(this.x, y, this.z); this.actor.root.rotation.y = this.yaw;
    if (dt > 0) this.actor.anim(dt, { speed: this.speed, swim });
  }
}

FF.humanoid = humanoid; FF.Enemy = Enemy; FF.Npc = Npc; FF.creature = { hollow: () => beast(0x20222a, 1.15), warden: () => beast(0x1c120c, 3), beast };
})();
