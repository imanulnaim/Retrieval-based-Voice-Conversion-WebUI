// "Teropong Keropok Lekor": Truly Terengganu tourism short. Shots timed to the Terengganu-accent voice
// (truly_short/voice/words_raw.json), camera keys, lens blur per shot and the standard-Malay subtitles.
// Same grammar as "Kasut Mulut Ikan": cuts on big reframes, every hold creeps in, glides are smootherstep.
export const FPS = 30;
export const TOTAL = 2370; // 79 s (voice ends 77.7 s)
export const D0 = 0; // ground height (build.ts helpers read it)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const f = (t: number) => Math.round(t * FPS);

// ---------------- places ----------------
export const HOUSE: V3 = [0, 0, 6]; // kampung house on the Terengganu beach (front faces -z, the sea)
export const VER = 1.6; // veranda floor height
export const COURT: V3 = [400, 0, 30]; // Pulau Pinang: the hotel (front faces -z), shophouses either side
export const WAN_PG: V3 = [399.1, 0, 6]; // Wan's spot on the Penang street
export const MAP_AT: V3 = [399.1, 1.75, 9.6]; // the map board Wan looks at (POV)
export const DIVE: V3 = [4, 0, -56]; // dive boat
export const SQUID: V3 = [-6, 0, -52]; // squid-jigging boat
export const BEACH: V3 = [1.2, 0, -30]; // Wan on the Terengganu beach (finale)
/** offshore islands [x, z, radius, height] (the seven resort islands) */
export const ISLES: [number, number, number, number][] = [
  [-70, -150, 16, 9], [-30, -128, 10, 6], [8, -170, 22, 13], [44, -138, 12, 7], [78, -160, 15, 8], [-110, -175, 13, 10], [120, -190, 18, 11],
];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Scene = "coast" | "isles" | "dive" | "wan" | "scope" | "pov" | "jauh" | "convoy" | "delegasi" | "kluster" | "maskot"
  | "stats" | "kalendar" | "candat" | "turun" | "finale";
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene; sunAz?: number; sunEl?: number };
const S = (id: number, ta: number, tb: number, scene: Scene, light: Light = "day", extra: Partial<ShotDef> = {}): ShotDef =>
  ({ id, a: f(ta), b: f(tb), light, scene, ...extra });
export const SHOTS: ShotDef[] = [
  S(1, 0, 3.4, "coast"),
  S(2, 3.4, 5.0, "isles"),
  S(3, 5.0, 9.7, "dive"),
  S(4, 9.7, 15.9, "wan"),
  S(5, 15.9, 19.0, "scope"),
  S(6, 19.0, 23.7, "pov"),
  S(7, 23.7, 28.1, "jauh"),
  S(8, 28.1, 33.5, "convoy", "golden", { sunAz: 150, sunEl: 14 }),
  S(9, 33.5, 37.6, "delegasi", "golden", { sunAz: 150, sunEl: 14 }),
  S(10, 37.6, 47.7, "kluster", "golden", { sunAz: 150, sunEl: 14 }),
  S(11, 47.7, 52.9, "maskot", "golden", { sunAz: 150, sunEl: 14 }),
  S(12, 52.9, 61.8, "stats"),
  S(13, 61.8, 65.0, "kalendar"),
  S(14, 65.0, 68.3, "candat", "golden"),
  S(15, 68.3, 72.0, "turun"),
  { ...S(16, 72.0, 79.0, "finale", "golden"), b: TOTAL },
];
/** crossfades (frames) at place / time changes; a white 4-frame flash on "Rupe-rupenye" */
export const XFADE: Record<number, number> = { 4: 10, 12: 10, 14: 8, 15: 8, 16: 10 };
export const FLASH_AT = f(28.25);
export const shotAt = (fr: number) => SHOTS.find((s) => fr >= s.a && fr < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (fr: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && fr >= s.a - x / 2 && fr < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (fr - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(fr).id, alpha: 1 }];
};
/** telescope mask (POV through the keropok lekor): 0 = off, 1 = full ring */
export const scopeAt = (fr: number) => {
  const s = shotAt(fr);
  if (s.scene !== "pov") return 0;
  const t = fr / FPS;
  return Math.min(smooth((t - 19.0) / 0.35), smooth((23.7 - t) / 0.3));
};

