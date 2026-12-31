declare module "@mkkellogg/gaussian-splats-3d" {
  export const SplatRenderMode: {
    readonly ThreeD: number;
    readonly TwoD: number;
  };

  export const SceneFormat: {
    readonly Splat: number;
    readonly KSplat: number;
    readonly Ply: number;
    readonly Spz: number;
  };

  export interface ViewerOptions {
    rootElement?: HTMLElement | null;
    cameraUp?: number[];
    initialCameraPosition?: number[];
    initialCameraLookAt?: number[];
    useBuiltInControls?: boolean;
    gpuAcceleratedSort?: boolean;
    halfPrecisionCovariancesOnGPU?: boolean;
    sharedMemoryForWorkers?: boolean;
    splatRenderMode?: number;
    sphericalHarmonicsDegree?: number;
  }

  export interface AddSplatSceneOptions {
    format?: number;
    showLoadingUI?: boolean;
    splatAlphaRemovalThreshold?: number;
  }

  export class Viewer {
    constructor(options?: ViewerOptions);
    addSplatScene(
      path: string,
      options?: AddSplatSceneOptions,
    ): Promise<unknown>;
    start(): void;
    dispose(): Promise<void>;
  }
}
