import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {continueRender, delayRender} from 'remotion';

const MONT = 'MontLocal';
const INTER = 'InterLocal';
if (typeof window !== 'undefined') {
  const h = delayRender('fonts');
  Promise.all([
    new FontFace(MONT, `url(${staticFile('montserrat.woff2')}) format('woff2')`, {weight: '100 900'}).load(),
    new FontFace(INTER, `url(${staticFile('inter.woff2')}) format('woff2')`, {weight: '100 900'}).load(),
  ]).then((fs) => {
    fs.forEach((f) => (document as any).fonts.add(f));
    continueRender(h);
  });
}

export const FPS = 30;
export const TOTAL = 102;
const s = (t: number) => Math.round(t * FPS);

const BG = '#0b1716';
const PANEL = '#13292a';
const RED = '#10b5a3';
const HI = '#3ee6cf';
const WHITE = '#f2f7f6';
const GREY = '#8ea6a3';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);

/* ---------- primitives ---------- */

/* story time (old layout) <- real time (VO aligned) */
const WARP: [number, number][] = [
  [3.0, 0], [6.8, 2.5], [8.38, 3.3], [10.9, 6],
  [12.7, 9.5], [14.6, 13], [16.3, 16.4], [18.9, 20],
  [19.3, 20.4], [21.3, 24], [25.0, 28], [28.5, 31], [32.4, 34.5], [36.6, 38.2], [41.7, 42],
  [44.2, 44], [50.5, 46.5], [54.8, 50], [60.8, 56], [66.7, 58.5], [70.1, 62.5], [75.9, 68],
  [76.6, 69], [82.8, 73.2], [85.0, 75.4], [87.0, 77.1], [89.9, 79.5], [92.5, 81.5], [94.1, 83.5], [96.3, 85.5], [98.0, 87.0], [98.6, 88],
];
const warp = (rt: number) => {
  if (rt < WARP[0][0]) return -10;
  if (rt >= WARP[WARP.length - 1][0]) return 100;
  return interpolate(rt, WARP.map((w) => w[0]), WARP.map((w) => w[1]));
};
const useRealT = () => useCurrentFrame() / FPS;
const useT = () => warp(useRealT());

const prog = (t: number, a: number, b: number) =>
  interpolate(t, [a, b], [0, 1], {...clamp, easing: ease});

const Reveal: React.FC<{at: number; children: React.ReactNode; dur?: number; out?: number; style?: React.CSSProperties}> = ({
  at,
  children,
  dur = 0.45,
  out,
  style,
}) => {
  const t = useT();
  const p = prog(t, at, at + dur);
  const o = out !== undefined ? prog(t, out, out + 0.35) : 0;
  return (
    <div style={{overflow: 'hidden', ...style}}>
      <div style={{transform: `translateY(${(1 - p) * 110 - o * 110}%)`}}>{children}</div>
    </div>
  );
};

const Pop: React.FC<{at: number; children: React.ReactNode; style?: React.CSSProperties; from?: number}> = ({
  at,
  children,
  style,
  from = 1.25,
}) => {
  const frame = useT() * FPS;
  const {fps} = useVideoConfig();
  const sp = spring({frame: frame - s(at), fps, config: {damping: 14, stiffness: 180}});
  const op = interpolate(frame, [s(at), s(at) + 4], [0, 1], clamp);
  return <div style={{transform: `scale(${from - (from - 1) * sp})`, opacity: op, ...style}}>{children}</div>;
};

const Fade: React.FC<{at: number; out?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({at, out, children, style}) => {
  const t = useT();
  let o = prog(t, at, at + 0.35);
  if (out !== undefined) o *= 1 - prog(t, out, out + 0.35);
  return <div style={{opacity: o, ...style}}>{children}</div>;
};

const DotGrid: React.FC<{x: number; y: number; cols?: number; rows?: number; seed?: number}> = ({x, y, cols = 5, rows = 3, seed = 1}) => {
  const frame = useCurrentFrame();
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = (r * cols + c) * 7 + seed * 13;
      const on = Math.floor(frame / 6 + k) % 5 !== 0;
      const red = (k + Math.floor(frame / 18)) % 4 === 0;
      cells.push(
        <div
          key={`${r}-${c}`}
          style={{
            position: 'absolute',
            left: c * 26,
            top: r * 26,
            width: 10,
            height: 10,
            background: red ? RED : WHITE,
            opacity: on ? 0.9 : 0.15,
          }}
        />
      );
    }
  return <div style={{position: 'absolute', left: x, top: y}}>{cells}</div>;
};

const XMark: React.FC<{x: number; y: number; size?: number; color?: string}> = ({x, y, size = 34, color = RED}) => {
  const frame = useCurrentFrame();
  const rot = 45 + frame * 1.2;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: size, height: size, transform: `rotate(${rot}deg)`}}>
      <div style={{position: 'absolute', left: size / 2 - 2.5, top: 0, width: 5, height: size, background: color}} />
      <div style={{position: 'absolute', top: size / 2 - 2.5, left: 0, height: 5, width: size, background: color}} />
    </div>
  );
};

