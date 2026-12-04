// "Teropong Keropok Lekor": Truly Terengganu tourism short in the flat-characters-in-a-3D-toon-world style.
// Post chain as the bridge short: ink -> lens blur pre + main -> bloom -> NEUTRAL tone map -> grade, MSAA 4.
// Subtitles (standard Malay spelling) are drawn as a DOM layer over the canvas.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { TOTAL, FLASH_AT, SHOTS, SUBS, FPS, layersAt, dofAt, scopeAt } from "./story";

export const NAFKAH_FRAMES = TOTAL;
type PostToggles = { comp?: boolean; ms?: number; ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; subs: boolean; dpr?: number };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, subs: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
let WORLD: World | null = null;
const world = () => (WORLD ??= new World());

const Inner: React.FC<{ id: number }> = ({ id }) => {
  const f = useCurrentFrame();
  const { camera, scene, invalidate, advance } = useThree();
  // hold the frame capture until R3F has drawn this frame (world build + shader compile take a while on CPU GL)
  // The post chain draws nothing on the first draws after mount, so the first frames of each canvas get extra draws;
  // later frames rely on Remotion's own single advance per frame.
  const warm = React.useRef(0);
  useEffect(() => {
    const cold = warm.current++ <= 2;
    const h = delayRender("nafkah draw " + f);
    let n = 0;
    // cold: extra draws; warm: only wait two animation frames so the drawn buffer is presented before capture
    const tick = () => { if (cold) advance(performance.now()); if (++n < 3) requestAnimationFrame(tick); else continueRender(h); };
    invalidate(); requestAnimationFrame(tick);
  }, [f, invalidate, advance]);
  const w = useMemo(() => new World(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  const post = useMemo(() => (
    <EffectComposer multisampling={on.ms ?? 4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : <></>}
      {on.lens && on.pre ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : <></>}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  const target = w.update(id, f, cam, scene);
  noInkFallback(w.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  return (<><primitive object={w.root} dispose={null} />{on.comp === false ? null : post}</>);
};
void world;

const ShotView: React.FC<{ id: number; alpha: number }> = ({ id, alpha }) => {
  const dpr = toggles().dpr;
  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <ThreeCanvas width={1080} height={1920} {...(dpr ? { dpr } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.1, far: 1500 }}>
        <Inner id={id} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

const Subs: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const s = SUBS.find(([a, b]) => t >= a && t < b);
  if (!s) return null;
  const fade = Math.min(1, (t - s[0]) / 0.12, (s[1] - t) / 0.12);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 330 }}>
      <div style={{ maxWidth: 900, textAlign: "center", fontFamily: "DejaVu Sans, sans-serif", fontWeight: 800, fontSize: 58, lineHeight: 1.22,
        color: "#ffffff", opacity: fade, WebkitTextStroke: "10px #241726", paintOrder: "stroke fill", textShadow: "0 6px 0 rgba(36,23,38,0.55)" }}>{s[2]}</div>
    </AbsoluteFill>
  );
};

export const NafkahShort: React.FC = () => {
  const f = useCurrentFrame();
  const { height } = useVideoConfig(); void height;
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} alpha={l.alpha} />)}
      {scopeAt(f) > 0 && <AbsoluteFill style={{ opacity: scopeAt(f),
        background: "radial-gradient(circle at 50% 46%, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 470px, rgba(201,146,90,1) 482px, rgba(154,106,48,1) 530px, rgba(20,12,8,1) 545px)" }} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {toggles().subs && <Subs />}
    </AbsoluteFill>
  );
};
