import React, { useMemo, useEffect, useState, useCallback, useRef } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import FlyControls from "./FlyControls";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { GaussianSplatPLYLoader } from "three/addons/loaders/GaussianSplatPLYLoader.js";
import { KSPLATLoader } from "three/addons/loaders/KSPLATLoader.js";
import { GaussianSplat } from "three/addons/objects/GaussianSplat.js";
import * as THREE from "three";
import * as THREE_WEBGPU from "three/webgpu";
import * as GaussianSplats3D from "@mkkellogg/gaussian-splats-3d";
import { SceneData, Trajectory } from "../types";
import { CameraFrustums } from "./CameraFrustums";
import { fetchAuthenticatedBlob } from "../services/api";

const PREVIEW_GAUSSIAN_LIMIT = 90000;

type QualityPreset = "performance" | "balanced" | "quality";
type BackgroundPreset = "white" | "graphite" | "black";
type RendererMode = "WebGPU" | "WebGL2" | "Unknown";

type CameraPose = {
  position: [number, number, number];
  target: [number, number, number];
};

type RenderMetrics = {
  fps: number | null;
  renderer: RendererMode;
  loadTimeMs: number | null;
  gaussianCount: number;
};

type GaussianSplatPair = {
  preview: GaussianSplat | null;
  full: GaussianSplat | null;
};

const QUALITY_DPR_CAP: Record<QualityPreset, number> = {
  performance: 1,
  balanced: 1.5,
  quality: 2,
};

const QUALITY_LOD_DISTANCE: Record<QualityPreset, number> = {
  performance: 3.5,
  balanced: 5,
  quality: 8,
};

const BACKGROUND_COLORS: Record<BackgroundPreset, string> = {
  white: "#ffffff",
  graphite: "#111827",
  black: "#05070d",
};

function selectSpatialPreviewIndices(
  source: THREE.BufferGeometry,
  targetCount: number,
): number[] {
  const position = source.getAttribute("position");
  if (!position) {
    throw new Error("Gaussian geometry has no position attribute.");
  }

  const sourceCount = position.count;
  if (sourceCount <= targetCount) {
    return Array.from({ length: sourceCount }, (_, index) => index);
  }

  source.computeBoundingBox();
  const bounds = source.boundingBox;
  if (!bounds) {
    return Array.from({ length: targetCount }, (_, index) =>
      Math.min(sourceCount - 1, Math.floor((index * sourceCount) / targetCount)),
    );
  }

  const lower = [bounds.min.x, bounds.min.y, bounds.min.z];
  const ranges = [
    Math.max(bounds.max.x - bounds.min.x, 0),
    Math.max(bounds.max.y - bounds.min.y, 0),
    Math.max(bounds.max.z - bounds.min.z, 0),
  ];
  const sceneExtent = Math.max(
    Math.hypot(ranges[0], ranges[1], ranges[2]),
    1e-6,
  );
  const activeDimensions = Math.max(
    1,
    ranges.filter((range) => range > sceneExtent * 1e-5).length,
  );
  const minimumRange = sceneExtent * 1e-5;
  let voxelSizes = ranges.map(
    (range) => Math.max(range, minimumRange) / Math.sqrt(targetCount),
  );
  const opacity = source.getAttribute("opacity");
  const color = source.getAttribute("color");
  let selected: number[] = [];

  for (let attempt = 0; attempt < 32; attempt += 1) {
    const cells = new Map<string, { index: number; score: number }>();
    for (let index = 0; index < sourceCount; index += 1) {
      const cellX = Math.floor((position.getX(index) - lower[0]) / voxelSizes[0]);
      const cellY = Math.floor((position.getY(index) - lower[1]) / voxelSizes[1]);
      const cellZ = Math.floor((position.getZ(index) - lower[2]) / voxelSizes[2]);
      const key = `${cellX},${cellY},${cellZ}`;
      const score = opacity
        ? opacity.getX(index)
        : color && color.itemSize >= 4
          ? color.getW(index)
          : 0;
      const previous = cells.get(key);
      if (!previous || score > previous.score) {
        cells.set(key, { index, score });
      }
    }

    selected = Array.from(cells.values(), (entry) => entry.index);
    if (selected.length <= targetCount) {
      break;
    }

    const adjustment = Math.max(
      1.05,
      Math.pow(selected.length / targetCount, 1 / activeDimensions) * 1.02,
    );
    voxelSizes = voxelSizes.map((size) => size * adjustment);
  }

  if (selected.length > targetCount) {
    selected = selected
      .map((index) => ({
        index,
        score: opacity ? opacity.getX(index) : 0,
      }))
      .sort((left, right) => right.score - left.score)
      .slice(0, targetCount)
      .map((entry) => entry.index);
  }

  return selected.sort((left, right) => left - right);
}

