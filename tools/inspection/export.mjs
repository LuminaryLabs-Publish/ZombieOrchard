// Produce inspection views from actual assembled Three.js vertex data, including
// skinning, attachment transforms, vertex colours and submitted triangles.
import { createOrchardGame } from "../../src/game.js";
import { workshop, measure } from "../../src/art/workshop.js";
import { Vector3 } from "../../src/vendor/three.js";
import { sha, readView, angles, axis, gateFactory } from "./gate.mjs";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  unlinkSync,
} from "node:fs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const [
  dest,
  renderer,
  filter = ".",
  part = "0",
  pieces = "1",
  quality = "full",
] = process.argv.slice(2);
const dir = resolve(dest);
mkdirSync(dir, { recursive: true });
const studio = workshop({ value: 0 });
const game = await createOrchardGame({ verify: true, studio, fx: false });
const gate = gateFactory();
function geometry(root, lean) {
  const chunks = [];
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry,
      a = g.attributes,
      c = a.color,
      m = o.material.color || { r: 1, g: 1, b: 1 };
    const positions = new Float32Array(3 * a.position.count);
    const p = new Vector3();
    o.skeleton?.update();
    for (let i = 0; i < a.position.count; i++) {
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = -p.z;
      positions[i * 3 + 2] = p.y;
    }
    const n = Math.min(
      g.index?.count ?? a.position.count,
      (lean && g.userData.leanCount) || g.drawRange.count,
    );
    const data = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const k = g.index?.getX(i) ?? i,
        j = i * 6;
      data[j] = positions[k * 3];
      data[j + 1] = positions[k * 3 + 1];
      data[j + 2] = positions[k * 3 + 2];
      data[j + 3] = m.r * (c ? c.getX(k) : 1);
      data[j + 4] = m.g * (c ? c.getY(k) : 1);
      data[j + 5] = m.b * (c ? c.getZ(k) : 1);
    }
    chunks.push(Buffer.from(data.buffer));
  });
  return Buffer.concat(chunks);
}
const child = spawn(resolve(renderer), [], {
  stdio: ["pipe", "pipe", "inherit"],
});
const reader = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
let i = 0,
  count = 0,
  held = 0,
  skipped = 0;
try {
  for (const [key, { id, index }] of Object.entries(game.product.manifest)) {
    if (!new RegExp(filter).test(id) || index % +pieces !== +part) continue;
    if (i++ % 12 === 0) studio.reset(game.product.estate);
    const root = studio.copy(key);
    let lod = false;
    root.traverse((m) => {
      if (m.geometry?.userData?.leanCount) lod = true;
    });
    if (quality === "lean" && !lod) continue;
    const artifact = geometry(root, quality === "lean");
    const stamp = measure(root);
    const candidateSha256 = sha(artifact);
    const name = key + (quality === "full" ? "" : "-" + quality);
    const prefix = dir + "/" + name,
      path = prefix + ".json";
    if (existsSync(path)) {
      const old = JSON.parse(readFileSync(path));
      if (
        old.candidateSha256 === candidateSha256 &&
        old.stamp === stamp.stamp &&
        old.status === "CAPTURE_READY" &&
        old.views.every(
          (v) =>
            existsSync(dir + "/" + v.path) &&
            sha(readFileSync(dir + "/" + v.path)) === v.sha256,
        )
      ) {
        skipped++;
        continue;
      }
    }
    writeFileSync(prefix + ".mesh", artifact);
    child.stdin.write(prefix + "\n");
    const line = await reader.next();
    if (line.done) throw Error("Renderer exited");
    const coverage = line.value.trim().split(" ").map(Number);
    const views = Object.entries(angles).map(([view, direction], j) => {
      const file = name + "-" + view + ".png",
        bytes = readFileSync(dir + "/" + file);
      return {
        view,
        direction,
        path: file,
        candidateSha256,
        coverage: coverage[j],
        ...readView(bytes),
      };
    });
    const m = {
      modelId: key,
      representation: quality,
      axisConvention: axis,
      projection: "orthographic",
      quality: "1024 flat-lit geometry",
      candidateSha256,
      ...stamp,
      views,
    };
    const result = await gate(m);
    if (result.status !== "CAPTURE_READY") {
      console.log(name, result.failures);
      held++;
    }
    writeFileSync(path, JSON.stringify({ ...m, status: result.status }));
    assert.equal(sha(readFileSync(prefix + ".mesh")), candidateSha256);
    unlinkSync(prefix + ".mesh");
    if (++count % 50 === 0) console.log(key, count, held);
  }
} finally {
  child.stdin.end();
}
console.log({ count, held, skipped });
if (held) process.exitCode = 1;