const Tag: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = RED}) => (
  <div
    style={{
      display: 'inline-block',
      background: color,
      color: WHITE,
      fontFamily: INTER,
      fontWeight: 700,
      fontSize: 30,
      letterSpacing: 4,
      padding: '8px 20px',
      textTransform: 'uppercase',
    }}
  >
    {children}
  </div>
);

const Source: React.FC<{children: React.ReactNode; at?: number}> = ({children, at = 0}) => (
  <Fade at={at} style={{position: 'absolute', left: 80, bottom: 150, right: 80}}>
    <div style={{fontFamily: INTER, fontWeight: 500, fontSize: 26, color: GREY, letterSpacing: 1}}>
      <span style={{display: 'inline-block', width: 14, height: 14, background: RED, marginRight: 14}} />
      {children}
    </div>
  </Fade>
);

const H: React.FC<{size?: number; color?: string; children: React.ReactNode; style?: React.CSSProperties}> = ({
  size = 120,
  color = WHITE,
  children,
  style,
}) => (
  <div
    style={{
      fontFamily: MONT,
      fontWeight: 900,
      fontSize: size,
      lineHeight: 0.98,
      color,
      textTransform: 'uppercase',
      letterSpacing: -1,
      ...style,
    }}
  >
    {children}
  </div>
);

const Count: React.FC<{from?: number; to: number; at: number; dur?: number; dec?: number}> = ({from = 0, to, at, dur = 1.2, dec = 2}) => {
  const t = useT();
  const v = interpolate(t, [at, at + dur], [from, to], {...clamp, easing: Easing.out(Easing.cubic)});
  return <>{v.toFixed(dec)}</>;
};

/* ---------- background, grain, transitions ---------- */

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: BG}}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse at 50% 40%, rgba(40,200,180,0.10) 0%, rgba(0,0,0,0) 60%)',
        }}
      />
      <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.09, mixBlendMode: 'screen'}}>
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 12} />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
      <AbsoluteFill style={{boxShadow: 'inset 0 0 260px rgba(0,0,0,0.85)'}} />
    </AbsoluteFill>
  );
};

const Wipe: React.FC<{at: number}> = ({at}) => {
  const t = useRealT();
  if (t < at - 0.4 || t > at + 0.5) return null;
  const a = interpolate(t, [at - 0.35, at], [-1, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  const b = interpolate(t, [at + 0.02, at + 0.4], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const x = t < at ? a : b;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: 0, bottom: 0, width: 1080, left: x * 1080, background: RED}} />
      <div style={{position: 'absolute', top: 0, bottom: 0, width: 1080, left: x * 1080 - 1080 * 0.12 * (t < at ? -1 : 1), background: WHITE, opacity: 0.0}} />
    </AbsoluteFill>
  );
};

/* ---------- captions (VO text) ---------- */

const CAPS: [number, number, string][] = [
  [3.0, 7.5, 'Dua puluh daripada dua puluh enam rugi *24 juta*?'],
  [8.38, 8.95, '*Betul.*'],
  [8.95, 10.8, 'Sekarang, tengok gambar penuhnya.'],
  [11.09, 12.6, 'Angka ini daripada *Laporan Ketua Audit Negara*.'],
  [12.74, 14.9, 'Tapi dengar betul-betul:'],
  [15.16, 16.36, 'ini subsidiari *Badan Berkanun Negeri*'],
  [16.36, 18.3, '*bukan* keseluruhan syarikat berkaitan kerajaan Terengganu.'],
  [19.32, 21.26, 'Daripada 24 juta kerugian itu,'],
  [21.37, 24.54, 'hampir *10 juta* datang daripada *satu* syarikat sahaja'],
  [25.02, 27.83, 'PTB Bakti Holdings, sebuah syarikat pelaburan.'],
  [28.54, 31.65, '*41%* daripada jumlah rugi, satu entiti.'],
  [32.55, 36.6, 'Dalam senarai yang sama, ada anak syarikat milik yayasan kebajikan dan pendidikan'],
  [36.6, 41.1, 'yayasan yang dibiayai untuk *berbelanja bagi rakyat*, bukan untuk mengumpul untung.'],
  [41.98, 43.75, 'Sekarang gambar penuhnya.'],
  [44.31, 50.38, 'Terengganu Incorporated: hasil *RM1.75 bilion* pada tahun kewangan 2024,'],
  [50.66, 54.14, 'untung sebelum cukai *RM81.7 juta*.'],
  [54.86, 60.09, 'TDM Berhad: untung sebelum cukai *RM42.4 juta* pada 2025.'],
  [60.89, 63.85, 'EPIC Berhad: hasil tertinggi dalam sejarahnya'],
  [64.1, 69.38, '*RM411.9 juta*, dengan keuntungan *RM36.9 juta*.'],
  [70.17, 75.37, 'Kumpulan TI salurkan zakat perniagaan *RM8.63 juta* kepada MAIDAM.'],
  [76.45, 81.67, 'Belanjawan Terengganu 2027 menilai prestasi bukan pada untung rugi semata-mata'],
  [82.09, 86.66, 'tetapi pada kedudukan kewangan, mandat penubuhan dan sumbangan kepada rakyat.'],
  [87.01, 89.44, 'Institusi yang kuat digandingkan dengan yang lemah.'],
  [89.93, 91.72, 'Yang bermasalah, distruktur semula.'],
];

