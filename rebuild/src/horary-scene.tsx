import { StudyRoom } from "./world-environments";
import { ChamberModel } from "./chamber-model";
import type { WorldSceneProps } from "./scene-types";
import { Clockwork } from "./celestial";
import { Glyph } from "./models";

export default function Horary({reduced,planets}:WorldSceneProps) {
  return <>
    <StudyRoom tarot={false} reduced={reduced}/>
    <ChamberModel world="horary"/>
    <group position={[1.8,.89,-.15]} rotation={[0,.17,-.32]}>
      <mesh rotation={[Math.PI/2,0,0]}>
        <cylinderGeometry args={[.16,.10,1.36,32]}/><meshStandardMaterial color="#b87c48" metalness={.76} roughness={.28}/>
      </mesh>
      {[-.65,.52,.67].map(z=><mesh key={z} position={[0,0,z]}>
        <torusGeometry args={[.15,.024,10,32]}/><meshStandardMaterial color="#d4ac72" metalness={.8} roughness={.23}/>
      </mesh>)}
    </group>
    <group position={[0,1.75,0]}>
      <Clockwork variant="horary" motion={!reduced}/>
      {planets?.map(({body,longitude})=>{
        const angle=longitude*Math.PI/180;
        return <Glyph key={body} glyph={body.slice(0,2)} position={[Math.cos(angle)*1.55,Math.sin(angle)*1.55,.16]}/>;
      })}
    </group>
  </>;
}