function createLodGeometry(
  source: THREE.BufferGeometry,
  maxCount: number,
): THREE.BufferGeometry {
  const position = source.getAttribute("position");
  if (!position) {
    throw new Error("Gaussian geometry has no position attribute.");
  }

  source.computeBoundingBox();
  source.computeBoundingSphere();

  const sourceCount = position.count;
  const targetCount = Math.min(sourceCount, Math.max(1, maxCount));
  const selectedIndices = selectSpatialPreviewIndices(source, targetCount);
  const lodGeometry = new THREE.BufferGeometry();

  type NumericArray = {
    constructor: new (length: number) => {
      set(source: ArrayLike<number>, offset?: number): void;
    };
    subarray(start: number, end: number): ArrayLike<number>;
  };

  for (const [name, rawAttribute] of Object.entries(source.attributes)) {
    const attribute = rawAttribute as THREE.BufferAttribute;
    const sourceArray = attribute.array as unknown as NumericArray;
    const targetArray = new sourceArray.constructor(
      selectedIndices.length * attribute.itemSize,
    );

    for (let targetIndex = 0; targetIndex < selectedIndices.length; targetIndex += 1) {
      const sourceIndex = selectedIndices[targetIndex];
      const sourceOffset = sourceIndex * attribute.itemSize;
      targetArray.set(
        sourceArray.subarray(sourceOffset, sourceOffset + attribute.itemSize),
        targetIndex * attribute.itemSize,
      );
    }

    const targetAttribute = new THREE.BufferAttribute(
      targetArray as never,
      attribute.itemSize,
      attribute.normalized,
    );
    targetAttribute.name = attribute.name;
    targetAttribute.gpuType = attribute.gpuType;
    lodGeometry.setAttribute(name, targetAttribute);
  }

  lodGeometry.userData = { ...source.userData };
  lodGeometry.boundingBox = source.boundingBox?.clone() ?? null;
  lodGeometry.boundingSphere = source.boundingSphere?.clone() ?? null;
  return lodGeometry;
}

function createGaussianSplatMesh(geometry: THREE.BufferGeometry): GaussianSplat {
  const splat = new GaussianSplat(geometry, { antialiased: true });
  splat.scale.set(1, -1, -1);
  splat.computeBoundingBox();
  splat.computeBoundingSphere();

  if (splat.boundingBox) {
    splat.geometry.boundingBox = splat.boundingBox.clone();
  }
  if (splat.boundingSphere) {
    splat.geometry.boundingSphere = splat.boundingSphere.clone();
  }

  splat.frustumCulled = true;
  return splat;
}

function applyFullSceneBounds(
  target: GaussianSplat,
  source: GaussianSplat,
): void {
  if (source.boundingBox) {
    target.boundingBox = source.boundingBox.clone();
    target.geometry.boundingBox = source.boundingBox.clone();
  }
  if (source.boundingSphere) {
    target.boundingSphere = source.boundingSphere.clone();
    target.geometry.boundingSphere = source.boundingSphere.clone();
  }
  target.frustumCulled = true;
}

function disposeGaussianSplat(splat: GaussianSplat | null): void {
  if (!splat) return;
  splat.dispose();
  splat.splatGeometry.dispose();
}

const ScenePoints = ({
  points,
  pointSize,
}: {
  points: SceneData["points"];
  pointSize: number;
}) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((point, index) => {
      pos[index * 3] = point.xyz[0];
      pos[index * 3 + 1] = -point.xyz[1];
      pos[index * 3 + 2] = -point.xyz[2];
      col[index * 3] = THREE.MathUtils.clamp(point.rgb[0] / 255, 0, 1);
      col[index * 3 + 1] = THREE.MathUtils.clamp(point.rgb[1] / 255, 0, 1);
      col[index * 3 + 2] = THREE.MathUtils.clamp(point.rgb[2] / 255, 0, 1);
    });

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    return geo;
  }, [points]);

  return (
    <points geometry={geometry} frustumCulled>
      <pointsMaterial
        size={0.22 * pointSize}
        vertexColors
        sizeAttenuation
        transparent={false}
        opacity={1}
        depthWrite
        toneMapped={false}
      />
    </points>
  );
};

const DensePointCloud = ({
  url,
  pointSize,
}: {
  url: string;
  pointSize: number;
}) => {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);

  useEffect(() => {
    let active = true;
    let loadedGeometry: THREE.BufferGeometry | null = null;

    const loadGeometry = async () => {
      try {
        const blob = await fetchAuthenticatedBlob(url);
        const buffer = await blob.arrayBuffer();
        const parsedGeometry = new PLYLoader().parse(buffer);
        loadedGeometry = parsedGeometry;

        if (active) {
          setGeometry(parsedGeometry);
        } else {
          parsedGeometry.dispose();
        }
      } catch (error) {
        if (active) {
          console.error("Failed to load the dense point cloud:", error);
        }
      }
    };

    void loadGeometry();

    return () => {
      active = false;
      loadedGeometry?.dispose();
    };
  }, [url]);

  if (!geometry) return null;

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial size={0.02 * pointSize} vertexColors sizeAttenuation />
    </points>
  );
};

