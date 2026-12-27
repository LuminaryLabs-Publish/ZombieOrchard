// Produced by running f487c00 with seed 665 for 90 ticks after Call dusk.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { reserveRows, safeRows } from "../src/orchard/estate.js";
import { validateSave } from "../src/orchard/rules.js";
const source = readFileSync(
  new URL("fixtures/legacy.json", import.meta.url),
  "utf8",
);
const map = new Map([["zombieOrchard.2.2", source]]);
const storage = {
  getItem: (k) => map.get(k) ?? null,
  setItem: (k, x) => map.set(k, x),
  removeItem: (k) => map.delete(k),
};
const fresh = () => createOrchardGame({ storage, fx: false });
const g = await fresh();
const historical = g.product.estate;
assert(g.act("load", 2));
assert.deepEqual(g.view(), JSON.parse(source));
for (let i = 0; i < 45; i++) g.step(1 / 30);
assert(g.act("interrupt"));
assert(g.act("save"));
const c = await fresh();
assert(c.act("load", 2));
assert.deepEqual(c.view(), g.view());
assert.deepEqual(c.product.estate, historical);
assert(g.act("title"));
assert(g.act("start", { seed: 773, plot: 1 }));
const r = g.view();
for (const change of [
  { hero: null },
  { hero: 60 },
  { pattern: 3 },
  { gate: 8 },
  { ticket: 0 },
  { mill: "yes" },
  { itinerary: r.itinerary.slice().reverse() },
  { solved: ["press", "", "", ""] },
  { voyage: { ...r.voyage, site: 10 } },
])
  assert.throws(() => validateSave({ ...r, ...change }, g.product.estate));
assert.throws(() =>
  validateSave({ ...JSON.parse(source), voyage: r.voyage }, historical),
);
assert(safeRows(reserveRows([])));
assert(safeRows(reserveRows(Array(50).fill({ x: 0, z: 0 }))));
assert(
  g.view().fruit.length === 26 &&
    g.view().fruit.some((f) => f.x === 0 && f.z === 4.45),
);
assert(g.read(2));
console.log(
  "Historical save resumed and resaved. Corrupt departures, legacy boundary, fallback routes and harvest supply passed.",
);
