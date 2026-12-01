import { useGLTFModel } from "./model-cache";

type Chamber = "moon" | "zodiac" | "tarot" | "horary";

export function ChamberModel({world}: {world: Chamber}) {
  const model = useGLTFModel("/chambers/" + world + ".glb");
  return <primitive object={model.scene}/>;
}