const GaussianSplatLayer = ({
  url,
  previewUrl,
  shDegree,
  lodDistanceMultiplier,
  onLoadError,
  onMetrics,
  onCameraFit,
}: {
  url: string;
  previewUrl?: string;
  shDegree: number;
  lodDistanceMultiplier: number;
  onLoadError: (error: unknown, previewAvailable: boolean) => void;
  onMetrics: (metrics: Partial<RenderMetrics>) => void;
  onCameraFit: (pose: CameraPose) => void;
}) => {
  const { camera } = useThree();
  const controls = useThree((state) => state.controls);
  const [splatPair, setSplatPair] = useState<GaussianSplatPair>({
    preview: null,
    full: null,
  });
  const [useLowDetail, setUseLowDetail] = useState(true);
  const sceneBounds = useRef<{ center: THREE.Vector3; radius: number } | null>(
    null,
  );
  const lowDetailRef = useRef(true);

  useEffect(() => {
    let disposed = false;
    let previewSplat: GaussianSplat | null = null;
    let fullSplat: GaussianSplat | null = null;
    let fullGeometry: THREE.BufferGeometry | null = null;
    const loadStartedAt = performance.now();

    setSplatPair({ preview: null, full: null });
    setUseLowDetail(true);
    lowDetailRef.current = true;
    sceneBounds.current = null;

    const fitCamera = (splat: GaussianSplat) => {
      splat.computeBoundingSphere();
      const sphere = splat.boundingSphere;
      if (!sphere || sphere.isEmpty()) {
        throw new Error("The Gaussian scene contains no valid splat bounds.");
      }

      const center = sphere.center.clone();
      const radius = Math.max(sphere.radius, 0.1);
      const perspectiveCamera = camera as THREE.PerspectiveCamera;
      const verticalFov = THREE.MathUtils.degToRad(perspectiveCamera.fov);
      const horizontalFov =
        2 * Math.atan(Math.tan(verticalFov * 0.5) * perspectiveCamera.aspect);
      const limitingFov = Math.min(verticalFov, horizontalFov);
      const distance = (radius / Math.sin(limitingFov * 0.5)) * 1.35;

      perspectiveCamera.position
        .copy(center)
        .add(new THREE.Vector3(0, 0, distance));
      perspectiveCamera.near = Math.max(distance / 10000, 0.001);
      perspectiveCamera.far = Math.max(distance + radius * 10, 5000);
      perspectiveCamera.lookAt(center);
      perspectiveCamera.updateProjectionMatrix();

      const orbitControls = controls as
        | { target: THREE.Vector3; update: () => void }
        | null;
      if (orbitControls?.target) {
        orbitControls.target.copy(center);
        orbitControls.update();
      }

      sceneBounds.current = { center, radius };
      onCameraFit({
        position: [
          perspectiveCamera.position.x,
          perspectiveCamera.position.y,
          perspectiveCamera.position.z,
        ],
        target: [center.x, center.y, center.z],
      });
    };

    const buildPreview = (sourceGeometry: THREE.BufferGeometry) => {
      const sourceCount = sourceGeometry.getAttribute("position")?.count ?? 0;
      const previewLimit = Math.min(
        PREVIEW_GAUSSIAN_LIMIT,
        Math.max(50000, Math.ceil(sourceCount * 0.65)),
      );
      const previewGeometry = createLodGeometry(sourceGeometry, previewLimit);
      return createGaussianSplatMesh(previewGeometry);
    };

    const loadScene = async () => {
      try {
        if (previewUrl && previewUrl !== url) {
          try {
            const previewBlob = await fetchAuthenticatedBlob(previewUrl);
            if (disposed) return;

            const previewBuffer = await previewBlob.arrayBuffer();
            const isPreviewPly = previewUrl
              .toLowerCase()
              .split(/[?#]/, 1)[0]
              .endsWith(".ply");
            const parsedPreview = isPreviewPly
              ? new GaussianSplatPLYLoader().parse(previewBuffer)
              : new KSPLATLoader().parse(previewBuffer);

            try {
              if (disposed) return;
              previewSplat = buildPreview(parsedPreview);
              if (!disposed) {
                setSplatPair({ preview: previewSplat, full: null });
                fitCamera(previewSplat);
                onMetrics({
                  gaussianCount:
                    previewSplat.splatGeometry.getAttribute("position")?.count ?? 0,
                });
              }
            } finally {
              parsedPreview.dispose();
            }
          } catch (previewError) {
            console.warn("Gaussian preview could not be loaded:", previewError);
          }
        }

        const fullBlob = await fetchAuthenticatedBlob(url);
        if (disposed) return;

        const fullBuffer = await fullBlob.arrayBuffer();
        const isFullPly = url
          .toLowerCase()
          .split(/[?#]/, 1)[0]
          .endsWith(".ply");
        fullGeometry = isFullPly
          ? new GaussianSplatPLYLoader().parse(fullBuffer)
          : new KSPLATLoader().parse(fullBuffer);

        if (disposed) {
          fullGeometry.dispose();
          fullGeometry = null;
          return;
        }

        const actualShDegree = fullGeometry.getAttribute("sphericalHarmonics3")
          ? 3
          : fullGeometry.getAttribute("sphericalHarmonics2")
            ? 2
            : fullGeometry.getAttribute("sphericalHarmonics1")
              ? 1
              : 0;

        const expectedShDegree = Math.min(3, Math.max(0, shDegree));
        if (isFullPly && actualShDegree < expectedShDegree) {
          throw new Error(
            "The scene metadata expects SH degree " +
              expectedShDegree +
              ", but the PLY asset contains degree " +
              actualShDegree +
              ".",
          );
        }

        fullSplat = createGaussianSplatMesh(fullGeometry);
        const fullCount = fullGeometry.getAttribute("position")?.count ?? 0;

        if (!previewSplat) {
          previewSplat = buildPreview(fullGeometry);
          applyFullSceneBounds(previewSplat, fullSplat);
          if (!disposed) {
            setSplatPair({ preview: previewSplat, full: null });
            fitCamera(fullSplat);
          }
        }

        applyFullSceneBounds(previewSplat, fullSplat);
        const fullSphere = fullSplat.boundingSphere;
        if (fullSphere) {
          sceneBounds.current = {
            center: fullSphere.center.clone(),
            radius: Math.max(fullSphere.radius, 0.1),
          };
        }

        if (!disposed) {
          setSplatPair({ preview: previewSplat, full: fullSplat });
          onMetrics({
            gaussianCount: fullCount,
            loadTimeMs: Math.round(performance.now() - loadStartedAt),
          });
        }
      } catch (error: unknown) {
        if (fullSplat) {
          disposeGaussianSplat(fullSplat);
          fullSplat = null;
          fullGeometry = null;
        } else if (fullGeometry) {
          fullGeometry.dispose();
          fullGeometry = null;
        }
        if (!disposed) {
          onMetrics({
            gaussianCount:
              previewSplat?.splatGeometry.getAttribute("position")?.count ?? 0,
            loadTimeMs: Math.round(performance.now() - loadStartedAt),
          });
          console.error("Failed to load Gaussian Splat scene:", error);
          onLoadError(error, previewSplat !== null);
        }
      }
    };

    void loadScene();

    return () => {
      disposed = true;
      disposeGaussianSplat(previewSplat);
      disposeGaussianSplat(fullSplat);
      if (fullGeometry && !fullSplat) {
        fullGeometry.dispose();
      }
    };
  }, [
    camera,
    controls,
    onCameraFit,
    onLoadError,
    onMetrics,
    previewUrl,
    shDegree,
    url,
  ]);

  useFrame(({ camera: activeCamera }) => {
    if (!splatPair.full || !splatPair.preview || !sceneBounds.current) return;

    const distance = activeCamera.position.distanceTo(sceneBounds.current.center);
    const threshold = sceneBounds.current.radius * lodDistanceMultiplier;
    const nextLowDetail = lowDetailRef.current
      ? distance > threshold * 0.9
      : distance > threshold * 1.1;

    if (nextLowDetail !== lowDetailRef.current) {
      lowDetailRef.current = nextLowDetail;
      setUseLowDetail(nextLowDetail);
    }
  });

  return (
    <>
      {splatPair.preview && (
        <primitive
          object={splatPair.preview}
          visible={!splatPair.full || useLowDetail}
          dispose={null}
        />
      )}
      {splatPair.full && (
        <primitive
          object={splatPair.full}
          visible={!useLowDetail}
          dispose={null}
        />
      )}
    </>
  );
};


const TwoDGSSplatViewer = ({ url }: { url: string }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let viewer: GaussianSplats3D.Viewer | null = null;
    let objectUrl: string | null = null;

    const loadViewer = async () => {
      try {
        const blob = await fetchAuthenticatedBlob(url);
        if (cancelled || !mountRef.current) return;

        objectUrl = URL.createObjectURL(blob);
        const activeViewer = new GaussianSplats3D.Viewer({
          rootElement: mountRef.current,
          useBuiltInControls: true,
          gpuAcceleratedSort: true,
          halfPrecisionCovariancesOnGPU: true,
          sharedMemoryForWorkers: false,
          splatRenderMode: GaussianSplats3D.SplatRenderMode.TwoD,
          sphericalHarmonicsDegree: 2,
        });
        viewer = activeViewer;

        await activeViewer.addSplatScene(objectUrl, {
          format: GaussianSplats3D.SceneFormat.Ply,
          showLoadingUI: true,
        });

        if (cancelled) {
          await activeViewer.dispose();
          if (viewer === activeViewer) viewer = null;
          return;
        }
        activeViewer.start();
      } catch (loadError) {
        if (viewer) {
          void viewer.dispose();
          viewer = null;
        }
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the 2DGS surfel model.",
          );
        }
      }
    };

    setError(null);
    void loadViewer();

    return () => {
      cancelled = true;
      if (viewer) {
        void viewer.dispose();
        viewer = null;
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return (
    <div className="absolute inset-0 bg-[#111827]">
      <div ref={mountRef} className="h-full w-full" />
      {error && (
        <div className="absolute bottom-4 left-4 z-10 max-w-xl rounded-lg border border-amber-500/40 bg-slate-950/95 px-3 py-2 text-xs text-amber-200">
          2DGS viewer failed: {error}
        </div>
      )}
    </div>
  );
};

const TwoDGSMeshLayer = ({ url }: { url: string }) => {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let loadedGeometry: THREE.BufferGeometry | null = null;

    const loadMesh = async () => {
      try {
        const blob = await fetchAuthenticatedBlob(url);
        const buffer = await blob.arrayBuffer();
        const parsed = new PLYLoader().parse(buffer);
        if (!parsed.getAttribute("normal")) parsed.computeVertexNormals();
        parsed.computeBoundingBox();
        parsed.computeBoundingSphere();
        loadedGeometry = parsed;

        if (active) {
          setGeometry(parsed);
          setError(null);
        } else {
          parsed.dispose();
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the 2DGS mesh.",
          );
        }
      }
    };

    setGeometry(null);
    void loadMesh();

    return () => {
      active = false;
      loadedGeometry?.dispose();
    };
  }, [url]);

  if (error) {
    return (
      <div className="absolute bottom-4 left-4 z-20 max-w-xl rounded-lg border border-amber-500/40 bg-slate-950/95 px-3 py-2 text-xs text-amber-200">
        2DGS mesh failed: {error}
      </div>
    );
  }
  if (!geometry) return null;

  return (
    <mesh geometry={geometry} scale={[1, -1, -1]}>
      <meshStandardMaterial
        color="#b9c3cf"
        roughness={0.88}
        metalness={0}
        side={THREE.DoubleSide}
        vertexColors={geometry.hasAttribute("color")}
      />
    </mesh>
  );
};

const Trajectories = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => {
  const trailLength = 15;

  return (
    <>
      {trajectories.map((trajectory) => {
        const visible = trajectory.points.filter(
          (point) =>
            point.frame <= currentFrame &&
            point.frame >= currentFrame - trailLength,
        );
        if (visible.length < 2) return null;

        const points = visible.map(
          (point) =>
            new THREE.Vector3(
              point.xyz[0],
              -point.xyz[1],
              -point.xyz[2],
            ),
        );
        const geometry = new THREE.BufferGeometry().setFromPoints(points);

        return (
          <line key={trajectory.id} geometry={geometry}>
            <lineBasicMaterial color="#ff3333" />
          </line>
        );
      })}
    </>
  );
};

const FrameObjectAnchors = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => (
  <>
    {trajectories.map((trajectory) => {
      const point = trajectory.points.find(
        (item) => item.frame === currentFrame,
      );
      if (!point) return null;

      return (
        <mesh
          key={trajectory.id}
          position={[
            point.xyz[0],
            -point.xyz[1],
            -point.xyz[2],
          ]}
        >
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshBasicMaterial color="#ff0000" />
        </mesh>
      );
    })}
  </>
);

const SceneBackground = ({ color }: { color: string }) => {
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    scene.background = new THREE.Color(color);
  }, [color, scene]);

  return null;
};

