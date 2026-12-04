// Our cast as lit flat sprites in the 3D world (same machinery as the bridge short: canvas pool, lit cards,
// contact blobs, unlit effect cards on the NOINK layer). stage() lists every character and effect for a shot.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxPuff, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts, INK } from "./toon";
import { FPS, SHOTS, V3, W, clamp01, smooth, easeOut, KY_WALK, EX_WALK, SNEAK, VER, JAIL, STACK_A, TOWER_B, STACK_C } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;

// ---------------- cast ----------------
const KY: Outfit = { jacket: "#c25a7a", dress: "#c25a7a", pants: "#7a3a52", boots: "#5a3b2a", hat: "tudung", cap: "#3f8f86", skin: "#f2c39a", buttons: "#e8c45a" };
const EX: Outfit = { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#2a201a", moustache: "#2a201a", skin: "#d9a27a" };
const LAW: Outfit = { jacket: "#2a2d3a", pants: "#2a2d3a", boots: "#16171b", hat: "songkok", skin: "#e8b48a", buttons: "#f4f1ea" };
const JUDGE: Outfit = { jacket: "#1f1d24", pants: "#1f1d24", boots: "#16171b", hat: "songkok", skin: "#e0aa80", sash: "#2f8f5a", build: "stout", moustache: "#d8d4cc", buttons: "#e8c45a" };
const KID1: Outfit = { jacket: "#f4f1ea", pants: "#2f3b63", boots: "#3a2a22", hat: "hair", hair: "#2a201a", build: "kid", skin: "#f2c39a", buttons: "#c9ccd2" };
const KID2: Outfit = { jacket: "#3b6fb5", dress: "#3b6fb5", pants: "#2f3b63", boots: "#f4f1ea", hat: "tudung", cap: "#f4f1ea", build: "kid", skin: "#f5c9a0", buttons: "#f4f1ea" };
const KID3: Outfit = { jacket: "#f0b52c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "hair", hair: "#3a2a1e", build: "kid", skin: "#ecd0b6" };
const MOM = (i: number): Outfit => {
  const d = ["#c25a7a", "#5a8fc2", "#d9a441", "#7b5ac9", "#3f8f86", "#e2763c", "#5d9a4a", "#b5485a", "#4f6fb0", "#c97a9a"][i % 10];
  const tu = ["#f4f1ea", "#2f5f6a", "#e9cf8f", "#3a3550", "#f3a9bb", "#1f4f8a", "#efe2c8", "#6a2f4a", "#9fd0c8", "#38383f"][i % 10];
  return { jacket: d, dress: d, pants: "#3b3f52", boots: "#5a3b2a", hat: "tudung", cap: tu, skin: ["#f2c39a", "#e0aa80", "#f5c9a0", "#c99067"][i % 4], buttons: "#e8c45a" };
};
type Who = { i: number; o: Outfit; okey: string };
const WHO = { ky: { i: 1, o: KY, okey: "ky" }, ex: { i: 2, o: EX, okey: "ex" }, law: { i: 3, o: LAW, okey: "law" }, judge: { i: 4, o: JUDGE, okey: "judge" },
  k1: { i: 5, o: KID1, okey: "k1" }, k2: { i: 6, o: KID2, okey: "k2" }, k3: { i: 7, o: KID3, okey: "k3" } };
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
let SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
let LNAME: "day" | "golden" = "day";
const tmp = new THREE.Vector3();
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};
const FRONT = { side: false, mirror: false, fs: 1 };

// ---------------- blinks ----------------
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 600; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts = {}, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return { key, x, y, z, scale, mirror, draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)), size: [w, h, k] };
};

