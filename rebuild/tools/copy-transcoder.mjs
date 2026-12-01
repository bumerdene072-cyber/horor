import { copyFile, mkdir } from "node:fs/promises";

const output = new URL("../public/basis/", import.meta.url);
await mkdir(output,{recursive:true});
for(const filename of ["basis_transcoder.js","basis_transcoder.wasm"]){
  await copyFile(new URL("../node_modules/three/examples/jsm/libs/basis/"+filename,import.meta.url),new URL(filename,output));
}
