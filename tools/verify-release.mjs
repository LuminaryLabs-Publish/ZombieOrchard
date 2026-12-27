// Run at repository root after npm run build. Verifies the retained deployment
// receipts against the files checked out here. It does not query a live server.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync as read, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";
const evidence = ".agent/production/valley/evidence/";
const report = (id) => JSON.parse(read(evidence + id + ".json"));
const hash = (x) => createHash("sha256").update(x).digest("hex");
const catalog = report("models");
const designs = Object.values(catalog.models);
assert.deepEqual(catalog.report, report("models-summary"));
assert.equal(hash(JSON.stringify(catalog.models)), catalog.report.sha256);
assert.equal(new Set(designs.map((r) => r.geometry)).size, 1510);
assert.equal(designs.filter((r) => r.id !== "ford").length, 1500);
for (const [family, types] of Object.entries(
  JSON.parse(read("src/orchard/brief.json")).families,
))
  for (const [id, [, , , n]] of Object.entries(types))
    for (let index = 0; index < n; index++) {
      const r = catalog.models[id + index];
      assert(
        r &&
          r.id === id &&
          r.family === family &&
          r.index === index &&
          r.triangles > 0,
      );
    }
const release = report("A1");
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((f) =>
    resolve(f.parentPath, f.name)
      .slice(resolve("dist").length + 1)
      .split(sep)
      .join("/"),
  )
  .sort();
const proof = report("campaigns");
assert.equal(proof.sessions, 6000);
assert.equal(proof.worlds.starts, 50000);
assert.equal(proof.stalls, 0);
assert.deepEqual(report("P5-initial").campaigns, proof);
for (const id of ["P1", "P2", "P3", "P4", "P5", "A1", "A2", "A3"]) {
  const r = report(id);
  assert.equal(r.kitFiles, 2366);
  assert.equal(r.workflowChanges, 0);
  assert.deepEqual(r.browser.errors, []);
  assert.deepEqual(r.browser.sound, [32, 32]);
  assert.equal(r.host.length, 2);
  assert(r.host.every((x) => x.ended === "won" && x.waves.length === 5));
  assert.equal(r.journey.restored, 18);
  assert.equal(r.journey.year, 3);
  assert.equal(r.campaigns.stalls, 0);
  if (!id.startsWith("A")) continue;
  assert.equal(r.build, release.build);
  assert.deepEqual(r.domain.build, release.domain.build);
  assert.equal(r.base, r.live.expectedCommit);
  assert.equal(r.live.matched, files.length);
  assert.deepEqual(r.live.files.map((x) => x.file).sort(), files);
  for (const item of r.live.files) {
    assert(item.ok);
    for (const dir of ["", "dist/"])
      assert.equal(hash(read(dir + item.file)), item.sha256, item.file);
  }
}
console.log(
  "5 production reviews, 3 release audits, 1,510 designs and " +
    files.length +
    " deployed files verified against stored evidence.",
);
