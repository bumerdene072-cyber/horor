import type { WorldSceneProps } from "./scene-types";
import { Clockwork } from "./celestial";
import { Glyph, Plinth } from "./models";

export default function Horary({reduced,planets}:WorldSceneProps) {
  return <>
    <Plinth x={0} z={0} color="#96dec4"/>
    <group position={[0,1.75,0]}>
      <Clockwork variant="horary" motion={!reduced}/>
      {planets?.map(({body,longitude})=>{
        const angle=longitude*Math.PI/180;
        return <Glyph key={body} glyph={body.slice(0,2)} position={[Math.cos(angle)*1.55,Math.sin(angle)*1.55,.16]}/>;
      })}
    </group>
  </>;
}
