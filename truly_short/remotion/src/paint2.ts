// Painted textures for the Terengganu world: wooden wall panels, the court facade with arches, sand, paving,
// boat hull stripes, the court sign. Same canvas cache as paint.ts.
import { ctex } from "./paint";

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const blot = (g: CanvasRenderingContext2D, x: number, y: number, rad: number, rgb: string, a: number) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
};

/** traditional Terengganu wall: vertical boards in framed panels (1024 px = 2 m wide x 2 m) */
export const woodWall = (base = "#9a5f36") => ctex("woodWall" + base, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 32) {
    const k = U(r, -1, 1);
    g.fillStyle = k > 0 ? `rgba(255,220,180,${0.08 * k})` : `rgba(40,20,10,${-0.1 * k})`;
    g.fillRect(x, 0, 32, 1024);
    g.fillStyle = "rgba(35,18,10,0.45)"; g.fillRect(x, 0, 2, 1024);
  }
  // frames: two panels a side, light rails (the "janda berhias" grid)
  g.fillStyle = "#c9864f";
  for (const y of [0, 486, 1000]) g.fillRect(0, y, 1024, 24);
  for (const x of [0, 500, 1000]) g.fillRect(x, 0, 24, 1024);
  g.fillStyle = "rgba(35,18,10,0.55)";
  for (const y of [24, 510]) g.fillRect(0, y, 1024, 3);
  for (let i = 0; i < 10; i++) blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 60, 160), "50,30,15", 0.12);
});

/** carved gable panel (tebar layar) */
export const gablePanel = () => ctex("gablePanel", 512, 256, (g) => {
  g.fillStyle = "#b9763f"; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "#5a3018"; g.lineWidth = 5;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(256, 20); g.lineTo(20 + i * 59, 250); g.stroke(); }
  g.fillStyle = "#f0d08a";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(70 + i * 62, 210, 10, 0, TAU); g.fill(); }
});

/** window with wooden shutters open (1 x 1.2 m) */
export const shutterWin = () => ctex("shutterWin", 256, 320, (g) => {
  g.fillStyle = "#3d2a2a"; g.fillRect(0, 0, 256, 320);
  g.fillStyle = "#5d6fa8"; g.fillRect(28, 28, 200, 264);
  g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.moveTo(40, 280); g.lineTo(120, 40); g.lineTo(150, 40); g.lineTo(70, 280); g.fill();
  g.fillStyle = "#e8d6a8"; for (let i = 0; i < 6; i++) g.fillRect(28, 40 + i * 44, 200, 6);
  g.strokeStyle = "#f4ead0"; g.lineWidth = 14; g.strokeRect(14, 14, 228, 292);
});

export const sand = () => ctex("sandHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#e8cf98"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 22; i++) blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 100, 260), r() > 0.5 ? "250,232,190" : "205,170,115", 0.35);
  for (let i = 0; i < 2200; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,245,220,0.5)" : "rgba(170,135,90,0.35)"; g.fillRect(U(r, 0, 1024), U(r, 0, 1024), 2, 2); }
  for (let i = 0; i < 26; i++) { // shells and twigs
    g.fillStyle = r() > 0.5 ? "#f6efe0" : "#c7a27a"; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), 6, 3.5, U(r, 0, 3), 0, TAU); g.fill();
  }
});

export const paving = () => ctex("paving", 1024, 1024, (g, r) => {
  const n = 8, s = 1024 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = U(r, -1, 1);
    g.fillStyle = `rgb(${Math.round(222 + 10 * v)},${Math.round(214 + 10 * v)},${Math.round(200 + 9 * v)})`;
    g.fillRect(i * s, j * s, s, s);
  }
  g.fillStyle = "rgba(120,105,90,0.55)";
  for (let i = 0; i <= n; i++) { g.fillRect(i * s - 2, 0, 4, 1024); g.fillRect(0, i * s - 2, 1024, 4); }
  for (let i = 0; i < 12; i++) blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 80, 200), "150,130,110", 0.1);
});

