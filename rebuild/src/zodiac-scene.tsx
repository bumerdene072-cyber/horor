import { ObservatoryDome } from "./world-environments";
import { ChamberModel } from "./chamber-model";
import type { WorldSceneProps } from "./scene-types";
import { Clockwork, orbitPositions } from "./celestial";
import { Glyph } from "./models";

const glyphs=[..."♈♉♊♋♌♍♎♏♐♑♒♓"];

export default function Zodiac({reduced}:WorldSceneProps) {
  return <>
    <ObservatoryDome reduced={reduced}/>
    <ChamberModel world="zodiac"/>
    {[2.25,2.62].map((radius,index)=><mesh key={radius} position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}>
      <ringGeometry args={[radius-.014,radius+.014,96]}/><meshBasicMaterial color={index?"#59749b":"#b09661"}/>
    </mesh>)}
    <group position={[0,1.92,0]}>
      <Clockwork variant="zodiac" motion={!reduced}/>
      {glyphs.map((glyph,i)=><Glyph key={glyph} glyph={glyph} position={orbitPositions(i,12,1.49)}/>)}
    </group>
  </>;
}
