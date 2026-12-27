import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { scenery } from "../src/art/scenery.js";
import { validateSave } from "../src/orchard/rules.js";
import { Box3 } from "../src/vendor/three.js";
const json = (f) => JSON.parse(readFileSync(f));
const versions = json("src/vendor/versions.json");
for (const [key, info] of Object.entries(versions.files)) {
  assert.equal(
    createHash("sha256")
      .update(readFileSync("src/vendor/" + key + ".js"))
      .digest("hex"),
    info.sha256,
  );
}
const g = await createOrchardGame({ verify: true });
assert(g.act("play"));
g.step(NaN);
g.step(1 / 30);
assert.equal(g.view().frame, 1);
g.act("roster");
assert.equal(g.act("trade", "axe"), false);
assert.equal(g.view().money, 40);
g.act("back");
g.act("dusk");
g.step(1 / 30);
const saved = g.snapshot()["active-session"];
for (const bad of [
  { money: -1 },
  { pests: [{ id: 50, kind: "walker", x: 0, z: 0, hp: 8 }] },
  { tool: "missing" },
  { fruit: [...saved.fruit, saved.fruit[0]] },
  { player: { ...saved.player, x: 19 } },
]) {
  assert.throws(() => validateSave({ ...saved, ...bad }, g.product.estate));
}
let variants = 0;
for (const m of Object.values(g.product.models)) {
  if (m.family !== "scenery") continue;
  for (let i = 0; i < m.count; i++) {
    const a = scenery(m.id, i),
      b = scenery(m.id, i);
    const bounds = new Box3().setFromObject(a);
    assert(Math.abs(bounds.min.y) < 0.02, m.id);
    for (const [j, mesh] of a.children.entries()) {
      const v = mesh.geometry.attributes.position.array;
      assert(v.every(Number.isFinite));
      assert.deepEqual(v, b.children[j].geometry.attributes.position.array);
    }
    variants++;
  }
}
console.log(
  "Pinned bundles, malformed saves, store boundaries and " +
    variants +
    " scenery variants passed",
);
const idle = await createOrchardGame({ fx: false });
idle.act("play");
idle.act("construction");
idle.act("trade", "turret");
for (let i = 1; i <= 5 && !idle.view().ended; i++) {
  if (i > 1 && i <= 4) {
    idle.act("roster");
    idle.act("trade", "hire");
    idle.act("back");
  }
  idle.act("dusk");
  for (
    let f = 0;
    f < 3000 && idle.view().phase === "night" && !idle.view().ended;
    f++
  )
    idle.step(1 / 30);
}
console.log(
  "Stationary defense result",
  idle.view().ended,
  "on night",
  idle.view().day,
);
assert(["keeper", "heart"].includes(idle.view().ended));
import { framePlay, focusOn } from "../src/renderer/camera.js";
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [568, 320],
  [800, 600],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
]) {
  const config = g.product.camera,
    cam = framePlay(w, h, config, w < g.compact),
    angle = (config.elevation * Math.PI) / 180;
  for (const x of [-18, 0, 18])
    for (const z of [-14, 0, 14]) {
      const [cx, , cz] = focusOn({ x, z }, cam);
      const px = ((1 + (x - cx) / cam.right) * w) / 2;
      const py =
        ((1 + ((z - cz) * Math.sin(angle) - 1.85 * Math.cos(angle)) / cam.top) *
          h) /
        2;
      assert(
        px > 20 && px < w - 20 && py > 70 && py < h - 65,
        "clipped " + [w, h, x, z],
      );
    }
}
console.log("63 boundary projections passed");
import { workshop } from "../src/art/workshop.js";
const studio = workshop({ value: 0 }),
  draw = await createOrchardGame({ studio, verify: true });
const manifest = draw.product.manifest;
assert.equal(
  Object.keys(manifest).length,
  Object.values(draw.product.models).reduce((n, m) => n + m.count, 0),
);
assert.equal(Object.keys(manifest).length, 1510);
assert.equal(studio.size(), 0);
for (const { id, count } of Object.values(draw.product.models)) {
  for (const i of [0, count - 1]) assert(studio.copy(id + i).isObject3D);
  assert.equal(studio.size(), 2);
  studio.reset(draw.product.estate);
}
draw.act("play", { seed: 7688 });
assert.deepEqual(
  await draw.product.verifyEstate(7688, draw.view().voyage),
  draw.product.estate,
);
console.log(
  "Model Sequence reproduced " + Object.keys(manifest).length + " variants",
);
const tap = await createOrchardGame();
tap.act("play");
tap.step(0, { attack: true });
tap.step(1 / 30);
assert(tap.view().player.swing > 0, "missed tap");
