import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, use, useEffect, useMemo, useRef } from "react";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Clockwork, Meridian, Nebula, orbitPositions } from "./celestial";
import { architecture, lunarAssets, tarotAtlas } from "./assets";
import { CanvasTexture, Group, Mesh, PMREMGenerator, SRGBColorSpace, SphereGeometry, Vector3 } from "three";
import { destinations, worlds, type Quality, type World } from "./worlds";

const locations = {hall:[0,3.55,-2.9],moon:[-6.9,1.68,3.4],zodiac:[-2.45,1.68,5.0],tarot:[2.45,1.68,5.0],horary:[6.9,1.68,3.4]} as const;
const glyphs = [..."♈♉♊♋♌♍♎♏♐♑♒♓"];
const brass="#b99554";
const anchors = Array.from({length:12},(_,i)=>i*Math.PI/6);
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

function Glyph({glyph,position}:{glyph:string,position:[number,number,number]}) {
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

function Armillary({size,mode,animated}:{size:number,mode:"hall"|"zodiac"|"horary",animated:boolean}) {
  const spin=useRef<Group>(null);
  useFrame((_,dt)=>{if(spin.current&&animated) spin.current.rotation.y+=dt*.16;});
  const accent=mode==="horary"?"#70c7ad":"#bc92ff";
  return <group ref={spin} scale={size}>
    <mesh><sphereGeometry args={[.47,32,20]}/><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={.55} metalness={.46} roughness={.3}/></mesh>
    {[0,1,2,3].map(i=><mesh key={i} rotation={[.42+i*.52,.18*i,.2+i*.38]}>
      <torusGeometry args={[1.2+i*.16,.024+i*.005,10,96]}/><meshStandardMaterial color={brass} metalness={.75} roughness={.26}/>
    </mesh>)}
    {anchors.map((a,i)=><group key={i}>
      <mesh position={[Math.cos(a)*1.73,0,Math.sin(a)*1.73]}>
        <sphereGeometry args={[.035,8,6]}/><meshStandardMaterial color="#d8b484" emissive="#ffcc84" emissiveIntensity={.9}/>
      </mesh>
      {mode==="zodiac"&&<Glyph glyph={glyphs[i]} position={[Math.cos(a)*1.72,.27,Math.sin(a)*1.72]}/>}
    </group>)}
    <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[1.73,.035,9,96]}/><meshStandardMaterial color={brass} metalness={.8} roughness={.3}/></mesh>
  </group>;
}

function LunarBody({animated, quality, phase}:{animated:boolean,quality:Quality,phase?:number}) {
  const ref=useRef<Mesh>(null);
  const [elevation,texture]=use(lunarAssets);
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

function Plinth({x,z,color}:{x:number,z:number,color:string}) {
  return <group position={[x,0,z]}>
    <mesh position={[0,.16,0]} receiveShadow castShadow><cylinderGeometry args={[1.65,1.94,.34,48]}/><meshStandardMaterial color="#17131d" metalness={.62} roughness={.3}/></mesh>
    <mesh position={[0,.36,0]} receiveShadow><cylinderGeometry args={[1.45,1.54,.13,48]}/><meshStandardMaterial color={brass} metalness={.75} roughness={.31}/></mesh>
    <mesh position={[0,.435,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[1.3,.016,8,80]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.82}/></mesh>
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

export default function Scene({world,quality,reduced,phase,planets,onSelect,onSample,onPick,selectionReady,revealed,faces}:{world:World,quality:Quality,reduced:boolean,phase?:number,planets?:{body:string;longitude:number}[],onSelect:(world:World)=>void,onSample?:(value:FrameReport)=>void,onPick:(index:number)=>void,selectionReady:boolean,revealed:number[],faces:number[]}) {
  const dpr: [number,number]=quality==="performance"?[.75,1]:quality==="balanced"?[1,1.25]:[1,1.6];
  return <Canvas dpr={dpr} shadows={quality!=="performance"} camera={{position:[4,8,22],fov:48,near:.1,far:105}}
    gl={{antialias:quality!=="performance",powerPreference:quality==="cinematic"?"high-performance":"default"}}
    fallback={<p className="fallback">3D дүрслэлгүй горим. Доорх холбоосоор ертөнцүүдийг нээнэ үү.</p>}>
    <color attach="background" args={["#080712"]}/><fog attach="fog" args={["#0b0917",25,83]}/>
    <ambientLight intensity={world==="moon" && phase!==undefined ? .035 : .52} color="#c6bcff"/>
    <directionalLight position={[-6,9,5]} intensity={world==="moon" && phase!==undefined ? .075 : 2.5} color="#f8dfbd" castShadow={quality!=="performance"} shadow-mapSize={[1024,1024]}/>
    <pointLight position={[0,3.1,0]} color={worlds[world].accent} intensity={world==="moon" && phase!==undefined ? .3 : 54} distance={19}/>
    <Nebula/><Stars quality={quality}/><group position={[0,-.12,-7]}><Architecture/></group><Meridian quality={quality}/><Reflections quality={quality}/><FrameSample onSample={onSample}/>
    <Plinth x={0} z={locations.hall[2]} color={worlds.hall.accent}/>
    <group position={locations.hall}><Armillary size={1.52} mode="hall" animated={!reduced}/></group>
    {destinations.map(key=><group key={key} onClick={event=>{event.stopPropagation();onSelect(key);}}>
      <Plinth x={locations[key][0]} z={locations[key][2]} color={worlds[key].accent}/>
      <group position={locations[key]}>
      {key==="moon"?<LunarBody animated={!reduced} quality={quality} phase={phase}/>:key==="tarot"?<TarotDeck animated={!reduced} ready={world==="tarot"&&selectionReady} revealed={revealed} onPick={onPick} faces={faces}/>:
       <Clockwork variant={key} motion={!reduced}/>}
       {key==="zodiac"&&glyphs.map((glyph,i)=><Glyph key={glyph} glyph={glyph} position={orbitPositions(i,12,1.49)}/>)}
       {key==="horary"&&planets?.map(({body,longitude})=>{
        const angle=longitude*Math.PI/180;
        return <Glyph key={body} glyph={body.slice(0,2)} position={[Math.cos(angle)*1.55,Math.sin(angle)*1.55,.16]}/>;
      })}
      </group>
    </group>)}
    <FilmCamera world={world} reduced={reduced}/>
  </Canvas>;
}
