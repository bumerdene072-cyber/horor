import { StudyDust } from "./study-dust";
import { StudyProp } from "./study-prop";
import { WoodMaterial } from "./wood-material";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, Color, Group, InstancedMesh, Object3D, PlaneGeometry } from "three";

const tau=Math.PI*2;

export function LunarLandscape() {
  const ground=useMemo(()=>{
    const plane=new PlaneGeometry(105,90,128,112).rotateX(-Math.PI/2);
    const positions=plane.attributes.position, colors=new Float32Array(positions.count*3);
    const craters=[[-8,-10,4],[8,-17,6],[-14,-29,8],[13,-39,9],[-23,-4,5],[20,8,4],[-4,13,5]];
    const color=new Color();
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),z=positions.getZ(i);
      let y=Math.sin(x*.25+z*.11)*.33+Math.cos(z*.29-x*.13)*.24+Math.sin(x*2.1+z*1.52)*.14;
      for(const [cx,cz,r] of craters){
        const d=Math.hypot(x-cx,z-cz)/r;
        y+=.6*Math.exp(-((d-.95)**2)*30)-1.1*Math.max(0,1-d*d);
      }
      positions.setY(i,y+.045*Math.sin(x*5-z*4));
      color.set("#a2a5ad").multiplyScalar(.67+.16*Math.sin(x*.47-z*.33)+.13*Math.sin(x*8.5+z*2.8));
      colors.set([color.r,color.g,color.b],i*3);
    }
    plane.setAttribute("color",new BufferAttribute(colors,3));
    plane.computeVertexNormals();
    return plane;
  },[]);
  return <mesh geometry={ground} position={[0,-3.8,-18]} receiveShadow>
    <meshStandardMaterial vertexColors roughness={1}/>
  </mesh>;
}

export function ObservatoryDome({reduced}:{reduced:boolean}) {
  const orbits=useRef<Group>(null);
  useFrame((_,dt)=>{if(orbits.current&&!reduced)orbits.current.rotation.y+=dt*.025;});
  return <group>
    <mesh position={[0,-.065,0]} receiveShadow><cylinderGeometry args={[10,10,.12,64]}/><meshStandardMaterial color="#353544" roughness={.66} metalness={.16}/></mesh>
    <mesh position={[0,4.1,0]}>
      <cylinderGeometry args={[9.7,9.7,8.3,16,1,true]}/><meshStandardMaterial color="#343643" side={2} roughness={.91}/>
    </mesh>
    <mesh position={[0,8.2,0]} rotation={[Math.PI/2,0,0]}>
      <torusGeometry args={[9.72,.16,14,100]}/><meshStandardMaterial color="#877254" metalness={.72} roughness={.35}/>
    </mesh>
    {Array.from({length:12},(_,i)=>{
      const angle=i*tau/12,x=Math.sin(angle)*9.2,z=Math.cos(angle)*9.2;
      return <group key={i} position={[x,0,z]}>
        <mesh position={[0,4,0]} castShadow><cylinderGeometry args={[.24,.36,8,12]}/><meshStandardMaterial color="#6c6570" roughness={.74}/></mesh>
        {[.16,1.05,7.55].map(y=><mesh key={y} position={[0,y,0]}><cylinderGeometry args={[.48,.53,.22,12]}/><meshStandardMaterial color="#837355" metalness={.56} roughness={.44}/></mesh>)}
      </group>;
    })}
    <group ref={orbits} position={[0,6.35,0]}>
      {[5.4,6.3,7.1].map((r,i)=><mesh key={r} rotation={[Math.PI/2+i*.18,0,i*.6]}>
        <torusGeometry args={[r,.022,8,100]}/><meshBasicMaterial color={i===1?"#8176b8":"#b29566"}/>
      </mesh>)}
    </group>
    <pointLight position={[0,6.8,-4]} color="#8070eb" intensity={62} distance={18}/>
  </group>;
}

