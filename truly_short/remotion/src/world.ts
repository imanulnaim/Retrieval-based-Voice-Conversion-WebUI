// The whole film as one three.js scene: a Terengganu fishing kampung on the beach (wooden stilt houses, palms,
// perahu boats, the sea, seven offshore islands) and, 400 m away, a Pulau Pinang street: the hotel of the
// cultural dinner between rows of colourful shophouses. update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri } from "./build";
import { ctex, rep, grassHD, waterNear, waterFar, cloudHD, roofHD, stoneHD } from "./paint";
import { woodWall, gablePanel, shutterWin, sand, paving, courtFacade, hull, plaster, sack } from "./paint2";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, ShotDef, camAt, kickAt, HOUSE, VER, COURT, ISLES, DIVE, SQUID, W, clamp01, smooth, V3 } from "./story";

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});

/** horizontal quad facing up at height y covering x0..x1, z0..z1, texture repeat (u, v) */
const quadUp = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const mtx = (x: number, y: number, z: number, ry = 0, s: V3 = [1, 1, 1]) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(...s));

type Mats = Record<string, THREE.Material>;
const M: Mats = {};
const mats = () => {
  if (M.grass) return M;
  M.grass = lam("grassHD", () => ({ map: grassHD() }));
  M.sand = lam("sandHD", () => ({ map: sand() }));
  M.pave = lam("paving", () => ({ map: paving() }));
  M.wall = lam("woodWall", () => ({ map: woodWall() }));
  M.wall2 = lam("woodWall2", () => ({ map: woodWall("#7d4e30") }));
  M.wood = lam("woodPlain", () => ({ color: "#8a5634" }));
  M.woodL = lam("woodLight", () => ({ color: "#c08a55" }));
  M.roof = lam("roofOrange", () => ({ map: roofHD("#b65a35"), side: THREE.DoubleSide }));
  M.roofG = lam("roofGreen", () => ({ map: roofHD("#2f7f62"), side: THREE.DoubleSide }));
  M.gable = lam("gable", () => ({ map: gablePanel(), side: THREE.DoubleSide }));
  M.win = lam("win", () => ({ map: shutterWin() }));
  M.stair = lam("stair", () => ({ map: stoneHD("stairHD", ["#e9e2d6", "#ddd5c8", "#f1ebe1", "#d6cdc0"], "#a89d8e") }));
  M.white = lam("whitePl", () => ({ map: plaster("white", "#f1ede4") }));
  M.cream = lam("creamPl", () => ({ map: plaster("cream", "#eadfc7") }));
  M.grey = lam("greyPl", () => ({ map: plaster("grey", "#b9b4ad") }));
  M.facade = lam("courtFacade", () => ({ map: courtFacade() }));
  M.gold = lam("gold", () => ({ color: "#d9b44a" }));
  M.trunk = lam("trunk", () => ({ color: "#9a7a58" }));
  M.frond = lam("frond", () => ({ color: "#4f9a3c", side: THREE.DoubleSide }));
  M.frond2 = lam("frond2", () => ({ color: "#66ad45", side: THREE.DoubleSide }));
  M.leaf = lam("leaf", () => ({ color: "#5aa346" }));
  M.iron = lam("iron", () => ({ color: "#3d414c" }));
  M.red = lam("redPaint", () => ({ color: "#c2453f" }));
  M.tyre = lam("tyre", () => ({ color: "#2a2a30" }));
  M.blue = lam("bluePaint", () => ({ color: "#3b6fb5" }));
  M.sack = lam("sack", () => ({ map: sack() }));
  M.coconut = lam("coconut", () => ({ color: "#7a5a2a" }));
  return M;
};

