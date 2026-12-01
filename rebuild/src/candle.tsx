import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";

export function Candle({position,reduced,offset=0}:{position:[number,number,number];reduced:boolean;offset?:number}) {
  const flame=useRef<Mesh>(null);
  useFrame(({clock})=>{
    if(!flame.current||reduced)return;
    const t=clock.elapsedTime*9+offset;
    flame.current.scale.set(1+Math.sin(t*.87)*.12,1+Math.sin(t)*.18,1);
    flame.current.rotation.z=Math.sin(t*.63)*.13;
  });
  return <group position={position}>
    <mesh position={[0,.03,0]}><cylinderGeometry args={[.11,.15,.06,20]}/><meshStandardMaterial color="#704837" metalness={.72} roughness={.36}/></mesh>
    <mesh position={[0,.22,0]} castShadow><cylinderGeometry args={[.049,.061,.32,18]}/><meshStandardMaterial color="#dfbb84" roughness={.78}/></mesh>
    <mesh ref={flame} position={[0,.435,0]}><sphereGeometry args={[.036,12,10]}/><meshBasicMaterial color="#ffd38d"/></mesh>
    <pointLight position={[0,.49,.03]} color="#ff984e" intensity={3.5} distance={2.7}/>
  </group>;
}
