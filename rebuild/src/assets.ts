import { TextureLoader, SRGBColorSpace } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

async function bytes(path:string) {
  const response=await fetch(path);
  if(!response.ok)throw new Error("Visual asset unavailable");
  return Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));
}

async function inflate(path:string) {
  const input=await bytes(path);
  return new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

export const architecture=inflate("/observatory.glb.deflate.b64").then(data=>new GLTFLoader().parseAsync(data,"/"));
export const lunarAssets=Promise.all([
  inflate("/moon-elevation.deflate.b64").then(data=>{
    if(data.byteLength!==360*180*2)throw new Error("Invalid lunar elevation grid");
    return new DataView(data);
  }),
  bytes("/moon-albedo.webp.b64").then(async data=>{
    const url=URL.createObjectURL(new Blob([data],{type:"image/webp"}));
    try {
      const texture=await new TextureLoader().loadAsync(url);
      texture.colorSpace=SRGBColorSpace;
      return texture;
    } finally { URL.revokeObjectURL(url); }
  }),
]);

let atlas:ReturnType<TextureLoader["loadAsync"]>|undefined;
export function tarotAtlas(){
  atlas??=bytes("/tarot-atlas.webp.b64").then(async data=>{
    const url=URL.createObjectURL(new Blob([data],{type:"image/webp"}));
    try {
      const texture=await new TextureLoader().loadAsync(url);
      texture.colorSpace=SRGBColorSpace;
      return texture;
    } finally {URL.revokeObjectURL(url);}
  });
  return atlas;
}
