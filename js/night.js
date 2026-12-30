/* night.js: mid-level nightfall with wild animals, moon, fireflies and deeper lighting */
'use strict';
(() => {
const T = THREE, G = FF.game;
const NIGHTS = {
  2: { text: 'The whispers have teeth.', pack: ['wolf', 'wolf'] },
  4: { text: 'You are not the only thing being hunted.', pack: ['wolf', 'wolf'] },
  7: { text: 'The nightmare is breathing behind you.', pack: ['bear', 'wolf'] },
  10: { text: 'Every animal in the forest is awake.', pack: ['bear', 'bear', 'wolf', 'wolf'] },
  1: { text: 'The sun drops too fast. Something is howling.', pack: ['wolf', 'wolf'] },
  3: { text: 'Night swallows the village. The pack has found you.', pack: ['wolf', 'wolf', 'wolf'] },
  6: { text: 'Darkness falls over the water. A bear is awake.', pack: ['bear', 'wolf'] },
  8: { text: 'The sky turns black. You were led into their hunting ground.', pack: ['bear', 'wolf', 'wolf'] }
};
const apply = FF.World.prototype.applyTime;
FF.World.prototype.applyTime = function () {
  apply.call(this);
  if (this.theme.indoor) return;
  this.sun.intensity *= 1 + 0.35 + this.night * 0.5;   /* stronger key light, softer fill: shapes look rounder */
  this.hemi.intensity *= 0.8;
};
const SEASON = { 1: 'grass', 2: 'grass', 3: 'autumn', 4: 'snow', 6: 'swamp', 7: 'ash', 8: 'autumn', 10: 'snow' };
addEventListener('load', () => FF.levels.forEach((l, i) => { if (SEASON[i + 1]) l.theme.ground = SEASON[i + 1]; }));
const RAINY = [2, 6, 8];
/* falling things: colour, size, fall speed (negative rises) */
const AIR = { 3: [0xd9772b, 0.14, 1.1], 7: [0xff5a1e, 0.07, -0.9], 4: [0xffffff, 0.08, 2], 10: [0xffffff, 0.08, 2] };
let snow, gustT = 2, dripT = 0;
function weather(dt, w, c) {
  if (!snow) { const p = []; for (let i = 0; i < (FF.isTouch ? 600 : 1500); i++) p.push((Math.random() - 0.5) * 30, Math.random() * 12, (Math.random() - 0.5) * 30);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    snow = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.85, depthWrite: false })); snow.frustumCulled = false; G.scene.add(snow); }
  const air = AIR[G.levelNo]; FF.snowing = !RAINY.includes(G.levelNo);
  snow.visible = !!air && !w.theme.indoor;
  if (snow.visible) { snow.material.color.set(air[0]); snow.material.size = air[1]; const a = snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let x = a.getX(i) + dt * 2.5, y = a.getY(i) - dt * air[2]; if (x > 15) x -= 30; if (y < 0) y += 12; if (y > 12) y -= 12; a.setX(i, x); a.setY(i, y); } a.needsUpdate = true; snow.position.set(c.x, c.y - 5, c.z); }
  if (G.mode !== 'play' || w.theme.indoor) return;
  w.wind = G.levelNo === 3 ? 0.3 : 1.8;
  if (G.levelNo === 3) w.fogDensity = 0.05;          /* thick mist over the village */
  if (G.levelNo === 7) w.theme.tint = 0x4a0c0c;      /* red ash sky */
  if ((gustT -= dt) <= 0) { gustT = 6 + Math.random() * 6; FF.audio.sfx('gust'); }
}
let moon, flies, clock = 0, beat = 0, growl = 0, near = false;
function fear(dt) {
  let d = 99, e = null;
  if (G.playing()) for (const x of G.enemies) { const r = FF.dist(x.x, x.z, G.player.x, G.player.z); if (r < d) { d = r; e = x; } }
  if (!e || d > 24) { near = false; return; }
  if ((beat -= dt) <= 0) { beat = 0.35 + d / 24; FF.audio.sfx('heartbeat'); }
  if ((growl -= dt) <= 0) { growl = 1.5 + d / 10; FF.audio.sfx(e.K.voice, { x: e.x, y: 2, z: e.z }); }
  if (d < 11 && !near) { near = true; FF.audio.sfx('sting'); G.player.shake = 0.35; FF.ui.toast('IT IS CLOSE!', 'danger'); }
  else if (d > 17) near = false;
}
function scenery() {
  moon = new T.Mesh(new T.SphereGeometry(11, 24, 16), new T.MeshBasicMaterial({ color: 0xe8efff, fog: false }));
  const p = []; for (let i = 0; i < 90; i++) p.push((Math.random() - 0.5) * 30, 0.3 + Math.random() * 3, (Math.random() - 0.5) * 30);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  flies = new T.Points(g, new T.PointsMaterial({ color: 0xd8ff6a, size: 0.07, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  flies.frustumCulled = false; G.scene.add(moon, flies);
}
const update = G.update;
G.update = function (dt) {
  update.call(this, dt);
  const w = this.world; if (!w) return;
  if (!moon) scenery();
  clock += dt;
  if (this.mode === 'play' && !w.theme.indoor) {
    w.rain = RAINY.includes(this.levelNo) ? 0.8 : 0; this.weatherTo = undefined;
    if (w.nightTo === undefined && w.time > 5 && w.time < 19) { w.time = 19; w.theme.timeSpeed = 0; }
  }
  fear(dt); weather(dt, w, this.camera.position);
  if (this.mode === 'play' && !w.theme.indoor && !w.roam && this.stepIndex >= (this.levelNo === 1 ? 3 : 0)) {
    w.roam = true; const R = this.player;
    const kinds = ['tiger', 'bear', 'wolf', 'wolf'].slice(0, FF.save.difficulty === 'easy' ? 2 : 4);
    const open = () => { for (let i = 0; i < 80; i++) { const a = Math.random() * 6.28, d = 30 + Math.random() * 20, x = R.x + Math.sin(a) * d, z = R.z + Math.cos(a) * d; if (w.walkable(x, z, 1)) return [x, z]; } };
    for (const kind of kinds) {
      const s = open(); if (!s) continue;
      const e = new FF.Enemy(w, kind, s[0], s[1], { route: [s, open() || s] }); this.enemies.push(e);
    }
  }
  const out = !w.theme.indoor, P = this.player, c = this.camera.position;
  moon.visible = out && w.night > 0.7; moon.position.set(c.x - 130, c.y + 120, c.z - 210);
  flies.visible = out && w.night > 0.3;
  flies.position.set(P.x + Math.sin(clock * 0.3), w.heightAt(P.x, P.z) + Math.sin(clock * 0.8) * 0.25, P.z + Math.cos(clock * 0.23));
  flies.material.opacity = 0.6 + 0.4 * Math.sin(clock * 3);
  const n = NIGHTS[this.levelNo];
  if (!n || !this.playing() || !this.steps || this.stepIndex < Math.floor(this.steps.length / 2)) return;
  if (w.nightTo === undefined) {
    w.nightTo = 24; if (w.time < 5) w.time += 24; w.theme.timeSpeed = 0; w.nightRate = Math.max(0, 24 - w.time) / 6; w.wait = 4;
    this.inv.flashlight = this.inv.flashlight || 1;
    FF.ui.toast(n.text + ' Shine your light on the animals!', 'twist'); FF.audio.sfx('howl'); P.shake = 0.2;
  }
  w.time = Math.min(w.nightTo, w.time + w.nightRate * dt);
  if (w.wait > 0 && (w.wait -= dt) <= 0) {
    const list = FF.save.difficulty === 'easy' ? n.pack.slice(0, -1) : n.pack;
    for (const kind of list) {
      const s = this.spotNear(17, 26) || this.spotNear(9, 17) || this.spotNear(5, 34); if (!s) continue;
      const e = new FF.Enemy(w, kind, s[0], s[1]); e.cool = 0; e.state = 'investigate'; e.goal = [P.x, P.z]; e.timer = 14; this.enemies.push(e);
    }
    FF.audio.sfx('howl');
  }
};
})();