// ---------------- word beats (s) ----------------
export const W = {
  n244: 1.02, km: 1.7, n7: 3.58, pulau: 3.9, n128: 5.06, nyelam: 6.8, semua: 7.82, negeri: 8.74,
  wan: 10.06, pinang: 11.14, ganu: 12.98, lekor1: 14.8,
  teropong: 16.62, peta: 17.14, lekor2: 17.96, nampok1: 19.28, nampok2: 20.64, nampok3: 21.8, lagi: 22.92,
  jauh: 24.6, tengok: 26.24, kata: 26.98,
  rupanya: 28.3, malam: 29.14, n30: 30.6, sampai: 32.3, delegasi: 33.64, n85: 34.26, tour: 35.84,
  kluster: 38.62, c1: 39.58, c2: 40.7, c3: 42.24, c4: 43.42, c5: 44.68, c6: 46.16,
  maskot: 48.3, mekara: 48.7, awang: 49.42, kenanga: 50.76,
  n2025: 53.88, n15: 55.74, datang: 57.12, rm: 59.66, bilion: 61.0,
  depan: 62.34, n17: 63.4, april: 65.14, candat: 66.92, sotong: 67.24,
  turun: 68.84, laut: 70.88, biru: 71.22, akumai: 72.2, tag: 74.74, lekor4: 76.44,
};
/** the convoy: bike i's position on the Penang street at time t (rides toward -x, stops in a row) */
export const BIKE = (i: number, t: number): V3 => {
  const row = i % 2, k = Math.floor(i / 2);
  const x = 412 - 7 * Math.max(0, t - 28.6) + 3.4 * k + 1.2 * row;
  return [Math.max(x, 389.5 + 3.4 * k + 1.2 * row), 0, 11.2 + 1.9 * row];
};
export const BIKES = 8;

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type K = { pos: V3; look: V3; fov?: number; roll?: number };
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
type Track = { keys: [number, K][]; creep?: number };
const at = (tr: Track, t: number): Cam => {
  const ks = tr.keys;
  let c: Cam = { fov: 38, roll: 0, ...ks[0][1] } as Cam;
  for (let i = 1; i < ks.length; i++) {
    const [t0, k0] = ks[i - 1], [t1, k1] = ks[i];
    if (t < t0) break;
    const u = glide((t - t0) / Math.max(0.01, t1 - t0));
    const a: Cam = { fov: k0.fov ?? 38, roll: k0.roll ?? 0, pos: k0.pos, look: k0.look }, b: Cam = { fov: k1.fov ?? a.fov, roll: k1.roll ?? 0, pos: k1.pos, look: k1.look };
    c = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: a.fov + (b.fov - a.fov) * u, roll: a.roll + (b.roll - a.roll) * u };
  }
  const cr = clamp01((tr.creep ?? 0.012) * t);
  c.pos = lerp3(c.pos, c.look, cr);
  return c;
};
const P = WAN_PG, M = MAP_AT, B = BEACH;
const TRACKS: Record<number, Track> = {
  1: { keys: [[0, { pos: [-70, 34, -4], look: [-10, 0, -44], fov: 46 }], [3.4, { pos: [-36, 26, -10], look: [20, 0, -46], fov: 44, roll: -0.03 }]], creep: 0.004 },
  2: { keys: [[0, { pos: [0, 7, -34], look: [0, 6, -140], fov: 44 }], [1.6, { pos: [0, 6, -40], look: [0, 6.5, -140], fov: 42 }]], creep: 0.004 },
  3: { keys: [[0, { pos: [-1.5, 1.7, -46.5], look: [DIVE[0], 1.0, DIVE[2]], fov: 38 }], [2.5, { pos: [-1.2, 1.8, -47.5], look: [DIVE[0], 1.2, DIVE[2]], fov: 38 }],
    [4.4, { pos: [-14, 16, -30], look: [10, 0, -90], fov: 48, roll: 0.02 }]], creep: 0.004 },
  4: { keys: [[0, { pos: [P[0] + 0.4, 1.5, 0.3], look: [P[0], 1.35, 8], fov: 40 }], [5.0, { pos: [P[0] + 0.2, 1.45, 1.6], look: [P[0], 1.3, 8], fov: 38 }]], creep: 0.006 },
  5: { keys: [[0, { pos: [P[0] - 0.2, 1.75, 3.3], look: [P[0], 1.75, 6], fov: 36 }]], creep: 0.03 },
  6: { keys: [[0, { pos: [M[0], M[1], 6.0], look: [M[0] - 0.45, M[1] + 0.5, M[2]], fov: 40 }], [W.nampok2 - 19.0 - 0.4, { pos: [M[0], M[1], 6.0], look: [M[0] - 0.45, M[1] + 0.5, M[2]], fov: 40 }],
    [W.nampok2 - 19.0, { pos: [M[0], M[1], 6.0], look: [M[0] - 0.6, M[1] - 0.05, M[2]], fov: 40 }], [W.nampok3 - 19.0 - 0.4, { pos: [M[0], M[1], 6.0], look: [M[0] - 0.6, M[1] - 0.05, M[2]], fov: 40 }],
    [W.nampok3 - 19.0, { pos: [M[0], M[1], 6.0], look: [M[0] - 0.35, M[1] - 0.55, M[2]], fov: 40 }], [W.lagi - 19.0, { pos: [M[0], M[1], 6.6], look: [M[0] - 0.2, M[1] - 0.1, M[2]], fov: 44 }]], creep: 0.0 },
  7: { keys: [[0, { pos: [P[0] - 1.6, 1.5, 0.8], look: [P[0], 1.25, 6], fov: 38 }], [2.4, { pos: [P[0] - 1.1, 1.45, 2.2], look: [P[0], 1.25, 6], fov: 36, roll: 0.03 }]], creep: 0.01 },
  8: { keys: [[0, { pos: [396.5, 1.35, -1.5], look: [401, 1.0, 9], fov: 44 }], [5.4, { pos: [395.5, 1.3, -0.5], look: [399, 1.0, 9], fov: 44 }]], creep: 0.004 },
  9: { keys: [[0, { pos: [400, 1.7, -3.5], look: [400, 2.6, 16], fov: 46 }], [4.1, { pos: [400, 1.6, -1.0], look: [400, 2.3, 16], fov: 44, roll: -0.02 }]], creep: 0.004 },
  10: { keys: [[0, { pos: [400, 1.7, -0.8], look: [400, 2.25, 6], fov: 46 }], [10, { pos: [400, 1.7, 0.2], look: [400, 2.25, 6], fov: 46 }]], creep: 0.002 },
  11: { keys: [[0, { pos: [400, 1.5, -1.4], look: [400, 2.0, 6], fov: 46 }], [5.2, { pos: [400, 1.5, -0.4], look: [400, 2.0, 6], fov: 44, roll: 0.02 }]], creep: 0.003 },
  12: { keys: [[0, { pos: [0.5, 1.7, -15], look: [0, 2.6, -40], fov: 46 }], [8.9, { pos: [0.5, 1.8, -19], look: [0, 2.6, -40], fov: 46, roll: -0.02 }]], creep: 0.002 },
  13: { keys: [[0, { pos: [1.4, 1.65, -8.2], look: [1.1, 1.9, -1.4], fov: 46 }]], creep: 0.015 },
  14: { keys: [[0, { pos: [SQUID[0] - 4.2, 1.5, SQUID[2] + 7.6], look: [SQUID[0], 1.1, SQUID[2]], fov: 38 }]], creep: 0.02 },
  15: { keys: [[0, { pos: [B[0] - 0.15, 1.75, B[2] - 2.6], look: [B[0], 1.75, B[2]], fov: 36 }], [W.laut - 68.3 - 0.9, { pos: [B[0] - 0.15, 1.75, B[2] - 2.6], look: [B[0], 1.75, B[2]], fov: 36 }],
    [W.laut - 68.3, { pos: [B[0] + 4.2, 2.6, B[2] + 3.2], look: [B[0] - 6, 1.6, B[2] - 30], fov: 44, roll: 0.02 }]], creep: 0.004 },
  16: { keys: [[0, { pos: [1.0, 1.6, -22.5], look: [1.0, 1.7, -34], fov: 44 }], [5.5, { pos: [1.0, 1.75, -24.0], look: [1.0, 1.9, -34], fov: 42, roll: -0.02 }]], creep: 0.004 },
};
export const camAt = (id: number, fr: number): Cam => {
  const s = SHOTS[id - 1];
  return at(TRACKS[id], (fr - s.a) / FPS);
};
export const KICKS: [number, number][] = [[f(W.rupanya), 1], [f(W.lagi), 0.6], [f(W.n85), 0.7], [f(W.n15), 0.7], [f(W.akumai), 0.8]];
export const kickAt = (fr: number) => {
  let r = 0;
  for (const [k, a] of KICKS) { const d = fr - k; if (d >= 0 && d < 7) r += a * 0.012 * (1 - d / 7) * (d % 2 ? -1 : 1); }
  return r;
};