// ---------------- builders ----------------
/** pitched roof over a w x d footprint centred at (cx, cz), eaves at y, ridge h higher, ridge along x */
const gableRoof = (b: Batch, cx: number, cz: number, w: number, d: number, y: number, h: number, roofM: THREE.Material, gableM: THREE.Material, over = 0.7) => {
  const x0 = cx - w / 2 - over, x1 = cx + w / 2 + over, z0 = cz - d / 2 - over, z1 = cz + d / 2 + over, ry = y + h;
  const u = (x1 - x0) / 3, v = Math.hypot(h, d / 2 + over) / 3;
  b.add(quad(V(x0, y - 0.25, z0), V(x1, y - 0.25, z0), V(x1, ry, cz), V(x0, ry, cz), u, v), roofM);
  b.add(quad(V(x1, y - 0.25, z1), V(x0, y - 0.25, z1), V(x0, ry, cz), V(x1, ry, cz), u, v), roofM);
  for (const x of [cx - w / 2 - 0.15, cx + w / 2 + 0.15]) {
    const g = tri(V(x, y, cz - d / 2 - 0.1), V(x, y, cz + d / 2 + 0.1), V(x, ry - 0.08, cz));
    b.add(g, gableM);
  }
  b.add(boxGeo(V(x0 - 0.1, ry - 0.05, cz - 0.09), V(x1 + 0.1, ry + 0.14, cz + 0.09)), M.wood); // ridge board
};
/** Terengganu stilt house: posts, floor at VER, walls, front veranda (serambi), roof, stairs at the left of the veranda */
const kampungHouse = (b: Batch, cx: number, cz: number, ry: number, w: number, d: number, wallM: THREE.Material, stairs = true) => {
  const g = new Batch(), wh = 2.5, fy = VER;
  // posts
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) for (const z of [-d / 2 - 2.6, -d / 2, 0, d / 2])
    g.add(boxGeo(V(x - 0.11, 0, z - 0.11), V(x + 0.11, fy + (z < -d / 2 ? 2.4 : wh), z + 0.11)), M.wood);
  // floor + veranda floor
  g.add(boxGeo(V(-w / 2 - 0.1, fy - 0.15, -d / 2), V(w / 2 + 0.1, fy, d / 2)), M.wood);
  g.add(boxGeo(V(-w / 2 + 0.6, fy - 0.15, -d / 2 - 2.7), V(w / 2 - 0.6, fy, -d / 2)), M.woodL);
  // walls (front with a door and two windows)
  g.add(boxGeo(V(-w / 2, fy, -d / 2), V(w / 2, fy + wh, d / 2), 2), wallM);
  g.add(quad(V(-0.55, fy, -d / 2 - 0.02), V(0.55, fy, -d / 2 - 0.02), V(0.55, fy + 2.0, -d / 2 - 0.02), V(-0.55, fy + 2.0, -d / 2 - 0.02)), M.wood);
  for (const x of [-w / 2 + 1.3, w / 2 - 1.3]) g.add(quad(V(x - 0.5, fy + 0.8, -d / 2 - 0.03), V(x + 0.5, fy + 0.8, -d / 2 - 0.03), V(x + 0.5, fy + 2.0, -d / 2 - 0.03), V(x - 0.5, fy + 2.0, -d / 2 - 0.03)), M.win);
  // veranda rails (sides only, so the lens sees in), veranda roof
  for (const s of [-1, 1]) g.add(boxGeo(V(s * (w / 2 - 0.6) - 0.05, fy, -d / 2 - 2.7), V(s * (w / 2 - 0.6) + 0.05, fy + 0.85, -d / 2)), M.woodL);
  gableRoof(g, 0, 0, w, d, fy + wh, 2.6, M.roof, M.gable);
  g.add(quad(V(-w / 2 + 0.3, fy + 2.35, -d / 2 - 3.1), V(w / 2 - 0.3, fy + 2.35, -d / 2 - 3.1), V(w / 2 - 0.3, fy + 2.6, -d / 2 + 0.05), V(-w / 2 + 0.3, fy + 2.6, -d / 2 + 0.05), 3, 1), M.roof);
  // tiled stairs (Terengganu / Melaka style) down from the veranda's left front
  if (stairs) for (let i = 0; i < 6; i++) {
    const yy = (fy * (6 - i)) / 6, z = -d / 2 - 2.7 - 0.32 * (i + 1);
    g.add(boxGeo(V(-w / 2 + 0.7, 0, z), V(-w / 2 + 1.9, yy, z + 0.33), 0.5), M.stair);
  }
  // merge into the parent batch, rotated and placed
  const grp = new THREE.Group();
  g.build(grp, true);
  grp.position.set(cx, 0, cz); grp.rotation.y = ry; grp.updateMatrixWorld(true);
  for (const m of grp.children) { const mesh = m as THREE.Mesh; b.add(mesh.geometry, mesh.material as THREE.Material, grp.matrixWorld); }
};
/** coconut palm: curved trunk tube + drooping fronds + a coconut cluster */
const palm = (b: Batch, x: number, z: number, h: number, lean: number, yaw: number, seed: number) => {
  const dir = V(Math.cos(yaw), 0, Math.sin(yaw));
  const pts = [0, 0.33, 0.66, 1].map((k) => V(x, 0, z).addScaledVector(dir, lean * k * k).add(V(0, h * k, 0)));
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunk = new THREE.TubeGeometry(curve, 16, 0.17, 7, false);
  const pos = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { // taper
    const y = pos.getY(i), k = 1 - 0.35 * (y / h), c = curve.getPointAt(Math.min(1, Math.max(0, y / h)));
    pos.setX(i, c.x + (pos.getX(i) - c.x) * k); pos.setZ(i, c.z + (pos.getZ(i) - c.z) * k);
  }
  b.add(trunk, M.trunk);
  const top = pts[3];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seed, L = 3.1 + 0.5 * Math.sin(seed * 7 + i), droop = 1.4 + 0.5 * Math.cos(seed + i * 3);
    const d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x);
    const n = 8, verts: number[] = [], uv: number[] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, wdt = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.05;
      const c = top.clone().addScaledVector(d, L * t).add(V(0, 0.5 * t - droop * t * t, 0));
      const l = c.clone().addScaledVector(side, wdt), r = c.clone().addScaledVector(side, -wdt).add(V(0, -0.12 * t, 0));
      verts.push(l.x, l.y, l.z, r.x, r.y, r.z); uv.push(0, t, 1, t);
    }
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let k = 0; k < n; k++) { const a0 = k * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, i % 2 ? M.frond : M.frond2);
  }
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + seed; b.add(new THREE.SphereGeometry(0.16, 8, 6), M.coconut, mtx(top.x + 0.22 * Math.cos(a), top.y - 0.3, top.z + 0.22 * Math.sin(a))); }
};
/** round tropical tree (rain tree / ketapang): trunk + clustered spheres */
const roundTree = (b: Batch, x: number, z: number, h: number, seed: number) => {
  b.add(new THREE.CylinderGeometry(0.2, 0.3, h * 0.55, 8), M.trunk, mtx(x, h * 0.275, z));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.9 + seed, r = 1.1 + 0.4 * Math.sin(seed + i);
    b.add(new THREE.SphereGeometry(r, 14, 10), M.leaf, mtx(x + 1.0 * Math.cos(a), h * 0.62 + 0.5 * Math.sin(a * 2), z + 1.0 * Math.sin(a)));
  }
  b.add(new THREE.SphereGeometry(1.5, 14, 10), M.leaf, mtx(x, h * 0.78, z));
};
/** perahu: side profile with high bow and stern, extruded across */
const perahu = (b: Batch, x: number, z: number, yaw: number, a: string, c: string) => {
  const s = new THREE.Shape();
  s.moveTo(-3.2, 1.25); s.quadraticCurveTo(-2.7, 0.3, -1.6, 0.05); s.lineTo(1.6, 0.05); s.quadraticCurveTo(2.7, 0.3, 3.4, 1.45);
  s.lineTo(3.0, 1.5); s.quadraticCurveTo(2.3, 0.8, 1.6, 0.75); s.lineTo(-1.6, 0.75); s.quadraticCurveTo(-2.4, 0.8, -2.9, 1.3); s.lineTo(-3.2, 1.25);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -0.65);
  const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 3.3) / 6.7, p.getY(i) / 1.5);
  const hm = lam("hull" + a + c, () => ({ map: hull(a, c) }));
  b.add(g, hm, mtx(x, 0, z, yaw));
  b.add(boxGeo(V(-1.5, 0.3, -0.6), V(1.5, 0.4, 0.6)), M.woodL, mtx(x, 0, z, yaw)); // floor boards
};
const motorbike = (b: Batch, x: number, z: number, yaw: number) => {
  const m = (dx: number, dy: number, dz: number) => mtx(x, 0, z, yaw).multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz));
  for (const dx of [-0.62, 0.62]) b.add(new THREE.TorusGeometry(0.28, 0.08, 8, 18), M.tyre, m(dx, 0.36, 0));
  b.add(boxGeo(V(-0.55, 0.45, -0.12), V(0.45, 0.62, 0.12)), M.red, m(0, 0, 0));
  b.add(boxGeo(V(-0.6, 0.66, -0.15), V(0.05, 0.78, 0.15)), M.tyre, m(0, 0, 0));
  b.add(boxGeo(V(0.35, 0.55, -0.1), V(0.55, 1.05, 0.1)), M.red, m(0, 0, 0));
  b.add(boxGeo(V(0.45, 1.02, -0.38), V(0.53, 1.07, 0.38)), M.iron, m(0, 0, 0));
};