const renderRich = (txt: string) =>
  txt.split('*').map((p, i) => (
    <span key={i} style={{color: i % 2 ? HI : WHITE}}>
      {p}
    </span>
  ));

const Captions: React.FC = () => {
  const t = useRealT();
  const c = CAPS.find(([a, b]) => t >= a && t < b);
  if (!c) return null;
  const [a, b, txt] = c;
  const inP = prog(t, a, a + 0.25);
  const outP = 1 - prog(t, b - 0.18, b);
  return (
    <div
      style={{
        position: 'absolute',
        left: 70,
        right: 70,
        bottom: 250,
        textAlign: 'center',
        opacity: Math.min(inP, outP),
        transform: `translateY(${(1 - inP) * 20}px)`,
      }}
    >
      <span
        style={{
          fontFamily: MONT,
          fontWeight: 800,
          fontSize: 46,
          lineHeight: 1.35,
          background: 'rgba(6,16,15,0.85)',
          boxDecorationBreak: 'clone',
          WebkitBoxDecorationBreak: 'clone',
          padding: '6px 18px',
        }}
      >
        {renderRich(txt)}
      </span>
    </div>
  );
};

/* ---------- header bar (persistent) ---------- */

const Header: React.FC = () => {
  const t = useRealT();
  const p = prog(t, 3.0, 3.5) * (1 - prog(t, 98.4, 98.8));
  return (
    <div style={{position: 'absolute', top: 110, left: 80, right: 80, opacity: p}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <div style={{width: 18, height: 18, background: RED}} />
          <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 28, color: WHITE, letterSpacing: 6}}>SEMAK FAKTA</div>
        </div>
        <div style={{fontFamily: INTER, fontWeight: 500, fontSize: 26, color: GREY, letterSpacing: 4}}>SATU ANGKA, TIGA CERITA</div>
      </div>
      <div style={{marginTop: 22, height: 3, background: '#1f3534'}}>
        <div style={{height: 3, width: `${(t / TOTAL) * 100}%`, background: RED}} />
      </div>
    </div>
  );
};

/* ---------- BABAK 1: HOOK (0–6) ---------- */

const Babak1: React.FC = () => {
  const t = useT();
  const strike = prog(t, 2.5, 2.9);
  const up = prog(t, 3.2, 3.7);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: -60, top: 300, fontFamily: MONT, fontWeight: 900, fontSize: 900, color: 'transparent', WebkitTextStroke: '3px rgba(255,255,255,0.07)', lineHeight: 1}}>
        20
      </div>
      <DotGrid x={820} y={330} />
      <XMark x={120} y={340} />
      <div style={{position: 'absolute', left: 80, right: 80, top: 520, transform: `translateY(${-up * 210}px) scale(${1 - up * 0.42})`, transformOrigin: 'left top', opacity: 1 - up * 0.55}}>
        <Fade at={0}>
          <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 30, color: GREY, letterSpacing: 4, marginBottom: 24}}>TAJUK YANG TULAR:</div>
        </Fade>
        <div style={{position: 'relative'}}>
          <Reveal at={0.15}><H size={150}>20 daripada</H></Reveal>
          <Reveal at={0.35}><H size={150}>26 anak</H></Reveal>
          <Reveal at={0.55}><H size={150}>syarikat</H></Reveal>
          <Reveal at={0.75}><H size={150} color={RED}>rugi</H></Reveal>
          <div style={{position: 'absolute', left: -20, top: '52%', height: 22, width: `${strike * 105}%`, background: RED, transform: 'rotate(-6deg)', boxShadow: '0 0 30px rgba(16,181,163,0.6)'}} />
        </div>
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 900}}>
        <Pop at={3.3}>
          <div style={{background: WHITE, padding: '40px 44px'}}>
            <H size={110} color={RED}>Betul.</H>
            <H size={76} color={BG} style={{marginTop: 14}}>Tapi bukan keseluruhan cerita.</H>
          </div>
        </Pop>
        <Fade at={3.9}>
          <div style={{marginTop: 30, display: 'flex', gap: 20, alignItems: 'center'}}>
            <Tag>20/26 rugi</Tag>
            <div style={{fontFamily: MONT, fontWeight: 900, fontSize: 52, color: WHITE}}>RM24.01 JUTA</div>
          </div>
        </Fade>
      </div>
      <Source at={1}>Sumber: LKAN 2/2026</Source>
    </AbsoluteFill>
  );
};

/* ---------- BABAK 2: APA SEBENARNYA (6–20) ---------- */

