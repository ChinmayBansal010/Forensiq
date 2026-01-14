declare module "three/examples/jsm/loaders/PLYLoader.js" {
  import { Loader } from "three";
  import { BufferGeometry } from "three";

  export class PLYLoader extends Loader {
    load(
      url: string,
      onLoad: (geometry: BufferGeometry) => void,
      onProgress?: (event: ProgressEvent) => void,
      onError?: (event: ErrorEvent) => void
    ): void;

    loadAsync(url: string): Promise<BufferGeometry>;
  }
}
