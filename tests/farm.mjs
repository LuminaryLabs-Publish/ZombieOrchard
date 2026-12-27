import { scenery, setFarmAtmosphere } from "../src/art/scenery.js";
import { Box3, Vector3 } from "../src/vendor/three.js";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const expected = {
  barn: 60,
  tree: 100,
  pine: 60,
  fence: 60,
  ford: 10,
  pumpkin: 50,
  stone: 60,
  crate: 50,
  lantern: 50,
  heart: 50,
  shed: 60,
  turret: 60,
  barricade: 70,
};
const shapes = new Map(),
  finishes = new Set();
const summary = {};
// Ignore UVs, paint, vertex colors, names and normals for distinctness.
// The generator must vary the geometry at a coarser scale than sub-mm noise.
function positions(m) {
  const hash = createHash("sha256");
  for (const mesh of m.children) {
    const p = mesh.geometry.attributes.position.array;
    hash.update(
      Buffer.from(Int16Array.from(p, (x) => Math.round(x * 100)).buffer),
    );
  }
  return hash.digest("hex");
}
let count = 0;
for (const [kind, n] of Object.entries(expected)) {
  const result = (summary[kind] = {
    generated: 0,
    maxTris: 0,
    maxDraws: 0,
    span: [0, 0, 0],
  });
  for (let i = 0; i < n; i++) {
    const m = scenery(kind, i),
      tag = kind + i;
    const box = new Box3().setFromObject(m);
    assert(
      Math.abs(box.min.y) < 0.003,
      tag + " misses the ground: " + box.min.y,
    );
    const span = box.getSize(new Vector3()).toArray();
    assert(
      span.every((x) => Number.isFinite(x) && x > 0.05),
      tag,
    );
    let tris = 0;
    for (const mesh of m.children) {
      assert(mesh.isMesh && mesh.material.isMaterial, tag);
      finishes.add(mesh.material);
      const attrs = mesh.geometry.attributes;
      for (const attr of Object.values(attrs)) {
        assert.equal(
          attr.count,
          attrs.position.count,
          tag + " attribute length",
        );
        assert(attr.array.every(Number.isFinite), tag + " invalid values");
      }
      const pos = attrs.position;
      if (mesh.material.isMeshStandardMaterial) {
        assert(
          attrs.uv && mesh.material.map,
          tag + " missing albedo coordinates",
        );
        if (mesh.material.normalMap) {
          const { roughnessMap, metalnessMap } = mesh.material;
          assert(attrs.uv1?.normalized, tag + " missing finish coordinates");
          assert.equal(roughnessMap?.channel, 1);
          assert.equal(metalnessMap?.channel, 1);
        } else {
          assert(mesh.material.alphaTest > 0, tag + " opaque canopy card");
        }
      }
      const normals = attrs.normal.array;
      for (let a = 0; a < normals.length; a += 3) {
        const lengthSquared =
          normals[a] ** 2 + normals[a + 1] ** 2 + normals[a + 2] ** 2;
        assert(Math.abs(1 - lengthSquared) < 0.001, tag + " non-unit normal");
      }
      assert.equal(pos.count % 3, 0);
      tris += pos.count / 3;
      const p = pos.array;
      for (let a = 0; a < p.length; a += 9) {
        const x = p[a + 3] - p[a],
          y = p[a + 4] - p[a + 1],
          z = p[a + 5] - p[a + 2];
        const u = p[a + 6] - p[a],
          v = p[a + 7] - p[a + 1],
          w = p[a + 8] - p[a + 2];
        assert(
          (y * w - z * v) ** 2 + (z * u - x * w) ** 2 + (x * v - y * u) ** 2 >
            1e-20,
          tag + " degenerate triangle " + a / 9,
        );
      }
    }
    const signature = positions(m);
    assert(
      !shapes.has(signature),
      tag + " duplicate of " + shapes.get(signature),
    );
    shapes.set(signature, tag);
    if (i === 0 || i === n - 1) {
      setFarmAtmosphere(9, 1);
      assert.equal(positions(scenery(kind, i)), signature, tag + " replay");
      setFarmAtmosphere(0, 0);
    }
    result.maxTris = Math.max(result.maxTris, tris);
    result.maxDraws = Math.max(result.maxDraws, m.children.length);
    result.span = span.map((v, k) => Math.max(result.span[k], +v.toFixed(3)));
    result.generated++;
    count++;
  }
  assert(result.maxDraws <= (kind === "ford" ? 3 : 2), kind + " draw count");
  assert(
    result.maxTris <= (kind === "barn" ? 13500 : 5000),
    kind + " geometry budget",
  );
}
assert.equal(count, 740);
assert.equal(shapes.size, 740);
assert.equal(finishes.size, 5);
console.log(
  JSON.stringify(
    { count, unique: shapes.size, materials: finishes.size, summary },
    null,
    2,
  ),
);