const DocMock: React.FC<{t0: number}> = ({t0}) => {
  const t = useT();
  const z = interpolate(t, [t0, t0 + 7], [1, 1.1], clamp);
  const W = 960;
  const H = (W * 672) / 1055;
  const box = (y0: number, y1: number, at: number) => {
    const p = prog(t, at, at + 0.4);
    return (
      <div
        style={{
          position: 'absolute',
          left: -10,
          right: -10,
          top: (y0 / 672) * H - 8,
          height: ((y1 - y0) / 672) * H + 16,
          border: `6px solid ${RED}`,
          boxShadow: '0 0 40px rgba(16,181,163,0.7)',
          opacity: p,
          transform: `scaleX(${0.92 + 0.08 * p})`,
        }}
      />
    );
  };
  return (
    <div style={{position: 'absolute', left: 60, top: 330, width: W, transform: `scale(${z}) rotate(-1.5deg)`, transformOrigin: '50% 40%'}}>
      <div style={{position: 'relative', boxShadow: '0 40px 80px rgba(0,0,0,0.6)'}}>
        <Img src={staticFile('jadual12.jpg')} style={{width: W, height: H, display: 'block', filter: 'grayscale(1) contrast(1.15)'}} />
        {box(353, 385, t0 + 2.4)}
        {box(612, 645, t0 + 3.2)}
      </div>
      <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 22, color: GREY, marginTop: 16, letterSpacing: 2}}>
        LKAN 2/2026 · PENYATA KEWANGAN AGENSI NEGERI TERENGGANU · M/S 87
      </div>
    </div>
  );
};

const StatCard: React.FC<{at: number; big: string; label: string; red?: boolean}> = ({at, big, label, red}) => (
  <Pop at={at} style={{flex: 1}}>
    <div style={{background: red ? RED : PANEL, padding: '34px 32px', height: 300, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
      <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 28, color: WHITE, letterSpacing: 3, opacity: 0.85}}>{label}</div>
      <H size={92}>{big}</H>
    </div>
  </Pop>
);

const Babak2: React.FC = () => {
  const t = useT();
  const T = 6;
  const docOut = prog(t, T + 7, T + 7.5);
  return (
    <AbsoluteFill>
      <div style={{opacity: 1 - docOut * 0.85, filter: `blur(${docOut * 6}px)`}}>
        <DocMock t0={T} />
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 1170, display: 'flex', gap: 24, opacity: 1 - docOut}}>
        <StatCard at={T + 2.4} label="20 SYARIKAT RUGI" big="RM24.01J" red />
        <StatCard at={T + 3.2} label="6 SYARIKAT UNTUNG" big="RM2.12J" />
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 520}}>
        <Fade at={T + 7}>
          <Tag>Skop sebenar</Tag>
        </Fade>
        <div style={{marginTop: 36}}>
          <Reveal at={T + 7.2}><H size={118}>Subsidiari</H></Reveal>
          <Reveal at={T + 7.4}><H size={118}>Badan Berkanun</H></Reveal>
          <Reveal at={T + 7.6}><H size={118}>Negeri</H></Reveal>
          <Reveal at={T + 7.8}><H size={118} color={RED}>(BBN) sahaja</H></Reveal>
        </div>
        <Pop at={T + 10.4} style={{marginTop: 60}}>
          <div style={{border: `4px solid ${WHITE}`, padding: '26px 30px', display: 'flex', alignItems: 'center', gap: 24}}>
            <div style={{position: 'relative', width: 60, height: 60, flexShrink: 0}}>
              <XMark x={8} y={8} size={44} />
            </div>
            <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 44, color: WHITE, lineHeight: 1.15}}>BUKAN keseluruhan GLC Terengganu</div>
          </div>
        </Pop>
      </div>
      <DotGrid x={840} y={360} seed={3} />
      <Source at={T + 0.5}>Sumber: LKAN 2/2026, Jadual 12 & 13</Source>
    </AbsoluteFill>
  );
};

/* ---------- BABAK 3: RUGI DUDUK DI MANA (20–42) ---------- */

