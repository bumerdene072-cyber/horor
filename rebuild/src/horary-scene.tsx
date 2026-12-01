import { ChamberModel } from "./chamber-model";
import type { WorldSceneProps } from "./scene-types";
import { Clockwork } from "./celestial";
import { Glyph } from "./models";

export default function Horary({reduced,planets}:WorldSceneProps) {
  return <>
    <ChamberModel world="horary"/>
    <group position={[0,1.75,0]}>
      <Clockwork variant="horary" motion={!reduced}/>
      {planets?.map(({body,longitude})=>{
        const angle=longitude*Math.PI/180;
        return <Glyph key={body} glyph={body.slice(0,2)} position={[Math.cos(angle)*1.55,Math.sin(angle)*1.55,.16]}/>;
      })}
    </group>
  </>;
}
