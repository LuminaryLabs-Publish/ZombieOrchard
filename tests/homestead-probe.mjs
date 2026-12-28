// Compare the same unedited terminal campaign frame and keeper route on each build.
import { createOrchardGame } from "../src/game.js";
import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const root = process.env.ORCHARD_FIXTURES;
const memory = new Map();
const storage = {
  setItem: (key, value) => memory.set(key, value),
  getItem: (key) => memory.get(key) ?? null,
  removeItem: (key) => memory.delete(key),
};
const game = await createOrchardGame({ storage, verify: true, fx: false });
game.act("start", { seed: 9182 });
const field = game.product.estate;
const step = (x, z) => game.step(1 / 30, { x, z });
const p = game.view().player;
function approach(x, z) {
  for (let i = 0; i < 100; i++) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 0.12) break;
    step((x - p.x) / d, (z - p.z) / d);
  }
}
approach(2, 2);
approach(2, -2);
approach(0, -4);
for (let i = 0; i < 110; i++) {
  const [x, z] = field.routes[3].points.find(([x, z]) => z < p.z - 0.2) || [
    0, -17,
  ];
  const distance = Math.hypot(x - p.x, z - p.z);
  step((x - p.x) / distance, (z - p.z) / distance);
}
const results = {
  seed: 9182,
  porch: field.land.apron,
  stoppedAt: [p.x, p.z],
  porchGap: Math.hypot(p.x - field.land.apron[0], p.z - field.land.apron[1]),
};
writeFileSync(root + "/approach.json", JSON.stringify(game.view()));
game.act("title");
memory.set("zombieOrchard.2.2", readFileSync(root + "/won.json", "utf8"));
assert(game.act("load", 2));
for (let i = 0; i < 15 && game.route === "active-session"; i++) step(0, 0);
assert.equal(game.view().ended, "won");
results.campaignReward = game.valley.won;
results.canStay = game.act("stay");
results.nextDay = game.view().day;
results.open = game.route;
results.aim = game.view().heart.z;
if (results.canStay) {
  assert.equal(results.nextDay, 6);
  assert.equal(results.aim, results.porch[1]);
  assert(results.porchGap < 0.7);
}
console.log(JSON.stringify(results));
