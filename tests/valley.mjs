import assert from "node:assert/strict";
import {
  newValley,
  depart,
  settle,
  validValley,
  develop,
  opportunity,
  interact,
  target,
  TOTAL,
} from "../src/orchard/valley.js";
let v = newValley();
assert(validValley(v));
assert(!develop(v, "works", 1));
const finish = (ticket, won = true) => {
  const s = {
    ticket,
    score: 200,
    seed: 137 * ticket,
    ended: won ? "won" : "heart",
    picked: 15,
    voyage: depart(v),
    rescued: depart(v).job,
  };
  assert(settle(v, s, 1));
  const prev = structuredClone(v);
  assert(!settle(v, s, 1));
  assert.deepEqual(prev, v);
  assert(validValley(v));
  v = JSON.parse(JSON.stringify(v));
  return s;
};
finish(1, false);
assert.equal(target(v), 0);
assert.equal(v.bank, 2);
assert(v.roles.includes(0));
finish(2);
assert(develop(v, "works", 0));
assert(!develop(v, "works", 0));
for (let i = 1; i < TOTAL; i++) {
  assert.equal(target(v), i);
  finish(i + 2);
  if (i === 2) assert.equal(v.outbreak.length, 1);
}
assert.equal(v.year, 2);
assert.equal(v.roles.length, 6);
assert(v.sites.every(Boolean));
for (let i = 1; i <= 4; i++) assert(develop(v, "works", i));
for (let i = 1; i <= 3; i++) assert(develop(v, "graft", i));
assert(develop(v, "town", 2));
assert(develop(v, "route", 2));
assert.equal(target(v), 2);
finish(20);
assert(!validValley({ ...v, roles: [12] }));
assert(!validValley({ ...v, sites: [] }));
for (const kind of ["rescue", "ford", "frost", "rot", "cut", "press", "ruin"]) {
  const s = {
    day: 2,
    phase: "day",
    voyage: depart(v),
    player: { x: 2, z: 3 },
    itinerary: [{ kind: kind === "cut" ? "rot" : kind, x: 3, z: 3 }],
    solved: [],
    wood: 20,
    apples: 20,
    scrap: 20,
    money: 0,
    pips: 0,
    cider: 0,
    salvage: 0,
    heart: { hp: 25 },
    score: 0,
    serial: 0,
    hands: [],
  };
  assert(opportunity(s));
  assert(interact(s, kind, () => {}));
  assert(!interact(s, kind, () => {}));
}
console.log(
  "Valley · 18 reclaimed, 6 professions, 5 facilities, grafts, repeat defense, failure salvage and event choices passed",
);
import { caravan } from "../src/orchard/valley.js";
const tradeRoute = newValley();
tradeRoute.works = [3];
tradeRoute.sites[0] = 2;
tradeRoute.sites[1] = 1;
assert.equal(caravan(depart(tradeRoute)), 3);
tradeRoute.outbreak = [1];
const defense = depart(tradeRoute, 1);
assert.equal(caravan(defense, true), 4);
assert.equal(caravan(defense), 2);
assert.equal(caravan(depart(newValley())), 0);
assert(
  settle(
    tradeRoute,
    {
      ticket: 1,
      score: 100,
      ended: "won",
      voyage: defense,
      picked: 0,
      rescued: -1,
      seed: 888,
    },
    1,
  ),
);
assert.equal(tradeRoute.bank, 6);
assert.equal(caravan(depart(tradeRoute)), 3);
assert.equal(caravan(defense), 2);
import { footing } from "../src/orchard/rules.js";
for (const [x, z] of [
  [0, 4],
  [-4, 0],
  [4, 0],
  [0, -4],
]) {
  const trail = { day: 2, phase: "day", itinerary: [{ kind: "ford", x, z }] };
  assert(footing(trail, { x, z }) < 1);
  assert.equal(footing(trail, { x: 0, z: 0 }), 1);
  trail.bridge = true;
  assert(footing(trail, { x, z }) > 1);
}
