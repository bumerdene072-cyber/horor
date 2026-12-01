import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PMREMGenerator, Vector3 } from "three";
import type { WorldSceneProps } from "./scene-types";
import { worlds, type Quality, type World } from "./worlds";

const scenes = {
  hall: lazy(()=>import("./hall-scene")),
  moon: lazy(()=>import("./moon-scene")),
  zodiac: lazy(()=>import("./zodiac-scene")),
  tarot: lazy(()=>import("./tarot-scene")),
  horary: lazy(()=>import("./horary-scene")),
};
const locations = { hall:[0,3.55,-2.9], moon:[0,1.75,0], zodiac:[0,1.92,0], tarot:[0,1.75,0], horary:[0,1.75,0] } as const;
const backgrounds = { hall:"#080712", moon:"#080c15", zodiac:"#15100e", tarot:"#130a18", horary:"#071311" };
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));

function FilmCamera({world, reduced}:{world:World,reduced:boolean}) {
  const {camera,gl}=useThree();
  const aim=useRef(new Vector3(0,2,0));
  const cursor=useRef({yaw:0,pitch:.14,zoom:1,previous:null as null|[number,number]});
  useEffect(()=>{
    const element=gl.domElement;
    let travel=0;
    const suppressDragClick=(event:MouseEvent)=>{if(travel>7)event.stopImmediatePropagation();};
    const down=(event:PointerEvent)=>{
      if(!event.isPrimary||event.button!==0)return;
      travel=0;
      cursor.current.previous=[event.clientX,event.clientY];
      element.setPointerCapture(event.pointerId);
    };
    const move=(event:PointerEvent)=>{
      const state=cursor.current;
      if(!state.previous)return;
      travel+=Math.hypot(event.clientX-state.previous[0],event.clientY-state.previous[1]);
      state.yaw-=(event.clientX-state.previous[0])*.006;
      state.pitch=clamp(state.pitch+(event.clientY-state.previous[1])*.003,-.16,.66);
      state.previous=[event.clientX,event.clientY];
    };
    const end=()=>{cursor.current.previous=null;};
    const key=(event:KeyboardEvent)=>{
      const steps:Record<string,[number,number,number]>={ArrowLeft:[.13,0,0],ArrowRight:[-.13,0,0],ArrowUp:[0,.07,0],ArrowDown:[0,-.07,0],"+":[0,0,-.12],"-":[0,0,.12]};
      const step=steps[event.key];if(!step)return;
      event.preventDefault();
      cursor.current.yaw+=step[0];
      cursor.current.pitch=clamp(cursor.current.pitch+step[1],-.16,.66);
      cursor.current.zoom=clamp(cursor.current.zoom+step[2],.62,1.55);
    };
    element.tabIndex=0;
    element.setAttribute("aria-label","3D орчин. Суман товчоор эргүүлж, нэмэх хасахаар томруулна.");
    element.addEventListener("click",suppressDragClick,true);
    element.addEventListener("pointerdown",down);
    element.addEventListener("pointermove",move);
    element.addEventListener("lostpointercapture",end);
    element.addEventListener("keydown",key);
    return ()=>{
      element.removeEventListener("click",suppressDragClick,true);
      element.removeEventListener("pointerdown",down);element.removeEventListener("pointermove",move);
      element.removeEventListener("lostpointercapture",end);element.removeEventListener("keydown",key);
    };
  },[gl]);
  useEffect(()=>{cursor.current={yaw:0,pitch:.14,zoom:1,previous:null};},[world]);
  const destination=useMemo(()=>new Vector3(),[]);
  const center=useMemo(()=>new Vector3(),[]);
  useFrame((state,dt)=>{
    const point=locations[world], input=cursor.current;
    const radius=(world==="hall" ? 22 : 6.8)*input.zoom*(state.size.width<680 ? 1.19 : 1);
    const yaw=input.yaw+(world==="hall"?.025:.12), pitch=input.pitch;
    center.set(point[0],world==="hall"?2.1:point[1],world==="hall"?1.4:point[2]);
    destination.set(point[0]+Math.sin(yaw)*radius,point[1]+2+pitch*radius,point[2]+Math.cos(yaw)*radius);
    const ease=reduced ? 1 : 1-Math.exp(-Math.min(dt,.09)*3.6);
    camera.position.lerp(destination,ease);
    aim.current.lerp(center,ease);
    camera.lookAt(aim.current);
  });
  return null;
}

