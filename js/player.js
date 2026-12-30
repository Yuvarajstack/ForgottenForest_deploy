/* player.js: character controller (walk, sprint, crouch, jump, climb, swim), camera, flashlight, throwing */
'use strict';
(() => {
const T = THREE;

class Player {
  constructor(scene, camera) {
    this.camera = camera;
    this.actor = FF.humanoid('you'); this.scene = scene; scene.add(this.actor.root);
    this.lightModel = FF.geo.cyl(0.035, 0.045, 0.2, FF.mats.metal(), 0, -0.36, 0.06); this.lightModel.rotation.x = Math.PI / 2;
    this.actor.rig.foreR.add(this.lightModel);
    this.spot = new T.SpotLight(0xfff0cf, 0, 32, 0.46, 0.45, 1.2); this.fill = new T.PointLight(0xbfd0e8, 0.25, 7, 2);
    scene.add(this.spot, this.spot.target, this.fill);
    this.health = 100; this.stamina = 100; this.battery = 100; this.stones = 4;
    this.throwables = [];
    this.reset(0, 0, 0, null);
  }
  reset(x, z, yaw, world) {
    this.x = x; this.z = z; this.world = world; this.y = world ? world.groundAt(x, z, world.heightAt(x, z) + 0.6) : 0;
    this.vy = 0; this.vx = 0; this.vz = 0; this.yaw = yaw; this.camYaw = yaw; this.camPitch = 0.18; this.lookYaw = yaw;
    this.crouching = this.swimming = this.climbing = false; this.onGround = true; this.stride = 0; this.shake = 0; this.flashOn = false; this.inBush = false; this.invuln = 0; this.camDist = 4; this.exhausted = false; this.speed = 0;
    this.throwables.forEach(t => t.m.parent && t.m.parent.remove(t.m)); this.throwables = [];
  }
  get first() { return FF.save.settings.camera === 'first'; }

  update(dt, game) {
    const w = this.world, I = FF.input, S = FF.save.settings, D = FF.diff();
    /* look */
    const k = 0.0026 * S.sens;
    this.camYaw -= I.lookX * k; this.camPitch = FF.clamp(this.camPitch + I.lookY * k * (S.invertY ? -1 : 1), this.first ? -1.2 : -0.55, this.first ? 1.2 : 1.15);
    I.lookX = I.lookY = 0; this.lookYaw = this.camYaw;
    this.invuln = Math.max(0, this.invuln - dt);

    const ax = I.axis(), fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    let dx = fx * ax.y - fz * ax.x, dz = fz * ax.y + fx * ax.x;
    const mag = Math.min(1, Math.hypot(dx, dz));

    /* stance */
    const water = w.waterAt(this.x, this.z), bed = w.heightAt(this.x, this.z);
    this.swimming = water - this.y > 1.05 && water - bed > 1.15;
    const wading = !this.swimming && water - this.y > 0.25;
    let crouch = I.crouch() && !this.swimming && !this.climbing;
    if (!crouch && this.crouching && !this.headroom()) crouch = true;
    this.crouching = crouch;
    if (this.stamina <= 1) this.exhausted = true; else if (this.stamina > 25) this.exhausted = false;
    const sprint = I.sprint() && mag > 0.3 && !crouch && !this.exhausted;
    let max = this.swimming ? (sprint ? 3.6 : 2.3) : crouch ? 1.8 : sprint ? 6.4 : 3.5;
    if (wading) max *= 0.7;
    if (game.speedBoost) max *= game.speedBoost;

    /* ladders */
    let ladder = null;
    for (const l of w.ladders || []) if (FF.dist(this.x, this.z, l.x, l.z) < 0.9 && this.y > l.y0 - 0.4 && this.y < l.y1 + 0.2) ladder = l;
    this.climbing = !!ladder && ((ax.y > 0.3 && this.y < l1(ladder) - 0.05) || (this.y > ladder.y0 + 0.3 && this.y < ladder.y1 - 0.05));
    function l1(l) { return l.y1; }

    if (this.climbing) {
      this.y = FF.clamp(this.y + ax.y * 2.3 * dt, ladder.y0, ladder.y1); this.vy = 0; this.vx = this.vz = 0; this.speed = Math.abs(ax.y) * 2;
      this.x = FF.damp(this.x, ladder.x, 10, dt); this.z = FF.damp(this.z, ladder.z, 10, dt);
      if (ladder.face !== undefined) this.yaw = ladder.face;
      if (this.y >= ladder.y1 - 0.06 && ladder.top) { this.x = ladder.top[0]; this.z = ladder.top[1]; this.y = ladder.y1; this.climbing = false; }
      if (I.take('jump')) { this.climbing = false; this.y = ladder.y0; this.x -= Math.sin(this.yaw) * 0.8; this.z -= Math.cos(this.yaw) * 0.8; }
    } else {
      /* horizontal motion with acceleration */
      this.vx = FF.damp(this.vx, dx * max, this.onGround || this.swimming ? 11 : 3, dt);
      this.vz = FF.damp(this.vz, dz * max, this.onGround || this.swimming ? 11 : 3, dt);
      const ox = this.x, oz = this.z;
      const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
      [this.x, this.z] = w.resolve(nx, nz, 0.36, this.y, crouch ? 1.1 : 1.8, this.swimming ? 1.6 : 0.5);
      this.speed = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4);
      /* shove physics props */
      for (const d of w.dynamics) {
        const px = d.c.x - this.x, pz = d.c.z - this.z, dist = Math.hypot(px, pz), min = 0.36 + d.c.r;
        if (dist < min + 0.02 && Math.abs(this.y - d.c.y0 - 1) < 1.2) {
          const ux = px / (dist || 1), uz = pz / (dist || 1);
          if (this.speed > 0.2 || mag > 0.2) { d.vx = ux * Math.max(1.4, max * 0.55); d.vz = uz * Math.max(1.4, max * 0.55); }
          this.x = d.c.x - ux * min; this.z = d.c.z - uz * min;
        }
      }
      /* vertical */
      if (this.swimming) {
        const float = water - 1.3 + Math.sin(game.clock * 2.2) * 0.05 + (I.jumping() ? 0.22 : 0);
        this.y = FF.damp(this.y, float, 6, dt); this.vy = 0; this.onGround = false; I.take('jump');
        const land = w.groundAt(this.x, this.z, this.y + 1.1); if (land > water - 1.05) this.y = land;
      } else {
        if (I.take('jump') && this.onGround && !crouch && this.stamina > 6) { this.vy = 6.4; this.onGround = false; this.stamina -= 8 * D.drain; FF.audio.sfx('jump'); }
        const was = this.onGround;
        this.vy -= 17 * dt; this.y += this.vy * dt;
        const g = w.groundAt(this.x, this.z, Math.max(this.y, this.y - this.vy * dt));
        if (this.y <= g || (was && this.vy <= 0 && this.y - g < 0.4)) {
          if (!was && this.vy < -5) { FF.audio.sfx('land'); game.noise(this.x, this.z, 8); this.shake = 0.08; if (this.vy < -13) game.hurt((-this.vy - 13) * 8, null); }
          this.y = g; this.vy = 0; this.onGround = true;
        } else this.onGround = false;
      }
    }
    if (this.y < -30) game.unstick();

    /* stamina, health, battery */
    if (sprint && this.speed > 1) this.stamina -= 13 * D.drain * dt;
    else if (this.swimming && this.speed > 0.3) this.stamina -= 2.4 * D.drain * dt;
    else if (this.climbing) this.stamina -= 3 * D.drain * dt;
    else this.stamina += (this.speed < 0.3 ? 17 : 10) * dt;
    this.stamina = FF.clamp(this.stamina, 0, 100);
    if (this.swimming && this.stamina <= 0) game.hurt(4 * D.damage * dt, null, true);
    if (this.health > 0 && this.health < 60) this.health = Math.min(60, this.health + D.regen * dt);
    if (this.flashOn) { this.battery = Math.max(0, this.battery - 0.75 * D.drain * dt); if (this.battery <= 0) { this.flashOn = false; game.notify('Battery flat. Press R to reload, or wait: the dynamo recharges it.'); } }
    else this.battery = Math.min(100, this.battery + (this.battery < 30 ? 1.6 : 0) * dt);
    this.inBush = w.bushes.some(b => Math.abs(b.x - this.x) < b.r && Math.abs(b.z - this.z) < b.r);

    /* facing */
    if (!this.climbing) {
      if (this.first || this.flashOn) this.yaw += FF.angDiff(this.yaw, this.camYaw) * Math.min(1, dt * 16);
      else if (mag > 0.1) this.yaw += FF.angDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
    }
    /* footsteps and the noise they make */
    if (this.speed > 0.6 && (this.onGround || this.swimming)) {
      this.stride += this.speed * dt;
      const len = this.swimming ? 1.6 : sprint ? 1.7 : 1.25;
      if (this.stride > len) {
        this.stride = 0; const s = this.swimming ? 'water' : w.surfaceAt(this.x, this.z, this.y);
        FF.audio.sfx('step', s);
        if (!crouch) game.noise(this.x, this.z, sprint ? 12 : (s === 'water' || s === 'metal' || s === 'wood') ? 7 : 4.5);
      }
    }
    this.animate(dt);
    this.updateThrown(dt, game);
    this.updateCamera(dt);
  }
  headroom() {
    for (const c of this.world.near(this.x, this.z, 1)) if (c.y0 < this.y + 1.8 && c.y1 > this.y + 1.15 && c.x0 !== undefined && this.x > c.x0 - 0.3 && this.x < c.x1 + 0.3 && this.z > c.z0 - 0.3 && this.z < c.z1 + 0.3) return false;
    return true;
  }
  animate(dt) {
    const r = this.actor.root;
    r.position.set(this.x, this.y, this.z); r.rotation.y = this.yaw; r.visible = !this.first;
    this.actor.anim(dt, { speed: this.speed, crouch: this.crouching, air: !this.onGround && !this.swimming && !this.climbing, swim: this.swimming, climb: this.climbing, aim: this.flashOn });
  }
  updateCamera(dt) {
    const cam = this.camera, w = this.world;
    const head = this.y + (this.crouching ? 1.15 : 1.66);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch), fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    let cx, cy, cz;
    if (this.first) {
      const bob = this.onGround ? Math.sin(this.stride * 5) * 0.03 * Math.min(1, this.speed / 3) : 0;
      cx = this.x + fx * 0.08; cy = head + bob; cz = this.z + fz * 0.08;
      cam.position.set(cx, cy, cz); cam.lookAt(cx + fx * cp, cy - sp, cz + fz * cp);
    } else {
      const want = w.theme.indoor ? 3.4 : 4.3, side = 0.55, px = this.x - fz * side * 0.6, pz = this.z + fx * side * 0.6;
      let dist = want;
      for (let d = 0.4; d <= want; d += 0.3) {
        const x = px - fx * cp * d, z = pz - fz * cp * d, y = head + sp * d;
        let hit = false;
        for (const c of w.near(x, z, 0.4)) if (!c.dynamic && y > c.y0 && y < c.y1 && (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < c.r + 0.15 : x > c.x0 - 0.2 && x < c.x1 + 0.2 && z > c.z0 - 0.2 && z < c.z1 + 0.2)) { hit = true; break; }
        if (hit) { dist = Math.max(0.5, d - 0.35); break; }
      }
      this.camDist = dist < this.camDist ? dist : FF.damp(this.camDist, dist, 5, dt);
      cx = px - fx * cp * this.camDist; cz = pz - fz * cp * this.camDist; cy = head + 0.15 + sp * this.camDist;
      cy = Math.max(cy, w.heightAt(cx, cz) + 0.35);
      if (w.theme.indoor) cy = Math.min(cy, w.ceiling - 0.2);
      for (const rm of w.rooms) if (Math.abs(this.x - rm.x) < rm.w / 2 && Math.abs(this.z - rm.z) < rm.d / 2) cy = Math.min(cy, rm.top);
      cam.position.set(cx, cy, cz); cam.lookAt(px + fx * 1.2 * cp, head - sp * 1.2 + 0.1, pz + fz * 1.2 * cp);
      this.actor.root.visible = this.camDist > 1.25;
    }
    if (this.shake > 0.002) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-5 * dt); }
    const fov = (cam.aspect < 1 ? 78 : 64) + (this.speed > 4.8 ? 7 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = FF.damp(cam.fov, fov, 6, dt); cam.updateProjectionMatrix(); }
    /* flashlight follows the view */
    const lit = this.flashOn ? (this.battery < 15 ? 1.1 + Math.random() * 0.6 : 2.6) : 0;
    this.spot.intensity = lit; this.lightModel.visible = this.hasLight;
    const ox = this.x + fx * 0.3, oz = this.z + fz * 0.3, oy = head - 0.3;
    this.spot.position.set(ox, oy, oz); this.spot.target.position.set(ox + fx * cp * 8, oy - sp * 8 + 1.0 * (this.first ? 0 : 1) * sp, oz + fz * cp * 8);
    this.fill.position.set(this.x - fx * 1.2, head + 0.8, this.z - fz * 1.2);
  }
  throwStone(game) {
    if (this.stones <= 0) { game.notify('No stones. Look for stone piles.'); return; }
    this.stones--;
    const m = FF.geo.mesh(new T.DodecahedronGeometry(0.11), FF.mats.rock()); this.world.root.add(m);
    const cp = Math.cos(this.camPitch), fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    this.throwables.push({ m, x: this.x + fx * 0.5, y: this.y + 1.5, z: this.z + fz * 0.5, vx: fx * cp * 13, vy: 4.5 - Math.sin(this.camPitch) * 8, vz: fz * cp * 13, life: 4, hit: false });
  }
  updateThrown(dt, game) {
    const w = this.world;
    for (const t of this.throwables) {
      t.life -= dt; t.vy -= 17 * dt;
      let nx = t.x + t.vx * dt, ny = t.y + t.vy * dt, nz = t.z + t.vz * dt;
      let impact = false;
      for (const c of w.near(nx, nz, 0.3)) if (ny > c.y0 && ny < c.y1 && (c.type === 'circle' ? Math.hypot(nx - c.x, nz - c.z) < c.r : nx > c.x0 && nx < c.x1 && nz > c.z0 && nz < c.z1)) { t.vx *= -0.35; t.vz *= -0.35; nx = t.x; nz = t.z; impact = true; break; }
      const g = Math.max(w.heightAt(nx, nz), w.waterAt(nx, nz)) + 0.08;
      if (ny < g) { ny = g; if (Math.abs(t.vy) > 2) impact = true; t.vy *= -0.3; t.vx *= 0.6; t.vz *= 0.6; }
      t.x = nx; t.y = ny; t.z = nz; t.m.position.set(nx, ny, nz); t.m.rotation.x += dt * 9;
      if (impact && !t.hit) { t.hit = true; FF.audio.sfx('stone', { x: nx, y: ny, z: nz }); game.noise(nx, nz, 17); }
    }
    this.throwables = this.throwables.filter(t => { if (t.life > 0) return true; w.root.remove(t.m); return false; });
  }
}
FF.Player = Player;
})();
