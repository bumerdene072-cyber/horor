import type { Quality, World } from "./worlds";

export type WorldSceneProps = {
  onSelect: (world: World) => void;
  quality: Quality;
  reduced: boolean;
  phase?: number;
  planets?: {body: string; longitude: number}[];
  onPick: (index: number) => void;
  selectionReady: boolean;
  revealed: number[];
  faces: number[];
};
