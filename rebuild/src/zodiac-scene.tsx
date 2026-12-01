import type { WorldSceneProps } from "./scene-types";
import { Clockwork, orbitPositions } from "./celestial";
import { Glyph, Plinth } from "./models";

const glyphs=[..."♈♉♊♋♌♍♎♏♐♑♒♓"];

export default function Zodiac({reduced}:WorldSceneProps) {
  return <>
    <Plinth x={0} z={0} color="#efd191"/>
    <group position={[0,1.92,0]}>
      <Clockwork variant="zodiac" motion={!reduced}/>
      {glyphs.map((glyph,i)=><Glyph key={glyph} glyph={glyph} position={orbitPositions(i,12,1.49)}/>)}
    </group>
  </>;
}
