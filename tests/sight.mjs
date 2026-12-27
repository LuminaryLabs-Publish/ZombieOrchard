// Project every ridge vertex along the actual play camera. We test the minimum
// and maximum center/depth/scaling risk across a reproducible 512-seed sample.
import { plant } from "../src/orchard/factory.js";
import { createOrchardGame } from "../src/game.js";
import { fieldModel } from "../src/art/field.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const g = await createOrchardGame({ fx: false });
const brief = JSON.parse(readFileSync("src/orchard/brief.json"));
const { models, camera } = g.product;
const slope = 1 / Math.tan((camera.elevation * Math.PI) / 180);
const variants = new Map();
let minimum = Infinity,
  visits = 0,
  exposed = 0,
  first = -1;
for (let seed = 0; seed < 512; seed++) {
  const { estate } = plant.execute({
    brief: { ...brief, seed, site: seed % 18 },
    models,
  });
  for (const p of estate.props) {
    if (p.kind !== "hill" || p.z < 0) continue;
    visits++;
    if (!variants.has(p.variant))
      variants.set(
        p.variant,
        fieldModel("hill", p.variant, { estate }, { value: 0 }).children[0]
          .geometry.attributes.position.array,
      );
    const v = variants.get(p.variant),
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    let near = Infinity;
    for (let i = 0; i < v.length; i += 3) {
      const x = p.x + (c * v[i] + s * v[i + 2]) * p.scale;
      if (Math.abs(x) > 18) continue;
      near = Math.min(
        near,
        p.z + (c * v[i + 2] - s * v[i] - v[i + 1] * slope) * p.scale,
      );
    }
    if (near <= 14.5) {
      if (first < 0) first = seed;
      exposed++;
    }
    minimum = Math.min(near, minimum);
  }
}
console.log(
  JSON.stringify({
    seeds: 512,
    variants: variants.size,
    visits,
    minimum,
    exposed,
    first,
  }),
);
assert.equal(variants.size, 60);
assert.equal(exposed, 0);
