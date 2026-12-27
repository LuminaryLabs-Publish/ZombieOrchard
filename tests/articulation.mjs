import assert from "node:assert/strict";
import { createOrchardGame } from "../src/game.js";
import { workshop, measure } from "../src/art/workshop.js";
import { actorCounts, pose } from "../src/art/figures.js";
import { Vector3 } from "../src/vendor/three.js";

const studio = workshop({ value: 0 }),
  game = await createOrchardGame({ studio, verify: true, fx: false });
const a = studio.inspect("tree", 15),
  peer = measure(studio.copy("tree16"));
const edited = studio.edit("tree", 15, {
  spread: 1.12,
  fork: 1.04,
  taper: 1.07,
});
assert.notDeepEqual(edited.sockets, a.sockets);
assert.notEqual(a.geometry, edited.geometry);
assert.notDeepEqual(a.size, edited.size);
assert.deepEqual(measure(studio.copy("tree16")), peer);
assert.throws(() => studio.edit("tree", 15, { spread: 99 }), RangeError);
assert.throws(() => studio.edit("tree", 15, { fork: NaN }), RangeError);
assert.throws(() => studio.edit("walker", 0, { fork: 1.1 }), TypeError);
const tint = studio.edit("tree", 15, { exposure: 0.88 });
assert.deepEqual(tint.sockets, a.sockets);
assert.equal(tint.geometry, a.geometry);
assert.notEqual(tint.stamp, a.stamp);
assert.deepEqual(studio.edit("tree", 15), a);

// Evaluate world-space sole anchors rather than abstract leg parameters.
const reports = [],
  pin = new Vector3();
const ford = { bridge: true, itinerary: [{ kind: "ford", x: 0, z: 4 }] };
const { groundHeight } = await import("../src/orchard/land.js");
const field = game.product.estate;
for (const kind of Object.keys(actorCounts)) {
  const root = studio.copy(kind + "0"),
    ankles = [-1, 1].map((i) => root.getObjectByName("ankle" + i));
  const speed = kind === "keeper" ? 5.25 : kind === "runner" ? 4 : 1.6;
  for (const hz of [30, 60, 90, 120]) {
    const record = {
      kind,
      hz,
      samples: 0,
      contacts: 0,
      maxSlide: 0,
      maxPenetration: 0,
    };
    for (const overBridge of [false, true]) {
      const grounded = [null, null];
      const ground = (x, z) =>
        overBridge ? groundHeight(field, x, z, ford) : 0;
      for (let frame = 0; frame < 2 * hz; frame++) {
        const time = frame / hz,
          distance = time * speed,
          z = 4 + distance - speed;
        root.position.set(0, ground(0, z), z);
        pose(root, { time, distance, speed, moving: true, ground });
        for (let i = 0; i < 2; i++) {
          ankles[i].localToWorld(pin.set(0, -0.095, 0));
          const height = pin.y - ground(pin.x, pin.z);
          record.maxPenetration = Math.max(record.maxPenetration, -height);
          if (Math.abs(height) < 1e-6) {
            record.contacts++;
            grounded[i] ??= pin.clone();
            record.maxSlide = Math.max(
              record.maxSlide,
              grounded[i].distanceTo(pin),
            );
          } else grounded[i] = null;
          record.samples++;
        }
      }
    }
    assert(record.contacts >= 8, JSON.stringify(record));
    assert(record.maxSlide <= 0.02, JSON.stringify(record));
    assert(record.maxPenetration <= 0.01, JSON.stringify(record));
    reports.push(record);
  }
}
console.log(
  JSON.stringify(
    {
      tree: {
        recipe: a.source,
        base: a.geometry,
        edited: edited.geometry,
        tint: tint.geometry,
      },
      reports,
    },
    null,
    2,
  ),
);