// ---------------- ground shadows ----------------
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- effect drawings ----------------
const TAU = Math.PI * 2;
/** the "fish-mouth" shoe: sole hanging open by `o` (0 shut .. 1 wide) */
const shoeFx = (p: Pen, o: number) => {
  const a = 0.5 * o; // radians the sole drops
  const hx = 70, hy = 210; // heel pivot
  const R = (x: number, y: number): [number, number] => [hx + (x - hx) * Math.cos(a) - (y - hy) * Math.sin(-a), hy + (x - hx) * Math.sin(a) + (y - hy) * Math.cos(-a)];
  p.poly([R(40, 205), R(470, 205), R(480, 230), R(40, 232)], "#6b4630", 7); // sole (drops open)
  p.poly([[40, 205], [60, 95], [150, 70], [260, 95], [400, 130], [470, 170], [470, 205]], "#2a2a2a", 8); // upper
  p.ell(170, 95, 55, 18, "#151515", 5);
  p.stroke([[110, 92], [230, 112]], 5, "#f4f1ea"); p.stroke([[120, 108], [240, 126]], 5, "#f4f1ea");
  if (o > 0.1) { const [tx, ty] = R(455, 212); p.ell(tx - 30, ty - 14 * o, 22, 10 * o, "#f2c39a", 4); } // toes peek out
};
const bubble = (p: Pen, inner: (p: Pen) => void) => {
  p.ell(260, 200, 220, 170, "#ffffff", 8);
  p.ell(110, 420, 34, 26, "#ffffff", 6); p.ell(60, 480, 18, 14, "#ffffff", 5);
  inner(p);
};
const coinRM = (p: Pen) => {
  p.ell(260, 200, 110, 110, "#e8c45a", 8); p.ell(260, 200, 82, 82, null, 5);
  p.stroke([[215, 250], [215, 150], [262, 150], [262, 198], [215, 198], [268, 252]], 9); // R
  p.stroke([[285, 252], [290, 150], [312, 210], [334, 150], [340, 252]], 9); // M
};
const scribble = (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 70; i++) { const a = i * 0.9; pts.push([260 + 120 * Math.sin(a * 1.3) * Math.cos(a * 0.37), 200 + 90 * Math.cos(a * 1.7) * Math.sin(a * 0.53)]); }
  p.stroke(pts, 7, "#3a3550");
};
const FOLD = ["#2f8f5a", "#3b6fb5", "#c2453f", "#d9a441"];
const folderFx = (p: Pen, c: string) => {
  p.poly([[30, 60], [120, 60], [140, 30], [230, 30], [230, 290], [30, 290]], c, 9);
  p.poly([[60, 110], [200, 110], [200, 140], [60, 140]], "#fbf8ef", 5);
  p.ell(130, 210, 34, 34, "#e8c45a", 6);
  p.stroke([[112, 210], [126, 226], [152, 194]], 8, "#ffffff");
};
const stampFx = (p: Pen) => { p.ell(200, 200, 170, 170, null, 22, 0, 360); p.stroke([[110, 205], [180, 270], [300, 130]], 30, "#d23c36"); };
const stampRing = (p: Pen) => { p.ell(200, 200, 168, 168, null, 0); p.arc(200, 200, 168, 168, 0, 360, 20, "#d23c36"); stampFx(p); };
const letterFx = (p: Pen) => {
  p.poly([[20, 40], [380, 40], [380, 260], [20, 260]], "#f3ead2", 9);
  p.poly([[20, 40], [200, 170], [380, 40]], null, 7);
  p.ell(200, 170, 34, 34, "#c2453f", 6);
};
const tallyFx = (p: Pen, n: number) => {
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5), k = i % 5, gx = 30 + (g % 3) * 150, gy = 40 + Math.floor(g / 3) * 130;
    if (k < 4) p.stroke([[gx + k * 26, gy], [gx + k * 26 + 4, gy + 90]], 9, "#2a2630");
    else p.stroke([[gx - 12, gy + 70], [gx + 100, gy + 20]], 9, "#2a2630");
  }
};
const tickFx = (p: Pen) => { p.ell(200, 200, 180, 180, "#3fae6a", 12); p.stroke([[110, 205], [180, 275], [300, 130]], 34, "#ffffff"); };
const sweatFx = (p: Pen) => { p.poly([[60, 10], [100, 90], [60, 120], [20, 90]], "#9fd4ff", 6); };
const qFx = (p: Pen) => { p.arc(150, 120, 70, 70, 200, 430, 22, "#3a3550"); p.stroke([[150, 190], [150, 230]], 22, "#3a3550"); p.dot(150, 285, 16, "#3a3550"); };
const heartFx = (p: Pen) => { p.ell(140, 140, 70, 70, "#e2453c", 8); p.ell(260, 140, 70, 70, "#e2453c", 8); p.poly([[78, 175], [200, 320], [322, 175]], "#e2453c", 8); p.ell(140, 140, 62, 62, "#e2453c", 0); p.ell(260, 140, 62, 62, "#e2453c", 0); };
void heartFx;

