import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { SRGBColorSpace, TextureLoader } from "three";

export function WoodMaterial({color="#b6a196"}:{color?:string}) {
  const maps=useLoader(TextureLoader,["/study/wood.webp","/study/wood-normal.webp","/study/wood-rough.webp"]);
  useMemo(()=>{
    maps[0].colorSpace=SRGBColorSpace;
    maps[0].needsUpdate=true;
    for(const map of maps)map.anisotropy=4;
  },[maps]);
  return <meshStandardMaterial color={color} map={maps[0]} normalMap={maps[1]}
    roughnessMap={maps[2]} normalScale={[.72,.72]} roughness={.78}/>;
}
