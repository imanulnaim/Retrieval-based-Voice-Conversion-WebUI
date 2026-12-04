// "Kasut Mulut Ikan": shots timed to the Terengganu-accent voice (nafkah_short/voice/words_raw.json), camera keys,
// lens blur per shot and the standard-Malay subtitles. Same grammar as the bridge short: cuts on big reframes,
// every hold creeps in, glides are symmetric smootherstep.
export const FPS = 30;
export const TOTAL = 2850; // 95 s (voice ends 94.5 s)
export const D0 = 0; // ground height (build.ts helpers read it)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const f = (t: number) => Math.round(t * FPS);

// ---------------- places ----------------
export const HOUSE: V3 = [0, 0, 6]; // kampung house (front faces -z, the sea)
export const VER = 1.6; // veranda floor height (house on stilts)
export const COURT: V3 = [400, 0, 30]; // Mahkamah Syariah (front faces -z, plaza in front)
export const JAIL: V3 = [452, 0, 14];
export const STACK_A: V3 = [393, 0, 4]; // the 1,719 child-maintenance files
export const TOWER_B: V3 = [404, 0, 8]; // 30,468 divorces
export const STACK_C: V3 = [411, 0, 8]; // 1,719 claims next to it

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Scene = "hook" | "lawyerHook" | "kampung" | "kids" | "sneak" | "veranda" | "shoe" | "think" | "lawyer" | "folders"
  | "counter" | "boat" | "jail" | "release" | "stack" | "mothers" | "towers" | "shoe2" | "finale";
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene; sunAz?: number; sunEl?: number };
const S = (id: number, ta: number, tb: number, scene: Scene, light: Light = "day", extra: Partial<ShotDef> = {}): ShotDef =>
  ({ id, a: f(ta), b: f(tb), light, scene, ...extra });