const CameraResetController = ({
  resetToken,
  pose,
}: {
  resetToken: number;
  pose: CameraPose | null;
}) => {
  const { camera } = useThree();
  const controls = useThree((state) => state.controls);

  useEffect(() => {
    if (resetToken === 0) return;

    const targetValues = pose?.target ?? [0, 0, 0];
    const positionValues = pose?.position ?? [0, 0, 5];
    const target = new THREE.Vector3(
      targetValues[0],
      targetValues[1],
      targetValues[2],
    );

    camera.position.set(
      positionValues[0],
      positionValues[1],
      positionValues[2],
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    const orbitControls = controls as
      | { target: THREE.Vector3; update: () => void }
      | null;
    if (orbitControls?.target) {
      orbitControls.target.copy(target);
      orbitControls.update();
    }
  }, [camera, controls, pose, resetToken]);

  return null;
};

const SceneRuntimeMonitor = ({
  onFps,
  onRenderer,
}: {
  onFps: (fps: number) => void;
  onRenderer: (renderer: RendererMode) => void;
}) => {
  const renderer = useThree((state) => state.gl);
  const frameCount = useRef(0);
  const lastSampleTime = useRef(performance.now());

  useEffect(() => {
    const backend = (
      renderer as unknown as {
        backend?: {
          isWebGPUBackend?: boolean;
          isWebGLBackend?: boolean;
        };
      }
    ).backend;

    onRenderer(
      backend?.isWebGPUBackend
        ? "WebGPU"
        : backend?.isWebGLBackend
          ? "WebGL2"
          : "Unknown",
    );
  }, [onRenderer, renderer]);

  useFrame(() => {
    frameCount.current += 1;
    const now = performance.now();
    const elapsed = now - lastSampleTime.current;

    if (elapsed >= 1000) {
      onFps(Math.round((frameCount.current * 1000) / elapsed));
      frameCount.current = 0;
      lastSampleTime.current = now;
    }
  });

  return null;
};

interface SceneViewerProps {
  sceneData: SceneData;
  trajectories: Trajectory[];
  currentFrame: number;
  selectedTrajectoryId: string | null;
  onDepthClick: () => void;
}

type SceneViewMode = "gaussian" | "colmap" | "twodgs" | "twodgs-mesh";

const SceneViewer: React.FC<SceneViewerProps> = ({
  sceneData,
  trajectories,
  currentFrame,
  onDepthClick,
}) => {
  const gaussianPlyUrl = sceneData.assets?.gaussian_splats_ply;
  const gaussianKsplatUrl = sceneData.assets?.gaussian_splats;
  const gaussianUrl = gaussianPlyUrl || gaussianKsplatUrl;
  const gaussianPreviewUrl =
    gaussianPlyUrl && gaussianKsplatUrl && gaussianPlyUrl !== gaussianKsplatUrl
      ? gaussianKsplatUrl
      : undefined;
  const gaussianShDegree = Math.min(
    3,
    Math.max(0, sceneData.assets?.gaussian_splats_sh_degree ?? 2),
  );
  const densePointCloudUrl = sceneData.assets?.dense_pointcloud;
  const twodgsSurfelsUrl = sceneData.assets?.twodgs_surfels;
  const twodgsMeshUrl = sceneData.assets?.twodgs_mesh;

  const [deviceDpr, setDeviceDpr] = useState(1);
  const [performanceFactor, setPerformanceFactor] = useState(1);
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>("balanced");
  const [backgroundPreset, setBackgroundPreset] =
    useState<BackgroundPreset>("graphite");
  const [cameraMode, setCameraMode] = useState<"orbit" | "fly">("orbit");
  const [moveSpeed, setMoveSpeed] = useState(3);
  const [lookSensitivity, setLookSensitivity] = useState(0.0025);
  const [pointSize, setPointSize] = useState(1);
  const [showTrajectories, setShowTrajectories] = useState(true);
  const [showFrustums, setShowFrustums] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [resetCameraToken, setResetCameraToken] = useState(0);
  const [cameraPose, setCameraPose] = useState<CameraPose | null>(null);
  const [viewMode, setViewMode] = useState<SceneViewMode>(
    gaussianUrl ? "gaussian" : "colmap",
  );
  const [gaussianError, setGaussianError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<RenderMetrics>({
    fps: null,
    renderer: "Unknown",
    loadTimeMs: null,
    gaussianCount: 0,
  });

  useEffect(() => {
    const nativeDpr = window.devicePixelRatio || 1;
    setDeviceDpr(Math.min(2, Math.max(1, nativeDpr)));
  }, []);

  const qualityDprCap = Math.min(deviceDpr, QUALITY_DPR_CAP[qualityPreset]);
  const renderDpr = Math.max(
    1,
    Math.min(
      qualityDprCap,
      1 + (qualityDprCap - 1) * performanceFactor,
    ),
  );
  const lodDistanceMultiplier = QUALITY_LOD_DISTANCE[qualityPreset];
  const backgroundColor = BACKGROUND_COLORS[backgroundPreset];

  const handleGaussianLoadError = useCallback(
    (error: unknown, previewAvailable: boolean) => {
      const message =
        error instanceof Error ? error.message : "Unknown Gaussian loading error";
      setGaussianError(message);
      if (!previewAvailable) setViewMode("colmap");
    },
    [],
  );

  const handleMetrics = useCallback((next: Partial<RenderMetrics>) => {
    setMetrics((current) => ({ ...current, ...next }));
  }, []);

  const handleFps = useCallback((fps: number) => {
    setMetrics((current) => ({ ...current, fps }));
  }, []);

  const handleRenderer = useCallback((renderer: RendererMode) => {
    setMetrics((current) => ({ ...current, renderer }));
  }, []);

  const handleCameraFit = useCallback((pose: CameraPose) => {
    setCameraPose(pose);
  }, []);

  useEffect(() => {
    if (gaussianUrl) {
      setGaussianError(null);
      setMetrics((current) => ({
        ...current,
        loadTimeMs: null,
        gaussianCount: 0,
      }));
      setViewMode("gaussian");
    }
  }, [gaussianUrl]);

  const hasColmapView =
    sceneData.points.length > 0 || Boolean(densePointCloudUrl);
  const comparison = sceneData.reconstruction_comparison;
  const novelViewComparison = comparison?.novel_view_rendering;
  const geometryComparison = comparison?.surface_geometry;
  const formatPsnr = (value?: number | null) =>
    typeof value === "number" && Number.isFinite(value)
      ? value.toFixed(2) + " dB"
      : "N/A";
  const formatSceneDistance = (value?: number) =>
    typeof value === "number" && Number.isFinite(value)
      ? value.toFixed(4)
      : "N/A";

  return (
    <div className="relative h-full min-h-0 w-full min-w-0 overflow-hidden">
      <div className="absolute left-4 top-4 z-20 flex items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-950/90 p-1 shadow-xl backdrop-blur">
        {gaussianUrl && (
          <button
            type="button"
            onClick={() => setViewMode("gaussian")}
            aria-pressed={viewMode === "gaussian"}
            className={
              "rounded-lg px-3 py-2 text-xs font-semibold transition-colors " +
              (viewMode === "gaussian"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800")
            }
          >
            Gaussian splats
          </button>
        )}
        {twodgsSurfelsUrl && (
          <button
            type="button"
            onClick={() => setViewMode("twodgs")}
            aria-pressed={viewMode === "twodgs"}
            className={
              "rounded-lg px-3 py-2 text-xs font-semibold transition-colors " +
              (viewMode === "twodgs"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800")
            }
          >
            2DGS surfels
          </button>
        )}
        {twodgsMeshUrl && (
          <button
            type="button"
            onClick={() => setViewMode("twodgs-mesh")}
            aria-pressed={viewMode === "twodgs-mesh"}
            className={
              "rounded-lg px-3 py-2 text-xs font-semibold transition-colors " +
              (viewMode === "twodgs-mesh"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800")
            }
          >
            2DGS mesh
          </button>
        )}
        {hasColmapView && (
          <button
            type="button"
            onClick={() => setViewMode("colmap")}
            aria-pressed={viewMode === "colmap"}
            className={
              "rounded-lg px-3 py-2 text-xs font-semibold transition-colors " +
              (viewMode === "colmap"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800")
            }
          >
            COLMAP
          </button>
        )}
        <button
          type="button"
          onClick={onDepthClick}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-slate-800"
        >
          Depth map
        </button>
      </div>

      {viewMode !== "twodgs" && (
      <details className="absolute right-4 top-4 z-20 w-64 max-w-[calc(100%-2rem)] rounded-xl border border-slate-700/70 bg-slate-950/95 p-3 text-xs text-slate-200 shadow-xl backdrop-blur">
        <summary className="cursor-pointer select-none font-semibold text-white">
          Viewer settings
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex items-center justify-between gap-3">
            <span>Camera mode</span>
            <select value={cameraMode} onChange={(event) => setCameraMode(event.target.value as "orbit" | "fly")} className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1">
              <option value="orbit">Orbit</option><option value="fly">Free flight</option>
            </select>
          </label>
          {cameraMode === "fly" && <>
            <label className="flex flex-col gap-1"><span className="flex justify-between"><span>Movement speed</span><span>{moveSpeed.toFixed(1)}</span></span><input type="range" min="0.2" max="20" step="0.2" value={moveSpeed} onChange={(event) => setMoveSpeed(Number(event.target.value))} className="w-full accent-blue-500" /></label>
            <label className="flex flex-col gap-1"><span className="flex justify-between"><span>Look sensitivity</span><span>{lookSensitivity.toFixed(4)}</span></span><input type="range" min="0.0005" max="0.01" step="0.0005" value={lookSensitivity} onChange={(event) => setLookSensitivity(Number(event.target.value))} className="w-full accent-blue-500" /></label>
            <p className="leading-relaxed text-slate-400">WASD: move · Space/Ctrl: vertical · Shift: boost · Drag left mouse: look · Arrow keys: rotate · Q/E: roll</p>
          </>}
          <label className="flex items-center justify-between gap-3">
            <span>Background</span>
            <select
              value={backgroundPreset}
              onChange={(event) =>
                setBackgroundPreset(event.target.value as BackgroundPreset)
              }
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1"
            >
              <option value="white">White</option>
              <option value="graphite">Graphite</option>
              <option value="black">Black</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-3">
            <span>Quality</span>
            <select
              value={qualityPreset}
              onChange={(event) =>
                setQualityPreset(event.target.value as QualityPreset)
              }
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1"
            >
              <option value="performance">Performance</option>
              <option value="balanced">Balanced</option>
              <option value="quality">Quality</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="flex justify-between">
              <span>Point size</span>
              <span>{pointSize.toFixed(2)}×</span>
            </span>
            <input
              type="range"
              min="0.5"
              max="4"
              step="0.25"
              value={pointSize}
              onChange={(event) => setPointSize(Number(event.target.value))}
              className="w-full accent-blue-500"
            />
          </label>

          <button
            type="button"
            onClick={() => setResetCameraToken((current) => current + 1)}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-left font-medium hover:bg-slate-800"
          >
            Reset camera
          </button>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showTrajectories}
              onChange={(event) => setShowTrajectories(event.target.checked)}
              className="accent-blue-500"
            />
            Trajectories and object anchors
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showFrustums}
              onChange={(event) => setShowFrustums(event.target.checked)}
              className="accent-blue-500"
            />
            Camera frustums
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showAxes}
              onChange={(event) => setShowAxes(event.target.checked)}
              className="accent-blue-500"
            />
            Axes
          </label>
        </div>
      </details>
      )}

      {gaussianError && viewMode !== "twodgs" && (
        <div className="absolute bottom-4 left-4 z-20 max-w-xl rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-2 text-xs text-amber-200 shadow-lg">
          {viewMode === "gaussian"
            ? "Full Gaussian model failed; showing the available preview."
            : "Couldn't load Gaussian splats. Showing the COLMAP reconstruction instead."}
          <span className="mt-1 block break-words text-amber-100/70">
            {gaussianError}
          </span>
        </div>
      )}

      {comparison && (
        <details className="absolute bottom-4 left-4 z-20 w-[92vw] max-w-sm rounded-lg border border-slate-700/70 bg-slate-950/95 p-3 text-[11px] text-slate-200 shadow-xl backdrop-blur">
          <summary className="cursor-pointer select-none font-semibold text-white">
            2DGS vs 3DGS comparison
          </summary>
          <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-2">
            <span />
            <span className="text-right text-slate-400">2DGS</span>
            <span className="text-right text-slate-400">3DGS</span>
            <span className="text-slate-400">Novel-view PSNR</span>
            <span className="text-right font-mono">
              {formatPsnr(novelViewComparison?.twodgs?.psnr)}
            </span>
            <span className="text-right font-mono">
              {formatPsnr(novelViewComparison?.threedgs?.psnr)}
            </span>
            <span className="text-slate-400">2DGS surfel mesh vs MVS</span>
            <span className="col-span-2 text-right font-mono">
              {formatSceneDistance(
                geometryComparison?.twodgs_mesh_vs_mvs?.symmetric_chamfer_mean_scene_units,
              )}{" "}
              scene units
            </span>
            <span className="text-slate-400">3DGS centres vs MVS</span>
            <span className="col-span-2 text-right font-mono">
              {formatSceneDistance(
                geometryComparison?.threedgs_centers_vs_mvs?.symmetric_chamfer_mean_scene_units,
              )}{" "}
              scene units
            </span>
            <span className="text-slate-400">Held-out views</span>
            <span className="col-span-2 text-right font-mono">
              {comparison.evaluation_protocol?.twodgs_held_out_images ?? "N/A"}
            </span>
          </div>
          <p className="mt-3 leading-relaxed text-slate-400">
            {comparison.interpretation ??
              "Geometry distances are relative to COLMAP MVS, not ground truth. 3DGS centres and a 2DGS mesh are different representations."}
          </p>
        </details>
      )}

      {viewMode !== "twodgs" && (
      <div className="absolute bottom-4 right-4 z-20 rounded-lg border border-slate-700/70 bg-slate-950/90 px-3 py-2 text-[11px] text-slate-200 shadow-xl backdrop-blur">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <span className="text-slate-400">FPS</span>
          <span className="text-right font-mono tabular-nums">
            {metrics.fps ?? "--"}
          </span>
          <span className="text-slate-400">Renderer</span>
          <span className="text-right font-mono">{metrics.renderer}</span>
          <span className="text-slate-400">Gaussians</span>
          <span className="text-right font-mono tabular-nums">
            {metrics.gaussianCount
              ? metrics.gaussianCount.toLocaleString("en-IN")
              : "--"}
          </span>
          <span className="text-slate-400">Load time</span>
          <span className="text-right font-mono tabular-nums">
            {metrics.loadTimeMs === null
              ? "Loading"
              : (metrics.loadTimeMs / 1000).toFixed(2) + " s"}
          </span>
          <span className="text-slate-400">DPR</span>
          <span className="text-right font-mono tabular-nums">
            {renderDpr.toFixed(2)}×
          </span>
        </div>
      </div>
      )}

      {viewMode === "twodgs" && twodgsSurfelsUrl ? (
        <TwoDGSSplatViewer url={twodgsSurfelsUrl} />
      ) : (
      <Canvas
        dpr={renderDpr}
        gl={async (defaults) => {
          const renderer = new THREE_WEBGPU.WebGPURenderer({
            ...defaults,
            antialias: false,
            alpha: false,
            powerPreference: "high-performance",
          });
          await renderer.init();
          return renderer;
        }}
        style={{
          background: backgroundColor,
          width: "100%",
          height: "100%",
          display: "block",
        }}
        camera={{
          position: [0, 0, 5],
          near: 0.01,
          far: 5000,
          fov: 60,
        }}
      >
        <SceneBackground color={backgroundColor} />
        <PerformanceMonitor
          factor={1}
          bounds={(refreshRate) => (refreshRate > 90 ? [50, 90] : [50, 60])}
          onChange={({ factor }) => setPerformanceFactor(factor)}
          onFallback={() => setPerformanceFactor(0)}
        />
        <SceneRuntimeMonitor
          onFps={handleFps}
          onRenderer={handleRenderer}
        />
        <CameraResetController
          resetToken={resetCameraToken}
          pose={viewMode === "gaussian" ? cameraPose : null}
        />
        {cameraMode === "orbit" ? (
          <OrbitControls makeDefault enableDamping dampingFactor={0.05} rotateSpeed={0.7} zoomSpeed={1.1} panSpeed={0.8} screenSpacePanning />
        ) : (
          <FlyControls enabled moveSpeed={moveSpeed} lookSensitivity={lookSensitivity} />
        )}

        <ambientLight intensity={0.4} />

        {viewMode === "twodgs-mesh" && twodgsMeshUrl ? (
          <TwoDGSMeshLayer url={twodgsMeshUrl} />
        ) : viewMode === "gaussian" && gaussianUrl ? (
          <GaussianSplatLayer
            key={gaussianUrl}
            url={gaussianUrl}
            previewUrl={gaussianPreviewUrl}
            shDegree={gaussianShDegree}
            lodDistanceMultiplier={lodDistanceMultiplier}
            onLoadError={handleGaussianLoadError}
            onMetrics={handleMetrics}
            onCameraFit={handleCameraFit}
          />
        ) : (
          <>
            {densePointCloudUrl && (
              <DensePointCloud
                url={densePointCloudUrl}
                pointSize={pointSize}
              />
            )}
            <ScenePoints points={sceneData.points} pointSize={pointSize} />
          </>
        )}

        {showFrustums && <CameraFrustums scene={sceneData} />}

        {showTrajectories && (
          <>
            <Trajectories
              trajectories={trajectories}
              currentFrame={currentFrame}
            />
            <FrameObjectAnchors
              trajectories={trajectories}
              currentFrame={currentFrame}
            />
          </>
        )}

        {showAxes && <axesHelper args={[1]} />}
      </Canvas>
      )}
    </div>
  );
};

export default SceneViewer;