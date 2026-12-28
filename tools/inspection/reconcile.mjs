// Join the actual rendered files to the current, independently reproduced catalogue.
// Usage: node tools/inspection/reconcile.mjs catalog.json views evidence
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { angles, inspect, readView, sha } from "./gate.mjs";

const [catalog, root, out] = process.argv.slice(2);
const { models, report } = JSON.parse(readFileSync(catalog));
assert.equal(report.sha256, sha(JSON.stringify(models)));
assert(report.reproduced && report.designs === 1510);
const batches = {}, index = {}, seen = new Set();
const counts = { full: 0, lean: 0 };
let minPixels = Infinity, maxPixels = 0;
for (const [key, source] of Object.entries(models)) {
  for (const lod of source.id === "grass" ? ["full", "lean"] : ["full"]) {
    const stem = lod === "full" ? key : key + "-lean";
    const m = JSON.parse(readFileSync(root + "/" + stem + ".json"));
    assert.equal(m.modelId, key);
    assert.equal(m.representation, lod);
    for (const field of ["stamp", "geometry", "triangles", "shapes"])
      assert.equal(m[field], source[field], stem + " " + field);
    const result = inspect(m);
    assert.equal(result.status, "CAPTURE_READY", stem);
    assert.equal(m.status, result.status);
    const record = [m.stamp, m.candidateSha256];
    for (const view of Object.keys(angles)) {
      const v = m.views.find(v => v.view === view);
      assert.equal(v.path, stem + "-" + view + ".png");
      assert(!seen.has(v.path));
      seen.add(v.path);
      const file = readView(readFileSync(root + "/" + v.path));
      assert.deepEqual(file, { sha256: v.sha256, width: 1024, height: 1024 });
      minPixels = Math.min(minPixels, v.coverage);
      maxPixels = Math.max(maxPixels, v.coverage);
      assert(v.coverage < 1024 * 1024);
      record.push(v.sha256);
      counts[lod]++;
    }
    (batches[source.id] ??= {})[stem] = record;
  }
}
assert.deepEqual(counts, { full: 10570, lean: 560 });
mkdirSync(out, {recursive: true});
for (const [family, batch] of Object.entries(batches)) {
  const file = family + ".json.gz";
  const bytes = gzipSync(JSON.stringify(batch), {level: 9});
  index[file] = { representations: Object.keys(batch).length, sha256: sha(bytes) };
  writeFileSync(out + "/" + file, bytes);
}
const coverage = { report, counts, total: seen.size, minPixels, maxPixels,
  projection: "1024x1024 orthographic, flat lighting for geometry",
  fields: ["stamp", "candidateSha256", ...Object.keys(angles)], index };
writeFileSync(out + "/coverage.json", JSON.stringify(coverage, null, 2) + "\n");
console.log({ counts, minPixels, maxPixels });
