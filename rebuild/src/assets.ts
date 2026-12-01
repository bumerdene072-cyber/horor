import { TextureLoader, SRGBColorSpace } from "three";

async function bytes(path:string) {
  const response=await fetch(path);
  if(!response.ok)throw new Error("Visual asset unavailable");
  return Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));
}

export async function inflate(path:string) {
  const input=await bytes(path);
  return new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

export async function webpTexture(path:string) {
  const data=await bytes(path);
  const url=URL.createObjectURL(new Blob([data],{type:"image/webp"}));
  try {
    const texture=await new TextureLoader().loadAsync(url);
    texture.colorSpace=SRGBColorSpace;
    return texture;
  } finally {URL.revokeObjectURL(url);}
}
