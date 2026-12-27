// Run from the project root: node tests/routes.mjs 50000
// Compare live farm recipes with measured trunk discs, gate positions and
// actual render samples. Keep previous expedition indexing byte-identical.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createCore, produce, plant } from "../src/orchard/factory.js";
import { grow, reserveRows, safeRows } from "../src/orchard/estate.js";
import { groundHeight, blocksRoute, reachable } from "../src/orchard/land.js";
import { surfaceAt } from "../src/art/landscape.js";
const read = (file) => JSON.parse(readFileSync("src/orchard/" + file));
const engine = createCore(),
  brief = read("brief.json"),
  farm = read("estate.nexus");
const { models } = await produce(engine, read("collection.nexus"), brief, true);
const seeds = Number(process.argv[2] || 50000);
assert(Number.isSafeInteger(seeds) && seeds >= 100);
const gates = [
    [18, 0],
    [0, 14],
    [-18, 0],
    [0, -14],
  ],
  old = createHash("sha256");
let nearest = 99,
  smallest = 100,
  largest = 0,
  slope = 0,
  deviation = 0;
const report = {
  seeds,
  sites: Array(18).fill(0),
  navigation: 0,
  trees: 0,
  gates: 0,
  legacy: 0,
  replays: 0,
  reserveUses: 0,
  fordScenarios: 0,
  approachFailures: 0,
  obstructions: 0,
  initial100: { misalignedGates: 0, trunkCentersNearPath: 0, trees: 0 },
};
for (let i = 0; i < seeds; i++) {
  const site = i % 18,
    field = grow(i, site);
  report.sites[site]++;
  if (field.reserve) report.reserveUses++;
  assert(field.trees.length >= 26);
  smallest = Math.min(smallest, field.trees.length);
  largest = Math.max(largest, field.trees.length);
  assert(reachable(field), "unreachable approach at seed " + i);
  report.navigation++;
  const routes = field.routes;
  for (let k = 0; k < 4; k++) {
    const goal = gates[k],
      route = routes[k];
    if (!route.points.some(([x, z]) => x === goal[0] && z === goal[1]))
      report.approachFailures++;
    report.gates++;
  }
  // Independent orthogonal projection, without the lane raster's spatial shortcut.
  report.trees += field.trees.length;
  for (const road of routes) {
    for (let j = 1; j < road.points.length; j++) {
      const [x, z] = road.points[j - 1],
        [x2, z2] = road.points[j];
      const dx = x2 - x,
        dz = z2 - z,
        len = Math.sqrt(dx * dx + dz * dz);
      assert(len > 0);
      const y = groundHeight(field, x, z),
        y2 = groundHeight(field, x2, z2);
      slope = Math.max(slope, Math.abs(y2 - y) / len);
      for (const tree of field.trees) {
        const u = tree.x - x,
          v = tree.z - z;
        const a = (u * dx + v * dz) / len;
        const d2 =
          a <= 0
            ? u * u + v * v
            : a >= len
              ? (tree.x - x2) ** 2 + (tree.z - z2) ** 2
              : ((u * dz - v * dx) / len) ** 2;
        if (d2 < (road.width * 0.5 + 0.53) ** 2) report.obstructions++;
        if (d2 < (nearest + road.width * 0.5) ** 2)
          nearest = Math.sqrt(d2) - road.width * 0.5;
      }
    }
  }
  if (i < 100) {
    old.update(JSON.stringify(grow(i, site, 3)));
    report.legacy++;
    const inputs = { brief: { ...brief, seed: i, site }, models };
    const { estate } = plant.execute(inputs);
    assert.deepEqual(estate.trees, field.trees);
    const { sample, track } = surfaceAt(
      estate,
      estate.props.find((o) => o.kind === "ground").variant,
    );
    if (track(...gates[field.gate]) > 1.25) report.initial100.misalignedGates++;
    for (const tree of field.trees) {
      report.initial100.trees++;
      if (track(tree.x, tree.z) < 0.6) report.initial100.trunkCentersNearPath++;
    }
    for (const p of estate.props) {
      if (p.kind === "hill") continue;
      assert.equal(p.y, groundHeight(estate, p.x, p.z));
      const error = Math.abs(sample(p.x, p.z).y - p.y);
      deviation = Math.max(deviation, error);
    }
    assert.equal(
      new Set(estate.props.map((o) => o.id)).size,
      estate.props.length,
    );
    const f = field.itinerary.find((o) => o.kind === "ford");
    if (f) {
      assert(blocksRoute(field, f));
      assert.equal(groundHeight(field, f.x, f.z, { bridge: false }), 0);
      assert.equal(
        groundHeight(field, f.x, f.z, { bridge: true, itinerary: [f] }),
        0.178,
      );
      report.fordScenarios++;
    }
    if (i < 18) {
      const { n } = engine;
      assert(n.sequence.lint(farm, { inputs }).ok);
      const a = await n.sequence.run(farm, inputs, { record: true }),
        b = await n.sequence.reproduce(a.receipt);
      assert.deepEqual(a.outputs, b.outputs);
      assert.deepEqual(b.outputs.estate, estate);
      assert(safeRows(reserveRows([], field.routes), field.routes));
      report.replays++;
    }
  }
}
report.maximumGradeBetweenAnchors = slope;
report.maximumGroundDeviation = deviation;
report.minimumLaneEdgeToTrunkCenter = nearest;
report.treeRange = [smallest, largest];
report.legacyDigest = old.digest("hex");
console.log(JSON.stringify(report, null, 2));
assert.equal(
  report.legacyDigest,
  "92b45ae605356ad899d16315f4e56f01520191fc5c1d91bb73226437667414a3",
);
assert(deviation < 0.012);
assert(slope < 0.4);
assert(report.fordScenarios > 0);
assert.equal(report.obstructions, 0);
assert.equal(report.approachFailures, 0);
assert.equal(report.initial100.trunkCentersNearPath, 0);
assert.equal(report.initial100.misalignedGates, 0);
