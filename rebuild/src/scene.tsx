import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Color, Group, Mesh, SRGBColorSpace, SphereGeometry, Vector3 } from "three";
import { destinations, worlds, type Quality, type World } from "./worlds";

const locations = {hall:[0,2.3,0],moon:[-7.5,1.8,4],zodiac:[-4.4,1.8,-4.6],tarot:[4.4,1.8,-4.6],horary:[7.5,1.8,4]} as const;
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
    const down=(event:PointerEvent)=>{
      if(!event.isPrimary||event.button!==0)return;
      cursor.current.previous=[event.clientX,event.clientY];
      element.setPointerCapture(event.pointerId);
    };
    const move=(event:PointerEvent)=>{
      const state=cursor.current;
      if(!state.previous)return;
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
    element.addEventListener("pointerdown",down);
    element.addEventListener("pointermove",move);
    element.addEventListener("lostpointercapture",end);
    element.addEventListener("keydown",key);
    return ()=>{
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
    const yaw=input.yaw+.16, pitch=input.pitch;
    center.set(point[0],point[1],point[2]);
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
  const geometry=useMemo(()=>{
    const g=new SphereGeometry(1.17,quality==="performance"?36:68,quality==="performance"?22:44);
    const position=g.getAttribute("position"), colors=[];
    const point=new Vector3(),stone=new Color("#9eacc5"),dark=new Color("#373f54");
    const craterVectors=Array.from({length:18},(_,i)=>new Vector3(Math.sin(i*3.4),Math.cos(i*7.3),Math.sin(i*2.77)).normalize());
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).normalize();
      let depression=0;
      for(const crater of craterVectors){
        const d=point.distanceTo(crater);
        if(d<.25)depression+=.043*Math.exp(-d*d/.014)-.013*Math.exp(-((d-.15)**2)/.0025);
      }
      const variation=Math.sin(point.x*29+point.z*17)*Math.cos(point.y*28+point.z*32)*.025;
      const c=stone.clone().lerp(dark,clamp(.31+depression*12+variation*7,0,.82));
      colors.push(c.r,c.g,c.b);
      point.multiplyScalar(1.17-depression+variation*.32);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    g.computeVertexNormals();
    return {geometry:g,colors:new Float32Array(colors)};
  },[quality]);
  useEffect(()=>()=>geometry.geometry.dispose(),[geometry]);
  useFrame((_,dt)=>{if(ref.current&&animated)ref.current.rotation.y+=dt*.13;});
  const angle=(phase??26)*Math.PI/180;
  return <group>
    <pointLight position={[Math.sin(angle)*3.7,.45,-Math.cos(angle)*3.7]} color="#f3e9d5" intensity={32} distance={6.6}/>
    <mesh ref={ref} geometry={geometry.geometry} castShadow>
      <bufferAttribute attach="geometry-attributes-color" args={[geometry.colors,3]}/>
      <meshStandardMaterial vertexColors roughness={.93}/>
    </mesh>
    <mesh rotation={[1.11,0,.35]}><torusGeometry args={[1.61,.012,8,84]}/><meshStandardMaterial color="#9497b6" metalness={.54} roughness={.35}/></mesh>
  </group>;
}

