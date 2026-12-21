import type * as THREE from 'three';

export interface LegacyBundle {
  THREE: typeof THREE;
  PPNET: any;
  NetLink: any;
  stepPhysics: (
    dt: number,
    ball: { pos: THREE.Vector3; vel: THREE.Vector3; spin: THREE.Vector3; [k: string]: any },
    paddles: any[],
    events: any[],
    extraCrossObserver?: ((ball: any) => void) | null,
  ) => void;
  DIMS: Record<string, any>;
  SERVE_TUNE: Record<string, any>;
  Rules: new () => any;
  BOLA_ASPECTOS: any[];
}

export declare function loadLegacy(opts?: { root?: string }): Promise<LegacyBundle>;
