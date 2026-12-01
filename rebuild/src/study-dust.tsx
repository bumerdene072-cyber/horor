import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending } from "three";

export function StudyDust({reduced,amber}:{reduced:boolean;amber:boolean}) {
  const particles=useMemo(()=>{
    const positions=new Float32Array(72*3);
    for(let i=0;i<72;i++){
      positions[i*3]=Math.sin(i*27.13)*3.5;
      positions[i*3+1]=.5+((i*43)%73)/24;
      positions[i*3+2]=Math.cos(i*9.71)*2.6-1;
    }
    return positions;
  },[]);
  const uniforms=useMemo(()=>({time:{value:0},warm:{value:amber?1:0}}),[amber]);
  useFrame(({clock})=>{if(!reduced)uniforms.time.value=clock.elapsedTime;});
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[particles,3]}/></bufferGeometry>
    <shaderMaterial uniforms={uniforms} transparent blending={AdditiveBlending} depthWrite={false}
      vertexShader={`
        uniform float time;
        varying float light;
        void main() {
          vec3 p=position;
          p.x+=.16*sin(time*.24+p.y*4.);
          p.y+=.1*sin(time*.31+position.x*6.);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(10./max(-mv.z,.1),1.,3.6);
          light=.23+.29*exp(-abs(p.x)*.55);
        }`}
      fragmentShader={`
        uniform float warm;
        varying float light;
        void main(){
          float d=length(gl_PointCoord-.5);
          vec3 color=mix(vec3(.32,.54,.73),vec3(.91,.61,.35),warm);
          gl_FragColor=vec4(color,light*(1.-smoothstep(.05,.5,d)));
        }`}/>
  </points>;
}
