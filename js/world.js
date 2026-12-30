/* world.js: textures, terrain, vegetation, buildings, interiors, water, sky, weather, collision, navigation */
'use strict';
(() => {
const T = THREE;
const uTime = { value: 0 }, uWind = { value: 1 };

/* ---------- procedural textures ---------- */
const texCache = {};
function canvasTex(key, size, draw, repeat) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); const K = FF.isTouch ? 1 : 2; size *= K; c.width = c.height = size;
  const cx = c.getContext('2d'); cx.scale(K, K); draw(cx, size / K, FF.rng(key.length * 977 + key.charCodeAt(0)));
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding; t.anisotropy = FF.isTouch ? 2 : 16;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return texCache[key] = t;
}
const speckle = (base, cols, n, w, h) => (g, s, r) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.25 + r() * 0.6; g.fillRect(r() * s, r() * s, 1 + r() * w, 1 + r() * h); }
  g.globalAlpha = 1;
};
const TEX = {
  ground: () => canvasTex('ground', 256, speckle('#bdbdb0', ['#ffffff', '#8d8d7a', '#d8d8c4', '#6f6a58', '#a7b08a'], 5200, 3, 6), true),
  bark: () => canvasTex('bark', 128, speckle('#6a5442', ['#2e221a', '#8a715a', '#4a3828', '#a08a70'], 900, 3, 22), true),
  leaf: () => canvasTex('leaf', 256, (g, s, r) => {
    for (let i = 0; i < 340; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * s * 0.44, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d;
      g.fillStyle = `hsl(${85 + r() * 45},${28 + r() * 30}%,${28 + r() * 34}%)`;
      g.beginPath(); g.ellipse(x, y, 4 + r() * 8, 2 + r() * 4, r() * 3.14, 0, 7); g.fill();
    }
  }),
  needles: () => canvasTex('needles', 128, speckle('#9fb89a', ['#ffffff', '#5c7a58', '#cfe0c4', '#38523a'], 1500, 2, 8), true),
  planks: () => canvasTex('planks', 256, (g, s, r) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(28,${22 + r() * 14}%,${30 + r() * 14}%)`; g.fillRect(i * 32, 0, 31, s);
      g.strokeStyle = 'rgba(20,10,4,.5)';
      for (let k = 0; k < 9; k++) { g.beginPath(); const x = i * 32 + r() * 30; g.moveTo(x, 0); g.bezierCurveTo(x + r() * 8 - 4, s / 3, x + r() * 8 - 4, s * 0.66, x, s); g.stroke(); }
      g.fillStyle = '#1b120b'; g.fillRect(i * 32 + 31, 0, 1, s); g.fillRect(i * 32, r() * s, 32, 2);
    }
  }, true),
  stone: () => canvasTex('stone', 256, (g, s, r) => {
    speckle('#8b8b86', ['#5d5d58', '#b0b0a8', '#77776d', '#66705a'], 2600, 4, 4)(g, s, r);
    g.strokeStyle = 'rgba(25,25,22,.55)'; g.lineWidth = 3;
    for (let y = 0; y < s; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + r() * 4); g.stroke(); for (let x = r() * 40; x < s; x += 50 + r() * 30) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6, y + 42); g.stroke(); } }
  }, true),
  metal: () => canvasTex('metal', 256, (g, s, r) => {
    speckle('#7d8488', ['#9aa2a6', '#5b6266', '#6d5a48'], 1800, 3, 3)(g, s, r);
    g.fillStyle = 'rgba(20,24,28,.6)'; for (let i = 0; i < s; i += 64) { g.fillRect(i, 0, 3, s); g.fillRect(0, i, s, 2); }
    g.fillStyle = 'rgba(130,70,30,.3)'; for (let i = 0; i < 40; i++) g.fillRect(r() * s, r() * s, 2, 6 + r() * 30);
  }, true)
};

const matCache = {};
function mat(key, opts) {
  if (!matCache[key]) matCache[key] = new T.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, opts));
  return matCache[key];
}
const M = {
  wood: () => mat('wood', { map: TEX.planks() }),
  darkwood: () => mat('darkwood', { map: TEX.planks(), color: 0x776a62 }),
  stone: () => mat('stone', { map: TEX.stone() }),
  rock: () => mat('rock', { map: TEX.stone(), color: 0x8a8f86, flatShading: true }),
  metal: () => mat('metal', { map: TEX.metal(), roughness: 0.55, metalness: 0.5 }),
  concrete: () => mat('concrete', { map: TEX.ground(), color: 0x7b807c }),
  bark: () => mat('bark', { map: TEX.bark() }),
  roof: () => mat('roof', { map: TEX.planks(), color: 0x55433c }),
  glow: c => mat('glow' + c, { color: 0x111111, emissive: c, emissiveIntensity: 1.2 }),
  flat: c => mat('flat' + c, { color: c })
};

/* ---------- small prop models ---------- */
function mesh(geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m;
}
const box = (w, h, d, material, x, y, z) => mesh(new T.BoxGeometry(w, h, d), material, x, y, z);
const cyl = (r1, r2, h, material, x, y, z, seg = 10) => mesh(new T.CylinderGeometry(r1, r2, h, seg), material, x, y, z);
function group(...children) { const g = new T.Group(); children.forEach(c => g.add(c)); return g; }
function uvScale(geo, sx, sy) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return geo; }
function symbolTex(sym, color = '#9ff7d8') {
  return canvasTex('sym' + sym + color, 128, (g, s) => {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 9; g.lineCap = 'round';
    g.font = '88px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 12;
    g.fillText(sym, s / 2, s / 2 + 6);
  });
}
const signPlane = (sym, size, color) => new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: symbolTex(sym, color), transparent: true, depthWrite: false, side: T.DoubleSide }));

const models = {
  backpack: () => group(box(0.55, 0.65, 0.32, M.flat(0x8c3b2a), 0, 0.33, 0), box(0.4, 0.25, 0.12, M.flat(0x6d2c20), 0, 0.2, 0.2), box(0.5, 0.14, 0.34, M.flat(0x4a3b30), 0, 0.68, 0)),
  flashlight: () => { const g = group(cyl(0.07, 0.07, 0.4, M.metal(), 0, 0, 0), cyl(0.12, 0.08, 0.12, M.metal(), 0, 0.24, 0), cyl(0.1, 0.1, 0.02, M.glow(0xfff2b0), 0, 0.31, 0)); g.rotation.z = 1.4; g.position.y = 0.15; return group(g); },
  key: () => group(mesh(new T.TorusGeometry(0.11, 0.03, 8, 16), M.glow(0xc89a2a), 0, 0.35, 0), box(0.05, 0.28, 0.05, M.glow(0xc89a2a), 0, 0.12, 0), box(0.12, 0.05, 0.05, M.glow(0xc89a2a), 0.06, 0.02, 0)),
  paper: () => { const p = box(0.36, 0.02, 0.46, M.flat(0xd9d0b4), 0, 0.03, 0); p.rotation.y = 0.5; return group(p); },
  book: () => group(box(0.34, 0.09, 0.44, M.flat(0x5a2430), 0, 0.06, 0), box(0.31, 0.06, 0.41, M.flat(0xd9d0b4), 0.02, 0.06, 0)),
  photo: () => group(box(0.42, 0.34, 0.03, M.darkwood(), 0, 0.2, 0), box(0.34, 0.26, 0.04, M.flat(0xcbb795), 0, 0.2, 0), box(0.08, 0.14, 0.05, M.flat(0x3c3026), 0, 0.18, 0), cyl(0.045, 0.045, 0.05, M.flat(0x6a503c), 0, 0.27, 0)),
  tape: () => group(box(0.34, 0.08, 0.22, M.flat(0x22262a), 0, 0.1, 0), box(0.24, 0.02, 0.1, M.glow(0x2ad1ff), 0, 0.15, 0)),
  medkit: () => group(box(0.4, 0.22, 0.3, M.flat(0xd8d8d0), 0, 0.12, 0), box(0.2, 0.02, 0.06, M.glow(0xc02020), 0, 0.24, 0), box(0.06, 0.02, 0.2, M.glow(0xc02020), 0, 0.24, 0)),
  bar: () => group(box(0.34, 0.07, 0.14, M.flat(0xb88a2c), 0, 0.06, 0)),
  battery: () => group(cyl(0.07, 0.07, 0.28, M.flat(0x2f6b3a), -0.08, 0.16, 0), cyl(0.07, 0.07, 0.28, M.flat(0x2f6b3a), 0.08, 0.16, 0)),
  fuse: () => group(cyl(0.11, 0.11, 0.4, M.flat(0xb5552e), 0, 0.22, 0), cyl(0.12, 0.12, 0.07, M.metal(), 0, 0.44, 0), cyl(0.12, 0.12, 0.07, M.metal(), 0, 0.03, 0)),
  card: c => group(box(0.34, 0.02, 0.22, M.glow(c || 0x2090ff), 0, 0.05, 0)),
  core: c => group(mesh(new T.OctahedronGeometry(0.26), M.glow(c || 0x38e0b0), 0, 0.5, 0), cyl(0.2, 0.26, 0.12, M.metal(), 0, 0.06, 0)),
  crate: () => group(box(0.9, 0.9, 0.9, M.wood(), 0, 0.45, 0), box(0.96, 0.08, 0.96, M.darkwood(), 0, 0.86, 0)),
  barrel: () => group(cyl(0.38, 0.38, 1, M.metal(), 0, 0.5, 0, 14), cyl(0.4, 0.4, 0.08, M.flat(0x6a3a22), 0, 0.7, 0, 14)),
  table: () => group(box(1.5, 0.09, 0.85, M.wood(), 0, 0.82, 0), ...[[-0.65, -0.33], [0.65, -0.33], [-0.65, 0.33], [0.65, 0.33]].map(p => box(0.09, 0.8, 0.09, M.darkwood(), p[0], 0.4, p[1]))),
  chair: () => group(box(0.5, 0.07, 0.5, M.wood(), 0, 0.46, 0), box(0.5, 0.6, 0.07, M.wood(), 0, 0.8, -0.22), ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(p => box(0.06, 0.45, 0.06, M.darkwood(), p[0], 0.22, p[1]))),
  bed: () => group(box(1, 0.35, 2, M.darkwood(), 0, 0.2, 0), box(0.94, 0.16, 1.9, M.flat(0x8d8a7c), 0, 0.45, 0), box(0.8, 0.14, 0.4, M.flat(0xc9c4b2), 0, 0.58, -0.7)),
  shelf: () => group(box(1.4, 1.8, 0.35, M.darkwood(), 0, 0.9, 0), ...[0.45, 0.95, 1.45].map((y, i) => box(1.2, 0.26, 0.1, M.flat([0x5e3b30, 0x31485a, 0x4d5a31][i]), 0, y, 0.15))),
  campfire: () => { const g = group(); for (let i = 0; i < 6; i++) { const l = cyl(0.08, 0.08, 0.9, M.bark(), 0, 0.12, 0); l.rotation.set(Math.PI / 2 - 0.3, i, 0); g.add(l); } g.add(mesh(new T.ConeGeometry(0.22, 0.6, 7), M.glow(0xff7a1a), 0, 0.42, 0, false)); return g; },
  tent: () => { const t = mesh(new T.ConeGeometry(1.7, 1.6, 4), M.flat(0x4f5e3a), 0, 0.8, 0); t.rotation.y = Math.PI / 4; return group(t); },
  lamp: c => group(cyl(0.05, 0.07, 2.6, M.metal(), 0, 1.3, 0), mesh(new T.SphereGeometry(0.18, 10, 8), M.glow(c || 0xffc46a), 0, 2.7, 0, false)),
  terminal: () => group(box(0.9, 1, 0.5, M.metal(), 0, 0.5, 0), box(0.7, 0.5, 0.08, M.glow(0x1f9e6a), 0, 1.3, 0.1)),
  panel: () => group(box(0.9, 1.2, 0.2, M.metal(), 0, 1.1, 0), box(0.12, 0.3, 0.1, M.flat(0xb52a20), 0.2, 1.1, 0.15), box(0.1, 0.1, 0.1, M.glow(0x30d060), -0.22, 1.45, 0.12), box(0.1, 0.1, 0.1, M.glow(0xd0a030), -0.02, 1.45, 0.12)),
  valve: () => group(cyl(0.14, 0.14, 1, M.metal(), 0, 0.5, 0), mesh(new T.TorusGeometry(0.3, 0.05, 8, 18), M.flat(0xb8331f), 0, 1.1, 0.14), box(0.56, 0.05, 0.05, M.flat(0xb8331f), 0, 1.1, 0.14), box(0.05, 0.56, 0.05, M.flat(0xb8331f), 0, 1.1, 0.14)),
  standing: sym => { const s = mesh(new T.BoxGeometry(1, 2.3, 0.5), M.rock(), 0, 1.15, 0); const p = signPlane(sym, 0.75); p.position.set(0, 1.5, 0.27); const q = p.clone(); q.position.z = -0.27; q.rotation.y = Math.PI; return group(s, p, q); },
  symbol: sym => { const p = signPlane(sym, 0.7); p.position.y = 1.1; return group(cyl(0.3, 0.4, 0.55, M.rock(), 0, 0.27, 0, 7), p); },
  footprint: () => { const g = group(); [[-0.18, 0], [0.18, 0.7], [-0.18, 1.4], [0.18, 2.1]].forEach(p => { const f = mesh(new T.CircleGeometry(0.16, 8), new T.MeshBasicMaterial({ color: 0x0d0a07, transparent: true, opacity: 0.75 }), p[0], 0.06, -p[1], false); f.rotation.x = -Math.PI / 2; f.scale.y = 1.9; g.add(f); }); return g; },
  marker: () => group(mesh(new T.SphereGeometry(0.08, 8, 6), M.glow(0xffd27a), 0, 1, 0, false)),
  pylon: () => group(cyl(0.45, 0.6, 0.6, M.stone(), 0, 0.3, 0), cyl(0.14, 0.2, 2.2, M.metal(), 0, 1.6, 0), mesh(new T.OctahedronGeometry(0.34), M.flat(0x39484a), 0, 3, 0)),
  pod: () => group(cyl(0.55, 0.65, 0.4, M.metal(), 0, 0.2, 0), mesh(new T.CylinderGeometry(0.45, 0.45, 1.9, 14, 1, true), new T.MeshStandardMaterial({ color: 0x5affc8, transparent: true, opacity: 0.22, emissive: 0x0a5a40, side: T.DoubleSide }), 0, 1.35, 0, false), box(0.3, 1.2, 0.18, M.flat(0x16211d), 0, 1.1, 0), mesh(new T.SphereGeometry(0.17, 8, 8), M.flat(0x16211d), 0, 1.9, 0), cyl(0.55, 0.5, 0.25, M.metal(), 0, 2.4, 0))
};

/* ---------- world ---------- */
const CELL = 8;
class World {
  constructor(scene, theme) {
    this.theme = Object.assign({ size: 120, seed: 7, time: 17, timeSpeed: 0.01, fog: 0.018, rain: 0, wind: 0.6, amp: 2.2, trees: 1, indoor: false, waterY: null, ground: 'grass', tint: null }, theme);
    this.scene = scene; this.root = new T.Group(); scene.add(this.root);
    this.rand = FF.rng(this.theme.seed);
    this.half = this.theme.size / 2;
    this.colliders = []; this.hash = new Map(); this.pads = []; this.paths = []; this.keep = [];
    this.rooms = []; this.lamps = []; this.waters = []; this.bushes = []; this.hazards = []; this.dynamics = []; this.spinners = []; this.mapShapes = [];
    this.dispose = [];
    this.rain = this.theme.rain; this.wind = this.theme.wind; this.time = this.theme.time; this.fogDensity = this.theme.fog;
    this.power = true; this.flash = 0; this.nextBolt = 8;
  }
  destroy() {
    this.scene.remove(this.root);
    this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.scene.fog = null;
  }
  add(obj, x, z, y, ry) {
    obj.position.set(x, y === undefined ? this.heightAt(x, z) : y, z); if (ry !== undefined) obj.rotation.y = ry;
    this.root.add(obj); return obj;
  }

  /* ----- terrain ----- */
  pad(x, z, r, h) { this.pads.push({ x, z, r, h: h === undefined ? null : h }); this.keep.push({ x, z, r }); }
  path(pts, w = 4) { this.paths.push({ pts, w }); }
  clear(x, z, r) { this.keep.push({ x, z, r }); }
  pathDist(x, z) {
    let best = 1e9;
    for (const p of this.paths) for (let i = 0; i < p.pts.length - 1; i++) {
      const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1], dx = bx - ax, dz = bz - az;
      const t = FF.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - p.w / 2);
    }
    return best;
  }
  rawHeight(x, z) {
    const a = this.theme.amp;
    let h = (FF.noise2(x * 0.045 + 31, z * 0.045 + 17) - 0.5) * a * 1.6 + (FF.noise2(x * 0.13, z * 0.13) - 0.5) * a * 0.35;
    if (this.heightMod) h = this.heightMod(x, z, h);
    return h;
  }
  heightAt(x, z) {
    if (this.theme.indoor) return 0;
    let h = this.rawHeight(x, z);
    for (const p of this.pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r * 1.8) {
        const ph = p.h === null ? this.rawHeight(p.x, p.z) : p.h;
        const k = d <= p.r ? 1 : 1 - (d - p.r) / (p.r * 0.8);
        h = FF.lerp(h, ph, k * k * (3 - 2 * k));
      }
    }
    return h;
  }
  buildTerrain() {
    const s = this.theme.size + 160, seg = Math.min(200, Math.round(s / 1.2));
    const g = new T.PlaneGeometry(s, s, seg, seg); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = [];
    const pal = { grass: [0x3c5226, 0x56682f, 0x6e5a3a], autumn: [0x5a4a22, 0x7a5a28, 0x6e5238], swamp: [0x2f3d26, 0x45502a, 0x4a3f2c], ash: [0x34383a, 0x4a4c48, 0x55493c], snow: [0x6b7a78, 0x8a9894, 0x6a6054] }[this.theme.ground] || [0x3c5226, 0x56682f, 0x6e5a3a];
    const a = new T.Color(pal[0]), b = new T.Color(pal[1]), dirt = new T.Color(pal[2]), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.heightAt(x, z));
      c.copy(a).lerp(b, FF.clamp(FF.noise2(x * 0.11, z * 0.11) * 1.8 - 0.4, 0, 1));
      const pd = this.pathDist(x, z);
      if (pd < 1.2) c.lerp(dirt, FF.clamp(1 - pd / 1.2, 0, 1));
      c.convertSRGBToLinear(); col.push(c.r * 1.5, c.g * 1.5, c.b * 1.5);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    uvScale(g, s / 5, s / 5);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: TEX.ground(), vertexColors: true, roughness: this.theme.rain > 0.3 ? 0.55 : 0.97 }));
    m.receiveShadow = true; this.root.add(m); this.terrain = m;
    // mountains on the horizon
    const mm = new T.MeshStandardMaterial({ color: 0x35414a, roughness: 1, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const ang = i / 18 * 6.283 + this.rand() * 0.2, r = this.half + 140 + this.rand() * 30, h = 24 + this.rand() * 34;
      const geo = new T.ConeGeometry(26 + this.rand() * 18, h, 9, 4);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < h / 2 - 0.1) { p.setX(k, p.getX(k) + (FF.noise2(k, i) - 0.5) * 9); p.setY(k, p.getY(k) + (FF.noise2(i, k) - 0.5) * 5); }
      geo.computeVertexNormals();
      const mt = new T.Mesh(geo, mm); mt.position.set(Math.cos(ang) * r, h / 2 - 7, Math.sin(ang) * r); this.root.add(mt);
    }
  }

  /* ----- collision ----- */
  addCollider(c) {
    if (c.type === 'circle') { c.minx = c.x - c.r; c.maxx = c.x + c.r; c.minz = c.z - c.r; c.maxz = c.z + c.r; }
    else { c.minx = c.x0; c.maxx = c.x1; c.minz = c.z0; c.maxz = c.z1; }
    if (c.y0 === undefined) { c.y0 = -50; c.y1 = 50; }
    this.colliders.push(c);
    for (let i = Math.floor(c.minx / CELL); i <= Math.floor(c.maxx / CELL); i++)
      for (let j = Math.floor(c.minz / CELL); j <= Math.floor(c.maxz / CELL); j++) {
        const k = i + ',' + j; if (!this.hash.has(k)) this.hash.set(k, []); this.hash.get(k).push(c);
      }
    return c;
  }
  circle(x, z, r, h) { const y = this.heightAt(x, z); return this.addCollider({ type: 'circle', x, z, r, y0: y - 3, y1: y + (h || 6) }); }
  boxCol(x, z, w, d, y0, y1, extra) { return this.addCollider(Object.assign({ type: 'box', x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 }, extra)); }
  near(x, z, r = 2) {
    const out = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const l = this.hash.get(i + ',' + j); if (l) for (const c of l) if (!c.off) out.add(c);
      }
    return out;
  }
  /* push a circle of radius r (body from feet to feet+h) out of every solid; returns corrected [x,z] */
  resolve(x, z, r, feet, h, step = 0.45) {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const c of this.near(x, z, r + 1.5)) {
        if (c.y1 <= feet + step || c.y0 >= feet + h) continue;
        if (c.type === 'circle') {
          const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = r + c.r;
          if (d < min) { const nx = d > 1e-5 ? dx / d : 1, nz = d > 1e-5 ? dz / d : 0; x = c.x + nx * min; z = c.z + nz * min; moved = true; }
        } else {
          const cx = FF.clamp(x, c.x0, c.x1), cz = FF.clamp(z, c.z0, c.z1), dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; }
            else {
              const l = x - c.x0, rr = c.x1 - x, t = z - c.z0, b = c.z1 - z, m = Math.min(l, rr, t, b);
              if (m === l) x = c.x0 - r; else if (m === rr) x = c.x1 + r; else if (m === t) z = c.z0 - r; else z = c.z1 + r;
            }
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    const lim = this.half + (FF.isTouch ? 12 : 55);
    if (!this.theme.indoor) { x = FF.clamp(x, -lim, lim); z = FF.clamp(z, -lim, lim); }
    return [x, z];
  }
  groundAt(x, z, feet) {
    let g = this.heightAt(x, z);
    for (const c of this.near(x, z, 1)) if (c.walk && x >= c.minx - 0.15 && x <= c.maxx + 0.15 && z >= c.minz - 0.15 && z <= c.maxz + 0.15 && c.y1 <= feet + 0.55 && c.y1 > g) g = c.y1;
    return g;
  }
  surfaceAt(x, z, y) {
    if (this.waterAt(x, z) > y + 0.05) return 'water';
    for (const c of this.near(x, z, 1)) if (c.walk && x >= c.minx && x <= c.maxx && z >= c.minz && z <= c.maxz && Math.abs(c.y1 - y) < 0.25) return c.surface || 'wood';
    if (this.theme.indoor) return this.theme.floorSurface || 'stone';
    return this.pathDist(x, z) < 0 ? 'dirt' : this.theme.ground === 'swamp' ? 'mud' : 'grass';
  }
  /* true if a sight line from a to b is blocked by a solid */
  blocked(ax, ay, az, bx, by, bz) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.7);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
      if (!this.theme.indoor && this.heightAt(x, z) > y) return true;
      for (const c of this.near(x, z, 0.3)) {
        if (y < c.y0 || y > c.y1 || c.seeThrough) continue;
        if (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < c.r : x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
      }
    }
    return false;
  }

  /* ----- navigation (A* on a grid), used by enemies, companions and the self-test ----- */
  walkable(x, z, rad, deepOk) {
    if (Math.abs(x) > this.half + (FF.isTouch ? 12 : 55) || Math.abs(z) > this.half + (FF.isTouch ? 12 : 55)) if (!this.theme.indoor) return false;
    const g = this.groundAt(x, z, this.heightAt(x, z) + 0.5);
    if (!deepOk && this.waterAt(x, z) - g > 1.0) return false;
    for (const c of this.near(x, z, rad + 0.5)) {
      if (c.y1 <= g + 0.45 || c.y0 >= g + 1.5 || c.nav === false) continue;
      if (c.type === 'circle') { if (Math.hypot(x - c.x, z - c.z) < c.r + rad) return false; }
      else if (Math.hypot(x - FF.clamp(x, c.x0, c.x1), z - FF.clamp(z, c.z0, c.z1)) < rad) return false;
    }
    return true;
  }
  findPath(ax, az, bx, bz, opts = {}) {
    const rad = opts.rad || 0.42, step = 0.75, max = opts.max || 40000, tol = opts.tol || 1.2;
    const key = (i, j) => (i + 2000) * 4096 + (j + 2000);
    const si = Math.round(ax / step), sj = Math.round(az / step), gi = bx / step, gj = bz / step;
    const open = [], came = new Map(), cost = new Map(), ok = new Map();
    const push = n => { open.push(n); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p].f <= n.f) break; open[i] = open[p]; i = p; } open[i] = n; };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c++; if (open[c].f >= last.f) break; open[i] = open[c]; i = c; } open[i] = last; } return top; };
    push({ i: si, j: sj, f: 0 }); cost.set(key(si, sj), 0);
    let count = 0;
    while (open.length && count++ < max) {
      const n = pop();
      if (Math.hypot(n.i - gi, n.j - gj) * step <= tol) {
        const path = []; let k = key(n.i, n.j), cur = n;
        while (cur) { path.push([cur.i * step, cur.j * step]); cur = came.get(k); if (cur) k = key(cur.i, cur.j); }
        return path.reverse();
      }
      const base = cost.get(key(n.i, n.j));
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const i = n.i + di, j = n.j + dj, k = key(i, j);
        let w = ok.get(k); if (w === undefined) { w = this.walkable(i * step, j * step, rad, opts.swim); ok.set(k, w); }
        if (!w) continue;
        const c = base + (di && dj ? 1.414 : 1);
        if (cost.has(k) && cost.get(k) <= c) continue;
        cost.set(k, c); came.set(k, { i: n.i, j: n.j });
        push({ i, j, f: c + Math.hypot(i - gi, j - gj) * 1.05 });
      }
    }
    return null;
  }

  /* ----- water ----- */
  water(x, z, w, d, y, murky) {
    this.waters.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y });
    const geo = new T.PlaneGeometry(w, d, Math.min(120, Math.ceil(w / 1.5)), Math.min(120, Math.ceil(d / 1.5))); geo.rotateX(-Math.PI / 2);
    const m = new T.ShaderMaterial({
      transparent: true, fog: true, depthWrite: false,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uT: { value: 0 }, uDeep: { value: new T.Color(murky ? 0x14241a : 0x0d2a33) }, uSky: { value: new T.Color(0x8aa6b8) } }]),
      vertexShader: 'uniform float uT; varying vec3 vW; varying vec3 vN;\n#include <fog_pars_vertex>\nvoid main(){ vec3 p=position; vec4 w=modelMatrix*vec4(p,1.0); float a=w.x*0.9+uT*1.4, b=w.z*1.3-uT*1.1, c=(w.x+w.z)*2.3+uT*2.0; p.y+=sin(a)*0.035+sin(b)*0.03+sin(c)*0.012; vN=normalize(vec3(-cos(a)*0.09-cos(c)*0.07,1.0,-cos(b)*0.1-cos(c)*0.07)); vW=(modelMatrix*vec4(p,1.0)).xyz; vec4 mvPosition=viewMatrix*vec4(vW,1.0); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform vec3 uDeep,uSky; varying vec3 vW; varying vec3 vN;\n#include <fog_pars_fragment>\nvoid main(){ vec3 v=normalize(cameraPosition-vW); float f=pow(1.0-max(dot(v,vN),0.0),3.0); vec3 col=mix(uDeep,uSky,clamp(f*0.9+0.08,0.0,1.0)); float spec=pow(max(dot(reflect(-normalize(vec3(0.4,0.6,0.3)),vN),v),0.0),80.0); col+=uSky*spec; gl_FragColor=vec4(col,0.8);\n#include <fog_fragment>\n}'
    });
    const water = new T.Mesh(geo, m); water.position.set(x, y, z); this.root.add(water);
    this.waters[this.waters.length - 1].mesh = water;
    this.mapShapes.push({ type: 'water', x, z, w, d });
    return this.waters[this.waters.length - 1];
  }
  waterAt(x, z) { let y = -1e9; for (const w of this.waters) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && w.y > y) y = w.y; return y; }
  setWaterLevel(w, y) { w.y = y; w.mesh.position.y = y; }

  /* ----- vegetation ----- */
  free(x, z, r) {
    if (this.pathDist(x, z) < r) return false;
    for (const k of this.keep) if (Math.hypot(x - k.x, z - k.z) < k.r + r) return false;
    if (this.waterAt(x, z) > this.heightAt(x, z) - 0.1) return false;
    return true;
  }
  instanced(geo, material, items, cast) {
    const chunks = new Map();
    for (const it of items) { const k = Math.floor(it.x / 30) + ',' + Math.floor(it.z / 30); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(it); }
    if (FF.isTouch) {
      const o = material, l = o.userData.lite || (o.userData.lite = new T.MeshLambertMaterial({ map: o.map, color: o.color, alphaTest: o.alphaTest, side: o.side }));
      l.onBeforeCompile = o.onBeforeCompile; l.customProgramCacheKey = o.customProgramCacheKey; material = l;
    }
    const dummy = new T.Object3D(), col = new T.Color();
    for (const list of chunks.values()) {
      // share vertex buffers, but give each chunk its own bounds so off-screen chunks are skipped
      const g = new T.BufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes);
      const c = new T.Vector3(); list.forEach(i => c.add(new T.Vector3(i.x, i.y, i.z))); c.divideScalar(list.length);
      let rad = 0; list.forEach(i => rad = Math.max(rad, c.distanceTo(new T.Vector3(i.x, i.y, i.z))));
      g.boundingSphere = new T.Sphere(c, rad + 14);
      const im = new T.InstancedMesh(g, material, list.length);
      list.forEach((it, i) => {
        dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); dummy.scale.set(it.s, it.sy || it.s, it.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
        col.setScalar(it.shade || 1); im.setColorAt(i, col);
      });
      im.castShadow = !!cast; im.receiveShadow = true; this.root.add(im);
      if (FF.isTouch) (this.veg || (this.veg = [])).push({ im, x: g.boundingSphere.center.x, z: g.boundingSphere.center.z, far: g.boundingSphere.radius - 14 + (cast ? 58 : 30) });
    }
  }
  forest(opts = {}) {
    const q = FF.save.settings.quality, R = this.rand, H = this.half;
    const trunks = [], pines = [], crowns = [], rocks = [], bushes = [], grass = [], dead = [];
    const density = this.theme.trees * (opts.density === undefined ? 1 : opts.density);
    const spacing = (FF.isTouch ? 5.4 : 4.6) / Math.sqrt(Math.max(0.2, density));
    for (let gx = -H - (FF.isTouch ? 20 : 70); gx < H + (FF.isTouch ? 20 : 70); gx += spacing) for (let gz = -H - (FF.isTouch ? 20 : 70); gz < H + (FF.isTouch ? 20 : 70); gz += spacing) {
      const x = gx + (R() - 0.5) * spacing * 0.75, z = gz + (R() - 0.5) * spacing * 0.75, outside = Math.abs(x) > H - 1 || Math.abs(z) > H - 1;
      if (!outside && !this.free(x, z, 1.5)) continue;
      if ((Math.abs(x) > H + 14 || Math.abs(z) > H + 14) && R() < 0.5) continue;
      if (outside && this.waterAt(Math.max(-H, Math.min(H, x)), Math.max(-H, Math.min(H, z))) > this.heightAt(x, z) - 0.1) continue;
      const y = this.heightAt(x, z) - 0.15, s = 0.75 + R() * 0.75, kind = R(), ry = R() * 6.28, shade = 0.7 + R() * 0.55;
      if (kind < (this.theme.deadRatio || 0.06)) dead.push({ x, y, z, s, ry, shade });
      else {
        trunks.push({ x, y, z, s, ry, shade });
        (kind < (this.theme.broadleaf === undefined ? 0.3 : this.theme.broadleaf) ? crowns : pines).push({ x, y, z, s, ry, shade });
      }
      this.circle(x, z, 0.3 * s, 7);
    }
    const count = n => Math.round(n * (this.theme.size / 120) ** 2);
    for (let i = 0; i < count(130); i++) {
      const x = (R() - 0.5) * this.theme.size, z = (R() - 0.5) * this.theme.size, s = 0.35 + R() * R() * 1.8;
      if (!this.free(x, z, s + 0.9)) continue;
      rocks.push({ x, y: this.heightAt(x, z) + s * 0.2, z, s, sy: s * 0.7, ry: R() * 6, rx: R() * 0.4, shade: 0.75 + R() * 0.5 });
      if (s > 0.6) this.circle(x, z, s * 0.82, s * 0.85);
    }
    for (let i = 0; i < count(FF.isTouch ? 130 : q === 'low' ? 170 : 320); i++) {
      const x = (R() - 0.5) * this.theme.size, z = (R() - 0.5) * this.theme.size, s = 0.6 + R() * 0.8;
      if (!this.free(x, z, 0.3)) continue;
      bushes.push({ x, y: this.heightAt(x, z) + 0.35 * s, z, s, ry: R() * 6, shade: 0.7 + R() * 0.5 });
      this.bushes.push({ x, z, r: 0.9 * s });
    }
    const ng = FF.isTouch ? 1600 : q === 'low' ? 2000 : q === 'medium' ? 9000 : 20000;
    for (let i = 0; i < count(ng); i++) {
      const x = (R() - 0.5) * this.theme.size, z = (R() - 0.5) * this.theme.size;
      if (this.pathDist(x, z) < 0.2 || this.waterAt(x, z) > this.heightAt(x, z)) continue;
      if ([...this.near(x, z, 0.4)].some(c => c.walk && x > c.minx - 0.3 && x < c.maxx + 0.3 && z > c.minz - 0.3 && z < c.maxz + 0.3)) continue;
      grass.push({ x, y: this.heightAt(x, z) - 0.03, z, s: 0.6 + R() * 0.9, ry: R() * 6, shade: 0.6 + R() * 0.8 });
    }
    /* ferns and fallen logs */
    const fern = [], fm = new T.MeshStandardMaterial({ color: 0x3f6b32, side: T.DoubleSide, roughness: 0.8 }), leaf = new T.ConeGeometry(0.11, 0.9, 3), o = new T.Object3D();
    leaf.translate(0, 0.45, 0);
    for (let i = 0; i < count(FF.isTouch ? 60 : q === 'low' ? 80 : 240); i++) {
      const x = (R() - 0.5) * this.theme.size, z = (R() - 0.5) * this.theme.size;
      if (this.free(x, z, 0.4)) fern.push([x, this.heightAt(x, z), z, 0.6 + R() * 0.7]);
    }
    const fi = new T.InstancedMesh(leaf, fm, fern.length * 7);
    fern.forEach((f, i) => { for (let k = 0; k < 7; k++) { o.position.set(f[0], f[1], f[2]); o.rotation.set(0, k * 0.9 + i, 0.95, 'YXZ'); o.scale.set(f[3], f[3], f[3] * 0.25); o.updateMatrix(); fi.setMatrixAt(i * 7 + k, o.matrix); } });
    fi.frustumCulled = false; this.root.add(fi);
    for (let i = 0; i < count(18); i++) {
      const x = (R() - 0.5) * this.theme.size, z = (R() - 0.5) * this.theme.size;
      if (!this.free(x, z, 2)) continue;
      const log = new T.Mesh(new T.CylinderGeometry(0.22, 0.3, 3, 9), M.bark()); log.rotation.set(0, R() * 6, Math.PI / 2); log.position.set(x, this.heightAt(x, z) + 0.12, z); log.castShadow = log.receiveShadow = true; this.root.add(log);
    }
    this.paintVegetation({ trunks, pines, crowns, dead, rocks, bushes, grass });
  }
  swayMaterial(key, params, strength, base) {
    if (matCache[key]) return matCache[key];
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.95, side: T.DoubleSide }, params));
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = uTime; sh.uniforms.uW = uWind;
      sh.vertexShader = 'uniform float uT; uniform float uW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           float ph = instanceMatrix[3][0]*0.35 + instanceMatrix[3][2]*0.27;
         #else
           float ph = 0.0;
         #endif
         float k = max(position.y - ${base.toFixed(2)}, 0.0) * ${strength.toFixed(3)} * uW;
         transformed.x += sin(uT*1.7 + ph + position.y*0.4) * k;
         transformed.z += cos(uT*1.3 + ph*1.3) * k * 0.7;`);
    };
    m.customProgramCacheKey = () => key;
    return matCache[key] = m;
  }
  paintVegetation(v) {
    const merge = list => {
      const pos = [], nor = [], uv = [];
      for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      return out;
    };
    const trunkG = new T.CylinderGeometry(0.14, 0.34, 6, 8, 3); trunkG.translate(0, 3, 0); uvScale(trunkG, 2, 3);
    this.instanced(trunkG, M.bark(), v.trunks, true);
    const tiers = [];
    for (let i = 0; i < 5; i++) {
      const r = 2.1 - i * 0.34, h = 1.9 - i * 0.12, g = new T.ConeGeometry(r, h, 11, 2, true), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < h / 2 - 0.05) { const j = 0.72 + FF.noise2(k * 1.7, i * 5.3) * 0.6; p.setX(k, p.getX(k) * j); p.setZ(k, p.getZ(k) * j); p.setY(k, p.getY(k) - (k % 2) * 0.28); }
      g.computeVertexNormals(); g.rotateY(i * 0.9); g.translate(0, 3.1 + i * 1.02, 0); uvScale(g, 4, 2); tiers.push(g);
    }
    this.instanced(merge(tiers), this.swayMaterial('pine', { map: TEX.needles(), color: 0x3c5c3a }, 0.012, 2.5), v.pines, true);
    const cards = [], R = FF.rng(5);
    for (let i = 0; i < 16; i++) {
      const g = new T.PlaneGeometry(2.4, 2.4), a = R() * 6.28, rr = R() * 1.5;
      g.rotateX((R() - 0.5) * 2); g.rotateY(R() * 6.28); g.translate(Math.cos(a) * rr, 5.2 + R() * 2.4, Math.sin(a) * rr); cards.push(g);
    }
    const leafCol = this.theme.ground === 'autumn' ? 0xd39a58 : 0x9cb884;
    this.instanced(merge(cards), this.swayMaterial('crown' + leafCol, { map: TEX.leaf(), alphaTest: 0.45, color: leafCol }, 0.03, 4), v.crowns, true);
    const branches = [new T.CylinderGeometry(0.08, 0.3, 5.4, 7)]; branches[0].translate(0, 2.7, 0);
    for (let i = 0; i < 6; i++) { const b = new T.CylinderGeometry(0.02, 0.09, 1.9, 5); b.translate(0, 0.95, 0); b.rotateZ(0.7 + R() * 0.7); b.rotateY(i * 1.1); b.translate(0, 2 + i * 0.55, 0); branches.push(b); }
    this.instanced(merge(branches), M.bark(), v.dead, true);
    const rockG = new T.DodecahedronGeometry(1, 1), rp = rockG.attributes.position;
    for (let k = 0; k < rp.count; k++) { const j = 0.75 + FF.noise2(rp.getX(k) * 3 + rp.getZ(k), rp.getY(k) * 3) * 0.5; rp.setXYZ(k, rp.getX(k) * j, rp.getY(k) * j, rp.getZ(k) * j); }
    rockG.computeVertexNormals();
    this.instanced(rockG, M.rock(), v.rocks, true);
    const bushC = [];
    for (let i = 0; i < 6; i++) { const g = new T.PlaneGeometry(1.3, 1); g.rotateY(i * 0.53); g.translate((R() - 0.5) * 0.5, (R() - 0.3) * 0.3, (R() - 0.5) * 0.5); bushC.push(g); }
    this.instanced(merge(bushC), this.swayMaterial('bush', { map: TEX.leaf(), alphaTest: 0.45, color: 0x86a86c }, 0.06, -0.3), v.bushes, false);
    const blades = [];
    for (let i = 0; i < 5; i++) { const g = new T.ConeGeometry(0.035, 0.5 + R() * 0.3, 3, 1, true); g.translate(0, 0.28, 0); g.rotateZ((R() - 0.5) * 0.6); g.translate((R() - 0.5) * 0.45, 0, (R() - 0.5) * 0.45); blades.push(g); }
    this.instanced(merge(blades), this.swayMaterial('grass', { color: this.theme.ground === 'ash' ? 0x6a6a58 : this.theme.ground === 'autumn' ? 0x9a8444 : 0x6f8a3c }, 0.14, 0), v.grass, false);
  }

  /* ----- structures ----- */
  wall(x, z, w, d, h, material, base, extra) {
    const y = base === undefined ? this.heightAt(x, z) : base;
    const g = new T.BoxGeometry(w, h, d); uvScale(g, Math.max(w, d) / 3, h / 3);
    const m = mesh(g, material || M.wood(), x, y + h / 2, z); this.root.add(m);
    const c = this.boxCol(x, z, w, d, y - 1, y + h, extra); c.mesh = m;
    this.mapShapes.push({ type: 'wall', x, z, w, d, c });
    return c;
  }
  platform(x, z, w, d, top, material, surface, thick = 0.25) {
    const g = new T.BoxGeometry(w, thick, d); uvScale(g, w / 3, d / 3);
    const m = mesh(g, material || M.wood(), x, top - thick / 2, z); this.root.add(m);
    const c = this.boxCol(x, z, w, d, top - thick, top, { walk: true, surface: surface || 'wood', seeThrough: false }); c.mesh = m;
    this.mapShapes.push({ type: 'floor', x, z, w, d, c });
    return c;
  }
  /* rectangular house with a doorway on one side (n,s,e,w); returns {door, floorY} */
  house(x, z, w, d, side, o = {}) {
    this.pad(x, z, Math.max(w, d) * 0.75);
    const y = this.heightAt(x, z), h = o.h || 3, t = 0.3, mt = o.stone ? M.stone() : M.wood(), gap = 2.3;
    this.platform(x, z, w, d, y + 0.08, M.darkwood(), 'wood', 0.4);
    const wallSeg = (s, len) => {
      const horiz = s === 'n' || s === 's', wx = horiz ? x : x + (s === 'e' ? w / 2 : -w / 2), wz = horiz ? z + (s === 's' ? d / 2 : -d / 2) : z;
      const put = (off, l, base, hh) => { const c = this.wall(horiz ? wx + off : wx, horiz ? wz : wz + off, horiz ? l : t, horiz ? t : l, hh, mt, base); if (base > y) c.y0 = base; /* lintel: keep the doorway below it clear */ };
      if (s === side) { const part = (len - gap) / 2; put(-(gap + part) / 2, part, y, h); put((gap + part) / 2, part, y, h); put(0, gap, y + 2.3, h - 2.3); }
      else put(0, len, y, h);
    };
    wallSeg('n', w + t); wallSeg('s', w + t); wallSeg('e', d - t); wallSeg('w', d - t);
    const roof = new T.Group(), slope = Math.atan2(1.4, d / 2), rl = Math.hypot(1.4, d / 2) + 0.5;
    for (const sg of [-1, 1]) { const g = new T.BoxGeometry(w + 0.9, 0.14, rl); uvScale(g, w / 3, rl / 3); const r = mesh(g, M.roof(), 0, 0.7, sg * d / 4); r.rotation.x = sg * slope; roof.add(r); }
    const gable = new T.Shape(); gable.moveTo(-d / 2, 0); gable.lineTo(d / 2, 0); gable.lineTo(0, 1.4);
    for (const sg of [-1, 1]) { const g = mesh(new T.ShapeGeometry(gable), mat('gable', { map: TEX.planks(), side: T.DoubleSide, color: 0x998877 }), sg * w / 2, 0, 0); g.rotation.y = Math.PI / 2; roof.add(g); }
    roof.position.set(x, y + h, z); this.root.add(roof);
    for (const sg of [-1, 1]) { const win = mesh(new T.PlaneGeometry(0.9, 0.8), M.glow(o.lit ? 0xffb050 : 0x05070a), 0, 0, 0, false); if (side === 'e' || side === 'w') { win.position.set(x + sg * 1.2, y + 1.6, z + d / 2 + 0.17); } else { win.position.set(x + w / 2 + 0.17, y + 1.6, z + sg * 1.2); win.rotation.y = Math.PI / 2; } this.root.add(win); }
    const dx = side === 'e' ? x + w / 2 : side === 'w' ? x - w / 2 : x, dz = side === 's' ? z + d / 2 : side === 'n' ? z - d / 2 : z;
    const horiz = side === 'n' || side === 's';
    const step = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
    this.clear(x + step[0] * (w / 2 + 2), z + step[1] * (d / 2 + 2), 2.2);
    this.rooms.push({ x, z, w, d, top: y + h - 0.15 });
    return { x, z, w, d, y: y + 0.08, doorX: dx, doorZ: dz, horiz, out: [dx + step[0] * 1.6, dz + step[1] * 1.6], inside: [dx - step[0] * 1.6, dz - step[1] * 1.6] };
  }
  /* a solid door that open() removes from collision and swings aside */
  door(x, z, horiz, o = {}) {
    const w = o.w || 2.3, h = o.h || 2.3, y = o.y === undefined ? this.heightAt(x, z) : o.y;
    const pivot = new T.Group(); pivot.position.set(horiz ? x - w / 2 : x, y, horiz ? z : z - w / 2);
    const leaf = box(horiz ? w : 0.16, h, horiz ? 0.16 : w, o.mat || M.darkwood(), horiz ? w / 2 : 0, h / 2, horiz ? 0 : w / 2);
    pivot.add(leaf); this.root.add(pivot);
    const col = this.boxCol(x, z, horiz ? w : 0.3, horiz ? 0.3 : w, y - 0.5, y + h);
    const door = { x, z, y, col, pivot, opened: false, target: 0, open: (instant) => { door.opened = true; col.off = true; door.target = -1.75; if (instant) pivot.rotation.y = -1.75; }, close: () => { door.opened = false; col.off = false; door.target = 0; } };
    this.spinners.push(dt => { pivot.rotation.y = FF.damp(pivot.rotation.y, door.target, 5, dt); });
    return door;
  }
  lamp(x, y, z, color, intensity, dist, o = {}) { const l = { x, y, z, color, intensity, dist, flicker: !!o.flicker, powered: !!o.powered }; this.lamps.push(l); return l; }
  ladder(x, z, y0, y1) {
    const g = group(box(0.1, y1 - y0 + 0.6, 0.1, M.darkwood(), -0.4, (y1 - y0 + 0.6) / 2, 0), box(0.1, y1 - y0 + 0.6, 0.1, M.darkwood(), 0.4, (y1 - y0 + 0.6) / 2, 0));
    for (let h = 0.35; h < y1 - y0; h += 0.45) g.add(box(0.8, 0.07, 0.07, M.wood(), 0, h, 0));
    g.position.set(x, y0, z); this.root.add(g);
    (this.ladders || (this.ladders = [])).push({ x, z, y0, y1 });
  }
  /* physics props: can be shoved by the player */
  prop(kind, x, z) {
    const m = models[kind](); this.add(m, x, z);
    const c = { type: 'circle', x, z, r: kind === 'crate' ? 0.55 : 0.42, y0: this.heightAt(x, z) - 1, y1: this.heightAt(x, z) + 1, nav: false, dynamic: true };
    this.colliders.push(c);
    this.dynamics.push({ m, c, vx: 0, vz: 0 });
    return m;
  }

  /* ----- interiors from an ASCII map: '#' wall, '.' floor, ' ' void ----- */
  interior(map, cell, o = {}) {
    const rows = map.length, cols = Math.max(...map.map(r => r.length)), h = o.h || 3.6;
    const ox = -cols * cell / 2, oz = -rows * cell / 2;
    const at = (c, r) => [ox + (c + 0.5) * cell, oz + (r + 0.5) * cell];
    this.half = Math.max(cols, rows) * cell / 2 + 2; this.theme.size = this.half * 2;
    const walls = [], floors = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ch = map[r][c] || ' ', [x, z] = at(c, r);
      if (ch === '#') { walls.push([x, z]); this.boxCol(x, z, cell, cell, -1, h); this.mapShapes.push({ type: 'wall', x, z, w: cell, d: cell }); }
      else if (ch !== ' ') floors.push([x, z]);
    }
    const inst = (geo, material, list, y) => { const im = new T.InstancedMesh(geo, material, list.length), d = new T.Object3D(); list.forEach((p, i) => { d.position.set(p[0], y, p[1]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.receiveShadow = true; im.frustumCulled = false; this.root.add(im); };
    const wg = new T.BoxGeometry(cell, h, cell); uvScale(wg, cell / 3, h / 3);
    inst(wg, o.wall || M.concrete(), walls, h / 2);
    const fg = new T.PlaneGeometry(cell, cell); fg.rotateX(-Math.PI / 2); uvScale(fg, cell / 3, cell / 3);
    inst(fg, o.floor || M.metal(), floors, 0);
    const cg = new T.PlaneGeometry(cell, cell); cg.rotateX(Math.PI / 2); uvScale(cg, cell / 3, cell / 3);
    inst(cg, o.ceil || M.concrete(), floors, h);
    this.ceiling = h;
    return { at };
  }

  /* ----- sky, light, weather ----- */
  buildSky() {
    const sc = this.scene;
    this.hemi = new T.HemisphereLight(0x8899aa, 0x223322, 0.6); this.root.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffffff, 1); this.root.add(this.sun, this.sun.target);
    const q = FF.save.settings.quality;
    if (q !== 'low' && !this.theme.indoor) {
      this.sun.castShadow = true; const s = q === 'high' ? 4096 : 2048; this.sun.shadow.mapSize.set(s, s);
      const c = this.sun.shadow.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.near = 1; c.far = 110; this.sun.shadow.bias = -0.0015;
    }
    sc.fog = new T.FogExp2(0x223038, this.fogDensity);
    this.skyU = { top: { value: new T.Color() }, bot: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, 1, 0) }, night: { value: 0 }, sunCol: { value: new T.Color() } };
    const sky = new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }',
      fragmentShader: 'uniform vec3 top,bot,sunDir,sunCol; uniform float night; varying vec3 vD; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} void main(){ vec3 d=normalize(vD); float k=pow(max(d.y,0.0),0.55); vec3 c=mix(bot,top,k); float s=max(dot(d,sunDir),0.0); c+=sunCol*(pow(s,600.0)*1.6+pow(s,12.0)*0.22); if(night>0.1&&d.y>0.05){ vec3 cell=floor(d*260.0); if(h(cell)>0.9965) c+=vec3(night*h(cell+1.0)); } gl_FragColor=vec4(c,1.0); }'
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; this.sky = sky; this.root.add(sky);
    // rain streaks that follow the camera
    const n = FF.isTouch ? 500 : q === 'low' ? 700 : 2200, pos = new Float32Array(n * 6);
    this.drops = []; for (let i = 0; i < n; i++) this.drops.push([(Math.random() - 0.5) * 36, Math.random() * 18, (Math.random() - 0.5) * 36]);
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.rainMesh = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.38 }));
    this.rainMesh.frustumCulled = false; this.root.add(this.rainMesh);
    this.applyTime();
  }
  applyTime() {
    if (this.theme.indoor) {
      this.hemi.color.set(this.power ? 0x9fb0b8 : 0x39424c); this.hemi.groundColor.set(0x1a1d20);
      this.hemi.intensity = this.power ? 0.55 : 0.24; this.sun.intensity = 0;
      this.scene.fog.color.set(0x05080a); this.scene.fog.density = this.fogDensity;
      this.sky.visible = false; this.night = 1; return;
    }
    const keys = [ // hour, zenith, horizon, sun colour, sun, ambient
      [0, 0x050a18, 0x152233, 0x8aa4d8, 0.34, 0.5], [5, 0x0c1530, 0x2a3048, 0x8aa4d8, 0.3, 0.5], [6.5, 0x3a5080, 0xd08a68, 0xffb070, 0.7, 0.6],
      [9, 0x4a80b8, 0xb8ccd4, 0xfff0d0, 1.15, 0.75], [15, 0x4478b0, 0xbac8cc, 0xffeccc, 1.15, 0.75], [18, 0x35406e, 0xd8784a, 0xff9050, 0.85, 0.6],
      [19.5, 0x151c3a, 0x4a3450, 0xb07888, 0.4, 0.52], [21, 0x050a18, 0x152233, 0x8aa4d8, 0.34, 0.5], [24, 0x050a18, 0x152233, 0x8aa4d8, 0.34, 0.5]];
    const t = ((this.time % 24) + 24) % 24; let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], k = (t - a[0]) / (b[0] - a[0]);
    const lerpC = (o, p, q) => o.set(p).lerp(tmp.set(q), k);
    const tmp = this._tmp || (this._tmp = new T.Color());
    lerpC(this.skyU.top.value, a[1], b[1]); lerpC(this.skyU.bot.value, a[2], b[2]); lerpC(this.skyU.sunCol.value, a[3], b[3]);
    const storm = this.rain * 0.65;
    this.skyU.top.value.lerp(tmp.set(0x10161c), storm); this.skyU.bot.value.lerp(tmp.set(0x3a444c), storm);
    if (this.theme.tint) { this.skyU.top.value.lerp(tmp.set(this.theme.tint), 0.45); this.skyU.bot.value.lerp(tmp.set(this.theme.tint), 0.35); }
    const night = t < 5.5 || t > 20 ? 1 : t < 7 ? (7 - t) / 1.5 : t > 18.5 ? (t - 18.5) / 1.5 : 0;
    this.night = night; this.skyU.night.value = night * (1 - this.rain);
    const ang = (t - 6) / 12 * Math.PI, up = night > 0.7 ? 0.7 : Math.max(0.18, Math.sin(ang));
    this.sunDir = this.sunDir || new T.Vector3();
    this.sunDir.set(night > 0.7 ? -0.4 : Math.cos(ang) * 0.9, up, 0.35).normalize(); this.skyU.sunDir.value.copy(this.sunDir);
    this.sun.color.copy(this.skyU.sunCol.value);
    this.sun.intensity = FF.lerp(a[4], b[4], k) * (1 - storm * 0.6) + this.flash * 2.5;
    this.hemi.color.copy(this.skyU.bot.value).lerp(tmp.set(0x9bb0c8), 0.55); this.hemi.groundColor.set(0x2b2a1c);
    this.hemi.intensity = FF.lerp(a[5], b[5], k) + this.flash * 2;
    this.scene.fog.color.copy(this.skyU.bot.value).multiplyScalar(0.85 + this.flash);
    this.scene.fog.density = this.fogDensity * (this.theme.indoor || FF.isTouch ? 1 : 0.55);
    for (const w of this.waters) w.mesh.material.uniforms.uSky.value.copy(this.skyU.bot.value);
  }
  update(dt, cam, focus) {
    if (this.veg) for (const v of this.veg) v.im.visible = Math.hypot(v.x - cam.position.x, v.z - cam.position.z) < v.far;
    uTime.value += dt; uWind.value = 0.4 + this.wind * (1 + 0.5 * Math.sin(uTime.value * 0.7));
    this.time += dt * this.theme.timeSpeed;
    for (const w of this.waters) w.mesh.material.uniforms.uT.value = uTime.value;
    for (const f of this.spinners) f(dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.rain > 0.5 && !this.theme.indoor && (this.nextBolt -= dt) <= 0) { this.nextBolt = 6 + Math.random() * 8; this.flash = 1; setTimeout(() => FF.audio.sfx('thunder'), 500 + Math.random() * 1200); }
    this.applyTime();
    this.sky.position.copy(cam.position);
    this.sun.target.position.set(focus.x, focus.y, focus.z);
    if (this.sunDir) this.sun.position.set(focus.x + this.sunDir.x * 50, focus.y + this.sunDir.y * 50, focus.z + this.sunDir.z * 50);
    this.rainMesh.visible = this.rain > 0.03 && !this.theme.indoor;
    if (this.rainMesh.visible) {
      const p = this.rainMesh.geometry.attributes.position.array, n = Math.floor(this.drops.length * Math.min(1, this.rain)), slant = this.wind * 0.12;
      for (let i = 0; i < n; i++) {
        const d = this.drops[i]; d[1] -= dt * 22; d[0] += dt * slant * 22; if (d[1] < 0) { d[1] += 18; d[0] = (Math.random() - 0.5) * 36; }
        const x = cam.position.x + d[0], y = cam.position.y - 6 + d[1], z = cam.position.z + d[2], o = i * 6;
        p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x - slant * 0.55; p[o + 4] = y + 0.55; p[o + 5] = z;
      }
      this.rainMesh.geometry.setDrawRange(0, n * 2); this.rainMesh.geometry.attributes.position.needsUpdate = true;
    }
    for (const d of this.dynamics) {
      if (Math.abs(d.vx) + Math.abs(d.vz) < 0.02) continue;
      const [x, z] = this.resolve(d.c.x + d.vx * dt, d.c.z + d.vz * dt, d.c.r, this.heightAt(d.c.x, d.c.z), 1, 0.2);
      d.c.x = x; d.c.z = z; d.c.y0 = this.heightAt(x, z) - 1; d.c.y1 = d.c.y0 + 2; d.m.position.set(x, this.heightAt(x, z), z);
      d.vx *= Math.exp(-4 * dt); d.vz *= Math.exp(-4 * dt);
    }
  }
}

FF.World = World; FF.models = models; FF.mats = M; FF.geo = { mesh, box, cyl, group, signPlane, symbolTex, canvasTex, uvScale };
})();
