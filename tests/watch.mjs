// Run after ORCHARD_FIXTURES=<dir> node tests/campaign.mjs. No game state injection.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import {
  inspectWatch,
  resolveWatch,
  standard,
  waveFor,
} from "../src/orchard/watch.js";
import { validateSave } from "../src/orchard/rules.js";
import { opportunity } from "../src/orchard/valley.js";
const root = process.env.ORCHARD_FIXTURES;
const goal = JSON.parse(readFileSync("src/orchard/brief.json")).watch;
const prior = JSON.parse(readFileSync(root + "/won.json"));
const memory = new Map(),
  slot = "zombieOrchard.2.1";
const storage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, v),
  removeItem: (k) => memory.delete(k),
};
const boot = () => createOrchardGame({ storage, verify: true, fx: false });
let g = await boot();
const act = (k, v) =>
  assert(g.act(k, v), [k, v, g.route, g.view().message].join("/"));
const step = (input = {}) => g.step(1 / 30, input);
const watch = g.product.watch;
const baseline = structuredClone(standard);
assert.equal(waveFor(standard, 6), null);
assert.deepEqual(standard, baseline);
assert.equal(watch.receipt.remaining, 0);
assert.deepEqual(watch.receipt.attempts[0].gaps, ["concurrency"]);
assert.equal(watch.receipt.attempts[1].gaps.length, 0);
assert.deepEqual(inspectWatch(goal, watch), []);
assert.strictEqual(resolveWatch({ plan: watch, goal, remaining: 0 }), watch);
const { receipt, ...clean } = watch;
assert.deepEqual(resolveWatch({ plan: clean, goal }).receipt.attempts, []);
assert.throws(
  () => resolveWatch({ plan: { ...watch, live: 99 }, goal }),
  /refused/,
);
for (const [plan, settings] of [
  [standard, { locked: true }],
  [{ ...standard, rewardThrough: 7 }, {}],
  [standard, { revision: "stale" }],
  [standard, { attempts: 1 }],
  [standard, { activeLimit: 200 }],
])
  assert.throws(
    () => resolveWatch({ goal: { ...goal, ...settings }, plan }),
    /refused/,
  );
assert.deepEqual(standard, baseline);
for (let i = 6; i <= 10000; i++) {
  const a = waveFor(watch, i),
    b = waveFor(watch, i + 1);
  assert(
    a.live <= 32 &&
      b.interval <= a.interval &&
      b.count > a.count &&
      b.damage > a.damage,
  );
}
const report = { receipt: watch.receipt, waves: [], sampledThrough: 10000 };
async function begin() {
  memory.clear();
  memory.set(slot, JSON.stringify(prior));
  g = await boot();
  act("load", 1);
  assert(!g.act("stay"));
  for (let i = 0; i < 24 && g.route === "active-session"; i++) step();
  assert.equal(g.view().ended, "won");
  assert.equal(g.valley.won, 1);
  act("stay");
  assert(!g.act("stay"));
  const s = g.view();
  assert(s.endless && s.day === 6 && s.phase === "day");
  assert.equal(s.heart.z, g.product.estate.homestead.porch.z);
  assert(!opportunity(s));
  assert(!g.act("event", "use"));
  return s;
}
async function reload() {
  act("interrupt");
  act("save");
  const saved = structuredClone(g.view());
  act("title");
  g = await boot();
  act("load", 1);
  assert.deepEqual(g.view(), saved);
  return g.view();
}
function move(target, stop = 0.26) {
  const p = g.view().player;
  const x = target.x - p.x,
    z = target.z - p.z,
    d = Math.hypot(x, z);
  step(d <= stop ? {} : { x: x / d, z: z / d, run: true });
}
function reach(x, z) {
  const p = g.view().player;
  for (let i = 0; i < 240 && Math.hypot(x - p.x, z - p.z) > 0.3; i++)
    move({ x, z });
  assert(Math.hypot(x - p.x, z - p.z) < 0.5, JSON.stringify([x, z, p]));
}
function porch() {
  for (const [x, z] of [
    [-2, 0],
    [-2, -2],
    [0, -3],
    ...g.product.estate.routes[3].points.slice(1, -1),
  ])
    reach(x, z);
}
let s = await begin();
const credit = g.valley;
const startingMoney = s.money;
act("exchange");
act("trade", "ward");
assert.equal(s.money, startingMoney - 75);
assert(!g.act("trade", "ward"));
assert.equal(s.money, startingMoney - 75);
act("back");
assert.equal(s.ward, 3);
porch();
const house = s.heart.z;
const seeds = s.seed;
const before = structuredClone(s);
for (const bad of [
  { ward: 4 },
  { wardRest: 1 },
  { wardRest: 0.5 },
  { ward: 0, wardRest: 2 },
  { lure: true },
  { fire: true },
  { cleared: true },
  { endless: false },
  { day: 1 },
  { gathered: -1 },
  { heart: { ...s.heart, z: 0 } },
  { day: 1e21 },
  { player: { ...s.player, x: 23, z: 7 } },
])
  assert.throws(() =>
    validateSave({ ...before, ...bad }, g.product.estate, watch),
  );
