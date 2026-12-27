import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import * as GaussianSplats3D from "@mkkellogg/gaussian-splats-3d";

const [inputPath, outputPath, compressionArg, alphaArg] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  throw new Error("Usage: node create-ksplat.mjs <input.ply> <output.ksplat> [compression=1] [alphaThreshold=1]");
}

const compressionLevel = Number(compressionArg ?? 1);
const alphaRemovalThreshold = Number(alphaArg ?? 1);

if (![0, 1, 2].includes(compressionLevel)) {
  throw new Error("Compression level must be 0, 1, or 2.");
}

if (!Number.isFinite(alphaRemovalThreshold) || alphaRemovalThreshold < 0 || alphaRemovalThreshold > 255) {
  throw new Error("Alpha removal threshold must be between 0 and 255.");
}

const fileData = fs.readFileSync(inputPath);
const fileBufferData = Uint8Array.from(fileData).buffer;
const text = fileData.toString("utf8");
const headerEnd = text.indexOf("end_header");

if (headerEnd < 0) {
  throw new Error("Input PLY has no complete header.");
}

const dataStart = text.indexOf("\n", headerEnd) + 1;
const vertexLines = text.slice(dataStart).trim().split(/\r?\n/);
const boundsMin = [Infinity, Infinity, Infinity];
const boundsMax = [-Infinity, -Infinity, -Infinity];

for (const line of vertexLines) {
  if (!line) continue;
  const values = line.trim().split(/\s+/);
  if (values.length < 3) continue;

  for (let axis = 0; axis < 3; axis += 1) {
    const value = Number(values[axis]);
    if (!Number.isFinite(value)) {
      throw new Error("Input PLY contains a non-finite position.");
    }
    boundsMin[axis] = Math.min(boundsMin[axis], value);
    boundsMax[axis] = Math.max(boundsMax[axis], value);
  }
}

if (!boundsMin.every(Number.isFinite) || !boundsMax.every(Number.isFinite)) {
  throw new Error("Input PLY contains no valid Gaussian positions.");
}

const sceneCenter = new THREE.Vector3(
  (boundsMin[0] + boundsMax[0]) * 0.5,
  (boundsMin[1] + boundsMax[1]) * 0.5,
  (boundsMin[2] + boundsMax[2]) * 0.5,
);

const splatArray = GaussianSplats3D.PlyParser.parseToUncompressedSplatArray(
  fileBufferData,
  0,
);

const generator = GaussianSplats3D.SplatBufferGenerator.getStandardGenerator(
  alphaRemovalThreshold,
  compressionLevel,
  0,
  sceneCenter,
  5.0,
  256,
);

const splatBuffer = generator.generateFromUncompressedSplatArray(splatArray);
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, Buffer.from(splatBuffer.bufferData));

const outputSize = fs.statSync(outputPath).size;
process.stdout.write(
  `Converted ${splatArray.splatCount ?? "Gaussian"} splats to KSPLAT: ${outputSize} bytes\n`,
);
