import { fieldModel } from "../src/art/field.js";
import { Box3, Vector3 } from "../src/vendor/three.js";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

// Test all designs under the same conditions. Two differently painted copies
// produce the same hash. Visual equivalence still needs a separate art review.
const expected = { apple: 60, ground: 70, grass: 80, hill: 60, bolt: 50 };
const clock = { value: 0, wet: { value: 0 } };
const estate = {
  biome: "old",
  seed: 917,
  extent: [18, 14],
  props: [{ kind: "ground", variant: 1 }],
  trees: [
    { x: 0, z: 5.75 },
    { x: -7, z: 3 },
    { x: 7, z: 4 },
  ],
};
const model = (kind, variant, plot = estate) =>
  fieldModel(kind, variant, { estate: plot }, clock);
const shapes = new Map(),
  summary = {};
function geometryFingerprint(group) {
  const hash = createHash("sha256");
  for (const mesh of group.children) {
    const values = mesh.geometry.attributes.position.array;
    const cm = new Int16Array(values.length);
    for (let i = 0; i < cm.length; i++) cm[i] = Math.round(values[i] * 100);
    hash.update(cm);
  }
  return hash.digest("hex");
}
function checkShape(mesh, id) {
  const { attributes, index } = mesh.geometry;
  const position = attributes.position;
  for (const attr of Object.values(attributes)) {
    assert.equal(attr.count, position.count, id);
    const buf = attr.array;
    for (let k = 0; k < buf.length; k++)
      if (!Number.isFinite(buf[k])) throw Error(id + " invalid vertex data");
  }
  const indices = index.array,
    p = position.array;
  assert.equal(indices.length % 3, 0, id);
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i],
      b = 3 * indices[i + 1],
      c = 3 * indices[i + 2];
    const dx = p[b] - p[a],
      dy = p[b + 1] - p[a + 1],
      dz = p[b + 2] - p[a + 2];
    const ex = p[c] - p[a],
      ey = p[c + 1] - p[a + 1],
      ez = p[c + 2] - p[a + 2];
    // Invalid indices also produce NaN here.
    const area =
      (dy * ez - dz * ey) ** 2 +
      (dz * ex - dx * ez) ** 2 +
      (dx * ey - dy * ex) ** 2;
    if (!(area > 1e-20)) throw Error(id + " degenerate triangle " + i / 3);
  }
  return indices.length / 3;
}
function groundCheck(geometry) {
  const p = geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    if (Math.abs(p[i]) <= 18 && Math.abs(p[i + 2]) <= 14) {
      if (p[i + 1] > 0.003 || p[i + 1] < -0.035)
        throw Error(
          "Playable soil hides a ground marker or loses foot contact",
        );
    }
  }
}
for (const [kind, n] of Object.entries(expected)) {
  const data = (summary[kind] = {
    generated: 0,
    maxTris: 0,
    maxDraws: 0,
    span: [0, 0, 0],
  });
  for (let i = 0; i < n; i++) {
    const object = model(kind, i),
      id = kind + i;
    let triangles = 0;
    for (const part of object.children) {
      assert(part.isMesh && part.material.isMaterial, id);
      triangles += checkShape(part, id);
      if (kind === "ground") groundCheck(part.geometry);
      if (kind === "grass") {
        const g = part.geometry,
          count = g.userData.leanCount;
        assert(
          count > 0 && count % 3 === 0 && count < g.index.count * 0.6,
          id + " low tier",
        );
      }
    }
    const signature = geometryFingerprint(object);
    assert(!shapes.has(signature), id + " duplicates " + shapes.get(signature));
    shapes.set(signature, id);
    const box = new Box3().setFromObject(object),
      spans = box.getSize(new Vector3()).toArray();
    if (kind === "apple") assert(Math.abs(box.min.y) < 0.001, id);
    if (kind === "bolt")
      assert(
        Math.abs(box.max.z - 0.35) < 0.001 &&
          Math.abs(box.min.z + 0.35) < 0.001,
        id,
      );
    assert(triangles > 0 && triangles < 95000, id);
    data.generated++;
    data.maxTris = Math.max(triangles, data.maxTris);
    data.maxDraws = Math.max(object.children.length, data.maxDraws);
    data.span = spans.map((size, j) =>
      Math.max(data.span[j], +size.toFixed(3)),
    );
    if (i === 0 || i === n - 1) {
      clock.value = 10;
      clock.wet.value = 1;
      assert.equal(
        geometryFingerprint(model(kind, i)),
        signature,
        id + " changed on replay",
      );
      clock.value = 0;
      clock.wet.value = 0;
    }
  }
  assert(data.maxDraws <= 2);
  assert.throws(() => model(kind, n), RangeError);
  assert.throws(() => model(kind, -1), RangeError);
}
const biomes = ["old", "river", "hedge", "mill", "terrace", "quarry"];
const tint = new Set();
for (const biome of biomes) {
  const ground = model("ground", 13, { ...estate, biome }).children[0].geometry;
  groundCheck(ground);
  tint.add(
    createHash("sha256").update(ground.attributes.color.array).digest("hex"),
  );
}
assert.equal(tint.size, 6);
assert.equal(shapes.size, 320);
console.log(
  JSON.stringify(
    { count: 320, unique: shapes.size, biomes: biomes.length, summary },
    null,
    2,
  ),
);
