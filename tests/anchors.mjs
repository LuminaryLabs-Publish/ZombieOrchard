import assert from "node:assert/strict";
import { eventAnchor, groundHeight } from "../src/orchard/land.js";
import { schedule, surveyFarm } from "../src/orchard/estate.js";

const sockets = new Set();
let total = 0, fords = 0;
for (let seed = 0; seed < 50000; seed++) {
  const site = seed % 18;
  const field = surveyFarm({ seed, site });
  const tasks = schedule(seed, site);
  for (const task of tasks) {
    const { x, z, kind } = task;
    const anchor = eventAnchor(task);
    sockets.add([kind,x,z].join("/"));
    const across = Math.abs(x ? anchor.x-x : anchor.z-z);
    const along = Math.abs(x ? anchor.z : anchor.x);
    assert(along >= (kind === "press" ? 1.9 : 1.5));
    assert(Math.hypot(x-anchor.x, z-anchor.z) < 2.6);
    assert.equal(groundHeight(field, anchor.x, anchor.z), 0);
    assert(Math.abs(Math.atan2(x-anchor.x,z-anchor.z)-anchor.yaw) < 1e-10);
    if (kind === "ford") {
      assert(across > 1.44 && along > 0.77);
      fords++;
    }
    total++;
  }
  assert.deepEqual(field.itinerary, tasks);
}
assert.equal(sockets.size, 24);
console.log(JSON.stringify({total, fords, orientations:sockets.size}));
