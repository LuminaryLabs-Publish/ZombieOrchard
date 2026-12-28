// node tests/gates.mjs 50000 --all-sites   (seed sweep, 18 recorded replays and controls)
import assert from "node:assert/strict";
import { createOrchardGame } from "../src/game.js";
import { newValley } from "../src/orchard/valley.js";
import { readFileSync } from "node:fs";
import { createCore, produce, plant } from "../src/orchard/factory.js";
import { farmStages } from "../src/orchard/assembly.js";
import { blocksRoute, groundHeight } from "../src/orchard/land.js";
import {
  constrainPlayer,
  legalPlayer,
  isOutside,
  settleGates,
} from "../src/orchard/gates.js";

const read = (name) => JSON.parse(readFileSync("src/orchard/" + name));
const core = createCore(),
  brief = read("brief.json"),
  doc = read("estate.nexus");
const { models, estate: legacy } = await produce(
  core,
  read("collection.nexus"),
  brief,
  true,
);
const seeds = Number(process.argv[2] || 180);
assert(Number.isSafeInteger(seeds) && seeds >= 18);
const totals = { seeds, gates: 0, replays: 0, rocks: 0, pines: 0, hills: 0 };
const directions = [
  [1, 0, 18, 25],
  [0, 1, 14, 21],
  [-1, 0, 18, 25],
  [0, -1, 14, 16.25],
];
for (let seed = 0; seed < seeds; seed++) {
  const inputs = { brief: { ...brief, seed, site: seed % 18 }, models };
  const { estate: field } = plant.execute(inputs);
  const { receipt, porch, forage } = field.homestead;
  assert.equal(receipt.attempts[0]?.before.gaps.length, 4);
  assert.deepEqual(receipt.after, { gaps: [], blocked: [], relocate: [] });
  assert.equal(receipt.remaining + receipt.attempts.length, 2);
  for (const id of receipt.attempts[1]?.before.relocate || []) {
    if (id.startsWith("hill")) totals.hills++;
    else if (id.startsWith("pine")) totals.pines++;
    else totals.rocks++;
  }
  assert.equal(porch.z, field.land.apron[1]);
  assert.equal(porch.x, field.land.apron[0]);
  for (const [dx, dz, gate, end] of directions) {
    const p = constrainPlayer({ x: dx * (end + 3), z: dz * (end + 3) }, field);
    assert.equal(Math.hypot(p.x, p.z), end);
    assert.equal(isOutside(p, field), dz !== -1);
    assert(!legalPlayer({ x: dx * (end + 0.05), z: dz * (end + 0.05) }, field));
    assert(
      !legalPlayer(
        { x: dx * (gate + 0.51) + dz * 2, z: dz * (gate + 0.51) + dx * 2 },
        field,
      ),
    );
    assert(legalPlayer({ x: dx * gate, z: dz * gate }, field));
    totals.gates++;
  }
  for (const site of forage) {
    assert(legalPlayer(site, field));
    assert(isOutside(site, field));
    for (const p of field.props) {
      if (p.kind !== "stone" && p.kind !== "pumpkin") continue;
      assert(
        (site.standX - p.x) ** 2 + (site.standZ - p.z) ** 2 >=
          (0.73 + 0.88 * p.scale) ** 2,
      );
    }
  }
  if (seed < 18) {
    for (const [dx, dz, gate, end] of directions) {
      const p = { x: dx * gate, z: dz * gate };
      for (let dir of [1, -1]) {
        for (let k = 0; k < Math.ceil((end - gate) * 4); k++) {
          p.x += dx * 0.25 * dir;
          p.z += dz * 0.25 * dir;
          const q = constrainPlayer({ ...p }, field);
          assert.deepEqual(q, p);
        }
      }
      assert(blocksRoute(field, { x: dx * (gate - 1), z: dz * (gate - 1) }));
    }
    assert.strictEqual(settleGates(field, groundHeight, 0), field);
    const actual = await core.n.sequence.run(doc, inputs, { record: true });
    const replay = await core.n.sequence.reproduce(actual.receipt);
    assert.deepEqual(actual.outputs.estate, field);
    assert.deepEqual(replay.outputs, actual.outputs);
    totals.replays++;
  }
}