function Stars({quality}:{quality:Quality}) {
  const dots=useMemo(()=>{
    const n=quality==="performance"?440:quality==="balanced"?1000:1700;
    const pixels=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      const u=((i*11939+11)%7919)/7919,v=((i*7469+173)%7907)/7907;
      const z=v*2-1,r=Math.sqrt(1-z*z),phi=u*Math.PI*2,d=41+(i%43)*.43;
      pixels.set([r*Math.cos(phi)*d,z*d,r*Math.sin(phi)*d],i*3);
    }
    return pixels;
  },[quality]);
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[dots,3]}/></bufferGeometry>
    <pointsMaterial color="#bdcfff" size={.083} opacity={.86} transparent depthWrite={false}/>
  </points>;
}

function Reflections({quality}:{quality:Quality}) {
  const {gl,scene}=useThree();
  useEffect(()=>{
    if(quality==="performance")return;
    const room=new RoomEnvironment();
    const pmrem=new PMREMGenerator(gl);
    const environment=pmrem.fromScene(room,.07);
    scene.environment=environment.texture;
    scene.environmentIntensity=.58;
    return ()=>{scene.environment=null;environment.dispose();room.dispose();pmrem.dispose();};
  },[gl,scene,quality]);
  return null;
}

export type FrameReport={frames:number;fps:number;p95:number};
function FrameSample({onSample}:{onSample?: (value:FrameReport)=>void}) {
  const samples=useRef<number[]>([]);
  useEffect(()=>{samples.current=[];},[onSample]);
  useFrame((_,delta)=>{
    if(!onSample || document.hidden || samples.current.length>=180)return;
    samples.current.push(delta*1000);
    if(samples.current.length===180){
      const frames=samples.current.length,times=[...samples.current].sort((a,b)=>a-b);
      const total=times.reduce((sum,t)=>sum+t,0);
      onSample({frames,fps:frames*1000/total,p95:times[Math.ceil(.95*frames)-1]});
    }
  });
  return null;
}

export default function Scene({world,onSample,...props}:WorldSceneProps & {world: World; onSample?: (value:FrameReport)=>void}) {
  const {quality,reduced,phase}=props;
  const WorldModel=scenes[world];
  const dpr: [number,number]=quality==="performance"?[.75,1]:quality==="balanced"?[1,1.25]:[1,1.6];
  return <Canvas dpr={dpr} shadows={quality!=="performance"} camera={{position:[4,8,22],fov:48,near:.1,far:105}}
    gl={{antialias:quality!=="performance",powerPreference:quality==="cinematic"?"high-performance":"default"}}
    fallback={<p className="fallback">3D дүрслэлгүй горим. Доорх холбоосоор ертөнцүүдийг нээнэ үү.</p>}>
    <color attach="background" args={[backgrounds[world]]}/><fog attach="fog" args={[backgrounds[world],25,83]}/>
    <ambientLight intensity={world==="moon" && phase!==undefined ? .035 : .52} color="#c6bcff"/>
    <directionalLight position={[-6,9,5]} intensity={world==="moon" && phase!==undefined ? .075 : 2.5} color="#f8dfbd" castShadow={quality!=="performance"} shadow-mapSize={[1024,1024]}/>
    <pointLight position={[0,3.1,0]} color={worlds[world].accent} intensity={world==="moon" && phase!==undefined ? .3 : 54} distance={19}/>
    <Stars quality={quality}/>
    <Reflections quality={quality}/>
    <Suspense fallback={null}><WorldModel {...props}/></Suspense>
    <FrameSample onSample={onSample}/>
    <FilmCamera world={world} reduced={reduced}/>
  </Canvas>;
}