/** court facade: white plaster, a row of pointed arches with green-blue glass, gold trim (1024 px = 12 m x 6 m) */
export const courtFacade = () => ctex("courtFacade", 2048, 1024, (g, r) => {
  g.fillStyle = "#f3efe6"; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 8; i++) blot(g, U(r, 0, 2048), U(r, 0, 1024), U(r, 120, 300), "200,190,170", 0.12);
  const n = 7, w = 2048 / n;
  for (let i = 0; i < n; i++) {
    const cx = w * i + w / 2, aw = w * 0.32, top = 260, bot = 900;
    g.fillStyle = "#d8cfbd"; // reveal
    g.beginPath(); g.moveTo(cx - aw - 14, bot); g.lineTo(cx - aw - 14, top + 120); g.quadraticCurveTo(cx - aw - 14, top - 30, cx, top - 70);
    g.quadraticCurveTo(cx + aw + 14, top - 30, cx + aw + 14, top + 120); g.lineTo(cx + aw + 14, bot); g.fill();
    g.fillStyle = "#4f8f9c"; // glass
    g.beginPath(); g.moveTo(cx - aw, bot); g.lineTo(cx - aw, top + 120); g.quadraticCurveTo(cx - aw, top - 10, cx, top - 50);
    g.quadraticCurveTo(cx + aw, top - 10, cx + aw, top + 120); g.lineTo(cx + aw, bot); g.fill();
    g.fillStyle = "rgba(255,255,255,0.22)"; g.beginPath(); g.moveTo(cx - aw + 20, bot - 20); g.lineTo(cx + 10, top + 40); g.lineTo(cx + 40, top + 40); g.lineTo(cx - aw + 50, bot - 20); g.fill();
    g.strokeStyle = "#f8f5ee"; g.lineWidth = 8; g.beginPath(); g.moveTo(cx, top - 40); g.lineTo(cx, bot); g.moveTo(cx - aw, top + 260); g.lineTo(cx + aw, top + 260); g.stroke();
  }
  g.fillStyle = "#c9a54a"; g.fillRect(0, 70, 2048, 18); g.fillRect(0, 960, 2048, 14);
  g.fillStyle = "#2f7a5a"; for (let x = 0; x < 2048; x += 64) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 32, 30); g.lineTo(x + 64, 70); g.fill(); }
});

/** the court's sign (unlit): green board, gold letters */
export const courtSign = () => ctex("courtSign", 2048, 256, (g) => {
  g.fillStyle = "#1f5f46"; g.fillRect(0, 0, 2048, 256);
  g.strokeStyle = "#d9b44a"; g.lineWidth = 12; g.strokeRect(14, 14, 2020, 228);
  g.fillStyle = "#f2d57a"; g.font = "bold 150px DejaVu Sans, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("MAHKAMAH SYARIAH", 1024, 136);
});

/** perahu hull: bright painted bands */
export const hull = (a: string, b: string) => ctex("hull" + a + b, 1024, 256, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = b; g.fillRect(0, 70, 1024, 46);
  g.fillStyle = "#f4ead0"; g.fillRect(0, 116, 1024, 12); g.fillRect(0, 0, 1024, 16);
  g.fillStyle = "#e8c45a"; for (let x = 40; x < 1024; x += 120) { g.beginPath(); g.moveTo(x, 190); g.lineTo(x + 30, 160); g.lineTo(x + 60, 190); g.lineTo(x + 30, 220); g.fill(); }
});

export const plaster = (key: string, col: string) => ctex("plaster" + key, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) blot(g, U(r, 0, 512), U(r, 0, 512), U(r, 60, 160), "120,110,100", 0.08);
});

export const sack = () => ctex("sack", 256, 256, (g, r) => {
  g.fillStyle = "#e6dcc2"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 6) { g.fillStyle = "rgba(150,130,100,0.25)"; g.fillRect(i, 0, 2, 256); g.fillRect(0, i, 256, 2); }
  g.fillStyle = "#c2453f"; g.fillRect(40, 90, 176, 60);
  g.fillStyle = "#f4ead0"; g.beginPath(); g.ellipse(128, 120, 40, 18, 0, 0, TAU); g.fill();
});