const Babak3: React.FC = () => {
  const t = useT();
  const T = 20;
  const H_MAX = 900;
  const grow = prog(t, T + 0.4, T + 1.8);
  const redGrow = prog(t, T + 4.0, T + 5.2);
  const part2 = prog(t, T + 14.3, T + 14.9);
  const redH = H_MAX * (9.96 / 24.01) * redGrow;
  return (
    <AbsoluteFill>
      {/* chart section */}
      <div style={{opacity: 1 - part2, transform: `translateX(${-part2 * 200}px)`}}>
        <div style={{position: 'absolute', left: 80, top: 260}}>
          <Fade at={T + 0.2}><Tag>Kerugian 2024</Tag></Fade>
          <div style={{marginTop: 22}}>
            <Reveal at={T + 0.4}><H size={96}>RM<Count to={24.01} at={T + 0.4} dur={1.4} /> juta</H></Reveal>
          </div>
        </div>
        <div style={{position: 'absolute', left: 120, top: 520, width: 300, height: H_MAX}}>
          <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: H_MAX * grow, background: PANEL, border: '2px solid #3a3d42'}} />
          <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: redH, background: RED, boxShadow: '0 0 60px rgba(16,181,163,0.45)'}} />
          <Fade at={T + 2.0} style={{position: 'absolute', top: 40, left: 0, right: 0, textAlign: 'center'}}>
            <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 40, color: GREY}}>RM14.05J</div>
            <div style={{fontFamily: INTER, fontWeight: 500, fontSize: 24, color: GREY}}>19 syarikat lain</div>
          </Fade>
        </div>
        <div style={{position: 'absolute', left: 470, right: 70, top: 560}}>
          <Fade at={T + 4.6}>
            <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 28, color: GREY, letterSpacing: 3}}>SATU SYARIKAT</div>
          </Fade>
          <div style={{marginTop: 10}}>
            <Reveal at={T + 4.8}><H size={118} color={RED}>RM<Count to={9.96} at={T + 4.8} dur={1.2} />J</H></Reveal>
          </div>
          <div style={{marginTop: 40}}>
            <Reveal at={T + 8.0}><H size={64}>PTB Bakti</H></Reveal>
            <Reveal at={T + 8.15}><H size={64}>Holdings</H></Reveal>
            <Fade at={T + 8.5} style={{marginTop: 18}}><Tag color="#3a3d42">Pelaburan · subsidiari LTAWNT</Tag></Fade>
          </div>
          <div style={{marginTop: 70}}>
            <Pop at={T + 11.0}>
              <div style={{fontFamily: MONT, fontWeight: 900, fontSize: 260, color: WHITE, lineHeight: 0.9}}>
                <Count to={41} at={T + 11.0} dur={1.0} dec={0} />%
              </div>
              <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 30, color: WHITE, letterSpacing: 2, marginTop: 10}}>DARIPADA JUMLAH RUGI 2024</div>
            </Pop>
          </div>
        </div>
      </div>
      {t > T + 7.8 && t < T + 11.2 && (
        <div style={{position: 'absolute', left: 50, right: 50, top: 1120, opacity: 1 - prog(t, T + 10.7, T + 11.1)}}>
          <Pop at={T + 8.0} from={1.1}>
            <div style={{background: BG, padding: 16, boxShadow: '0 30px 80px rgba(0,0,0,0.8)'}}>
              <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 24, color: GREY, letterSpacing: 2, marginBottom: 10}}>LKAN 2/2026 · JADUAL 13</div>
              <div style={{position: 'relative'}}>
                <Img src={staticFile('jadual13.jpg')} style={{width: 948, height: (948 * 274) / 1096, display: 'block', filter: 'grayscale(1) contrast(1.15)'}} />
                <div style={{position: 'absolute', left: -6, right: -6, top: (202 / 274) * 237 - 6, height: (36 / 274) * 237 + 12, border: `5px solid ${RED}`, opacity: prog(t, T + 8.5, T + 8.9), boxShadow: '0 0 30px rgba(16,181,163,0.7)'}} />
              </div>
            </div>
          </Pop>
        </div>
      )}
      {/* yayasan section */}
      <div style={{position: 'absolute', left: 80, right: 80, top: 300, opacity: part2}}>
        <Fade at={T + 14.5}><Tag>Subsidiari milik yayasan · rugi 2024</Tag></Fade>
        <div style={{marginTop: 40}}>
          {[
            ['Yayasan Terengganu', 'RM5.07J', '4 syarikat'],
            ['YPKT', 'RM0.58J', '1 syarikat'],
            ['Yayasan Islam Terengganu', 'RM0.08J', '2 syarikat'],
          ].map(([n, v, k], i) => {
            const on = prog(t, T + 15.4 + i * 1.0, T + 15.8 + i * 1.0);
            return (
              <div key={n} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '34px 30px', marginBottom: 18, background: `rgba(16,181,163,${on})`, border: `2px solid ${on > 0.5 ? RED : '#26403f'}`, transform: `translateX(${(1 - prog(t, T + 14.6 + i * 0.15, T + 15.1 + i * 0.15)) * 900}px)`}}>
                <div>
                  <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 46, color: WHITE, maxWidth: 620, lineHeight: 1.1}}>{n}</div>
                  <div style={{fontFamily: INTER, fontWeight: 500, fontSize: 26, color: WHITE, opacity: 0.75, marginTop: 6}}>{k}</div>
                </div>
                <div style={{fontFamily: MONT, fontWeight: 900, fontSize: 52, color: WHITE}}>{v}</div>
              </div>
            );
          })}
        </div>
        <div style={{marginTop: 50}}>
          <Reveal at={T + 18.2}><H size={78}>Dibiayai untuk</H></Reveal>
          <Reveal at={T + 18.4}><H size={78} color={RED}>berbelanja bagi rakyat.</H></Reveal>
          <Reveal at={T + 19.4}><H size={78} color={GREY}>Bukan kumpul untung.</H></Reveal>
        </div>
      </div>
      <DotGrid x={840} y={300} seed={5} />
      <Source at={T + 0.5}>Sumber: LKAN 2/2026 · 41% = 9.96 ÷ 24.01</Source>
    </AbsoluteFill>
  );
};

/* ---------- BABAK 4: GAMBAR PENUH (42–68) ---------- */

