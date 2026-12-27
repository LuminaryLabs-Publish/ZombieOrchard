import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { workshop } from "../src/art/workshop.js";
const game = await createOrchardGame({
  fx: false,
  verify: true,
  studio: workshop({ value: 0 }, { audit: true }),
});
const out = game.product.manifest;
const counts = {},
  types = {},
  stamps = new Set();
for (const [key, m] of Object.entries(out)) {
  assert(m.shapes && m.triangles > 0 && m.geometry);
  assert(!stamps.has(m.geometry), key + " has duplicate positions");
  stamps.add(m.geometry);
  counts[m.family] = (counts[m.family] || 0) + 1;
  types[m.id] = (types[m.id] || 0) + 1;
}
assert.deepEqual(counts, { actor: 440, scenery: 750, field: 320 });
assert.equal(Object.keys(types).length, 24);
assert.equal(types.fence, 70);
assert.equal(types.ford, 10);
assert.equal(stamps.size, 1510);
const report = {
  designs: stamps.size,
  planned: stamps.size - types.ford,
  additionalCrossings: types.ford,
  counts,
  types,
  reproduced: true,
  method:
    "Nexus models.nexus twice, centimeter-quantized local positions excluding material and color",
  sha256: createHash("sha256").update(JSON.stringify(out)).digest("hex"),
};
if (process.env.ORCHARD_CATALOG)
  writeFileSync(
    process.env.ORCHARD_CATALOG,
    JSON.stringify({ report, models: out }) + "\n",
  );
console.log(JSON.stringify(report, null, 2));
