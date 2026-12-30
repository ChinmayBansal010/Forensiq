import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import * as GaussianSplats3D from "@mkkellogg/gaussian-splats-3d";

const [inputPath, outputPath, compressionArg, alphaArg, shDegreeArg] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  throw new Error("Usage: node create-ksplat.mjs <input.ply> <output.ksplat> [compression=0] [alphaThreshold=1] [shDegree=2]");
}

const compressionLevel = Number(compressionArg ?? 0);
const alphaRemovalThreshold = Number(alphaArg ?? 1);
const outputShDegree = Number(shDegreeArg ?? 2);

if (![0, 1, 2].includes(compressionLevel)) {
  throw new Error("Compression level must be 0, 1, or 2.");
}

if (!Number.isFinite(alphaRemovalThreshold) || alphaRemovalThreshold < 0 || alphaRemovalThreshold > 255) {
  throw new Error("Alpha removal threshold must be between 0 and 255.");
}

if (!Number.isInteger(outputShDegree) || outputShDegree < 0 || outputShDegree > 2) {
  throw new Error("The current KSPLAT viewer supports output SH degrees 0, 1, or 2.");
}

const fileData = fs.readFileSync(inputPath);
const fileBufferData = Uint8Array.from(fileData).buffer;
const headerEnd = fileData.indexOf(Buffer.from("end_header"));

if (headerEnd < 0) {
  throw new Error("Input PLY has no complete header.");
}

const dataStart = fileData.indexOf(0x0a, headerEnd) + 1;
const header = fileData.subarray(0, dataStart).toString("ascii");
if (!header.includes("format binary_little_endian 1.0")) {
  throw new Error("Gaussian PLY must use binary_little_endian encoding.");
}

const vertexMatch = header.match(/element vertex (\d+)/);
if (!vertexMatch) {
  throw new Error("Input PLY header has no vertex count.");
}
const vertexCount = Number(vertexMatch[1]);
const propertyLines = header
  .split(/\r?\n/)
  .filter((line) => line.startsWith("property "));
const restPropertyCount = propertyLines.filter((line) =>
  /^property float f_rest_\d+$/.test(line),
).length;
if (restPropertyCount % 3 !== 0) {
  throw new Error("Gaussian PLY has an incomplete set of SH color coefficients.");
}
const sourceShBasisCount = restPropertyCount / 3 + 1;
const sourceShDegree = Math.round(Math.sqrt(sourceShBasisCount)) - 1;
if (
  sourceShDegree < 0 ||
  sourceShDegree > 3 ||
  (sourceShDegree + 1) ** 2 !== sourceShBasisCount ||
  propertyLines.length !== 14 + 3 * sourceShBasisCount
) {
  throw new Error("Gaussian PLY properties do not match a supported SH degree 0 through 3.");
}
if (
  propertyLines[0] !== "property float x" ||
  propertyLines[1] !== "property float y" ||
  propertyLines[2] !== "property float z"
) {
  throw new Error("Gaussian PLY position properties are not in the expected order.");
}

const bytesPerVertex = propertyLines.length * 4;
const expectedDataBytes = vertexCount * bytesPerVertex;
if (fileData.length - dataStart !== expectedDataBytes) {
  throw new Error(
    `Gaussian PLY data size mismatch: expected ${expectedDataBytes} bytes, found ${fileData.length - dataStart}.`,
  );
}

const boundsMin = [Infinity, Infinity, Infinity];
const boundsMax = [-Infinity, -Infinity, -Infinity];

for (let index = 0; index < vertexCount; index += 1) {
  const offset = dataStart + index * bytesPerVertex;
  for (let axis = 0; axis < 3; axis += 1) {
    const value = fileData.readFloatLE(offset + axis * 4);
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
  outputShDegree,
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
  `Converted ${splatArray.splatCount ?? "Gaussian"} splats to KSPLAT (SH degree ${Math.min(outputShDegree, sourceShDegree)}): ${outputSize} bytes\n`,
);
