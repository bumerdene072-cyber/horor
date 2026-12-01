import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

const brass="#b99554";

export function Glyph({glyph,position}:{glyph:string,position:[number,number,number]}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement("canvas");canvas.width=96;canvas.height=96;
    const ctx=canvas.getContext("2d")!;
    ctx.font="60px Georgia";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillStyle="#f7db98";ctx.fillText(glyph+"\ufe0e",48,50);
    const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;
  },[glyph]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <sprite position={position} scale={[.34,.34,1]}><spriteMaterial map={texture} depthWrite={false}/></sprite>;
}

export function Plinth({x,z,color}:{x:number,z:number,color:string}) {
  return <group position={[x,0,z]}>
    <mesh position={[0,.16,0]} receiveShadow castShadow><cylinderGeometry args={[1.65,1.94,.34,48]}/><meshStandardMaterial color="#17131d" metalness={.62} roughness={.3}/></mesh>
    <mesh position={[0,.36,0]} receiveShadow><cylinderGeometry args={[1.45,1.54,.13,48]}/><meshStandardMaterial color={brass} metalness={.75} roughness={.31}/></mesh>
    <mesh position={[0,.435,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[1.3,.016,8,80]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.82}/></mesh>
  </group>;
}