for (let day = 6; day <= 11; day++) {
  assert.equal(s.day, day);
  const expected = waveFor(watch, day);
  const hp = s.player.hp,
    home = s.heart.hp,
    kills = s.kills;
  act("dusk");
  const total = s.remaining;
  assert.equal(total, expected.count);
  act("exchange");
  assert(!g.act("trade", "ward"));
  act("back");
  let peak = 0,
    kings = false,
    lanes = new Set();
  for (let i = 0; i < 5000 && s.phase === "night" && !s.ended; i++) {
    for (const e of s.pests) {
      lanes.add(e.lane);
      if (e.kind === "king") kings = true;
    }
    if (i === 100 && day === 6) s = await reload();
    if (day === 6 && i === 784)
      writeFileSync(root + "/siege.json", JSON.stringify(s));
    if (day === 6 && i === 0)
      writeFileSync(root + "/first-watch.json", JSON.stringify(s));
    peak = Math.max(peak, s.pests.length);
    assert(s.pests.length <= expected.live);
    // Hold just inside the narrow opening and auto-swing.
    move({ x: 0, z: house + 2.1 }, 0.4);
    if (day <= 8 && s.phase === "night") {
      assert.equal(s.player.hp, hp);
      assert.equal(s.heart.hp, home);
    }
  }
  report.waves.push({
    day,
    total,
    peak,
    kings,
    lanes: [...lanes],
    kills: s.kills - kills,
    keeper: s.player.hp,
    house: s.heart.hp,
    ended: s.ended,
  });
  console.log(JSON.stringify(report.waves.at(-1)));
  assert.equal(lanes.size, 3);
  if (s.ended) {
    assert(day > 8);
    break;
  }
  assert.equal(s.phase, "day", JSON.stringify(s.pests.slice(0, 2)));
  assert.equal(s.ward, Math.max(8 - day, 0));
  assert.equal(s.kills - kills, total);
  assert.equal(s.seed, seeds);
  if (day === 8) {
    assert.equal(s.wardRest, 1);
    s = await reload();
    writeFileSync(root + "/ward-rest.json", JSON.stringify(s));
    const money = s.money;
    assert(money >= 75);
    act("exchange");
    assert(!g.act("trade", "ward"));
    assert.equal(s.money, money);
    act("back");
  }
  if (day === 9) {
    assert.equal(s.wardRest, 0);
    s = await reload();
    writeFileSync(root + "/ward-renew.json", JSON.stringify(s));
  }
}
assert.deepEqual(g.valley, credit);
assert.equal(report.waves.length, 6);
assert.deepEqual(g.product.watch.ward, {price:75,nights:3,unprotectedNights:1});
memory.set(slot, readFileSync(root + "/ward-renew.json", "utf8"));
g = await boot();
act("load", 1);
const renewalMoney = g.view().money;
act("exchange");
act("trade", "ward");
assert(!g.act("trade", "ward"));
act("back");
s = await reload();
assert.equal(s.ward, 3);
assert.equal(s.wardRest, 0);
assert.equal(s.money, renewalMoney - 75);
report.renewal = { expired: 9, unprotected: 9, renewed: 10, charged: 75 };
// Leave the door undefended. Home damage ends the watch, with no second payout.
s = await begin();
act("dusk");
for (let i = 0; i < 4600 && !s.ended && s.phase === "night"; i++)
  step({ x: 1, z: 1 });
assert.equal(
  s.ended,
  "heart",
  JSON.stringify([s.ended, s.heart, s.pests.slice(0, 2)]),
);
assert.equal(g.route, "outcome");
assert.deepEqual(g.valley, credit);
assert(!g.act("stay"));
report.failure = {
  defeat: s.ended,
  day: s.day,
  paid: g.valley.won,
  settled: g.valley.tried,
};
// Reuse an ordinary cold start, sprint along a physical side lane and back.
for (const gate of [0, 1, 2]) {
  act("play", { seed: 9182 });
  s = g.view();
  if (gate !== 1) {
    reach(gate === 0 ? 2 : -2, 2);
    reach(gate === 0 ? 2 : -2, 0);
  }
  const field = g.product.estate;
  for (const [x, z] of field.routes[gate].points) reach(x, z);
  assert.equal(s.gathered, 1 << gate);
  const before = [s.wood, s.apples, s.scrap];
  s = await reload();
  for (let i = 0; i < 45; i++) step();
  assert.deepEqual([s.wood, s.apples, s.scrap], before);
  assert.equal(s.pests.length, 0);
  act("pref", { key: "assist", value: false });
  act("dusk");
  step();
  assert.equal(s.pests[0].kind, "runner");
  for (let n = 0; n < 45; n++) step();
  assert(s.player.hp <= 90);
  act("title");
}
report.outside = {
  gates: 3,
  oneBasketPerDay: true,
  retainedOnReload: true,
  nightDamage: true,
};
writeFileSync(root + "/watch.json", JSON.stringify(report, null, 2));
console.log(
  "Ward, save, failure, no double payout and three exterior gates passed.",
);
