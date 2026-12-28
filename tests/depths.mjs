// Examples: node tests/depths.mjs 1 1 or node tests/depths.mjs 50000 18.
// Inspect generated geometry and the compiled Sequence receipts separately.
// Runtime combat and economy tests exercise the same products via the host.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCore } from "../src/orchard/factory.js";
import { buildFloor, depthOperations, fitSocket } from "../src/orchard/depths.js";
import { TOTAL } from "../src/orchard/valley.js";
import { mix } from "../src/orchard/estate.js";

const count = Number(process.argv[2] || 1);
const sites = Number(process.argv[3] || 1);
assert(Number.isSafeInteger(sites) && sites > 0 && sites <= TOTAL);
assert(Number.isSafeInteger(count) && count >= sites);
const docs = ["dungeon", "chambers", "encounters"].map((id) =>
  JSON.parse(readFileSync(new URL("../src/orchard/" + id + ".nexus", import.meta.url))),
);
const { n } = createCore([], depthOperations);
const result = {
  floors: count, sites, chambers: 0, reciprocalDoors: 0, bosses: 0, peakEnemies: 0,
  relocations: 0, receiptReplays: 0, shortest: Infinity, longest: 0, themes: {},
};
const compass = { N: [0, -1, "S"], E: [1, 0, "W"], S: [0, 1, "N"], W: [-1, 0, "E"] };

function inspect(floor) {
  const { rooms, boss, theme } = floor;
  result.themes[theme] = (result.themes[theme] || 0) + 1;
  result.chambers += rooms.length;
  result.relocations += floor.repairs;
  assert(rooms.length >= 7 && rooms.length <= 12);
  assert.equal(new Set(rooms.map((r) => r.name)).size, rooms.length);
  assert.equal(new Set(rooms.map((r) => r.x + "," + r.z)).size, rooms.length);
  assert.equal(rooms[0].kind, "entry");
  assert.equal(rooms[0].doors.length, 2);
  assert.deepEqual(rooms[0].doors.map((d) => rooms[d.to].kind).sort(), ["fight", "trap"]);
  assert.equal(boss, rooms.length - 1);
  assert.equal(rooms[boss].kind, "boss");
  assert.equal(rooms[boss].doors.length, 1);
  for (const kind of ["spring", "treasure"])
    assert(rooms.some((r) => r.kind === kind));
  const distance = [0], queue = [0];
  for (const id of queue) {
    const r = rooms[id];
    assert.equal(r.id, id);
    assert(Math.abs(r.x) <= 2 && Math.abs(r.z) <= 2);
    assert.equal(new Set(r.doors.map((d) => d.side)).size, r.doors.length);
    for (const { to, side } of r.doors) {
      const other = rooms[to];
      const [dx, dz, inverse] = compass[side];
      assert.equal(other.x, r.x + dx);
      assert.equal(other.z, r.z + dz);
      assert(other.doors.some((d) => d.to === id && d.side === inverse));
      if (to > id) result.reciprocalDoors++;
      if (distance[to] === undefined) {
        distance[to] = distance[id] + 1;
        queue.push(to);
      }
    }
    assert(Number.isSafeInteger(r.reward) && r.reward >= 0 && r.reward <= 10);
    const quiet = r.kind === "entry" || r.kind === "spring";
    assert.equal(r.enemies.length === 0, quiet);
    assert.equal(r.reward === 0, quiet);
    assert(r.enemies.length <= 6);
    if (r.kind === "trap") assert(r.traps.length >= 2);
    const kings = r.enemies.filter((e) => e.kind === "king").length;
    assert.equal(kings, id === boss ? 1 : 0);
    result.bosses += kings;
    result.peakEnemies = Math.max(result.peakEnemies, r.enemies.length);
    // A 2.8 m wide cross joins every door to the chamber center. Reserve
    // 0.8 m around spawn points, in addition to the visible hazard radius.
    const bodies = [...r.obstacles, ...r.traps, ...r.enemies.map((e) => ({ ...e, r: 0.8 }))];
    for (const [i, p] of bodies.entries()) {
      assert(p.r > 0 && Math.abs(p.x) + p.r <= 7.6 && Math.abs(p.z) + p.r <= 5.5);
      assert(Math.min(Math.abs(p.x), Math.abs(p.z)) - p.r >= 1.4);
      for (let j = 0; j < i; j++) {
        const q = bodies[j];
        assert(Math.hypot(p.x - q.x, p.z - q.z) >= p.r + q.r + 0.35);
      }
    }
  }
  assert(rooms.reduce((n, room) => n + room.reward, 0) <= 64);
  assert.equal(queue.length, rooms.length, "A door does not lead back home");
  assert(distance[boss] >= 3);
  result.shortest = Math.min(result.shortest, distance[boss]);
  result.longest = Math.max(result.longest, distance[boss]);
}

async function replay(request, floor) {
  let inputs = { request };
  for (const doc of docs) {
    const diagnostics = n.sequence.lint(doc, { inputs });
    assert(diagnostics.ok, JSON.stringify(diagnostics));
    const before = JSON.stringify(inputs);
    const { outputs, receipt } = await n.sequence.run(doc, inputs, { record: true });
    assert.equal(JSON.stringify(inputs), before);
    assert.deepEqual((await n.sequence.reproduce(receipt)).outputs, outputs);
    result.receiptReplays++;
    inputs = outputs;
  }
  assert.deepEqual(inputs.floor, floor);
  assert.deepEqual(JSON.parse(JSON.stringify(floor)), floor);
  assert.deepEqual(buildFloor(request), floor);
}

const first = { seed: 9182, site: 0, day: 6, depth: 1 };
for (const bad of [{ seed: -1 }, { site: -1 }, { site: TOTAL }, { day: 5 },
    { depth: 0 }, { depth: NaN }, { day: 6.5 }, { seed: 2 ** 32 }])
  assert.throws(() => buildFloor({ ...first, ...bad }), /Invalid dungeon request/);

const occupied = { x: 3, z: 3, r: 1 }, valid = { x: -3, z: 3, r: 1 };
assert.strictEqual(fitSocket(valid, [occupied], [], 0), valid);
assert.throws(() => fitSocket(occupied, [occupied], [valid], 0), /No safe/);
assert.throws(() => fitSocket(occupied, [occupied], [occupied]), /No safe/);
assert.deepEqual(fitSocket(occupied, [occupied], [valid]), valid);
for (let i = 0; i < count; i++) {
  const request = i === 0 ? first : {
    seed: mix(i, 4096), site: i % sites,
    day: 6 + (mix(i, 2) % 10000), depth: 1 + (mix(i, 3) % 24),
  };
  const floor = buildFloor(request);
  inspect(floor);
  if (i < sites) await replay(request, floor);
  if (i % 997 === 0) assert.deepEqual(buildFloor(request), floor);
}
console.log(JSON.stringify(result));