const CORP: {at: number; end: number; logo: string; img: string; tag: string; name: string; sub: string; metrics: [string, number, number, string][]; year: string}[] = [
  {at: 44, end: 50, logo: 'logo_ti.png', img: 'ti.jpg', tag: 'Korporat negeri', name: 'Terengganu Inc.', sub: 'TI', year: 'FY2024', metrics: [['HASIL', 1.75, 2, 'BILION'], ['UNTUNG SEBELUM CUKAI', 81.7, 1, 'JUTA']]},
  {at: 50, end: 56, logo: 'logo_tdm.png', img: 'tdm.jpg', tag: 'Korporat negeri', name: 'TDM Berhad', sub: 'TDM', year: '2025', metrics: [['UNTUNG SEBELUM CUKAI', 42.4, 1, 'JUTA']]},
  {at: 56, end: 62.5, logo: 'logo_epic.png', img: 'epic.jpg', tag: 'Rekod sejarah', name: 'EPIC Berhad', sub: 'EPIC', year: '2025', metrics: [['HASIL TERTINGGI', 411.9, 1, 'JUTA'], ['UNTUNG', 36.9, 1, 'JUTA']]},
  {at: 62.5, end: 68, logo: 'logo_ti.png', img: 'ti.jpg', tag: 'Zakat perniagaan', name: 'TI Group → MAIDAM', sub: 'ZAKAT', year: 'FY2024', metrics: [['DISALURKAN', 8.63, 2, 'JUTA']]},
];

const Photo: React.FC<{src: string; at: number; style?: React.CSSProperties; red?: boolean}> = ({src, at, style, red}) => {
  const t = useT();
  const z = 1.06 + (t - at) * 0.012;
  return (
    <div style={{position: 'absolute', overflow: 'hidden', ...style}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.2) brightness(0.85)', transform: `scale(${z})`}} />
      {red && <AbsoluteFill style={{background: RED, mixBlendMode: 'multiply'}} />}
    </div>
  );
};