// ---------------- lens blur (cInf px at 1080 wide); focus defaults to the look point ----------------
const DOF: Record<number, number> = { 1: 0, 2: 0, 3: 4, 4: 10, 5: 14, 6: 0, 7: 11, 8: 6, 9: 4, 10: 8, 11: 8, 12: 3, 13: 10, 14: 8, 15: 6, 16: 5 };
export const dofAt = (fr: number): { cInf: number; focus?: (fr: number) => V3 } => ({ cInf: DOF[shotAt(fr).id] ?? 0 });

// ---------------- subtitles (standard spelling; the voice is in Terengganu dialect) ----------------
export const SUBS: [number, number, string][] = [
  [0.9, 3.4, "244 kilometer pantai."],
  [3.4, 4.9, "Tujuh pulau."],
  [4.9, 7.6, "128 tapak selam."],
  [7.7, 9.6, "Semuanya dalam satu negeri."],
  [9.9, 12.1, "Ini Wan, dari Pulau Pinang."],
  [12.2, 15.8, "Bagi Wan, Terengganu cuma satu benda: keropok lekor."],
  [16.4, 18.9, "Dia teropong peta guna keropok lekor."],
  [19.1, 21.5, "Nampak lekor. Nampak lekor."],
  [21.6, 23.5, "Nampak… lekor lagi."],
  [24.4, 27.8, "“Jauh. Tak ada apa nak tengok,” kata Wan."],
  [28.2, 30.4, "Rupanya malam itu,"],
  [30.4, 33.4, "30 motosikal besar dari Terengganu sampai di Pulau Pinang."],
  [33.5, 37.5, "Delegasi 85 orang, Truly Terengganu Tour."],
  [37.7, 39.5, "Mereka bawa enam kluster:"],
  [39.5, 42.2, "bandaraya, pulau dan pantai,"],
  [42.2, 44.6, "Kenyir Geopark, seni budaya,"],
  [44.6, 47.4, "alam semula jadi, dan pelancongan Islam."],
  [47.7, 50.6, "Siap dengan maskot Mek Ara dan Awang Nelang,"],
  [50.6, 52.8, "dan Bunga Kenanga Lapan Kelopak."],
  [53.2, 55.6, "Tahun 2025,"],
  [55.6, 58.1, "lebih 15 juta pelawat domestik datang ke Terengganu."],
  [58.2, 61.6, "Pelancongan bawa masuk RM5.8 bilion."],
  [61.9, 64.6, "Tahun depan, 17 acara utama."],
  [64.9, 67.9, "April dan Mei, musim candat sotong!"],
  [68.4, 70.6, "Wan turunkan keropok lekor…"],
  [70.7, 71.9, "nampak laut biru."],
  [72.0, 74.3, "“Terengganu, aku datang!”"],
  [74.5, 77.7, "Tag kawan yang ingat Terengganu cuma keropok lekor."],
];
