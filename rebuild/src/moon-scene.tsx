import { LunarLandscape } from "./world-environments";
import type { WorldSceneProps } from "./scene-types";
import { useFrame, useThree } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import { Mesh, SphereGeometry, Vector3, type Texture, type WebGLRenderer } from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { inflate, webpTexture } from "./assets";
import type { Quality } from "./worlds";

const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const terrain=inflate("/moon-elevation.deflate.b64").then(data=>{
  if(data.byteLength!==360*180*2)throw new Error("Invalid lunar elevation grid");
  return new DataView(data);
});

const lunarTextures=new WeakMap<WebGLRenderer,Promise<Texture>>();
function lunarTexture(renderer:WebGLRenderer) {
  let texture=lunarTextures.get(renderer);
  if(!texture){
    const loader=new KTX2Loader().setTranscoderPath("/basis/").setWorkerLimit(1).detectSupport(renderer);
    texture=loader.loadAsync("/chambers/moon-albedo.ktx2")
      .catch(()=>webpTexture("/moon-albedo.webp.b64"))
      .finally(()=>loader.dispose());
    lunarTextures.set(renderer,texture);
  }
  return texture;
}
function LunarBody({animated, quality, phase}:{animated:boolean,quality:Quality,phase?:number}) {
  const ref=useRef<Mesh>(null);
  const renderer=useThree(state=>state.gl);
  const pendingTexture=lunarTexture(renderer);
  const elevation=use(terrain), texture=use(pendingTexture);
  const geometry=useMemo(()=>{
    const g=new SphereGeometry(1.17,quality==="performance"?64:144,quality==="performance"?32:72);
    const position=g.getAttribute("position"), uv=g.getAttribute("uv");
    const point=new Vector3();
    const grid=(x:number,y:number)=>elevation.getUint16((y*360+(x+360)%360)*2,true);
    for(let i=0;i<position.count;i++) {
      const x=(uv.getX(i)%1)*360-.5;
      const y=clamp((1-uv.getY(i))*180-.5,0,179);
      const x0=Math.floor(x),y0=Math.floor(y),dx=x-x0,dy=y-y0;
      const y1=Math.min(y0+1,179);
      const upper=grid(x0,y0)*(1-dx)+grid(x0+1,y0)*dx;
      const lower=grid(x0,y1)*(1-dx)+grid(x0+1,y1)*dx;
      const radiusKm=1727.4+(upper*(1-dy)+lower*dy)*.0005;
      point.fromBufferAttribute(position,i).normalize().multiplyScalar(1.17*radiusKm/1737.4);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    g.computeVertexNormals();
    return g;
  },[quality,elevation]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame((_,dt)=>{if(ref.current&&animated)ref.current.rotation.y+=dt*.13;});
  const angle=(phase??26)*Math.PI/180;
  return <group>
    <pointLight position={[Math.sin(angle)*3.7,.45,-Math.cos(angle)*3.7]} color="#f3e9d5" intensity={32} distance={6.6}/>
    <mesh ref={ref} geometry={geometry} castShadow>
      <meshStandardMaterial map={texture} roughness={.93}/>
    </mesh>
    <mesh rotation={[1.11,0,.35]}><torusGeometry args={[1.61,.012,8,84]}/><meshStandardMaterial color="#9497b6" metalness={.54} roughness={.35}/></mesh>
  </group>;
}

export default function Moon({quality,reduced,phase}:WorldSceneProps) {
  return <>
    <LunarLandscape/>
    
    <group position={[0,1.75,0]}><LunarBody animated={!reduced} quality={quality} phase={phase}/></group>
  </>;
}