export const SHOTS: ShotDef[] = [
  S(1, 0, 4.5, "hook"),
  S(2, 4.5, 7.4, "lawyerHook"),
  S(3, 7.4, 11.0, "kampung"),
  S(4, 11.0, 14.2, "kids"),
  S(5, 14.2, 17.8, "sneak"),
  S(6, 17.8, 22.2, "veranda"),
  S(7, 22.2, 25.6, "shoe"),
  S(8, 25.6, 32.6, "think"),
  S(9, 32.6, 39.9, "lawyer"),
  S(10, 39.9, 44.6, "folders"),
  S(11, 44.6, 49.9, "counter"),
  S(12, 49.9, 53.8, "boat"),
  S(13, 53.8, 59.8, "jail"),
  S(14, 59.8, 64.9, "release"),
  S(15, 64.9, 74.6, "stack"),
  S(16, 74.6, 77.1, "mothers"),
  S(17, 77.1, 84.8, "towers"),
  S(18, 84.8, 89.0, "shoe2", "golden"),
  { ...S(19, 89.0, 95.0, "finale", "golden"), b: TOTAL },
];
/** crossfades (frames) at place / time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 3: 8, 12: 8, 13: 8, 15: 10, 18: 10, 19: 8 };
export const FLASH_AT = f(7.4);
export const shotAt = (fr: number) => SHOTS.find((s) => fr >= s.a && fr < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (fr: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && fr >= s.a - x / 2 && fr < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (fr - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(fr).id, alpha: 1 }];
};

// ---------------- word beats (s) ----------------
export const W = {
  ghaib: 15.94, buruk: 13.42, beras: 20.22, ternganga: 23.38, ikan: 24.2, mahal: 28.5, susah: 29.66, malu: 31.0,
  rupanya: 33.04, lantik: 36.24, tanggung: 38.06, nafkah1: 40.44, nafkah2: 41.48, fasakh: 42.8, taklik: 43.64,
  hakim: 46.34, mudah: 49.1, dokbaik: 50.14, liat: 52.86, penjara: 56.86, n14: 57.38, n30: 58.32, terbuka: 60.54,
  tunggakan: 62.22, lunas: 63.1, n1531: 68.94, n1719: 71.78, sembilan: 75.08, n30k: 79.74, n1700: 82.16,
  kasut2: 86.1, ternganga2: 87.2, takut: 89.26, mahkamah: 90.86, hak: 92.4,
};
/** walkers */
export const KY_WALK = (t: number): V3 => [398.85, 0, 11.6 - 0.9 * t]; // hook: Kak Yah toward the court
export const EX_WALK = (t: number): V3 => [399.75, 0, 13.0 - 0.9 * t];
export const SNEAK = (t: number): V3 => { const u = t - 14.2; return [3.5 + 0.9 * u, 0, -6 - 0.5 * u]; };

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type K = { pos: V3; look: V3; fov?: number; roll?: number };
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** one shot = list of keys at shot-local seconds; between keys a smootherstep glide; the camera also creeps in
 *  toward its look point by `creep` of the distance per second (every hold pushes in) */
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
const H = HOUSE, C = COURT;
const TRACKS: Record<number, Track> = {
  1: { keys: [[0, { pos: [399.25, 1.35, 4.4], look: [399.3, 2.9, 20], fov: 42 }], [4.5, { pos: [399.25, 1.35, 1.2], look: [399.3, 2.6, 20], fov: 40 }]], creep: 0.006 },
  2: { keys: [[0, { pos: [398.5, 1.45, 11.2], look: [399.4, 1.35, 15.4], fov: 34 }]], creep: 0.03 },
  3: { keys: [[0, { pos: [-7, 9, -24], look: [0, 2.5, 4], fov: 40 }], [3.2, { pos: [-3.5, 2.6, -11], look: [0, 2.2, 3], fov: 38, roll: 0.02 }]], creep: 0.006 },
  4: { keys: [[0, { pos: [1.2, 1.15, -7.5], look: [1.6, 1.0, -1.0], fov: 38 }]], creep: 0.025 },
  5: { keys: [[0, { pos: [0.5, 1.4, -14], look: [4.0, 1.1, -6.5], fov: 36 }], [3.6, { pos: [1.5, 1.4, -14.5], look: [5.0, 1.1, -6.9], fov: 36 }]], creep: 0.01 },
  6: { keys: [[0, { pos: [-0.2, 2.75, -2.6], look: [-0.4, 2.15, 1.4], fov: 36 }], [2.2, { pos: [0.1, 2.7, -1.6], look: [-0.1, 2.0, 1.2], fov: 34, roll: -0.03 }]], creep: 0.015 },
  7: { keys: [[0, { pos: [0.7, 0.35, -4.1], look: [1.25, 0.32, -1.6], fov: 34 }]], creep: 0.03 },
  8: { keys: [[0, { pos: [-0.2, 1.5, -6.2], look: [0.25, 1.7, -0.6], fov: 36 }], [2.9, { pos: [-0.1, 1.5, -5.2], look: [0.2, 1.9, -0.6], fov: 34 }],
    [5.4, { pos: [0.0, 1.55, -3.9], look: [0.2, 1.65, -0.6], fov: 32, roll: 0.03 }]], creep: 0.01 },
  9: { keys: [[0, { pos: [0.9, 1.4, -7.2], look: [0.6, 1.25, -1.6], fov: 38 }], [1.0, { pos: [0.6, 1.3, -6.2], look: [0.6, 1.2, -1.6], fov: 36, roll: -0.04 }]], creep: 0.012 },
  10: { keys: [[0, { pos: [1.3, 1.55, -4.6], look: [1.4, 1.75, -1.4], fov: 38 }]], creep: 0.02 },
  11: { keys: [[0, { pos: [396, 1.5, 9.5], look: [400.2, 1.6, 19.5], fov: 38 }], [3.2, { pos: [397.6, 1.4, 12.6], look: [400.2, 1.45, 19.3], fov: 34 }]], creep: 0.008 },
  12: { keys: [[0, { pos: [-14.5, 1.3, -21], look: [-9.6, 1.0, -27.2], fov: 36 }]], creep: 0.03 },
  13: { keys: [[0, { pos: [JAIL[0] + 1.2, 1.45, JAIL[2] - 6.5], look: [JAIL[0] + 1.0, 1.25, JAIL[2] + 1], fov: 38 }], [3.2, { pos: [JAIL[0] + 1.25, 1.4, JAIL[2] - 4.6], look: [JAIL[0] + 1.0, 1.2, JAIL[2] + 1], fov: 36, roll: 0.03 }]], creep: 0.01 },
  14: { keys: [[0, { pos: [JAIL[0] - 2.4, 1.5, JAIL[2] - 6.8], look: [JAIL[0] + 0.3, 1.2, JAIL[2]], fov: 38 }]], creep: 0.012 },
  15: { keys: [[0, { pos: [STACK_A[0] - 4.5, 0.9, STACK_A[2] - 6.5], look: [STACK_A[0], 0.9, STACK_A[2]], fov: 40 }],
    [6.5, { pos: [STACK_A[0] - 4.0, 4.2, STACK_A[2] - 7.5], look: [STACK_A[0], 3.0, STACK_A[2]], fov: 40, roll: -0.03 }]], creep: 0.004 },
  16: { keys: [[0, { pos: [400, 1.5, -10.5], look: [400, 1.15, -3.5], fov: 44 }]], creep: 0.02 },
  17: { keys: [[0, { pos: [TOWER_B[0] - 3, 1.2, TOWER_B[2] - 9], look: [TOWER_B[0], 3.5, TOWER_B[2]], fov: 44 }],
    [2.9, { pos: [406.5, 7, -17.5], look: [406.5, 11.3, TOWER_B[2]], fov: 54 }],
    [4.4, { pos: [406.5, 7, -16.8], look: [406.5, 11.3, TOWER_B[2]], fov: 54 }],
    [5.6, { pos: [406, 1.2, -0.5], look: [409.5, 1.1, 7.5], fov: 38, roll: 0.03 }]], creep: 0.004 },
  18: { keys: [[0, { pos: [0.7, 0.35, -4.1], look: [1.25, 0.32, -1.6], fov: 34 }]], creep: 0.03 },
  19: { keys: [[0, { pos: [399, 1.4, -2.5], look: [400, 3.5, 22], fov: 44 }], [3.4, { pos: [399.2, 1.3, 1.5], look: [400, 2.4, 14], fov: 40, roll: 0.02 }]], creep: 0.008 },
};
export const camAt = (id: number, fr: number): Cam => {
  const s = SHOTS[id - 1];
  return at(TRACKS[id], (fr - s.a) / FPS);
};
export const KICKS: [number, number][] = [[f(W.ghaib), 0.8], [f(W.rupanya), 1], [f(W.mudah), 0.7], [f(W.lunas), 0.8], [f(W.n30k), 0.6]];
/** impact flip-shake: sign flips every frame, decays over 7 f (applied as a small roll + look offset) */
export const kickAt = (fr: number) => {
  let r = 0;
  for (const [k, a] of KICKS) { const d = fr - k; if (d >= 0 && d < 7) r += a * 0.012 * (1 - d / 7) * (d % 2 ? -1 : 1); }
  return r;
};

