import { use } from "react";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const models = new Map<string, Promise<GLTF>>();

export function useGLTFModel(url: string) {
  let pending = models.get(url);
  if (!pending) {
    pending = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    models.set(url,pending);
  }
  return use(pending);
}