// ---------------- staging ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
const LEAD = 2 / FPS;
const after = (t: number, w: number) => t >= w - LEAD;
const pop = (t: number, t0: number, d = 0.25) => easeOut((t - t0 + LEAD) / d);
const fxAt = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, h: number, soft = false) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h, soft });
const burst = (out: Stage, t: number, t0: number, at: V3, size = 1.6, col = "#fff3b0") => {
  const u = (t - t0 + LEAD) / 0.4;
  if (u < 0 || u > 1) return;
  const uq = Math.round(u * 12) / 12;
  fxAt(out, `burst|${col}|${uq}`, 500, 500, (p) => fxBurst(p, uq, col), at, size, size);
};
const puff = (out: Stage, t: number, t0: number, at: V3, size = 1.4) => {
  const u = (t - t0 + LEAD) / 0.6;
  if (u < 0 || u > 1) return;
  const uq = Math.round(u * 15) / 15;
  fxAt(out, `puff|${uq}`, 300, 300, (p) => fxPuff(p, uq), at, size, size, true);
};
const stars = (out: Stage, t: number, at: V3, size = 0.9) => { const uq = Math.round(((t * 1.2) % 1) * 12) / 12; fxAt(out, `stars|${uq}`, 420, 220, (p) => fxStars(p, uq), at, size, size * 0.52); };
const walkPh = (t: number, rate = 1) => ((t * rate) % 1 + 1) % 1;

