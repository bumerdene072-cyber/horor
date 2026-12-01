import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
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
const backgrounds = { hall:"#130a31", moon:"#0d1230", zodiac:"#18103c", tarot:"#210d2e", horary:"#0c163c" };
const worldLight = {
  hall: {fill:"#c6bcff",key:"#f8dfbd",power:2.5},
  moon: {fill:"#a7c8ff",key:"#dbe9ff",power:2.8},
  zodiac: {fill:"#a7b8ff",key:"#dedaff",power:2.1},
  tarot: {fill:"#b099a7",key:"#ffd3a7",power:1.45},
  horary: {fill:"#93cdd3",key:"#f1c899",power:2.35},
} as const;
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
  const flight=useRef({distance:world==="hall"?22:6.8,height:locations[world][1],depth:locations[world][2]});
  useEffect(()=>{
    const goal={distance:world==="hall"?22:6.8,height:locations[world][1],depth:locations[world][2]};
    if(reduced){Object.assign(flight.current,goal);return;}
    const tween=gsap.to(flight.current,{...goal,duration:1.1,ease:"power3.inOut",overwrite:true});
    return ()=>{tween.kill();};
  },[world,reduced]);
  const destination=useMemo(()=>new Vector3(),[]);
  const center=useMemo(()=>new Vector3(),[]);
  useFrame((state,dt)=>{
    const point=flight.current, input=cursor.current;
    const radius=point.distance*input.zoom*(state.size.width<680 ? 1.19 : 1);
    const yaw=input.yaw+(world==="hall"?.025:.12), pitch=input.pitch;
    center.set(0,world==="hall"?2.1:point.height,world==="hall"?1.4:point.depth);
    destination.set(Math.sin(yaw)*radius,point.height+2+pitch*radius,point.depth+Math.cos(yaw)*radius);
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

export type FrameReport={
  frames:number; fps:number; p95:number; triangles:number; draws:number; textures:number; geometries:number;
  gpu:string; jsHeapMiB?:number; sceneLoadMs:number; quality:Quality;
};
function FrameSample({onSample,readyAt,openedAt,quality}:{
  onSample?: (value:FrameReport)=>void; readyAt:number; openedAt:number; quality:Quality;
}) {
  const samples=useRef<number[]>([]);
  useEffect(()=>{samples.current=[];},[onSample]);
  useFrame(({gl},delta)=>{
    if(!onSample || readyAt===0 || document.hidden || samples.current.length>=180)return;
    samples.current.push(delta*1000);
    if(samples.current.length!==180)return;
    const frames=samples.current.length,times=[...samples.current].sort((a,b)=>a-b);
    const total=times.reduce((sum,t)=>sum+t,0);
    const context=gl.getContext();
    const debug=context.getExtension("WEBGL_debug_renderer_info");
    const gpu=String(context.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
    const heap=(performance as Performance & {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize;
    onSample({frames,fps:frames*1000/total,p95:times[Math.ceil(.95*frames)-1],
      triangles:gl.info.render.triangles,draws:gl.info.render.calls,
      textures:gl.info.memory.textures,geometries:gl.info.memory.geometries,gpu,quality,sceneLoadMs:readyAt-openedAt,
      jsHeapMiB:heap===undefined?undefined:heap/1048576});
  });
  return null;
}

function FrameBudget({lower}:{lower:()=>void}) {
  const budget=useRef({count:0,slow:0,windows:0,settle:90});
  useFrame((_,dt)=>{
    if(document.hidden)return;
    const sample=budget.current;
    if(sample.settle>0){sample.settle--;return;}
    sample.count++;
    if(dt>.028)sample.slow++;
    if(sample.count<90)return;
    sample.windows=sample.slow>45?sample.windows+1:0;
    sample.count=0;
    sample.slow=0;
    if(sample.windows===2){sample.windows=0;sample.settle=90;lower();}
  });
  return null;
}

function SceneReady({onReady}:{onReady:()=>void}) {
  useEffect(onReady,[onReady]);
  return null;
}

export default function Scene({world,onSample,...props}:WorldSceneProps & {world: World; onSample?: (value:FrameReport)=>void}) {
  const {quality:requested,reduced,phase}=props;
  const [quality,setQuality]=useState(requested);
  useEffect(()=>setQuality(requested),[requested]);
  const lower=()=>setQuality(current=>current==="cinematic"?"balanced":"performance");
  const WorldModel=scenes[world];
  return <SceneCanvas {...props} world={world} onSample={onSample} quality={quality} lower={lower} WorldModel={WorldModel}/>;
}

function SceneCanvas({world,onSample,lower,WorldModel,...props}:WorldSceneProps & {
  world:World; onSample?: (value:FrameReport)=>void; lower:()=>void; WorldModel:typeof scenes[World];
}) {
  const {quality,reduced,phase}=props;
  const [timing,setTiming]=useState({world,openedAt:performance.now(),readyAt:0});
  if(timing.world!==world)setTiming({world,openedAt:performance.now(),readyAt:0});
  const markReady=useCallback(()=>setTiming(current=>({...current,readyAt:performance.now()})),[world]);
  const dpr: [number,number]=quality==="performance"?[.75,1]:quality==="balanced"?[1,1.25]:[1,1.6];
  return <Canvas dpr={dpr} shadows={quality!=="performance"} camera={{position:[4,8,22],fov:48,near:.1,far:105}}
    gl={{alpha:true,antialias:quality!=="performance",powerPreference:quality==="cinematic"?"high-performance":"default"}}
    fallback={<p className="fallback">3D дүрслэлгүй горим. Доорх холбоосоор ертөнцүүдийг нээнэ үү.</p>}>
    <color attach="background" args={[backgrounds[world]]}/><fog attach="fog" args={[backgrounds[world],25,83]}/>
    <ambientLight intensity={world==="moon" && phase!==undefined ? .035 : world==="tarot" ? .27 : .52} color={worldLight[world].fill}/>
    <directionalLight position={[-6,9,5]} intensity={world==="moon" && phase!==undefined ? .075 : worldLight[world].power} color={worldLight[world].key} castShadow={quality!=="performance"} shadow-mapSize={[1024,1024]}/>
    <pointLight position={[0,3.1,0]} color={worlds[world].accent} intensity={world==="moon" && phase!==undefined ? .3 : world==="tarot" ? 15 : 54} distance={19}/>
    {(world==="hall"||world==="moon"||world==="zodiac")&&<Stars quality={quality}/>}
    <Reflections quality={quality}/>
    <Suspense fallback={null}><WorldModel {...props}/><SceneReady key={world} onReady={markReady}/></Suspense>
    <FrameSample onSample={onSample} openedAt={timing.openedAt} readyAt={timing.readyAt} quality={quality}/>
    {!onSample&&quality!=="performance"&&<FrameBudget lower={lower}/>}
    <FilmCamera world={world} reduced={reduced}/>
  </Canvas>;
}
