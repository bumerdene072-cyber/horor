import type { WorldSceneProps } from "./scene-types";
import { useFrame } from "@react-three/fiber";
import { use, useEffect, useRef } from "react";
import { Group, Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { inflate } from "./assets";
import { Meridian, Nebula } from "./celestial";
import { Glyph, Plinth } from "./models";

const architecture=inflate("/observatory.glb.deflate.b64").then(data=>new GLTFLoader().parseAsync(data,"/"));
import { destinations, worlds } from "./worlds";

const brass="#b99554";
const anchors=Array.from({length:12},(_,i)=>i*Math.PI/6);

function Armillary({size,animated}:{size:number,animated:boolean}) {
  const spin=useRef<Group>(null);
  useFrame((_,dt)=>{if(spin.current&&animated) spin.current.rotation.y+=dt*.16;});
  const accent="#bc92ff";
  return <group ref={spin} scale={size}>
    <mesh><sphereGeometry args={[.47,32,20]}/><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={.55} metalness={.46} roughness={.3}/></mesh>
    {[0,1,2,3].map(i=><mesh key={i} rotation={[.42+i*.52,.18*i,.2+i*.38]}>
      <torusGeometry args={[1.2+i*.16,.024+i*.005,10,96]}/><meshStandardMaterial color={brass} metalness={.75} roughness={.26}/>
    </mesh>)}
    {anchors.map((a,i)=><group key={i}>
      <mesh position={[Math.cos(a)*1.73,0,Math.sin(a)*1.73]}>
        <sphereGeometry args={[.035,8,6]}/><meshStandardMaterial color="#d8b484" emissive="#ffcc84" emissiveIntensity={.9}/>
      </mesh>
    </group>)}
    <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[1.73,.035,9,96]}/><meshStandardMaterial color={brass} metalness={.8} roughness={.3}/></mesh>
  </group>;
}

function Architecture() {
  const {scene}=use(architecture);
  useEffect(()=>{
    scene.traverse(object=>{
      if(object instanceof Mesh){object.receiveShadow=true;object.castShadow=true;}
    });
  },[scene]);
  return <primitive object={scene}/>;
}

export default function Hall({quality,reduced,onSelect}:WorldSceneProps) {
  return <>
    <Nebula/>
    <group position={[0,-.12,-7]}><Architecture/></group>
    <Meridian quality={quality}/>
    {destinations.map((key,index)=>{
      const x=(index-1.5)*3.25;
      const z=3.8-Math.abs(index-1.5);
      return <group key={key} onClick={event=>{event.stopPropagation();onSelect(key);}}>
        <Plinth x={x} z={z} color={worlds[key].accent}/>
        <group position={[x,1.22,z]}>
          <mesh>
            <torusGeometry args={[.61,.022,8,48]}/>
            <meshStandardMaterial color={brass} emissive={worlds[key].accent} emissiveIntensity={.32} metalness={.85} roughness={.24}/>
          </mesh>
          <Glyph glyph={["☽","♈","♢","✧"][index]} position={[0,0,.03]}/>
        </group>
      </group>;
    })}
    <Plinth x={0} z={-2.9} color="#e5bc79"/>
    <group position={[0,3.55,-2.9]}><Armillary size={1.52} animated={!reduced}/></group>
  </>;
}
