// Check the actual estate-to-ground handoff, not a separate staging scene.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createCore, plant, produce } from "../src/orchard/factory.js";
import { fieldModel } from "../src/art/field.js";
import { focusOn, framePlay } from "../src/renderer/camera.js";
import { surfaceAt } from "../src/art/landscape.js";
const source = (file) => JSON.parse(readFileSync("src/orchard/" + file));
const engine = createCore();
const brief = source("brief.json");
const { models, camera } = await produce(engine, source("collection.nexus"), brief, true);
const clock = { value: 0, wet: { value: 0 } };
const angle = (camera.elevation * Math.PI) / 180;
let projections = 0, maxTriangles = 0;
for (let site = 0; site < 18; site++) {
  const { estate } = plant.execute({ brief: { ...brief, site, seed: 9182 + site }, models });
  const home = estate.homestead;
  const variant = estate.props.find((p) => p.kind === "ground").variant;
  const material = surfaceAt(estate, variant);
  const ground = fieldModel("ground", variant, { estate }, clock);
  assert.equal(ground.children.length, 2);
  const bank = ground.children[1].geometry;
  const p = bank.attributes.position;
  const triangles = (ground.children[0].geometry.index.count + bank.index.count) / 3;
  assert(triangles < 95000);
  maxTriangles = Math.max(maxTriangles, triangles);
  for (const a of Object.values(bank.attributes)) assert(a.array.every(Number.isFinite));
  // Check the vertical separation of the last footfall from sill and walls.
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i) - home.porch.x) < 1.25 && p.getZ(i) >= home.porch.z)
      assert(p.getY(i) < 0.03);
  }
  const goals = [home.porch, ...home.forage];
  for (const goal of goals) {
    assert(material.sample(goal.x, goal.z).bare > 0.5);
    for (const [w, h] of [[320, 568], [390, 780], [568, 320], [1280, 720], [2560, 1080]]) {
      const cam = framePlay(w, h, camera, w < 680);
      const [x, , z] = focusOn(goal, cam, home);
      for (const y of [0, 1.85]) {
        const screenY = (goal.z - z) * Math.sin(angle) - y * Math.cos(angle);
        assert(Math.abs(goal.x - x) < cam.right * 0.75);
        assert(Math.abs(screenY) < cam.top * 0.75);
        projections++;
      }
    }
  }
  ground.traverse(o => o.geometry?.dispose());
}
console.log(JSON.stringify({ sites: 18, projections, maxTriangles }));
