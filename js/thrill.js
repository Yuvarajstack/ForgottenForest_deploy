/* thrill.js: blood crystals, score, jump scares and timed Blood Hunt survival events */
'use strict';
(() => {
const T = THREE, G = FF.game, hud = document.createElement('div');
hud.style.cssText = 'position:fixed;top:92px;right:14px;z-index:5;color:#ffd9d9;font:700 15px system-ui,sans-serif;text-align:right;white-space:pre-line;text-shadow:0 0 8px #000;pointer-events:none;display:none';
document.body.appendChild(hud);
let world, gems, score, got, scare, hunt, huntAt, extra, ghost, ghostT, best = 0;
try { best = +localStorage.getItem('ff-best') || 0; } catch (e) {}
const toast = (t, k = 'twist') => FF.ui.toast(t, k);
function add(n) { score += n; if (score > best) { best = score; try { localStorage.setItem('ff-best', best); } catch (e) {} } }
function gem() {
  const s = G.spotNear(10, 30); if (!s) return;
  const m = new T.Group(), mat = new T.MeshBasicMaterial({ color: 0xff2a3c, fog: false });
  const core = new T.Mesh(new T.OctahedronGeometry(0.28), mat);
  const beam = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 9, 6), new T.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0.35, depthWrite: false }));
  core.position.y = 1; beam.position.y = 5; m.add(core, beam);
  m.position.set(s[0], G.world.heightAt(s[0], s[1]), s[1]); G.world.root.add(m); gems.push({ m, core });
}
const update = G.update;
G.update = function (dt) {
  update.call(this, dt);
  const w = this.world, on = w && !w.theme.indoor && this.playing();
  hud.style.display = on ? 'block' : 'none';
  if (!on) return;
  const P = this.player;
  if (w !== world) { world = w; gems = []; score = 0; got = 0; scare = 25; huntAt = 60; hunt = 0; extra = []; ghost = null; for (let i = 0; i < 6; i++) gem(); }
  for (const g of gems.slice()) {
    g.core.rotation.y += dt * 3;
    if (FF.dist(P.x, P.z, g.m.position.x, g.m.position.z) > 1.5) continue;
    w.root.remove(g.m); gems.splice(gems.indexOf(g), 1); got++; add(100); FF.audio.sfx('pickup');
    if (got % 3 === 0) { P.health = Math.min(100, P.health + 30); P.battery = 100; P.stones += 2; toast('Power surge: health, battery and stones!'); }
    gem();
  }
  /* jump scare: a tiger leaps up right in front of you */
  if ((scare -= dt) <= 0) {
    scare = 40 + Math.random() * 35;
    const x = P.x + Math.sin(P.camYaw) * 4, z = P.z + Math.cos(P.camYaw) * 4;
    ghost = FF.creature.beast(0xc2661a, 1.6).root; ghost.position.set(x, w.heightAt(x, z), z); ghost.rotation.y = P.camYaw + Math.PI;
    w.root.add(ghost); ghostT = 0.6; w.flash = 1; P.shake = 0.3; FF.audio.sfx('sting');
  }
  if (ghost && (ghostT -= dt) <= 0) { w.root.remove(ghost); ghost = null; }
  /* Blood Hunt: stay alive while extra wolves attack */
  if (!hunt && w.night > 0.7 && (huntAt -= dt) <= 0) {
    hunt = 30; FF.audio.sfx('howl'); FF.audio.sfx('sting'); toast('BLOOD HUNT! Survive 30 seconds!', 'danger');
    for (let i = 0; i < (FF.save.difficulty === 'easy' ? 1 : 2); i++) {
      const s = this.spotNear(16, 26); if (!s) continue;
      const e = new FF.Enemy(w, 'wolf', s[0], s[1], { aggressive: true }); this.enemies.push(e); extra.push(e);
    }
  } else if (hunt && (hunt -= dt) <= 0) {
    hunt = 0; huntAt = 90; add(500); toast('You survived the hunt! +500');
    extra.forEach(e => { e.destroy(); const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1); }); extra = [];
  }
  hud.textContent = `SCORE ${score}\nBEST ${best}\n◆ ${got} crystals` + (hunt ? `\n☠ SURVIVE ${Math.ceil(hunt)}s` : '');
};
})();