function TarotDeck({animated}:{animated:boolean}) {
  const group=useRef<Group>(null);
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
  useFrame(({clock})=>{if(group.current&&animated)group.current.position.y=Math.sin(clock.elapsedTime*1.05)*.11;});
  return <group ref={group}>
    {[-2,-1,0,1,2].map(i=><mesh key={i} position={[i*.45,-Math.abs(i)*.09,-Math.abs(i)*.18]} rotation={[.02, i*.1,-i*.22]} castShadow>
      <boxGeometry args={[.82,1.45,.035]}/>
      {[0,1,2,3,4,5].map(side=><meshStandardMaterial key={side} attach={"material-"+side} map={side>=4?face:null} color={side>=4?"#ffffff":"#d2ab69"} roughness={.62}/>)}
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

function Architecture({quality}:{quality:Quality}) {
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} receiveShadow><circleGeometry args={[17,72]}/><meshStandardMaterial color="#121018" metalness={.54} roughness={.34}/></mesh>
    {[2,3.8,9.2,11.7,14.5].map(r=><mesh key={r} position={[0,.008,0]} rotation={[Math.PI/2,0,0]}>
      <torusGeometry args={[r,.019,6,96]}/><meshStandardMaterial color="#a27442" metalness={.58} roughness={.35}/>
    </mesh>)}
    {anchors.map((a,i)=>{
      const x=Math.sin(a)*13.8,z=Math.cos(a)*13.8;
      return <group key={i} position={[x,0,z]}>
        <mesh position={[0,.25,0]}><boxGeometry args={[1.15,.5,1.15]}/><meshStandardMaterial color="#31242b" roughness={.78}/></mesh>
        <mesh position={[0,2.8,0]}><cylinderGeometry args={[.30,.48,5.3,8]}/><meshStandardMaterial color="#221b28" roughness={.51} metalness={.41}/></mesh>
        <mesh position={[0,5.65,0]}><coneGeometry args={[.53,1.55,8]}/><meshStandardMaterial color="#685041" metalness={.66} roughness={.28}/></mesh>
        {i%3===0 && quality!=="performance"&&<pointLight position={[0,3.5,0]} color="#bc98ff" intensity={10} distance={7}/>}
      </group>;
    })}
  </group>;
}

export default function Scene({world,quality,reduced,phase,planets,onSelect}:{world:World,quality:Quality,reduced:boolean,phase?:number,planets?:{body:string;longitude:number}[],onSelect:(world:World)=>void}) {
  const dpr: [number,number]=quality==="performance"?[.75,1]:quality==="balanced"?[1,1.25]:[1,1.6];
  return <Canvas dpr={dpr} shadows={quality!=="performance"} camera={{position:[4,8,22],fov:48,near:.1,far:105}}
    gl={{antialias:quality!=="performance",powerPreference:quality==="cinematic"?"high-performance":"default"}}
    fallback={<p className="fallback">3D дүрслэлгүй горим. Доорх холбоосоор ертөнцүүдийг нээнэ үү.</p>}>
    <color attach="background" args={["#080712"]}/><fog attach="fog" args={["#0b0917",25,83]}/>
    <ambientLight intensity={world==="moon" && phase!==undefined ? .035 : .52} color="#c6bcff"/>
    <directionalLight position={[-6,9,5]} intensity={world==="moon" && phase!==undefined ? .075 : 2.5} color="#f8dfbd" castShadow={quality!=="performance"} shadow-mapSize={[1024,1024]}/>
    <pointLight position={[0,3.1,0]} color={worlds[world].accent} intensity={world==="moon" && phase!==undefined ? .3 : 54} distance={19}/>
    <Stars quality={quality}/><Architecture quality={quality}/>
    <Plinth x={0} z={0} color={worlds.hall.accent}/>
    <group position={locations.hall}><Armillary size={1.43} mode="hall" animated={!reduced}/></group>
    {destinations.map(key=><group key={key} onClick={event=>{event.stopPropagation();onSelect(key);}}>
      <Plinth x={locations[key][0]} z={locations[key][2]} color={worlds[key].accent}/>
      <group position={locations[key]}>
      {key==="moon"?<LunarBody animated={!reduced} quality={quality} phase={phase}/>:key==="tarot"?<TarotDeck animated={!reduced}/>:
       <Armillary size={.77} mode={key} animated={!reduced}/>}
       {key==="horary"&&planets?.map(({body,longitude})=>{
        const angle=longitude*Math.PI/180;
        return <Glyph key={body} glyph={body.slice(0,2)} position={[Math.cos(angle)*1.65,.34,Math.sin(angle)*1.65]}/>;
      })}
      </group>
    </group>)}
    <FilmCamera world={world} reduced={reduced}/>
  </Canvas>;
}