const CorpCard: React.FC<{c: (typeof CORP)[number]; idx: number}> = ({c, idx}) => {
  const t = useT();
  if (t < c.at - 0.1 || t > c.end + 0.1) return null;
  const out = prog(t, c.end - 0.35, c.end);
  const inP = prog(t, c.at, c.at + 0.5);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 200, height: 640, clipPath: `inset(0 ${(1 - inP) * 100}% 0 0)`}}>
        <Photo src={c.img} at={c.at} style={{inset: 0}} />
        <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(21,23,26,0.35) 0%, rgba(21,23,26,0) 40%, ${BG} 100%)`}} />
        {!c.logo && <div style={{position: 'absolute', left: 0, top: 0, width: 170, height: 170, background: RED, mixBlendMode: 'multiply'}} />}
        {c.logo && (
          <div style={{position: 'absolute', left: 60, top: 110}}>
            <Pop at={c.at + 0.4}>
              <div style={{background: WHITE, padding: '18px 26px', boxShadow: '0 20px 50px rgba(0,0,0,0.5)'}}>
                <Img src={staticFile(c.logo)} style={{height: c.logo === 'logo_tdm.png' ? 74 : c.logo === 'logo_epic.png' ? 130 : 92, display: 'block'}} />
              </div>
            </Pop>
          </div>
        )}
        <div style={{position: 'absolute', right: 80, top: 40, display: 'flex', gap: 12}}>
          {CORP.map((_, i) => (
            <div key={i} style={{width: i === idx ? 60 : 18, height: 10, background: i === idx ? RED : 'rgba(255,255,255,0.5)'}} />
          ))}
        </div>
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 740}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
          <Fade at={c.at + 0.1}><Tag>{c.tag}</Tag></Fade>
          <Fade at={c.at + 0.3}>
            <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 30, color: GREY, letterSpacing: 3}}>{c.year}</div>
          </Fade>
        </div>
        <div style={{marginTop: 26}}>
          <Reveal at={c.at + 0.2}><H size={c.name.length > 14 ? 88 : 110}>{c.name}</H></Reveal>
        </div>
        <div style={{marginTop: 36, display: 'flex', flexDirection: 'column', gap: 22}}>
          {c.metrics.map(([lab, v, d, unit], i) => (
            <Pop key={lab} at={c.at + 0.9 + i * 1.6}>
              <div style={{background: i === 0 ? RED : PANEL, padding: '24px 36px'}}>
                <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 28, color: WHITE, letterSpacing: 3, opacity: 0.9}}>{lab}</div>
                <div style={{display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 6}}>
                  <H size={120}>RM<Count to={v} dec={d} at={c.at + 0.9 + i * 1.6} dur={1.3} /></H>
                  <H size={52}>{unit}</H>
                </div>
              </div>
            </Pop>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Babak4: React.FC = () => {
  const t = useT();
  const T = 42;
  const introOut = prog(t, T + 1.7, T + 2.0);
  const tiles = ['GAMBAR', 'PENUH'];
  return (
    <AbsoluteFill>
      {t < T + 2.1 && (
        <AbsoluteFill style={{opacity: 1 - introOut}}>
          {[0, 1, 2, 3].map((i) => {
            const p = prog(t, T + i * 0.12, T + 0.4 + i * 0.12);
            const row = Math.floor(i / 2);
            const col = i % 2;
            const red = i === 1 || i === 2;
            return (
              <div key={i} style={{position: 'absolute', left: col * 540, top: 420 + row * 540, width: 540, height: 540, background: red ? RED : PANEL, transform: `scale(${p})`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                {i === 0 && <H size={92}>{tiles[0]}</H>}
                {i === 3 && <H size={92}>{tiles[1]}</H>}
                {red && <Photo src={i === 1 ? 'ti.jpg' : 'epic.jpg'} at={T} red style={{inset: 0}} />}
                {red && <XMark x={250} y={250} color={WHITE} />}
              </div>
            );
          })}
        </AbsoluteFill>
      )}
      {CORP.map((c, i) => (
        <CorpCard key={c.name} c={c} idx={i} />
      ))}
            <Source at={T + 2}>Sumber: TSIS, 17/11/2026</Source>
    </AbsoluteFill>
  );
};

/* ---------- BABAK 5: PENUTUP (68–88) ---------- */

const Babak5: React.FC = () => {
  const t = useT();
  const T = 68;
  const part2 = prog(t, T + 13.2, T + 13.6);
  const endFade = prog(t, 87.3, 88);
  const glitch = t > 85.6 && t < 86.0 ? Math.sin(t * 400) * 10 : 0;
  return (
    <AbsoluteFill style={{opacity: 1 - endFade}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 1300, opacity: (1 - part2) * 0.32}}>
        <Photo src="wdi.jpg" at={T} style={{inset: 0}} />
        <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(21,23,26,0.2) 0%, ${BG} 100%)`}} />
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 280, opacity: 1 - part2}}>
        <Fade at={T + 0.2}><Tag>Belanjawan Terengganu 2027</Tag></Fade>
        <div style={{marginTop: 30}}>
          <Reveal at={T + 0.4}><H size={96}>Nilai prestasi</H></Reveal>
          <Reveal at={T + 0.6}><H size={96} color={GREY}>bukan untung</H></Reveal>
          <Reveal at={T + 0.8}><H size={96} color={GREY}>rugi semata-mata</H></Reveal>
        </div>
        <div style={{marginTop: 60, display: 'flex', flexDirection: 'column', gap: 20}}>
          {['Kedudukan kewangan', 'Mandat penubuhan', 'Sumbangan kepada rakyat'].map((x, i) => (
            <Pop key={x} at={T + 5.2 + i * 1.1}>
              <div style={{display: 'flex', alignItems: 'center', gap: 26, background: PANEL, padding: '26px 30px', borderLeft: `12px solid ${RED}`}}>
                <div style={{fontFamily: MONT, fontWeight: 900, fontSize: 54, color: RED}}>0{i + 1}</div>
                <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 50, color: WHITE, textTransform: 'uppercase'}}>{x}</div>
              </div>
            </Pop>
          ))}
        </div>
        <div style={{marginTop: 46, display: 'flex', gap: 20}}>
          <Pop at={T + 9.1} style={{flex: 1}}>
            <div style={{border: `3px solid ${WHITE}`, padding: '22px 24px', fontFamily: MONT, fontWeight: 800, fontSize: 34, color: WHITE, lineHeight: 1.2}}>KUAT + LEMAH<br /><span style={{color: RED}}>→ DIGANDING</span></div>
          </Pop>
          <Pop at={T + 11.5} style={{flex: 1}}>
            <div style={{border: `3px solid ${WHITE}`, padding: '22px 24px', fontFamily: MONT, fontWeight: 800, fontSize: 34, color: WHITE, lineHeight: 1.2}}>BERMASALAH<br /><span style={{color: RED}}>→ DISTRUKTUR</span></div>
          </Pop>
        </div>
      </div>
      {t > T + 13.1 && (
        <AbsoluteFill>
          <div style={{position: 'absolute', left: -80, top: 380, fontFamily: MONT, fontWeight: 900, fontSize: 1100, color: 'transparent', WebkitTextStroke: '3px rgba(255,255,255,0.06)', lineHeight: 1}}>?</div>
          <div style={{position: 'absolute', left: 80, right: 80, top: 360}}>
            <Fade at={T + 13.4}>
              <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 30, color: GREY, letterSpacing: 3, marginBottom: 20}}>NILAI PRESTASI = KEWANGAN + MANDAT + SUMBANGAN SOSIOEKONOMI</div>
            </Fade>
            {[
              ['Audit', 'bagi angka.', 13.5, WHITE],
              ['Belanjawan', 'bagi jawapan.', 15.5, WHITE],
              ['Cytro', 'bagi tajuk.', 17.5, RED],
            ].map(([a, b, at, col]) => (
              <div key={a as string} style={{marginTop: 50, transform: a === 'Cytro' ? `translateX(${glitch}px)` : undefined}}>
                <Reveal at={T + (at as number)}><H size={112} color={col as string}>{a}</H></Reveal>
                <Reveal at={T + (at as number) + 0.2}><H size={92} color={a === 'Cytro' ? WHITE : GREY}>{b}</H></Reveal>
              </div>
            ))}
          </div>
          <DotGrid x={80} y={1500} cols={8} rows={2} seed={9} />
          <XMark x={930} y={1500} />
        </AbsoluteFill>
      )}
      <Source at={T + 0.5}>Sumber: TSIS, 17/11/2026 · LKAN 2/2026</Source>
    </AbsoluteFill>
  );
};

