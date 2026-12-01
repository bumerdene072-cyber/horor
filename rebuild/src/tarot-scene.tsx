import { StudyProp } from "./study-prop";
import { WoodMaterial } from "./wood-material";
import { StudyRoom } from "./world-environments";
import { Candle } from "./candle";
import { ChamberModel } from "./chamber-model";
import type { WorldSceneProps } from "./scene-types";
import { useFrame } from "@react-three/fiber";
import { Suspense, use, useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Group, Mesh, SRGBColorSpace } from "three";
import { webpTexture } from "./assets";

let atlas:ReturnType<typeof webpTexture>|undefined;
function tarotAtlas(){return atlas??=webpTexture("/tarot-atlas.webp.b64");}

function TarotFront({index,side=5}:{index:number;side?:number}){
  const atlas=use(tarotAtlas());
  const face=useMemo(()=>{
    const t=atlas.clone();
    t.offset.set((index%10+.028)/10,1-(Math.floor(index/10)+.972)/8);
    t.repeat.set(.944/10,.944/8);
    t.needsUpdate=true;
    return t;
  },[atlas,index]);
  useEffect(()=>()=>face.dispose(),[face]);
  return <meshStandardMaterial attach={"material-"+side} map={face} roughness={.72} color="#ffffff"/>;
}

function TarotDeck({animated,ready,revealed,onPick,faces}:{animated:boolean,ready:boolean,revealed:number[],faces:number[],onPick:(index:number)=>void}) {
  const group=useRef<Group>(null);
  const cardMeshes=useRef<(Mesh|null)[]>([]);
  const displayFaces=[17,2,19,18,11];
  const [face] = useMemo(()=>{
    const canvas=document.createElement("canvas");canvas.width=256;canvas.height=448;
    const ctx=canvas.getContext("2d")!;
    const gradient=ctx.createLinearGradient(0,0,256,448);gradient.addColorStop(0,"#22192e");gradient.addColorStop(1,"#443057");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,256,448);
    ctx.strokeStyle="#d6ae72";ctx.lineWidth=3;ctx.strokeRect(13,13,230,422);ctx.strokeRect(21,21,214,406);
    ctx.translate(128,224);
    for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);ctx.strokeRect(-45,-45,90,90);}
    ctx.beginPath();ctx.arc(0,0,64,0,Math.PI*2);ctx.stroke();
    const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return [t];
  },[]);
  useEffect(()=>()=>face.dispose(),[face]);
  useFrame(({clock},dt)=>{
    if(group.current&&animated)group.current.position.y=Math.sin(clock.elapsedTime*1.05)*.11;
    for(const [index,mesh] of cardMeshes.current.entries()){
      if(!mesh)continue;
      const target=revealed.includes(index) ? Math.PI : 0;
      mesh.rotation.y+=(target-mesh.rotation.y)*(animated ? 1-Math.exp(-dt*6) : 1);
    }
  });
  return <group ref={group}>
    {(ready?[-1,0,1]:[-2,-1,0,1,2]).map((i,index)=><mesh key={i} position={[i*.62,-Math.abs(i)*.09,-Math.abs(i)*.18]}
      ref={mesh=>{cardMeshes.current[index]=mesh;}} rotation={[.02,0,-i*.22]} castShadow
      onClick={event=>{if(ready){event.stopPropagation();onPick(index);}}}>
      <boxGeometry args={[.82,1.45,.035]}/>
      {[0,1,2,3,4,5].filter(side=>(ready||side!==4)&&(side!==5||!ready||!revealed.includes(index)||!(faces[index]>=0))).map(side=><meshStandardMaterial key={side} attach={"material-"+side} map={side>=4?face:null} color={side>=4?"#ffffff":"#d2ab69"} roughness={.62}/>)}
      {!ready&&<Suspense fallback={<meshStandardMaterial attach="material-4" map={face} roughness={.62}/>}><TarotFront index={displayFaces[index]} side={4}/></Suspense>}
      {ready&&revealed.includes(index)&&faces[index]>=0&&
        <Suspense fallback={<meshStandardMaterial attach="material-5" map={face} roughness={.62}/>}><TarotFront index={faces[index]}/></Suspense>}
    </mesh>)}
  </group>;
}

export default function Tarot({reduced,selectionReady,revealed,onPick,faces}:WorldSceneProps) {
  return <>
    <StudyRoom tarot reduced={reduced}/>
    <group position={[0,-.58,0]}>
      <mesh position={[0,.275,0]} receiveShadow castShadow>
        <boxGeometry args={[4.3,.22,2.2]}/><WoodMaterial/>
      </mesh>
      <ChamberModel world="tarot"/>
      <StudyProp name="antique_ceramic_vase_01" height={.57} position={[1.84,.4,-.65]} angle={.38}/>
      <Candle position={[-1.66,.4,-.4]} reduced={reduced}/>
      <Candle position={[1.63,.4,-.18]} reduced={reduced} offset={4}/>
    </group>
    <group position={[0,1.75,0]}><TarotDeck animated={!reduced} ready={selectionReady} revealed={revealed} onPick={onPick} faces={faces}/></group>
  </>;
}