const tourSign = () => ctex("tourSign", 2048, 256, (g) => {
  g.fillStyle = "#c23a6e"; g.fillRect(0, 0, 2048, 256);
  g.strokeStyle = "#f2d57a"; g.lineWidth = 12; g.strokeRect(14, 14, 2020, 228);
  g.fillStyle = "#fff4d6"; g.font = "bold 132px DejaVu Sans, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("TRULY TERENGGANU TOUR", 1024, 136);
});
const SH_COLS = ["#f2d27a", "#9fd6c2", "#f3a9a0", "#a9c6ee", "#f6e7c8", "#c7b2e6", "#f7b977", "#b9dc94"];
/** Penang shophouse: two storeys, five-foot-way arcade, shuttered windows, pitched roof; front faces -z at z0 */
const shophouse = (b: Batch, x0: number, z0: number, w: number, i: number) => {
  const col = SH_COLS[i % SH_COLS.length], wm = lam("sh" + col, () => ({ map: plaster("sh" + col, col) })), d = 9, h = 7.4;
  b.add(boxGeo(V(x0, 0, z0), V(x0 + w, h, z0 + d), 2), wm);
  for (const x of [x0 + 0.15, x0 + w - 0.15]) b.add(boxGeo(V(x - 0.18, 0, z0 - 1.6), V(x + 0.18, 3.4, z0 - 1.25)), wm); // arcade piers
  b.add(boxGeo(V(x0, 3.4, z0 - 1.7), V(x0 + w, 3.9, z0)), wm);
  b.add(quadUp(x0, x0 + w, z0 - 1.7, z0, 1, 1, 0.13), M.stair);
  for (const k of [0.28, 0.72]) { const x = x0 + w * k; b.add(quad(V(x - 0.55, 4.5, z0 - 0.03), V(x + 0.55, 4.5, z0 - 0.03), V(x + 0.55, 6.3, z0 - 0.03), V(x - 0.55, 6.3, z0 - 0.03)), M.win); }
  b.add(quad(V(x0 + w / 2 - 0.8, 0, z0 - 0.02), V(x0 + w / 2 + 0.8, 0, z0 - 0.02), V(x0 + w / 2 + 0.8, 2.6, z0 - 0.02), V(x0 + w / 2 - 0.8, 2.6, z0 - 0.02)), M.wood);
  gableRoof(b, x0 + w / 2, z0 + d / 2, w, d, h, 1.8, M.roof, wm, 0.25);
};
/** offshore island: sandy rim, green dome, a few palms (own group so it can rise in the hook) */
const island = (r: number, h: number, seed: number) => {
  const b = new Batch(), g = new THREE.Group();
  const rim = new THREE.CylinderGeometry(r * 1.08, r * 1.15, 0.8, 28); b.add(rim, M.sand, mtx(0, 0.0, 0));
  const dome = new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, h / r, 0.8);
  b.add(dome, M.leaf, mtx(0, 0.2, 0));
  for (let i = 0; i < 5; i++) { const a = seed + i * 1.3; palm(b, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.75, 6 + (i % 3), 1.2, a, seed + i); }
  b.build(g);
  return g;
};