function Books({count=42}:{count?:number}) {
  const shelf=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const marker=new Object3D(), tint=new Color();
    const palette=["#5c272c","#2e4944","#82623e","#513b59","#aa8754"];
    for(let i=0;i<count;i++){
      const row=Math.floor(i/14), col=i%14;
      const h=.37+(i*7%9)*.028;
      marker.position.set(-1.36+col*.207,.39+row*.8+h/2,.05);
      marker.scale.set(.15+(i%3)*.017,h,.31);
      marker.rotation.z=i%7===0?.085:0;
      marker.updateMatrix();
      shelf.current!.setMatrixAt(i,marker.matrix);
      shelf.current!.setColorAt(i,tint.set(palette[i%palette.length]));
    }
    shelf.current!.instanceMatrix.needsUpdate=true;
    shelf.current!.instanceColor!.needsUpdate=true;
  },[count]);
  return <instancedMesh ref={shelf} args={[undefined,undefined,count]}><boxGeometry/><meshStandardMaterial roughness={.86}/></instancedMesh>;
}

function Cabinet({position,angle=0}:{position:[number,number,number];angle?:number}) {
  return <group position={position} rotation={[0,angle,0]}>
    <mesh position={[0,1.47,-.24]}><boxGeometry args={[3.2,2.95,.22]}/><WoodMaterial color="#88736b"/></mesh>
    {[.35,1.15,1.95,2.77].map(y=><mesh key={y} position={[0,y,0]} receiveShadow><boxGeometry args={[3.2,.115,.68]}/><WoodMaterial/></mesh>)}
    {[-1.6,1.6].map(x=><mesh key={x} position={[x,1.45,0]}><boxGeometry args={[.15,2.95,.7]}/><WoodMaterial/></mesh>)}
    <Books/>
  </group>;
}

function Curtains({reduced}:{reduced:boolean}) {
  const fabric=useRef<Group>(null);
  useFrame(({clock})=>{if(fabric.current&&!reduced)fabric.current.rotation.z=Math.sin(clock.elapsedTime*.56)*.012;});
  const panels=useMemo(()=>[-1,1].map(side=>{
    const cloth=new PlaneGeometry(1.65,4.5,40,12);
    const p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), fold=.86+.14*Math.cos(y*.75);
      p.setXYZ(i,x*fold+side*.18*Math.sin(y*.8),y,.12*Math.sin(x*24)+.052*Math.sin(x*39));
    }
    cloth.computeVertexNormals();
    return cloth;
  }),[]);
  return <group ref={fabric} position={[0,2.25,-4.4]}>
    {panels.map((geometry,i)=><mesh key={i} geometry={geometry} position={[i===0?-2.7:2.7,0,0]} castShadow>
      <meshStandardMaterial color="#4e1727" roughness={.98} side={2}/>
    </mesh>)}
  </group>;
}

export function StudyRoom({tarot,reduced}:{tarot:boolean;reduced:boolean}) {
  return <group>
    <mesh position={[0,-.7,0]} receiveShadow><boxGeometry args={[16,.16,17]}/><WoodMaterial color={tarot?"#aa9385":"#817a82"}/></mesh>
    <mesh position={[0,2,-4.85]}><boxGeometry args={[13,6,.28]}/><meshStandardMaterial color={tarot?"#32201e":"#253036"} roughness={.9}/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[side*6.4,2,0]}><boxGeometry args={[.25,6,10]}/><meshStandardMaterial color="#2a201c" roughness={.88}/></mesh>)}
    <Cabinet position={[-4.35,-.58,-4.24]}/>
    {tarot
      ? <StudyProp name="wooden_bookshelf_worn" height={3.35} position={[4.12,-.6,-4.1]} angle={-.13}/>
      : <Cabinet position={[4.35,-.58,-4.24]}/>}
    {tarot&&<Curtains reduced={reduced}/>}
    <group position={[0,2.25,-4.65]}>
      <mesh><planeGeometry args={[3.3,3.3]}/><meshStandardMaterial color="#163b59" emissive="#244b74" emissiveIntensity={.64}/></mesh>
      {[-1.1,0,1.1].map(x=><mesh key={x} position={[x,0,.04]}><boxGeometry args={[.08,3.4,.14]}/><meshStandardMaterial color="#28201b" roughness={.66}/></mesh>)}
      {[-1.1,0,1.1].map(y=><mesh key={y} position={[0,y,.04]}><boxGeometry args={[3.4,.08,.14]}/><meshStandardMaterial color="#28201b" roughness={.66}/></mesh>)}
      <pointLight color="#608ecb" intensity={tarot?17:34} distance={10} position={[0,0,1]}/>
    </group>
    <StudyDust reduced={reduced} amber={tarot}/>
    <pointLight position={[-3,2.8,-1.8]} color={tarot?"#f18d4d":"#b7774e"} intensity={28} distance={10}/>
  </group>;
}