/* ---------- MAIN ---------- */

/* ---------- HOOK (real 0–3) ---------- */

const Hook: React.FC = () => {
  const t = useRealT();
  const frame = useCurrentFrame();
  const shake = (at: number) => (t > at && t < at + 0.25 ? Math.sin(frame * 9) * 18 * (1 - (t - at) / 0.25) : 0);
  const slam = (at: number) => interpolate(t, [at, at + 0.12], [2.4, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const out = prog(t, 2.75, 3.0);
  const flash = t < 0.08 || (t > 1.0 && t < 1.06) || (t > 2.0 && t < 2.06);
  return (
    <AbsoluteFill style={{opacity: 1 - out, transform: `translateX(${shake(0) + shake(1) + shake(2)}px)`}}>
      {t < 1.0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
          <div style={{transform: `scale(${slam(0)})`, textAlign: 'center'}}>
            <H size={230} style={{lineHeight: 0.9}}>RM24</H>
            <H size={230} color={RED} style={{lineHeight: 0.9}}>JUTA</H>
          </div>
        </AbsoluteFill>
      )}
      {t >= 1.0 && t < 2.0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', background: RED}}>
          <div style={{transform: `scale(${slam(1)}) rotate(-4deg)`}}>
            <H size={300} color={BG}>RUGI?</H>
          </div>
          <div style={{position: 'absolute', bottom: 560, opacity: prog(t, 1.35, 1.55)}}>
            <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 52, color: BG}}>20 DARIPADA 26 SYARIKAT</div>
          </div>
        </AbsoluteFill>
      )}
      {t >= 2.0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
          <div style={{transform: `scale(${slam(2)})`, textAlign: 'center'}}>
            <H size={150}>Satu angka.</H>
            <H size={150} color={RED} style={{marginTop: 20}}>Tiga cerita.</H>
          </div>
          <DotGrid x={80} y={1400} cols={8} rows={2} seed={4} />
          <XMark x={930} y={380} />
        </AbsoluteFill>
      )}
      {flash && <AbsoluteFill style={{background: WHITE}} />}
    </AbsoluteFill>
  );
};

/* ---------- OUTRO (real 98.6–102) ---------- */

const Outro: React.FC = () => {
  const t = useRealT();
  const a = 98.6;
  const p = prog(t, a, a + 0.5);
  const hasLogo = OUTRO_LOGO !== '';
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: p * (1 - prog(t, 101.5, 102))}}>
      <div style={{width: 520, height: 520, borderRadius: '50%', border: `4px solid ${RED}`, position: 'absolute', transform: `scale(${0.8 + 0.2 * p}) rotate(${t * 20}deg)`, borderStyle: 'dashed', opacity: 0.6}} />
      <div style={{transform: `scale(${0.85 + 0.15 * p})`, textAlign: 'center'}}>
        {hasLogo ? (
          <Img src={staticFile(OUTRO_LOGO)} style={{width: 440, height: 440, objectFit: 'contain'}} />
        ) : (
          <div style={{width: 440, height: 440, borderRadius: '50%', background: PANEL, border: `10px solid ${RED}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <H size={120} color={WHITE}>JPEN</H>
          </div>
        )}
      </div>
      <div style={{position: 'absolute', top: 1340, left: 80, right: 80, textAlign: 'center', opacity: prog(t, a + 0.4, a + 0.9)}}>
        <div style={{fontFamily: MONT, fontWeight: 900, fontSize: 46, color: WHITE, letterSpacing: 1}}>JABATAN PENERANGAN</div>
        <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 40, color: RED, marginTop: 8}}>PAS NEGERI TERENGGANU</div>
      </div>
    </AbsoluteFill>
  );
};

const OUTRO_LOGO = 'logo_jpen.png';

export const Main: React.FC = () => {
  const rt = useRealT();
  const t = useT();
  const on = (a: number, b: number) => t >= a && t < b && rt >= 3.0 && rt < 98.6;
  return (
    <AbsoluteFill style={{background: BG}}>
      <Background />
      {rt < 3.0 && <Hook />}
      {on(0, 6) && <Babak1 />}
      {on(6, 20) && <Babak2 />}
      {on(20, 42) && <Babak3 />}
      {on(42, 68) && <Babak4 />}
      {on(68, 88) && <Babak5 />}
      {rt >= 98.5 && <Outro />}
      <Header />
      <Captions />
      {[10.9, 18.9, 41.7, 75.9].map((x) => (
        <Wipe key={x} at={x} />
      ))}
      <Audio src={staticFile('music.wav')} volume={0.55} />
      <Sequence from={Math.round(0.9 * FPS)} layout="none">
        <Audio src={staticFile('vo.wav')} volume={1} />
      </Sequence>
    </AbsoluteFill>
  );
};
