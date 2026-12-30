import assert from "node:assert/strict";
import { GaussianSplatPLYLoader } from "three/addons/loaders/GaussianSplatPLYLoader.js";

const properties = [
  "x",
  "y",
  "z",
  "nx",
  "ny",
  "nz",
  "f_dc_0",
  "f_dc_1",
  "f_dc_2",
  ...Array.from({ length: 45 }, (_, index) => `f_rest_${index}`),
  "opacity",
  "scale_0",
  "scale_1",
  "scale_2",
  "rot_0",
  "rot_1",
  "rot_2",
  "rot_3",
];

const header = [
  "ply",
  "format binary_little_endian 1.0",
  "element vertex 1",
  ...properties.map((name) => `property float ${name}`),
  "end_header",
  "",
].join("\n");

const values = properties.map((name) => {
  if (name === "rot_0") return 1;
  return 0;
});

const vertexData = Buffer.alloc(values.length * Float32Array.BYTES_PER_ELEMENT);
values.forEach((value, index) => vertexData.writeFloatLE(value, index * 4));

const file = Buffer.concat([Buffer.from(header, "ascii"), vertexData]);
const arrayBuffer = file.buffer.slice(
  file.byteOffset,
  file.byteOffset + file.byteLength,
);

const geometry = new GaussianSplatPLYLoader().parse(arrayBuffer);

try {
  assert.equal(geometry.getAttribute("position")?.count, 1);

  for (const [degree, wordCount] of [
    [1, 3],
    [2, 4],
    [3, 6],
  ]) {
    const attribute = geometry.getAttribute(`sphericalHarmonics${degree}`);
    assert.ok(attribute, `SH degree ${degree} attribute is missing`);
    assert.equal(attribute.itemSize, wordCount);
    assert.ok(attribute.array instanceof Uint32Array);
  }

  console.log("Gaussian PLY loader SH3 test passed.");
} finally {
  geometry.dispose();
}
