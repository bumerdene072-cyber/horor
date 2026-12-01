import { useLoader } from "@react-three/fiber";
import { RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, Color, Group, MathUtils } from "three";
import type { Quality } from "./worlds";

const turn = Math.PI * 2;
const gold = "#d6ae71";

export function Nebula() {
  const uniforms = useMemo(() => ({ violet:{value:new Color("#593487")}, bronze:{value:new Color("#a45e57")} }), []);
  return <mesh position={[0,5,-31]} rotation={[0,.05,-.39]} renderOrder={-1}>
    <planeGeometry args={[105,48]}/>
    <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={uniforms}
      vertexShader={`
        varying vec2 uvAt;
        void main(){uvAt=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `}
      fragmentShader={`
        varying vec2 uvAt;
        uniform vec3 violet; uniform vec3 bronze;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        void main(){
          vec2 p=(uvAt-.5)*vec2(8.,4.);
          float curve=.46*sin(p.x*.9);
          float n=noise(p*2.)*.54+noise(p*4.1)*.27+noise(p*9.3)*.13+noise(p*21.)*.06;
          float band=exp(-pow((p.y-curve+(n-.5)*1.8)*1.8,2.));
          float envelope=1.-smoothstep(1.5,4.,abs(p.x));
          gl_FragColor=vec4(mix(violet,bronze,smoothstep(.51,.77,n)),band*envelope*pow(n,1.5)*.98);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}/>
  </mesh>;
}

export function Meridian({quality}:{quality:Quality}) {
  const [marble,normal,roughness]=useLoader(TextureLoader,["/hall/marble.webp","/hall/marble-normal.webp","/hall/marble-rough.webp"]);
  useMemo(()=>{
    marble.colorSpace=SRGBColorSpace;
    for(const map of [marble,normal,roughness]){
      map.wrapS=map.wrapT=RepeatWrapping;
      map.repeat.set(5,5);
      map.anisotropy=4;
      map.needsUpdate=true;
    }
  },[marble,normal,roughness]);
  const ticks=useMemo(()=>{
    const vertices:number[]=[];
    for(let index=0;index<144;index++){
      const angle=index*turn/144, inner=index%12===0?8.9:index%3===0?9.13:9.3;
      vertices.push(Math.cos(angle)*inner,.034,Math.sin(angle)*inner,Math.cos(angle)*9.48,.034,Math.sin(angle)*9.48);
    }
    return new Float32Array(vertices);
  },[]);
  return <group position={[0,0,2.5]}>
    <mesh position={[0,-.035,0]} rotation={[-Math.PI/2,0,0]} receiveShadow>
      <circleGeometry args={[10.4,96]}/>
      <meshStandardMaterial color="#675d72" map={marble} normalMap={normal} normalScale={[.45,.45]} roughnessMap={roughness} metalness={.24} roughness={.62}/>
    </mesh>
    {[4.82,5.1,8.72,9.56,9.73,10.05].map(radius=><mesh key={radius} position={[0,.027,0]} rotation={[-Math.PI/2,0,0]}>
      <ringGeometry args={[radius-.018,radius+.018,128]}/>
      <meshStandardMaterial color={gold} metalness={.68} roughness={.28} emissive="#5c3820" emissiveIntensity={.23}/>
    </mesh>)}
    <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[ticks,3]}/></bufferGeometry>
      <lineBasicMaterial color="#b48659"/>
    </lineSegments>
    {quality==="cinematic" && <pointLight position={[0,.25,6]} color="#aa80ff" intensity={13} distance={9}/>}
  </group>;
}

export function Clockwork({variant,motion}:{variant:"zodiac"|"horary",motion:boolean}) {
  const rotor=useRef<Group>(null);
  const astrolabe=variant==="horary";
  useFrame(({clock})=>{
    if(rotor.current)rotor.current.rotation.z=motion ? clock.elapsedTime*(astrolabe?-.12:.18):0;
  });
  const teeth=useMemo(()=>{
    const vertices:number[]=[];
    for(let index=0;index<72;index++){
      const a=index*turn/72;
      const inner=index%6===0?1.07:1.15;
      vertices.push(Math.cos(a)*inner,Math.sin(a)*inner,.074,Math.cos(a)*1.24,Math.sin(a)*1.24,.074);
    }
    return new Float32Array(vertices);
  },[]);
  return <group rotation={[-.2,astrolabe?-.23:.21,0]}>
    <mesh rotation={[Math.PI/2,0,0]}>
      <cylinderGeometry args={[1.24,1.24,.12,72,1,true]}/>
      <meshStandardMaterial color="#473125" metalness={.83} roughness={.26} side={2}/>
    </mesh>
    {[.39,.66,1.03,1.25,1.33].map((r,i)=><mesh key={r} position={[0,0,.065]}>
      <torusGeometry args={[r,i===4?.032:.015,8,80]}/>
      <meshStandardMaterial color={gold} metalness={.86} roughness={.22}/>
    </mesh>)}
    <lineSegments><bufferGeometry><bufferAttribute attach="attributes-position" args={[teeth,3]}/></bufferGeometry><lineBasicMaterial color="#f2cd8b"/></lineSegments>
    <group ref={rotor}>
      {Array.from({length:astrolabe?3:6},(_,i)=><mesh key={i} rotation={[0,0,i*Math.PI/(astrolabe?3:6)]}>
        <boxGeometry args={[astrolabe?.07:.024,astrolabe?1.94:1.96,.035]}/>
        <meshStandardMaterial color={gold} metalness={.78} roughness={.3}/>
      </mesh>)}
      {astrolabe&&<mesh position={[.34,.2,.11]} rotation={[.36,-.2,.5]}>
        <torusGeometry args={[.58,.041,10,72]}/>
        <meshStandardMaterial color="#efbd7f" metalness={.83} roughness={.25}/>
      </mesh>}
    </group>
    <mesh position={[0,0,.11]}>
      <icosahedronGeometry args={[.23,2]}/>
      <meshStandardMaterial color={astrolabe?"#eb9c60":"#9483e3"} emissive={astrolabe?"#ba4a26":"#5940cf"} emissiveIntensity={1.4} metalness={.48} roughness={.22}/>
    </mesh>
  </group>;
}

export function orbitPositions(index:number,count:number,radius:number) {
  const angle=MathUtils.degToRad(index*360/count);
  return [Math.cos(angle)*radius,Math.sin(angle)*radius,.12] as [number,number,number];
}
