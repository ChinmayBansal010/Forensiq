import * as THREE from "three";
import { useMemo } from "react";
import { SceneData } from "../types";

function makeFrustum(
  width: number,
  height: number,
  fx: number,
  fy: number,
  scale = 0.3
) {
  const z = scale;
  const x = (width / (2 * fx)) * z;
  const y = (height / (2 * fy)) * z;

  return [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-x, -y, z),
    new THREE.Vector3(x, -y, z),
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(-x, y, z),
  ];
}

export const CameraFrustums = ({ scene }: { scene: SceneData }) => {
  const frustums = useMemo(() => {
    return scene.frames.map((f, i) => {
      const R = new THREE.Matrix3().fromArray(f.rotation.flat());
      const t = new THREE.Vector3(...f.translation);

      const Rcw = R.clone().transpose();
      const C = t.clone().applyMatrix3(Rcw).negate();

      const frustumPts = makeFrustum(
        scene.camera.width,
        scene.camera.height,
        scene.camera.fx,
        scene.camera.fy
      ).map(p =>
        p
          .clone()
          .applyMatrix3(Rcw)
          .add(C)
          .multiply(new THREE.Vector3(1, -1, -1))
      );

      return { id: i, pts: frustumPts };
    });
  }, [scene]);

  return (
    <>
      {frustums.map(f => (
        <line key={f.id}>
          <bufferGeometry
            setFromPoints={[
              f.pts[0], f.pts[1],
              f.pts[0], f.pts[2],
              f.pts[0], f.pts[3],
              f.pts[0], f.pts[4],
              f.pts[1], f.pts[2],
              f.pts[2], f.pts[3],
              f.pts[3], f.pts[4],
              f.pts[4], f.pts[1],
            ]}
          />
          <lineBasicMaterial color="#00ffcc" linewidth={1} />
        </line>
      ))}
    </>
  );
};
