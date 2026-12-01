import { useMemo } from "react";
import { Box3, Group, Mesh, Vector3 } from "three";
import { useGLTFModel } from "./model-cache";

export function StudyProp({name,height,position,angle=0}:{
  name:"antique_ceramic_vase_01"|"wooden_bookshelf_worn";
  height:number; position:[number,number,number]; angle?:number;
}) {
  const {scene}=useGLTFModel("/study/"+name+".glb");
  const model=useMemo(()=>{
    const bounds=new Box3().setFromObject(scene);
    const center=bounds.getCenter(new Vector3());
    const scale=height/(bounds.max.y-bounds.min.y);
    const root=new Group();
    const clone=scene.clone();
    clone.traverse(object=>{if(object instanceof Mesh){object.castShadow=true;object.receiveShadow=true;}});
    root.add(clone);
    root.scale.setScalar(scale);
    root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
    return root;
  },[scene,height]);
  return <group position={position} rotation={[0,angle,0]}><primitive object={model}/></group>;
}
