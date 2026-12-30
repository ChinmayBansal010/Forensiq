declare module "three/addons/objects/GaussianSplat.js" {
  import { Box3, BufferGeometry, Mesh, Sphere } from "three";

  export class GaussianSplat extends Mesh {
    constructor(
      splatGeometry: BufferGeometry,
      options?: {
        autoSort?: boolean;
        antialiased?: boolean;
        filterSize?: number;
      },
    );
    readonly splatGeometry: BufferGeometry;
    boundingBox: Box3 | null;
    boundingSphere: Sphere | null;
    computeBoundingBox(): void;
    computeBoundingSphere(): void;
    dispose(): void;
  }
}

declare module "three/addons/loaders/GaussianSplatPLYLoader.js" {
  import { BufferGeometry, LoadingManager } from "three";

  export class GaussianSplatPLYLoader {
    constructor(manager?: LoadingManager);
    parse(data: ArrayBuffer | string): BufferGeometry;
  }
}

declare module "three/addons/loaders/KSPLATLoader.js" {
  import { BufferGeometry, LoadingManager } from "three";

  export class KSPLATLoader {
    constructor(manager?: LoadingManager);
    parse(data: ArrayBuffer): BufferGeometry;
  }
}
