// Our cast as lit flat sprites in the 3D world (same machinery as the bridge short: canvas pool, lit cards,
// contact blobs, unlit effect cards on the NOINK layer). stage() lists every character and effect for a shot.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxPuff, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts, INK } from "./toon";
import { FPS, SHOTS, V3, W, clamp01, smooth, easeOut, WAN_PG, MAP_AT, DIVE, SQUID, BEACH, BIKE, BIKES } from "./story";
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
const WAN: Outfit = { jacket: "#2f9fd0", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#1e1a16", skin: "#e0aa80", buttons: "#f4f1ea" };
const MEKARA: Outfit = { jacket: "#e07a3a", dress: "#c9603a", pants: "#3b3f52", boots: "#7ab86a", hat: "tudung", cap: "#d99ab4", skin: "#a6d890", buttons: "#f2d57a", shell: "#9a6a3a", terendak: true };
const AWANG: Outfit = { jacket: "#efe2b0", pants: "#8a4a2a", boots: "#7ab86a", hat: null, skin: "#a6d890", buttons: "#c9a05a", shell: "#9a6a3a", terendak: true };
const PAKCIK: Outfit = { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#d8d4cc", moustache: "#d8d4cc", skin: "#c99067", terendak: true };
const FOLK = (i: number): Outfit => {
  const d = ["#c25a7a", "#5a8fc2", "#d9a441", "#7b5ac9", "#3f8f86", "#e2763c", "#5d9a4a", "#b5485a", "#4f6fb0", "#c97a9a", "#2f9fd0", "#e8c45a"][i % 12];
  const tu = ["#f4f1ea", "#2f5f6a", "#e9cf8f", "#3a3550", "#f3a9bb", "#1f4f8a", "#efe2c8", "#6a2f4a", "#9fd0c8", "#38383f"][i % 10];
  const skin = ["#f2c39a", "#e0aa80", "#f5c9a0", "#c99067", "#ecd0b6"][i % 5];
  if (i % 3 === 1) return { jacket: d, dress: d, pants: "#3b3f52", boots: "#5a3b2a", hat: "tudung", cap: tu, skin, buttons: "#e8c45a" };
  return { jacket: d, pants: ["#3b3f52", "#2f3b63", "#4a3a2a"][i % 3], boots: "#3a2a22", hat: i % 3 === 2 ? "songkok" : "hair", hair: "#2a201a", skin, buttons: "#f4f1ea", moustache: i % 4 === 0 ? "#2a201a" : undefined };
};
type Who = { i: number; o: Outfit; okey: string };
const WHO = { wan: { i: 1, o: WAN, okey: "wan" }, ara: { i: 2, o: MEKARA, okey: "ara" }, awang: { i: 3, o: AWANG, okey: "awang" }, pak: { i: 4, o: PAKCIK, okey: "pak" } };
const folk = (i: number): Who => ({ i: 20 + i, o: FOLK(i), okey: `folk${i}` });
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
const FONT = "DejaVu Sans, sans-serif";
/** outlined cartoon text centred on (x, y) */
const txt = (p: Pen, s: string, x: number, y: number, size: number, col = "#ffffff", ink = INK) => {
  const g = p.g;
  g.font = `bold ${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = size * 0.22; g.strokeStyle = ink; g.strokeText(s, x, y);
  g.fillStyle = col; g.fillText(s, x, y);
};
/** number board: rounded card with a big line and a small line (canvas 600 x 300) */
const signFx = (p: Pen, big: string, small: string, col: string) => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; pts.push([300 + 280 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.25, 150 + 130 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.25]); }
  p.poly(pts, col, 12);
  txt(p, big, 300, small ? 125 : 150, Math.min(124, 840 / Math.max(1, big.length)), "#ffffff");
  if (small) txt(p, small, 300, 228, 46, "#fff3b0");
};
/** the motorbike + rider (side view, facing right) in the 600 x 1000 body design; wheel spin q 0..1 */
const bikeFx = (p: Pen, col: string, helmet: string, q: number) => {
  const wheel = (cx: number, cy: number) => {
    p.ell(cx, cy, 88, 88, "#2a2a30", 9); p.ell(cx, cy, 52, 52, "#c9ccd2", 6);
    for (let k = 0; k < 3; k++) { const a = q * TAU + (k * TAU) / 3; p.stroke([[cx, cy], [cx + 50 * Math.cos(a), cy + 50 * Math.sin(a)]], 7, "#6a6f7a"); }
    p.dot(cx, cy, 13, INK);
  };
  wheel(135, 885); wheel(470, 885);
  p.band([[470, 885], [425, 700]], "#9aa0aa", 16, 6, "round");
  p.poly([[150, 815], [250, 760], [425, 750], [490, 815], [420, 865], [240, 865]], col, 10);
  p.poly([[190, 742], [335, 742], [345, 772], [185, 772]], "#1d1c22", 8);
  p.ell(482, 770, 26, 20, "#fff3b0", 7);
  p.band([[400, 690], [455, 700]], "#2a2a30", 14, 5, "round");
  p.band([[110, 860], [40, 840]], "#9aa0aa", 16, 5, "round"); // exhaust
  // rider
  p.band([[265, 745], [372, 790], [345, 880]], "#2f3b63", 34, 7, "round");
  p.ell(360, 888, 32, 18, "#1d1c22", 7);
  p.poly([[245, 515], [335, 515], [352, 705], [238, 752]], "#24242c", 11);
  p.band([[320, 560], [390, 645], [428, 695]], "#24242c", 28, 7, "round");
  p.dot(430, 697, 18, INK);
  p.ell(300, 460, 62, 60, helmet, 11);
  p.ell(338, 470, 34, 22, "#2a2f45", 7);
  p.arc(290, 440, 40, 30, 200, 300, 8, "#ffffff");
};
/** peninsula map board (canvas 600 x 600): sea, land, two labels */
const mapFx = (p: Pen) => {
  p.poly([[20, 20], [580, 20], [580, 580], [20, 580]], "#7fc4e8", 14);
  const land: [number, number][] = [[230, 40], [330, 40], [420, 90], [470, 170], [500, 260], [470, 330], [430, 420], [380, 500], [330, 560], [290, 560], [250, 470],
    [200, 380], [170, 290], [150, 200], [180, 110]];
  p.poly(land, "#9fd38a", 9);
  p.poly([[110, 150], [140, 135], [150, 165], [120, 175]], "#9fd38a", 6); // Penang
  txt(p, "PULAU PINANG", 150, 105, 30, "#ffffff");
  txt(p, "TERENGGANU", 420, 225, 34, "#fff3b0");
  p.stroke([[438, 160], [470, 250], [455, 330]], 10, "#2f6fb5");
};
/** keropok lekor icon (canvas 300 x 200) */
const lekorFx = (p: Pen) => {
  p.band([[50, 130], [250, 70]], "#c9925a", 70, 10, "round");
  for (let i = 0; i < 4; i++) p.arc(95 + i * 40, 117 - i * 12, 12, 26, 300, 420, 6, "#9a6a30");
  p.ell(255, 68, 32, 32, "#e2b27a", 9);
};
/** cluster icons (canvas 400 x 440): disc + picture + label */
const ICON_LABEL = ["BANDARAYA", "PULAU & PANTAI", "KENYIR GEOPARK", "SENI BUDAYA", "ALAM SEMULA JADI", "PELANCONGAN ISLAM"];
const iconFx = (p: Pen, i: number) => {
  p.ell(200, 190, 175, 175, "#fffaf0", 12);
  const x = 200, y = 190;
  if (i === 0) { // city + drawbridge
    [[-110, 90], [-60, 150], [-5, 115], [50, 170], [100, 100]].forEach(([dx, h]) => p.poly([[x + dx - 22, y + 70], [x + dx + 22, y + 70], [x + dx + 22, y + 70 - h], [x + dx - 22, y + 70 - h]], "#a9c6ee", 7));
    p.ell(x + 50, y - 115, 16, 16, "#e8c45a", 6);
  } else if (i === 1) { // island
    p.poly([[x - 150, y + 60], [x + 150, y + 60], [x + 150, y + 110], [x - 150, y + 110]], "#4aa3d8", 0);
    p.ell(x, y + 60, 110, 40, "#f2dca0", 8, 180, 360);
    p.band([[x - 5, y + 30], [x + 15, y - 80]], "#9a7a58", 16, 5, "round");
    for (const a of [-2.6, -1.9, -1.2, -0.5]) p.band([[x + 15, y - 80], [x + 15 + 75 * Math.cos(a), y - 80 + 45 * Math.sin(a) + 40]], "#4f9a3c", 18, 5, "round");
    p.ell(x + 90, y - 100, 26, 26, "#ffd25a", 6);
  } else if (i === 2) { // Kenyir: hills + lake
    p.poly([[x - 150, y + 50], [x - 60, y - 90], [x + 20, y + 50]], "#5d9a4a", 8);
    p.poly([[x - 20, y + 50], [x + 60, y - 50], [x + 150, y + 50]], "#3f7f3a", 8);
    p.ell(x, y + 85, 140, 35, "#4aa3d8", 8);
  } else if (i === 3) { // wau
    p.poly([[x, y - 140], [x + 110, y - 30], [x, y + 10], [x - 110, y - 30]], "#c23a6e", 9);
    p.poly([[x - 70, y + 10], [x + 70, y + 10], [x, y + 110]], "#e8c45a", 9);
    p.ell(x, y - 40, 30, 30, "#2f8f5a", 7);
  } else if (i === 4) { // nature: rain tree + hornbill-ish bird
    p.band([[x, y + 110], [x, y - 10]], "#8a5634", 30, 7);
    p.ell(x, y - 50, 120, 75, "#5aa346", 9);
    p.ell(x + 85, y + 40, 26, 18, "#2a2630", 6); p.poly([[x + 105, y + 35], [x + 145, y + 42], [x + 108, y + 48]], "#e8c45a", 5);
  } else { // mosque
    p.poly([[x - 110, y + 100], [x + 110, y + 100], [x + 110, y], [x - 110, y]], "#f4f1ea", 8);
    p.ell(x, y, 80, 85, "#5aa0d8", 9, 180, 360);
    for (const s of [-1, 1]) { p.poly([[x + s * 140 - 12, y + 100], [x + s * 140 + 12, y + 100], [x + s * 140 + 12, y - 90], [x + s * 140 - 12, y - 90]], "#f4f1ea", 7); p.ell(x + s * 140, y - 95, 16, 22, "#e8c45a", 5); }
    p.poly([[x - 25, y + 100], [x + 25, y + 100], [x + 25, y + 40], [x - 25, y + 40]], "#2f6fb5", 6);
  }
  txt(p, ICON_LABEL[i], 200, 400, ICON_LABEL[i].length > 13 ? 30 : 42, "#ffffff");
};
/** Bunga Kenanga Lapan Kelopak (canvas 500 x 500) */
const kenangaFx = (p: Pen) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, cx = 250 + Math.cos(a) * 120, cy = 250 + Math.sin(a) * 120;
    p.ell(cx, cy, 125, 38, i % 2 ? "#f0d24a" : "#e8c43a", 8, 0, 360, (a * 180) / Math.PI);
  }
  p.ell(250, 250, 46, 46, "#7aa23a", 8);
};
/** 2027 calendar (canvas 500 x 520); n = how much of the "17" is shown */
const calFx = (p: Pen, show17: boolean) => {
  p.poly([[30, 60], [470, 60], [470, 500], [30, 500]], "#fffaf0", 12);
  p.poly([[30, 60], [470, 60], [470, 150], [30, 150]], "#c23a6e", 12);
  for (const x of [120, 380]) p.band([[x, 30], [x, 90]], "#6a6f7a", 18, 6, "round");
  txt(p, "2027", 250, 108, 70, "#ffffff");
  if (show17) { txt(p, "17", 250, 285, 190, "#c23a6e"); txt(p, "ACARA UTAMA", 250, 440, 48, "#ffffff"); }
};
/** squid (canvas 260 x 360), wiggle w */
const squidFx = (p: Pen, w: number) => {
  for (let i = 0; i < 6; i++) { const x = 80 + i * 20; p.band([[x, 220], [x + 18 * Math.sin(w * TAU + i), 300], [x - 10 * Math.sin(w * TAU + i), 345]], "#f3c7d2", 14, 5, "round"); }
  p.poly([[130, 20], [200, 120], [195, 230], [65, 230], [60, 120]], "#f7d6de", 9);
  p.dot(105, 190, 12, INK); p.dot(155, 190, 12, INK);
};
const bubblesFx = (p: Pen, q: number) => {
  for (let i = 0; i < 7; i++) { const y = 380 - (((q + i / 7) % 1) * 360), x = 100 + 40 * Math.sin(i * 2.1 + q * 6); p.ell(x, y, 14 + (i % 3) * 6, 14 + (i % 3) * 6, null, 6); }
};
const coinFx = (p: Pen) => {
  p.ell(150, 150, 120, 120, "#e8c45a", 10); p.ell(150, 150, 90, 90, null, 6);
  txt(p, "RM", 150, 152, 80, "#fff3b0");
};
const lampFx = (p: Pen) => { p.ell(60, 60, 50, 50, "#fff3b0", 8); };
const sweatFx = (p: Pen) => { p.poly([[60, 10], [100, 90], [60, 120], [20, 90]], "#9fd4ff", 6); };
const qFx = (p: Pen) => { p.arc(150, 120, 70, 70, 200, 430, 22, "#3a3550"); p.stroke([[150, 190], [150, 230]], 22, "#3a3550"); p.dot(150, 285, 16, "#3a3550"); };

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
/** a number board that pops in at t0 (and optionally out at t1) */
const sign = (out: Stage, t: number, t0: number, big: string, small: string, col: string, at: V3, w: number, t1 = 1e9) => {
  if (!after(t, t0) || after(t, t1)) return;
  const k = pop(t, t0, 0.3) * (1 + 0.08 * Math.sin(Math.min(1, (t - t0) / 0.3) * Math.PI));
  fxAt(out, `sign|${big}|${small}|${col}`, 600, 300, (p) => signFx(p, big, small, col), at, w * k, w * 0.5 * k);
  burst(out, t, t0, at, w * 1.3);
};
const lerpV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  if (cam.sun) SUN = cam.sun.clone().normalize();
  switch (s.scene) {
    case "coast": {
      sign(out, t, W.n244, "244 KM", "PANTAI", "#2f8f5a", [-8, 9, -44], 16);
      break;
    }
    case "isles": {
      sign(out, t, W.n7 + 0.1, "7 PULAU", "PERANGINAN", "#2f6fb5", [0, 24, -150], 30);
      break;
    }
    case "dive": {
      const bq = Math.round(((t * 0.8) % 1) * 12) / 12;
      fxAt(out, `bub|${bq}`, 200, 400, (p) => bubblesFx(p, bq), [DIVE[0] - 1.8, 0.6, DIVE[2] + 1.2], 0.6, 1.2, true);
      sign(out, t, W.n128, "128", "TAPAK SELAM", "#c23a6e", [DIVE[0] - 0.4, 3.0, DIVE[2] - 0.5], 3.2);
      sign(out, t, W.semua, "TERENGGANU", "SATU NEGERI", "#2f8f5a", [12, 14, -125], 20);
      break;
    }
    case "wan": {
      const lek = after(t, W.lekor1);
      const ex: Expr = lek ? "laugh" : after(t, W.ganu) ? "grin" : "smile_closed";
      add(out, cam, WHO.wan, WAN_PG, { expr: ex, mode: "stand", wave: !lek && t < W.ganu ? Math.sin(t * 9) : undefined, hands: lek ? "hold" : undefined, item: lek ? "lekor" : undefined }, t);
      burst(out, t, W.lekor1, [WAN_PG[0], 1.25, WAN_PG[2] - 0.2], 1.6);
      break;
    }
    case "scope": {
      const sc = after(t, W.teropong);
      add(out, cam, WHO.wan, WAN_PG, { expr: sc ? "smile_closed" : "grin", mode: "stand", hands: sc ? "scope" : "hold", item: sc ? undefined : "lekor" }, t);
      break;
    }
    case "pov": {
      fxAt(out, "map", 600, 600, mapFx, MAP_AT, 2.6, 2.6);
      const spots: [number, number, number][] = [[W.nampok1, -0.45, 0.5], [W.nampok2, -0.6, -0.05], [W.nampok3, -0.35, -0.55]];
      for (const [w, dx, dy] of spots) if (after(t, w)) {
        const k = pop(t, w, 0.22), at: V3 = [MAP_AT[0] + dx, MAP_AT[1] + dy, MAP_AT[2] - 0.5];
        fxAt(out, "lekor", 300, 200, lekorFx, at, 0.5 * k, 0.33 * k);
        burst(out, t, w, at, 0.8);
      }
      if (after(t, W.lagi)) for (let i = 0; i < 9; i++) {
        const k = pop(t, W.lagi + i * 0.05, 0.2), at: V3 = [MAP_AT[0] - 0.2 + 0.55 * Math.sin(i * 2.3), MAP_AT[1] - 0.1 + 0.75 * Math.cos(i * 1.7), MAP_AT[2] - 0.55 - i * 0.01];
        fxAt(out, "lekor", 300, 200, lekorFx, at, 0.42 * k, 0.28 * k);
      }
      break;
    }
    case "jauh": {
      const ex: Expr = after(t, W.kata) ? "whistle" : after(t, W.tengok) ? "stern" : "neutral";
      add(out, cam, WHO.wan, WAN_PG, { expr: ex, mode: "stand", hands: "hips", headTilt: after(t, W.tengok) ? 8 : 0 }, t);
      if (after(t, W.jauh)) fxAt(out, "q", 300, 320, qFx, [WAN_PG[0] - 0.5, 2.1, WAN_PG[2] - 0.1], 0.32, 0.34);
      break;
    }
    case "convoy": {
      const wanAt: V3 = [397.4, 0, 5.2];
      const ex: Expr = after(t, W.n30) ? "relief_open" : after(t, W.rupanya + 0.3) ? "shock" : "neutral";
      add(out, cam, WHO.wan, wanAt, { expr: ex, mode: "stand", hands: after(t, W.rupanya + 0.3) && !after(t, W.n30) ? "face" : after(t, W.sampai) ? "cheer" : undefined }, t);
      if (after(t, W.rupanya + 0.3) && !after(t, W.n30)) fxAt(out, "sweat", 120, 130, sweatFx, [wanAt[0] - 0.25, 2.05, wanAt[2] - 0.1], 0.14, 0.16);
      const HEL = ["#d23c36", "#f4f1ea", "#e8c45a", "#2f6fb5"], BOD = ["#c2453f", "#2a2d3a", "#2f8f5a", "#3b6fb5"];
      for (let i = 0; i < BIKES; i++) {
        const b = BIKE(i, t), moving = BIKE(i, t + 0.05)[0] !== b[0];
        const q = moving ? Math.round(((t * 3 + i * 0.3) % 1) * 6) / 6 : 0, hc = HEL[i % 4], bc = BOD[(i + 1) % 4];
        out.places.push({ key: `bike|${hc}|${bc}|${q}`, draw: (p) => bikeFx(p, bc, hc, q), x: b[0], y: 0, z: b[2], scale: 1.6, mirror: false, size: [720, 1200, 1.2] });
        blob(out, b[0], 0, b[2], 1.8);
        if (moving) puff(out, t, Math.floor(t * 4) / 4, [b[0] + 1.5, 0.4, b[2]], 1.0);
      }
      sign(out, t, W.n30, "30", "MOTOSIKAL BESAR", "#c23a6e", [401.5, 3.6, 12], 2.6);
      break;
    }
    case "delegasi": {
      let i = 0;
      for (const [z, n, x0] of [[13.4, 9, 396.4], [14.7, 9, 396.0], [16.0, 10, 395.6]] as const) for (let k = 0; k < n; k++) {
        const ch = after(t, W.n85 + (i % 5) * 0.08);
        add(out, cam, folk(i), [x0 + k * 0.9 + (i % 2) * 0.1, 0, z], { expr: ch ? (i % 2 ? "laugh" : "grin") : "smile", mode: "stand", hands: ch && i % 3 === 0 ? "cheer" : undefined, wave: ch && i % 3 === 1 ? Math.sin(t * 10 + i) : undefined }, t);
        i++;
      }
      add(out, cam, WHO.wan, [402.6, 0, 6.6], { expr: after(t, W.n85) ? "laugh" : "relief_open", mode: "stand", hands: after(t, W.tour) ? "cheer" : undefined }, t);
      sign(out, t, W.n85, "85", "DELEGASI", "#2f6fb5", [400, 5.0, 16.5], 3.6);
      break;
    }
    case "kluster": {
      const cs = [W.c1, W.c2, W.c3, W.c4, W.c5, W.c6];
      const n = cs.filter((w) => after(t, w)).length;
      add(out, cam, WHO.wan, [400, 0, 6.2], { expr: n >= 6 ? "laugh" : n ? "grin" : "smile", mode: "stand", hands: n >= 6 ? "cheer" : n % 2 ? "point" : undefined, wave: n && n < 6 && n % 2 === 0 ? Math.sin(t * 8) : undefined, look: n % 2 ? 1 : 0 }, t);
      cs.forEach((w, i) => {
        if (!after(t, w)) return;
        const k = pop(t, w, 0.25), at: V3 = [400.95 - (i % 3) * 0.95, 4.0 - Math.floor(i / 3) * 0.95, 6.4];
        fxAt(out, `icon|${i}`, 400, 440, (p) => iconFx(p, i), at, 0.84 * k, 0.92 * k);
        burst(out, t, w, at, 1.1);
      });
      break;
    }
    case "maskot": {
      const ua = clamp01((t - 47.8) / 1.5), ub = clamp01((t - 48.6) / 1.4);
      const aAt = lerpV([396.8, 0, 6.8], [398.85, 0, 6.5], smooth(ua)), bAt = lerpV([403.2, 0, 6.8], [401.15, 0, 6.5], smooth(ub));
      const there = ua >= 1 && ub >= 1;
      add(out, cam, WHO.ara, aAt, { expr: "laugh", mode: ua < 1 ? "stroll" : "stand", phase: walkPh(t), wave: ua >= 1 ? Math.sin(t * 9) : undefined }, t);
      add(out, cam, WHO.awang, bAt, { expr: "grin", mode: ub < 1 ? "stroll" : "stand", phase: walkPh(t + 0.4), hands: ub >= 1 ? "hips" : undefined, facing: -1 }, t);
      add(out, cam, WHO.wan, [400, 0, 6.2], { expr: there ? "laugh" : "shock", mode: "stand", hands: after(t, W.kenanga) ? "cheer" : undefined }, t);
      if (after(t, W.kenanga)) {
        const k = pop(t, W.kenanga, 0.35), at: V3 = [400, 3.75, 6.5];
        fxAt(out, "kenanga", 500, 500, kenangaFx, at, 1.5 * k, 1.5 * k);
        burst(out, t, W.kenanga, at, 2.2, "#fff3b0");
        sign(out, t, W.kenanga + 0.5, "KENANGA", "8 KELOPAK", "#2f8f5a", [400, 2.55, 6.6], 1.5);
      }
      break;
    }
    case "stats": {
      const n = after(t, W.datang) ? 14 : after(t, W.n15) ? 8 : 0;
      for (let i = 0; i < n; i++) {
        const at: V3 = [-3.8 + (i % 7) * 1.25 + (i >= 7 ? 0.6 : 0), 0, -26.5 - (i >= 7 ? 2.2 : 0) - (i % 2) * 0.5];
        add(out, cam, folk(i + 3), at, { expr: i % 2 ? "laugh" : "grin", mode: "stand", hands: after(t, W.rm) && i % 3 === 0 ? "cheer" : undefined, wave: i % 3 === 1 ? Math.sin(t * 8 + i) : undefined }, t);
        puff(out, t, i < 8 ? W.n15 : W.datang, [at[0], 0.6, at[2]], 1.2);
      }
      sign(out, t, W.n2025, "2025", "DOSM", "#3b6fb5", [0, 4.4, -34], 2.8, W.n15);
      sign(out, t, W.n15, "15.46 JUTA", "PELAWAT DOMESTIK", "#2f8f5a", [0, 4.4, -34], 4.6, W.rm);
      sign(out, t, W.rm, "RM5.8 BILION", "PENERIMAAN", "#c23a6e", [0, 4.4, -34], 4.6);
      if (after(t, W.rm)) for (let i = 0; i < 10; i++) {
        const u = ((t - W.rm) * 0.7 + i * 0.13) % 1;
        fxAt(out, "coin", 300, 300, coinFx, [-3 + (i * 0.67) % 6, 6.5 - 6.2 * u, -30 - (i % 3)], 0.5, 0.5);
      }
      break;
    }
    case "kalendar": {
      add(out, cam, WHO.awang, [2.15, 0, -2.0], { expr: after(t, W.n17) ? "laugh" : "grin", mode: "stand", hands: "point", facing: -1 }, t, {});
      add(out, cam, WHO.ara, [0.05, 0, -2.0], { expr: "laugh", mode: "stand", hands: after(t, W.n17) ? "cheer" : undefined }, t);
      if (after(t, W.depan)) {
        const k = pop(t, W.depan, 0.3), at: V3 = [1.1, 2.25, -1.9];
        fxAt(out, `cal|${after(t, W.n17)}`, 500, 520, (p) => calFx(p, after(t, W.n17)), at, 1.5 * k, 1.56 * k);
        burst(out, t, W.n17, at, 2.0);
      }
      break;
    }
    case "candat": {
      add(out, cam, WHO.pak, [SQUID[0] + 0.6, 0.4, SQUID[2]], { expr: after(t, W.sotong) ? "laugh" : "grin", mode: "stand", hands: after(t, W.candat) ? "cheer" : "hold" }, t, { noBlob: true });
      for (const dx of [-1.0, 0, 1.0]) fxAt(out, "lamp", 120, 120, lampFx, [SQUID[0] + dx, 2.45, SQUID[2]], 0.16, 0.16);
      for (let i = 0; i < 3; i++) {
        const t0 = W.candat - 0.2 + i * 0.35;
        if (!after(t, t0)) continue;
        const u = ((t - t0) * 0.9) % 1, wq = Math.round(((t * 2) % 1) * 6) / 6;
        fxAt(out, `squid|${wq}`, 260, 360, (p) => squidFx(p, wq), [SQUID[0] - 1.8 + i * 1.4, 0.2 + 1.8 * Math.sin(u * Math.PI), SQUID[2] - 1.2], 0.45, 0.62);
      }
      sign(out, t, W.april, "APRIL–MEI", "CANDAT SOTONG", "#c23a6e", [SQUID[0] + 0.2, 3.5, SQUID[2]], 2.6);
      break;
    }
    case "turun": {
      const down = after(t, W.turun);
      const ex: Expr = after(t, W.biru) ? "relief_open" : down ? "shock" : "smile_closed";
      add(out, cam, WHO.wan, BEACH, { expr: ex, mode: "stand", hands: down ? "hold" : "scope", item: down ? "lekor" : undefined }, t);
      break;
    }
    case "finale": {
      const go = after(t, W.akumai), tag = after(t, W.tag);
      add(out, cam, WHO.wan, [1.0, 0, -29.0], { expr: tag ? "grin" : go ? "laugh" : "relief_open", mode: "stand", hands: tag ? "hold" : go ? "cheer" : undefined, item: tag ? "lekor" : undefined }, t);
      add(out, cam, WHO.ara, [-0.35, 0, -29.5], { expr: "laugh", mode: "stand", wave: Math.sin(t * 9) }, t);
      add(out, cam, WHO.awang, [2.35, 0, -29.5], { expr: "grin", mode: "stand", hands: go ? "cheer" : "hips", facing: -1 }, t);
      if (go) burst(out, t, W.akumai, [1.0, 1.6, -29.1], 2.6);
      sign(out, t, W.akumai + 0.2, "TRULY", "TERENGGANU", "#c23a6e", [1.0, 3.75, -30.2], 2.4);
      if (tag) {
        const k = pop(t, W.tag + 0.3, 0.25);
        fxAt(out, "lekor", 300, 200, lekorFx, [1.0, 2.9 + 0.05 * Math.sin(t * 6), -29.0], 0.6 * k, 0.4 * k);
      }
      break;
    }
  }
  void smooth; void INK; void TAU;
  return out;
};
