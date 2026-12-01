import { create } from "zustand";
import { worlds, type Quality, type World } from "./worlds";

function worldFromURL(): World {
  const key = new URLSearchParams(location.search).get("world") ?? "hall";
  return Object.hasOwn(worlds, key) ? key as World : "hall";
}

type SceneState = {
  world: World;
  quality: Quality;
  selectWorld: (world: World) => void;
  syncWorld: () => void;
  setQuality: (quality: Quality) => void;
};

export const useSceneState = create<SceneState>((set, get) => ({
  world: typeof window === "undefined" ? "hall" : worldFromURL(),
  quality: typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches ? "performance" : "balanced",
  selectWorld: (world) => {
    if (get().world === world) return;
    history.pushState(null, "", "?world=" + world);
    set({world});
  },
  syncWorld: () => set({world: worldFromURL()}),
  setQuality: (quality) => set({quality}),
}));