// Run the actual producers without their final check. Reuse that exact input
// when measuring the blocked entrance, the accepted change and refusals.
const [land, routes, fit, rows, habitat, gates] = farmStages(null);
const input = { ...brief, seed: 917, site: 0 };
const { survey } = land.execute({ brief: input });
const { routed } = routes.execute({ survey });
const { lot } = fit.execute({ routed, models });
const { plot } = rows.execute({ lot, models });
const { estate: raw } = habitat.execute({ plot, brief: input, models });
const snapshot = structuredClone(raw);
const corrected = gates.execute({ estate: raw }).estate;
assert.equal(constrainPlayer({ x: 0, z: -16.25 }, raw).z, -14);
assert.equal(constrainPlayer({ x: 0, z: -16.25 }, corrected).z, -16.25);
assert.deepEqual(corrected.trees, raw.trees);
assert.deepEqual(
  corrected.props.map((p) => p.id),
  raw.props.map((p) => p.id),
);
assert.deepEqual(corrected.itinerary, raw.itinerary);
assert(!legalPlayer({ x: Infinity, z: 0 }, corrected));
assert(!legalPlayer({ x: 0, z: NaN }, corrected));
assert.throws(
  () => settleGates(raw, groundHeight, 0),
  (e) => e.receipt.remaining === 0 && e.receipt.attempts.length === 0,
);
assert.throws(
  () => settleGates(raw, groundHeight, 1),
  (e) => e.receipt.remaining === 0 && e.receipt.attempts.length === 1,
);
const locked = {
  ...raw,
  props: [
    ...raw.props,
    { id: "protected", kind: "fence", x: 0, z: -15, scale: 1 },
  ],
};
assert.throws(
  () => gates.execute({ estate: locked }),
  (e) => e.review.blocked.includes("protected") && e.receipt.remaining === 2,
);
assert.deepEqual(raw, snapshot);
for (const old of [
  legacy,
  plant.execute({ brief: { ...input, generator: 3 }, models }).estate,
]) {
  assert.equal(old.homestead, undefined);
  assert.strictEqual(settleGates(old, groundHeight), old);
  assert.equal(constrainPlayer({ x: 26, z: -20 }, old).x, 18);
}
console.log(
  JSON.stringify({
    ...totals,
    porch: [-14, -16.25],
    rejected: ["locked panel", "zero attempts", "one attempt"],
  }),
);

// Movement through the game's fixed-step host. Start at the actual entry apple,
// walk the reserved ring and road, reload at the limit, then return on foot.
const sites = process.argv.includes("--all-sites") ? 18 : 1;
for (let site = 0; site < sites; site++) {
  const valley = newValley();
  valley.sites.fill(1, 0, site);
  const bag = new Map([["orchard.valley.1", JSON.stringify(valley)]]),
    storage = {
      getItem: (key) => bag.get(key) ?? null,
      setItem: (key, value) => bag.set(key, value),
      removeItem: (key) => bag.delete(key),
    };
  const game = await createOrchardGame({ fx: false, storage, verify: true });
  const walk = ([x, z]) => {
    for (let j = 0; j < 100; j++) {
      const p = game.view().player;
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.015) return;
      const gain = 1 / Math.max(0.175, d);
      game.step(1 / 30, { x: dx * gain, z: dz * gain });
    }
    assert.fail("Stopped before " + [x, z]);
  };
  for (const [i, [dx, dz, , end]] of directions.entries()) {
    if (i) assert(game.act("title"));
    assert(game.act("play", { seed: 917 + site }));
    assert(game.act("pref", { key: "auto", value: false }));
    const field = game.product.estate;
    assert.equal(field.site, site);
    const route = field.routes[i].points;
    const ring = field.routes[4].points;
    const turns =
      i === 0 ? ring.slice(0, 5).reverse() : ring.slice(4, i * 4 + 1);
    const path = [...turns, ...route.slice(1, -1), [dx * end, dz * end]];
    const resource = ["wood", "apples", "scrap"][i];
    const before = game.view()[resource];
    path.forEach(walk);
    const s = game.view();
    assert.equal(s.phase, "day");
    assert.equal(s.gathered, i === 3 ? 0 : 1 << i);
    if (resource) assert.equal(s[resource], before + [5, 6, 3][i]);
    assert(game.act("interrupt"));
    assert(game.act("save"));
    assert(game.act("title"));
    assert(game.act("load", 1));
    assert.deepEqual(game.view(), s);
    game.step(1 / 30);
    if (resource) assert.equal(game.view()[resource], s[resource]);
    path.slice(0, -1).reverse().forEach(walk);
    assert(!isOutside(game.view().player, field));
  }
}
console.log(
  4 * sites +
    " keeper journeys through the four gates, resumed at each limit and returned without repeat grants.",
);