// ---------------- lens blur (cInf px at 1080 wide); focus defaults to the look point ----------------
const DOF: Record<number, number> = { 1: 4, 2: 13, 3: 0, 4: 10, 5: 6, 6: 12, 7: 15, 8: 12, 9: 11, 10: 13, 11: 8, 12: 11, 13: 10, 14: 8,
  15: 5, 16: 7, 17: 0, 18: 15, 19: 5 };
export const dofAt = (fr: number): { cInf: number; focus?: (fr: number) => V3 } => ({ cInf: DOF[shotAt(fr).id] ?? 0 });

// ---------------- subtitles (standard spelling; the voice is in Terengganu dialect) ----------------
export const SUBS: [number, number, string][] = [
  [0.0, 4.5, "Di Terengganu, seorang ibu boleh bawa bekas suaminya ke mahkamah…"],
  [4.5, 7.3, "…tanpa bayar seringgit pun untuk peguam."],
  [8.2, 10.9, "Ini Kak Yah dari Kuala Terengganu."],
  [11.0, 14.2, "Tiga orang anak, satu motosikal buruk,"],
  [14.2, 17.3, "dan bekas suami yang ghaib setiap hujung bulan."],
  [18.3, 21.9, "Yuran sekolah naik. Beras tinggal segenggam."],
  [22.3, 25.1, "Kasut si sulung dah ternganga macam mulut ikan."],
  [25.7, 28.1, "Kak Yah fikir, nak tuntut di mahkamah…"],
  [28.1, 31.8, "mesti mahal, mesti susah, mesti malu."],
  [33.0, 35.7, "Rupanya, untuk golongan asnaf,"],
  [35.7, 39.7, "MAIDAM lantik peguam, dan tanggung kosnya sepenuhnya."],
  [40.4, 44.2, "Nafkah anak, nafkah isteri, fasakh, taklik."],
  [44.9, 49.6, "Nasib baik, kata Ketua Hakim Syarie, memfailkannya sangat mudah."],
  [50.1, 53.6, "Nasib tak baik… untuk bekas suami yang liat bayar."],
  [53.9, 59.7, "Ingkar perintah mahkamah? Boleh masuk penjara 14 hingga 30 hari."],
  [59.9, 64.2, "Tapi pintunya terbuka awal, sebaik tunggakan nafkah dilunaskan."],
  [65.2, 70.9, "Sejak 2020, Mahkamah Syariah Terengganu selesaikan 1,531…"],
  [70.9, 74.6, "…daripada 1,719 kes nafkah anak."],
  [74.6, 76.8, "Hampir sembilan daripada sepuluh."],
  [77.3, 79.6, "Tapi bandingkan ini:"],
  [79.6, 84.5, "30 ribu perceraian… dan cuma 1,700 tuntutan nafkah anak."],
  [85.0, 88.9, "Jadi kalau kasut anak anda pun dah ternganga macam mulut ikan…"],
  [88.9, 90.4, "jangan takut."],
  [90.5, 92.3, "Pergi ke Mahkamah Syariah."],
  [92.3, 95.0, "Hak anak, jangan dibiar."],
];
