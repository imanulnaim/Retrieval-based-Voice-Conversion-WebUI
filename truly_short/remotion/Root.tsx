import React from "react";
import { Composition } from "remotion";
import { NafkahShort, NAFKAH_FRAMES } from "./videos/truly/Nafkah";
export const Root: React.FC = () => (
  <Composition id="TrulyShort" component={NafkahShort} durationInFrames={NAFKAH_FRAMES} fps={30} width={1080} height={1920} />
);
