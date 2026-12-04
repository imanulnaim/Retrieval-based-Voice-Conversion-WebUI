import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {NafkahShort, NAFKAH_FRAMES} from './videos/nafkah/Nafkah';
const Cube: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <ThreeCanvas width={540} height={960} style={{backgroundColor: '#7ec8ff'}}>
      <ambientLight intensity={0.6} />
      <pointLight position={[3, 3, 3]} />
      <mesh rotation={[f / 20, f / 15, 0]}><boxGeometry args={[1.5, 1.5, 1.5]} /><meshStandardMaterial color="#ff8a3d" /></mesh>
    </ThreeCanvas>
  );
};
export const Root: React.FC = () => (
  <>
    <Composition id="Test" component={Cube} durationInFrames={30} fps={30} width={540} height={960} />
    <Composition id="NafkahShort" component={NafkahShort} durationInFrames={NAFKAH_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
