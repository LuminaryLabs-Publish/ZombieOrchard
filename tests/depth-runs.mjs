// Controlled starts at the paid victory handoff, like watch-stress.mjs.
// This driver exercises the game's real 30 Hz rules, spawn, attacks, travel,
// extraction and siege. See clock.mjs for a victory earned through the host.
import {survey,keyOf} from "../src/orchard/frontier.js";
import {choose,prices} from "../src/orchard/homestead.js";
import assert from "node:assert/strict";
import { Worker, parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { mix } from "../src/orchard/estate.js";
import { plant } from "../src/orchard/factory.js";
import { TOTAL, depart, newValley } from "../src/orchard/valley.js";
import { fresh, stay, advance, dusk, trade, validateSave } from "../src/orchard/rules.js";
import { useClock } from "../src/orchard/descent.js";
import { buildFloor } from "../src/orchard/depths.js";

const count = Number(process.argv[2] || 18);
const sites = Number(process.argv[3] || 1);
assert(Number.isSafeInteger(count) && count >= sites);
assert(Number.isSafeInteger(sites) && sites >= 1 && sites <= TOTAL);
const brief = JSON.parse(readFileSync(new URL("../src/orchard/brief.json", import.meta.url)));
let models, watch;
const tactics = ["direct", "treasure", "descend", "retreat", "unarmed", "sweep"];
const modes = ["standard", "gentle", "blight"];
const stats = {
  sites, runs: 0, steps: 0, crossings: 0, reloaded: 0, secondFloors: 0,
  bosses: 0, extracted: 0, deaths: 0, forfeits: 0, forged: 0,
  defended: 0, lost: 0, stalls: 0, groups: {},
};
const moves = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
function route(d, target) {
  const q = [[d.room, []]], seen = new Set([d.room]);
  for (const [id, path] of q) {
    if (id === target) return path;
    for (const door of d.floor.rooms[id].doors) {
      if (seen.has(door.to)) continue;
      seen.add(door.to);
      q.push([door.to, path.concat(door)]);
    }
  }
  assert.fail("Unreachable dungeon destination");
}

function run(i) {
  stats.runs++;
  const site = i % sites, sample = Math.floor(i / sites);
  const seed = i ? mix(i, 1029) : 9182;
  const tactic = tactics[sample % tactics.length];
  const mode = modes[Math.floor(sample / tactics.length) % modes.length];
  const row = stats.groups[mode + "/" + tactic] ??=
    { extracted: 0, deaths: 0, defended: 0, lost: 0 };
  const field = plant.execute({ brief: { ...brief, site, seed }, models }).estate;
  const ctx = {
    watch, field, emit: () => {}, mine: { floor: buildFloor },
    limits: { live: 18, watch: 32, hands: 3, structures: 10 },
    radii: { trunk: 0.53, shrine: 1.25, structure: 1.04 },
  };
  let s = fresh(field, seed, mode, depart(newValley(), site), 1);
  Object.assign(s, { day: 5, phase: "night", ended: "won" });
  assert(stay(s, field, watch, ctx.emit));
  // Only the starting surface state is staged. Never set a room, a wave
  // outcome, unbanked loot, or a cleared flag from the driver.
  s.day += mix(i, 789) % 6;
  s.player.z = -14.8;
  s.money = watch.clock.price + 160;
  s.scrap = 12;
  const ward = (sample + Math.floor(sample / 18)) % 3;
  if (ward === 1) s.wardRest = 1;
  const buy = (id) => trade(s, id, ctx.limits, field, ctx.emit, watch);
  if (ward === 2) assert(buy("ward"));
  assert(buy("scythe"));
  assert(buy("clock"));
  assert(!buy("clock"));
  const frontier=process.env.FRONTIER_RUNS==="1";
  function travel(x,z){
    for(let t=0;t<130;t++){
      const a=x-s.player.x,b=z-s.player.z,d=Math.hypot(a,b);
      if(d<.24)return;
      step(a/d,b/d);
    }
    assert.fail("Blocked travel "+[i,x,z,s.player.x,s.player.z]);
  }
  if(frontier){
    const east=survey(keyOf(s),1,0);
    ctx.front={get:(s,x,z)=>x===1&&!z?east:survey(keyOf(s),x,z),cost:id=>prices[id]||{}};
    ctx.current=()=>true;
    Object.assign(s.player,{x:24,z:0});
    function hold(n){for(let j=0;j<n;j++)advance(s,{x:0,z:0,hold:true},ctx);step(0,0)}
    travel(30,0);hold(17);travel(36,0);travel(36,5);hold(17);travel(36,0);travel(42,0);hold(17);
    choose(s,ctx.front,"fence");for(let j=0;j<4;j++)hold(23);
    assert(s.range.cells["1,0"].owned);
    travel(36,0);travel(36,-8.6);
    validateSave(s,field,watch)
  }
  const before = [s.day, s.left, s.frame, s.ward, s.wardRest, s.money, s.heart.hp];
  assert(useClock(s, "descend", ctx));
  assert(!dusk(s, ctx.emit, watch));
  let reopened = false, carried = 0;
  function step(x, z, assist = true) {
    advance(s, { x, z, run: true, assist }, ctx);
    stats.steps++;
  }
  function walk({ side, to }) {
    const id = s.dive.room;
    const p = s.player;
    for (let i = 0; i < 100 && Math.hypot(p.x, p.z) > .25; i++)
      step(Math.abs(p.x) > .14 ? -Math.sign(p.x) : 0,
           Math.abs(p.z) > .14 ? -Math.sign(p.z) : 0);
    const [x, z] = moves[side];
    for (let i = 0; i < 100 && s.dive?.room === id; i++) step(x, z);
    assert.equal(s.dive?.room, to, "Door crossing failed");
    stats.crossings++;
  }

  function visit(target) {
    for (const door of route(s.dive, target)) {
      walk(door);
      if (!s.pests.length) continue;
      assert(!useClock(s, "extract", ctx));
      if (!reopened) {
        s = validateSave(JSON.parse(JSON.stringify(s)), field, watch);
        reopened = true;
        stats.reloaded++;
      }
      const room = s.dive.floor.rooms[door.to];
      carried = s.dive.ore;
      const noAttack = tactic === "unarmed" && carried > 0;
      for (let t = 0; t < 2200 && s.dive && s.pests.length; t++) {
        const king = s.pests.find(e => e.kind === "king" && e.mark && e.slam < .7);
        const aim = king ? (king.mark.x > 0 ? -3 : 3) : 0;
        const { x, z } = s.player;
        step(Math.abs(aim - x) > .16 ? Math.sign(aim - x) : 0,
             Math.abs(z) > .16 ? -Math.sign(z) : 0, !noAttack);
      }
      if (!s.dive) return false;
      if (s.pests.length) {
        stats.stalls++;
        assert.fail(JSON.stringify({ seed, site, tactic, id: room.id, enemy: s.pests[0] }));
      }
      if (room.kind === "boss") stats.bosses++;
      assert(s.dive.cleared.includes(room.id));
    }
    return true;
  }

  const floor = s.dive.floor;
  if (tactic === "treasure") visit(floor.rooms.find(r => r.kind === "treasure").id);
  if (tactic === "sweep") {
    for (const r of floor.rooms) {
      if (!s.dive || s.dive.cleared.includes(r.id)) continue;
      assert(visit(r.id) || !s.dive);
    }
  } else if (tactic === "retreat") visit(floor.rooms[0].doors[1].to);
  else if (s.dive) visit(floor.boss);
  if (s.dive && tactic === "descend") {
    assert(useClock(s, "deeper", ctx));
    stats.secondFloors++;
    visit(s.dive.floor.boss);
  }
  if (s.dive) {
    const { ore, relics } = s.dive;
    assert(ore > 0);
    if (tactic !== "retreat") assert(relics > 0);
    assert(useClock(s, "extract", ctx));
    assert.equal(s.ore, ore);
    assert.equal(s.relics, relics);
    stats.extracted++;
    row.extracted++;
    for (const id of ["brace", "temperdeep", "rune"])
      if (buy(id)) stats.forged++;
  } else {
    stats.deaths++;
    row.deaths++;
    if (carried > 0) stats.forfeits++;
    assert.equal(s.ore, 0);
    assert.equal(s.relics, 0);
    assert(s.player.hp > 0 && s.player.hp <= watch.clock.recoveryHealth);
  }
  assert.deepEqual([s.day, s.left, s.frame, s.ward, s.wardRest, s.money, s.heart.hp], before);
  assert(!useClock(s, "descend", ctx));
  assert(!useClock(s, "extract", ctx));
  if(frontier){
    travel(36,0);travel(25,0);
    for(const [x,z] of field.routes[0].points.slice(1).reverse())travel(x,z);
    travel(2,0);travel(0,-3);
    for(const [x,z] of field.routes[3].points.slice(1,-1))travel(x,z);
    travel(0,-14.7);
    validateSave(s,field,watch);
  }
  assert(dusk(s, ctx.emit, watch));
  assert(!useClock(s, "descend", ctx));
  for (let t = 0; t < 6500 && !s.ended && s.phase === "night"; t++)
    // A ward blocks damage but never kills an attacker on its own.
    step(0, 0, tactic !== "unarmed" || s.ward > 0);
  if (s.ended) {
    assert.notEqual(ward, 2, "Ward failed to protect keeper or home");
    stats.lost++;
    row.lost++;
  } else {
    assert.equal(s.phase, "day", "Siege stalled at seed " + seed + " with " + tactic + " and ward " + s.ward);
    assert.equal(s.day, before[0] + 1);
    assert.equal(s.ward, Math.max(0, before[3] - 1));
    assert.equal(s.wardRest, 0);
    stats.defended++;
    row.defended++;
  }
}

// Divide only independent seeds among Node threads. No run shares a save,
// random stream, product cache or encounter state with another thread.
const workers = Math.min(count, 6, Math.max(1, Math.trunc(Number(
  process.env.ORCHARD_WORKERS) || (count >= 500 ? 3 : 1))));
if (!parentPort && workers > 1) {
  const chunks = await Promise.all(Array.from({ length: workers }, (_, first) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: { first }, argv: [String(count), String(sites)],
      });
      worker.once("message", resolve);
      worker.once("error", reject);
    })));
  for (const block of chunks) {
    for (const k of Object.keys(block))
      if (k !== "sites" && k !== "groups") stats[k] += block[k];
    for (const [key, row] of Object.entries(block.groups)) {
      const sums = stats.groups[key] ??= {};
      for (const k of Object.keys(row)) sums[k] = (sums[k] ?? 0) + row[k];
    }
  }
} else {
  ({ models, watch } = (await createOrchardGame({ fx: false, verify: true })).product);
  for (let i = workerData?.first ?? 0; i < count; i += workers) run(i);
}
if (parentPort) parentPort.postMessage(stats);
else {
  assert.equal(stats.runs, count);
  assert.equal(stats.extracted + stats.deaths, count);
  assert.equal(stats.defended + stats.lost, count);
  assert.equal(stats.reloaded, count);
  if (count >= sites * tactics.length)
    assert(stats.forfeits > 0 && stats.defended > 0 && stats.forged > 0);
  console.log(JSON.stringify(stats));
}
