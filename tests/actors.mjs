// Exhaustive geometry and articulation checks without WebGL. This test uses
// only the engine provider staged with the game.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Box3, Vector3 } from "../src/vendor/three.js";
import { actorCounts, figure, pose } from "../src/art/figures.js";
const unique = new Map(),
  bounds = new Box3();
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3();
const report = {
  actors: 0,
  bones: 13,
  triangles: 0,
  minBodyTriangles: Infinity,
  maxBodyTriangles: 0,
  poses: 0,
  maxSoleErrorMm: 0,
  byFamily: {},
};
const tools = ["axe", "branch", "scythe"];
function inspect(g, name) {
  const { position, skinIndex, skinWeight } = g.attributes;
  for (const [k, v] of Object.entries(g.attributes)) {
    assert.equal(v.count, position.count, name + " " + k);
    for (const n of v.array)
      if (!Number.isFinite(n)) throw Error(name + " nonfinite " + k);
  }
  if (skinIndex)
    for (let i = 0; i < position.count; i++) {
      let weight = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) {
        if (skinIndex.array[j] >= report.bones || skinWeight.array[j] < 0)
          throw Error(name + " invalid skinning");
        weight += skinWeight.array[j];
      }
      if (Math.abs(1 - weight) > 1e-6) throw Error(name + " weights");
    }
  // Each edge occurs twice, with opposite orientations. Check actual
  // triangle area as well so a collapsed surface cannot pass by indexing.
  const edges = new Map();
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const x = idx[i],
      y = idx[i + 1],
      z = idx[i + 2];
    a.fromBufferAttribute(position, x);
    b.fromBufferAttribute(position, y);
    c.fromBufferAttribute(position, z);
    if (!(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-22))
      throw Error(name + " zero area " + i);
    for (let j = 0; j < 3; j++) {
      const v = idx[i + j],
        w = idx[i + ((1 + j) % 3)];
      const lo = Math.min(v, w),
        hi = Math.max(v, w),
        id = lo * position.count + hi,
        dir = v < w ? 1 : -1;
      const n = edges.get(id);
      if (n === undefined) edges.set(id, dir);
      else if (n === -dir) edges.set(id, 0);
      else throw Error(name + " invalid winding or fan");
    }
  }
  for (const d of edges.values()) if (d) throw Error(name + " open edge");
}
for (const [kind, count] of Object.entries(actorCounts)) {
  const fingerprints = new Set();
  for (let v = 0; v < count; v++) {
    const id = kind + v;
    const root = figure(kind, v);
    const mesh = root.getObjectByName("actor-surface");
    assert(mesh.isSkinnedMesh);
    assert.equal(mesh.skeleton.bones.length, report.bones);
    const geo = mesh.geometry;
    inspect(geo, id);
    const signature = createHash("sha256")
      .update(new Uint8Array(geo.attributes.position.array.buffer))
      .update(new Uint8Array(geo.index.array.buffer))
      .digest("hex");
    assert(!unique.has(signature), id + " duplicates " + unique.get(signature));
    unique.set(signature, id);
    const cuts = root.userData.style + "/" + root.userData.load;
    assert(!fingerprints.has(cuts), id + " duplicate cut and load");
    fingerprints.add(cuts);
    const tris = geo.index.count / 3;
    report.triangles += tris;
    report.maxBodyTriangles = Math.max(report.maxBodyTriangles, tris);
    report.minBodyTriangles = Math.min(report.minBodyTriangles, tris);
    report.actors++;
    const copy = root.clone(true);
    const cloneMesh = copy.getObjectByName("actor-surface");
    const grip = copy.getObjectByName("grip");
    if (kind === "keeper" && v === 0)
      for (const child of grip.children) inspect(child.geometry, child.name);
    assert.equal(cloneMesh.geometry, mesh.geometry);
    assert.notEqual(cloneMesh.skeleton, mesh.skeleton);
    assert.notEqual(cloneMesh.skeleton.bones[0], mesh.skeleton.bones[0]);
    const saved = mesh.skeleton.bones.map((bone) => bone.matrixWorld.clone());
    for (let frame = 0; frame <= 8; frame++) {
      const tool = tools[frame % 3];
      pose(copy, {
        time: frame * 0.074,
        moving: frame !== 0,
        hurt: frame === 3 ? 1 : 0,
        attack: frame / 8,
        tool,
      });
      copy.updateMatrixWorld(true);
      bounds.setFromObject(copy, true);
      const sole = Math.abs(bounds.min.y) * 1000;
      report.maxSoleErrorMm = Math.max(report.maxSoleErrorMm, sole);
      assert(
        sole < 1 && bounds.max.y < 4 && bounds.max.y > 1.2,
        id + " invalid pose " + frame,
      );
      report.poses++;
      if (grip)
        assert.deepEqual(
          grip.children.filter((o) => o.visible).map((o) => o.name),
          [tool],
        );
    }
    mesh.skeleton.bones.forEach((b, i) =>
      assert(b.matrixWorld.equals(saved[i])),
    );
  }
  assert.throws(() => figure(kind, count), RangeError);
  report.byFamily[kind] = fingerprints.size;
}
assert.equal(report.actors, 440);
assert.equal(unique.size, 440);
report.maxSoleErrorMm = Math.ceil(report.maxSoleErrorMm * 10000) / 10000;
report.uniqueGeometry = unique.size;
console.log(JSON.stringify(report));