// ---------------- the world ----------------
export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial; private sky: THREE.Mesh;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private isles: THREE.Group[] = [];
  private glow: THREE.MeshBasicMaterial;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root;
    mats();
    // ---- sky ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 140 + (i % 4) * 30;
      m.position.set(200 + Math.cos(a) * d, 110 + (i % 4) * 36, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }

    // ---- ground: grass, beach, plaza ----
    const b = new Batch();
    b.add(quadUp(-700, 900, -14, 700, 400, 178.5), M.grass);
    b.add(quadUp(-700, 360, -46, -12, 265, 8.5, 0.01), M.sand);
    b.add(quadUp(330, 470, -16, 22.5, 35, 10, 0.012), M.pave);
    b.add(quadUp(330, 470, 9.6, 14.6, 1, 1, 0.016), lam("asphalt", () => ({ color: "#4a4a55" })));
    for (let x = 332; x < 470; x += 4) b.add(quadUp(x, x + 2, 12.0, 12.2, 1, 1, 0.02), lam("roadLine", () => ({ color: "#f4f1ea" })));
    // ---- the sea (own mesh, drifting marks) ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", WATER_DECL).replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "sea1";
    const wm = new THREE.Mesh(quadUp(-1100, 1100, -1100, -40, 1, 1, -0.05), waterM);
    wm.receiveShadow = true; R.add(wm);
    // foam line where the sea meets the sand
    b.add(quadUp(-700, 360, -41.2, -39.6, 1, 1, 0.02), lam("foam", () => ({ color: "#f4f8fa" })));

    // ---- kampung ----
    kampungHouse(b, HOUSE[0], HOUSE[2], 0, 9, 7, M.wall);
    kampungHouse(b, -15, 10, 0.25, 8, 6, M.wall2);
    kampungHouse(b, 16, 13, -0.3, 8, 6.5, M.wall2);
    kampungHouse(b, -28, 18, 0.1, 7, 6, M.wall);
    kampungHouse(b, 30, 24, -0.15, 9, 7, M.wall);
    // low table, rice sack and a tin on the veranda
    b.add(boxGeo(V(-0.2, VER, 1.8), V(0.7, VER + 0.32, 2.4)), M.woodL);
    b.add(new THREE.CylinderGeometry(0.22, 0.27, 0.5, 10), M.sack, mtx(1.15, VER + 0.25, 2.25));
    motorbike(b, 3.8, -0.4, 0.4);
    perahu(b, -10, -29.5, 1.45, "#2f6fb5", "#e2453c");
    perahu(b, 6, -31, 1.7, "#e8c45a", "#2f8f5a");
    perahu(b, 18, -33, 1.5, "#c2453f", "#3b6fb5");
    const palms: [number, number, number, number][] = [[-7, -4, 9, 1.8], [8.5, -9.5, 10, -2.2], [-13, -18, 11, 2.4], [13, -20, 9.5, -1.4], [-22, -6, 10, 1.1],
      [24, -4, 11, -1.9], [-4, 18, 12, 0.9], [9, 22, 10.5, -0.7], [-34, 4, 9.5, 1.5], [36, 6, 10, -1.2], [-2, -24, 8.5, 2.9], [27, -22, 9, -2.7]];
    palms.forEach(([x, z, h, yaw], i) => palm(b, x, z, h, 1.3 + (i % 3) * 0.4, yaw, i * 1.3));
    perahu(b, DIVE[0], DIVE[2], 1.5, "#f4f1ea", "#2f6fb5");
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), M.iron, mtx(DIVE[0] + 1.4, 1.2, DIVE[2]));
    const flagM = lam("diveFlag", () => ({ map: ctex("diveFlag", 128, 96, (g) => { g.fillStyle = "#d23c36"; g.fillRect(0, 0, 128, 96); g.strokeStyle = "#fff"; g.lineWidth = 18; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 96); g.stroke(); }), side: THREE.DoubleSide }));
    b.add(quad(V(DIVE[0] + 1.4, 1.5, DIVE[2]), V(DIVE[0] + 2.1, 1.5, DIVE[2]), V(DIVE[0] + 2.1, 2.0, DIVE[2]), V(DIVE[0] + 1.4, 2.0, DIVE[2])), flagM);
    perahu(b, SQUID[0], SQUID[2], 1.55, "#2f8f5a", "#e8c45a");
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M.iron, mtx(SQUID[0] - 1.2, 1.5, SQUID[2]));
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M.iron, mtx(SQUID[0] + 1.2, 1.5, SQUID[2]));
    b.add(boxGeo(V(SQUID[0] - 1.25, 2.55, SQUID[2] - 0.03), V(SQUID[0] + 1.25, 2.62, SQUID[2] + 0.03)), M.iron);
    for (const [x, z, r, h] of ISLES) { const g = island(r, h, x * 0.1); g.position.set(x, 0, z); R.add(g); this.isles.push(g); }

    // ---- Pulau Pinang: the hotel (cultural dinner) between shophouse rows ----
    const [cx, , cz] = COURT, fz = cz - 8; // front face
    b.add(boxGeo(V(cx - 15, 0, fz), V(cx + 15, 1.2, cz + 8)), M.stair); // plinth
    b.add(boxGeo(V(cx - 14, 1.2, fz + 0.4), V(cx + 14, 9.5, cz + 7.6), 4), M.white);
    b.add(quad(V(cx - 14, 2.2, fz + 0.35), V(cx + 14, 2.2, fz + 0.35), V(cx + 14, 9.2, fz + 0.35), V(cx - 14, 9.2, fz + 0.35)), M.facade);
    for (const x of [-4.2, -1.4, 1.4, 4.2]) b.add(new THREE.CylinderGeometry(0.38, 0.42, 6.2, 16), M.white, mtx(cx + x, 4.3, fz - 2.6));
    b.add(boxGeo(V(cx - 5.2, 7.4, fz - 3.3), V(cx + 5.2, 8.6, fz + 0.4)), M.white);
    b.add(boxGeo(V(cx - 5.4, 8.6, fz - 3.5), V(cx + 5.4, 8.8, fz + 0.4)), M.gold);
    const signM = new THREE.MeshBasicMaterial({ map: tourSign(), toneMapped: true });
    const sign = new THREE.Mesh(quad(V(cx - 4.6, 7.55, fz - 3.32), V(cx + 4.6, 7.55, fz - 3.32), V(cx + 4.6, 8.45, fz - 3.32), V(cx - 4.6, 8.45, fz - 3.32)), signM);
    sign.layers.set(NOINK); R.add(sign);
    b.add(quadUp(cx - 5.2, cx + 5.2, fz - 3.3, fz + 0.4, 3, 1, 1.21), M.stair);
    this.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color("#6b4a2e") });
    const door = new THREE.Mesh(quad(V(cx - 1.3, 1.2, fz + 0.3), V(cx + 1.3, 1.2, fz + 0.3), V(cx + 1.3, 5.0, fz + 0.3), V(cx - 1.3, 5.0, fz + 0.3)), this.glow);
    R.add(door);
    for (let i = 0; i < 4; i++) b.add(boxGeo(V(cx - 5.6 - i * 0.3, 0, fz - 3.3 - 0.4 * (4 - i)), V(cx + 5.6 + i * 0.3, 0.3 * (i + 1), fz - 3.3)), M.stair);
    const pyr = (y: number, r: number, h: number) => { const g = new THREE.ConeGeometry(r, h, 4, 1, true); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.62); b.add(g, M.roofG, mtx(cx, y + h / 2, cz)); };
    pyr(9.5, 21.5, 4.2); pyr(12.6, 11.5, 3.6);
    b.add(boxGeo(V(cx - 26, 0, cz - 4), V(cx - 15, 6, cz + 8), 4), M.cream);
    b.add(boxGeo(V(cx + 15, 0, cz - 4), V(cx + 26, 6, cz + 8), 4), M.cream);
    gableRoof(b, cx - 20.5, cz + 2, 11, 12, 6, 2.6, M.roofG, M.white);
    gableRoof(b, cx + 20.5, cz + 2, 11, 12, 6, 2.6, M.roofG, M.white);
    for (let i = 0; i < 8; i++) { shophouse(b, 335 + i * 4.6, 23, 4.6, i); shophouse(b, 428 + i * 4.6, 23, 4.6, i + 3); }
    for (const [x, z] of [[-30, 12], [30, 12], [-36, -10], [36, -8]] as const) roundTree(b, cx + x, z, 7.5, x + z);
    for (const x of [-12, 12, -24, 24, -36, 36]) palm(b, cx + x, 17, 9, 0.6, x * 0.2, x);
    b.build(R);
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    // ---- camera (+ impact kick) ----
    const c = camAt(id, f), kick = kickAt(f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look[0], c.look[1] + kick * 3, c.look[2]); cam.rotateZ(c.roll + kick);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot ----
    const sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 60);
    if (s.scene === "coast" || s.scene === "isles" || s.scene === "dive") Rr = 60;
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar + 120;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i]; m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    const Wt = this.WU, wc = K.water;
    untone(wc.near, Wt.wNearC.value); untone(wc.mid, Wt.wMidC.value); untone(wc.far, Wt.wFarC.value);
    untone(wc.crest, Wt.wCrest.value); untone(wc.trough, Wt.wTrough.value); untone(wc.glint, Wt.wGlint.value);
    Wt.wShade.value.set(...wc.shade); Wt.wTime.value = t;
    // ---- story props ----
    this.glow.color.set(s.light === "golden" ? new THREE.Color(2.4, 1.8, 1.0) : new THREE.Color("#6b4a2e"));
    // the seven islands rise one by one on "tujoh pulau"
    this.isles.forEach((g, i) => {
      const k = s.scene === "coast" ? 0 : s.scene === "isles" ? easeOutBack(clamp01((t - (W.n7 + 0.05 + i * 0.13)) / 0.45)) : 1;
      g.scale.set(1, Math.max(0.001, k), 1); g.visible = k > 0.002;
    });
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}

const easeOutBack = (u: number) => { const c = 1.7; return u <= 0 ? 0 : 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.0, 0.25 * wTime);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;

export { clamp01, rep };