const add = (out: Stage, cam: CamInfo, who: Who, at: V3, fo: FrontOpts, t: number, opt: { view?: { side: boolean; mirror: boolean; fs?: number }; so?: SideOpts; scale?: number; noBlob?: boolean } = {}) => {
  const view = opt.view ?? FRONT;
  const pl = person(cam, who, at[0], at[1], at[2], view, { blink: lidAt(t, who.i), ...fo }, { blink: lidAt(t, who.i), ...(opt.so ?? {}) }, opt.scale ?? 1);
  out.places.push(pl);
  if (!opt.noBlob) blob(out, at[0], at[1], at[2], opt.scale ?? 1);
};
const kidScale = 1;

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  if (cam.sun) SUN = cam.sun.clone().normalize();
  const H = (k: string) => k; void H;
  switch (s.scene) {
    case "hook": {
      const a = KY_WALK(t), b = EX_WALK(t);
      const va = viewOf(cam, a[0], a[2], 0, -1), vb = viewOf(cam, b[0], b[2], 0, -1);
      add(out, cam, WHO.ky, a, { expr: "stern", mode: "stroll", phase: walkPh(t) }, t, { view: va, so: { mode: "march", phase: walkPh(t), stride: 0.55 * va.fs, expr: "stern" } });
      add(out, cam, WHO.ex, b, { expr: "nervous", mode: "stroll", phase: walkPh(t + 0.3) }, t, { view: vb, so: { mode: "march", phase: walkPh(t + 0.3), stride: 0.55 * vb.fs, expr: "nervous" } });
      if (t > 2.2) fxAt(out, "sweat", 120, 130, sweatFx, [b[0] - 0.05, 2.05, b[2] + 0.1], 0.14, 0.16);
      break;
    }
    case "lawyerHook": {
      const ex: Expr = after(t, 6.7) ? "relief" : after(t, 5.38) ? "shock" : "nervous";
      add(out, cam, WHO.ky, [398.9, 0, 15.0], { expr: ex, mode: "stand", hands: "hold", item: "purse" }, t);
      add(out, cam, WHO.law, [400.05, 0, 15.5], { expr: after(t, 6.2) ? "grin" : "smile_closed", mode: "stand", wave: after(t, 5.9) ? Math.sin(t * 14) : undefined, facing: -1 }, t);
      break;
    }
    case "kampung": {
      add(out, cam, WHO.ky, [-1.4, 0, -2.6], { expr: "smile_closed", mode: "stand", wave: Math.sin(t * 9) }, t);
      add(out, cam, WHO.k3, [-0.7, 0, -2.4], { expr: "grin", mode: "stand" }, t, { scale: kidScale });
      break;
    }
    case "kids": {
      const sad = after(t, W.buruk);
      add(out, cam, WHO.k1, [0.6, 0, -1.7], { expr: sad ? "nervous" : "smile_closed", mode: "stand", look: sad ? 1 : 0 }, t);
      add(out, cam, WHO.k2, [1.5, 0, -1.9], { expr: sad ? "shock" : "grin", mode: "stand", look: sad ? 1 : 0 }, t);
      add(out, cam, WHO.k3, [2.35, 0, -1.7], { expr: sad ? "dazed" : "laugh", mode: "stand", look: sad ? 1 : 0 }, t);
      puff(out, t, W.buruk, [3.0, 0.5, -0.9], 1.1);
      puff(out, t, W.buruk + 0.35, [2.8, 0.7, -1.0], 1.3);
      break;
    }
    case "sneak": {
      const at = SNEAK(t), gone = after(t, W.ghaib + 0.1);
      if (!gone) {
        const v = viewOf(cam, at[0], at[2], 0.9, -0.5);
        add(out, cam, WHO.ex, at, { expr: "nervous", mode: "stroll", phase: walkPh(t, 1.4) }, t, { view: v, so: { mode: "march", phase: walkPh(t, 1.4), stride: 0.4 * v.fs, expr: "nervous", stomp: 0.6 } });
      }
      puff(out, t, W.ghaib, [SNEAK(W.ghaib)[0], 1.0, SNEAK(W.ghaib)[2]], 2.2);
      if (after(t, W.ghaib + 0.5)) fxAt(out, "q", 300, 320, qFx, [SNEAK(W.ghaib)[0], 1.4, SNEAK(W.ghaib)[2]], 0.6, 0.64);
      break;
    }
    case "veranda": {
      const ex: Expr = after(t, W.beras) ? "pained" : "nervous";
      add(out, cam, WHO.ky, [-0.55, VER, 2.15], { expr: ex, mode: "sit", hands: "hold", item: "coins", look: after(t, W.beras) ? 1 : 0 }, t, { noBlob: true });
      break;
    }
    case "shoe": case "shoe2": {
      const t0 = s.scene === "shoe" ? W.ternganga : W.ternganga2;
      const o = after(t, t0) ? 0.5 + 0.5 * Math.sin((t - t0) * 9) : 0.15;
      add(out, cam, WHO.k1, [1.3, 0, -1.3], { expr: "pained", mode: "stand" }, t);
      const oq = Math.round(o * 10) / 10;
      fxAt(out, `shoe|${oq}`, 520, 260, (p) => shoeFx(p, oq), [1.17, 0.11, -1.62], 0.44, 0.22);
      break;
    }
    case "think": {
      const malu = after(t, W.malu);
      add(out, cam, WHO.ky, [0.2, VER, -0.05], { expr: malu ? "nervous" : after(t, W.mahal) ? "stern" : "neutral", mode: "sit", hands: malu ? "face" : undefined, look: malu ? 0 : -1 }, t, { noBlob: true });
      const bAt: V3 = [0.95, VER + 2.05, -0.15];
      if (after(t, W.mahal) && !after(t, W.susah)) { const k = pop(t, W.mahal); fxAt(out, "bub|rm", 520, 520, (p) => bubble(p, coinRM), bAt, 0.9 * k, 0.9 * k); }
      if (after(t, W.susah) && !after(t, W.malu)) { const k = pop(t, W.susah); fxAt(out, "bub|scr", 520, 520, (p) => bubble(p, scribble), bAt, 0.9 * k, 0.9 * k); }
      break;
    }
    case "lawyer": {
      const ex: Expr = after(t, 36.5) ? "relief" : after(t, W.rupanya) ? "shock" : "nervous";
      add(out, cam, WHO.ky, [-0.1, 0, -1.6], { expr: ex, mode: "stand" }, t);
      if (after(t, W.rupanya + 0.06)) add(out, cam, WHO.law, [1.25, 0, -1.95], { expr: after(t, W.lantik) ? "grin" : "smile", mode: "stand", facing: -1,
        hands: after(t, W.tanggung) ? "hold" : undefined, item: after(t, W.tanggung) ? "briefcase" : undefined, wave: !after(t, W.tanggung) && after(t, W.lantik) ? Math.sin(t * 12) : undefined }, t);
      burst(out, t, W.rupanya, [1.25, 1.2, -1.95], 2.4);
      break;
    }
    case "folders": {
      add(out, cam, WHO.law, [1.4, 0, -1.2], { expr: "grin", mode: "stand", hands: "give", item: "folder" }, t);
      [W.nafkah1, W.nafkah2, W.fasakh, W.taklik].forEach((w, i) => {
        if (!after(t, w)) return;
        const k = pop(t, w), at: V3 = [1.4 + (i - 1.5) * 0.48, 2.55 + (i % 2) * 0.12, -1.35];
        fxAt(out, `fold|${i}`, 260, 320, (p) => folderFx(p, FOLD[i]), at, 0.36 * k, 0.44 * k);
        burst(out, t, w, at, 0.8);
      });
      break;
    }
    case "counter": {
      add(out, cam, WHO.judge, [400.9, 1.21, 19.4], { expr: after(t, W.mudah) ? "grin" : "smile_closed", mode: "stand", facing: -1, headTilt: after(t, W.hakim) && !after(t, W.hakim + 0.8) ? 6 * Math.sin((t - W.hakim) * 12) : 0 }, t);
      add(out, cam, WHO.ky, [399.5, 0, 16.9], { expr: after(t, W.mudah) ? "relief_open" : "smile", mode: "stand", hands: "give", item: "form" }, t);
      if (after(t, W.mudah)) { const k = pop(t, W.mudah, 0.15); fxAt(out, "stamp", 400, 400, stampRing, [399.9, 1.75, 16.8], 0.55 * (2 - k), 0.55 * (2 - k)); }
      if (after(t, W.mudah)) stars(out, t, [399.6, 2.35, 16.8], 0.7);
      break;
    }
    case "boat": {
      const got = after(t, 50.8);
      const ex: Expr = after(t, W.liat) ? "nervous" : got ? "shock" : "whistle";
      add(out, cam, WHO.ex, [-9.6, 0, -27.2], { expr: ex, mode: "stand", hands: got ? "hold" : "hips", item: got ? "letter" : undefined }, t);
      if (after(t, W.dokbaik) && !got) {
        const u = clamp01((t - W.dokbaik) / 0.65);
        fxAt(out, "letter", 400, 300, letterFx, [-9.6 + 3.5 * (1 - u), 1.5 + 1.2 * Math.sin(u * Math.PI), -27.2 + 1.5 * (1 - u)], 0.4, 0.3);
      }
      if (got) fxAt(out, "sweat", 120, 130, sweatFx, [-9.95, 2.0, -27.0], 0.14, 0.16);
      break;
    }
    case "jail": {
      const [jx, , jz] = JAIL;
      add(out, cam, WHO.ex, [jx + 1.6, 0.62, jz + 1.4], { expr: after(t, W.n30) ? "dazed" : "pained", mode: "sit" }, t, { noBlob: true });
      const n = after(t, W.n30) ? 30 : after(t, W.n14) ? 14 : 0;
      if (n) fxAt(out, `tally|${n}`, 480, 420, (p) => tallyFx(p, n), [jx - 0.15, 1.95, jz + 1.86], 1.1, 0.96);
      break;
    }
    case "release": {
      const [jx, , jz] = JAIL;
      const out_ = after(t, W.lunas + 0.4), u = clamp01((t - (W.lunas + 0.4)) / 1.4);
      const at: V3 = out_ ? [jx - 0.1 - 1.6 * u, 0.2 * (1 - u), jz - 0.9 - 1.6 * u] : [jx - 0.1, 0.2, jz - 0.9];
      const ex: Expr = out_ ? "relief_open" : after(t, W.tunggakan) ? "nervous" : "pained";
      const v = out_ ? viewOf(cam, at[0], at[2], -1, -1) : FRONT;
      add(out, cam, WHO.ex, at, { expr: ex, mode: out_ ? "stroll" : "stand", phase: walkPh(t), hands: !out_ && after(t, W.tunggakan) ? "give" : undefined, item: !out_ && after(t, W.tunggakan) ? "moneybag" : undefined }, t,
        { view: v, so: { mode: "march", phase: walkPh(t), stride: 0.5 * (v.fs ?? 1), expr: ex } });
      if (after(t, W.lunas)) burst(out, t, W.lunas, [jx - 0.85, 1.6, jz - 1.5], 1.6);
      break;
    }
    case "stack": {
      const ex: Expr = after(t, W.n1719) ? "laugh" : after(t, W.n1531) ? "grin" : "smile";
      add(out, cam, WHO.ky, [STACK_A[0] + 1.15, 0, STACK_A[2] - 0.6], { expr: ex, mode: "stand", hands: after(t, W.n1719) ? "cheer" : "hips" }, t);
      if (after(t, W.n1531 + 0.3)) { const k = pop(t, W.n1531 + 0.3); fxAt(out, "tick", 400, 400, tickFx, [STACK_A[0], 3.75, STACK_A[2]], 0.9 * k, 0.9 * k); }
      break;
    }
    case "mothers": {
      const rows = [[-1.6, -0.55, 0.55, 1.6], [-1.1, 0, 1.1], [-0.55, 0.55], [0.0]];
      let i = 0;
      rows.forEach((r, ri) => r.forEach((x) => {
        const sad = i === 8, cheer = after(t, W.sembilan) && !sad;
        add(out, cam, { i: 20 + i, o: MOM(i), okey: `mom${i}` }, [400 + x + (ri % 2) * 0.1, 0, -1.2 - ri * 0.75], { expr: sad ? "nervous" : cheer ? "laugh" : "smile", mode: "stand", hands: cheer ? "cheer" : undefined }, t);
        i++;
      }));
      break;
    }
    case "towers": {
      const ex: Expr = after(t, W.n1700) ? "pained" : after(t, W.n30k) ? "shock" : "neutral";
      add(out, cam, WHO.ky, [TOWER_B[0] + 3.6, 0, TOWER_B[2] - 1.6], { expr: ex, mode: "stand", hands: after(t, W.n30k) && !after(t, W.n1700) ? "face" : undefined, look: after(t, W.n1700) ? 1 : 0 }, t);
      void STACK_C;
      break;
    }
    case "finale": {
      const ex: Expr = after(t, W.hak) ? "smile_closed" : after(t, W.takut) ? "smile" : "neutral";
      add(out, cam, WHO.ky, [400.0, 0, 6.6], { expr: ex, mode: "stand", hands: after(t, W.mahkamah) && !after(t, W.hak) ? "point" : undefined, wave: after(t, W.hak + 1) ? Math.sin(t * 8) : undefined }, t);
      add(out, cam, WHO.k1, [399.2, 0, 6.3], { expr: after(t, W.takut) ? "grin" : "neutral", mode: "stand" }, t);
      add(out, cam, WHO.k2, [400.75, 0, 6.35], { expr: after(t, W.takut) ? "smile_closed" : "neutral", mode: "stand" }, t);
      add(out, cam, WHO.k3, [401.35, 0, 6.15], { expr: after(t, W.hak) ? "laugh" : "grin", mode: "stand", hands: after(t, W.hak) ? "cheer" : undefined }, t);
      break;
    }
  }
  void smooth; void INK; void TAU;
  return out;
};
