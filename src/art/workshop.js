import { figure } from "./figures.js";
import { scenery } from "./scenery.js";
import { fieldModel } from "./field.js";
// Portable summaries go to Sequence. Model handles stay local to the rendering provider.
function measure(root) {
  let shapes = 0,
    triangles = 0,
    stamp = 2166136261;
  function append(data) {
    for (const n of data) {
      if (!Number.isFinite(n)) throw Error("Nonfinite model component");
      stamp = Math.imul(stamp ^ Math.round(n * 1e5), 16777619) >>> 0;
    }
  }
  root.updateMatrixWorld(true);
  root.traverse((m) => {
    append(m.matrixWorld.elements);
    if (!m.isMesh) return;
    shapes++;
    const g = m.geometry;
    triangles += (g.index?.count ?? g.attributes.position.count) / 3;
    for (const a of Object.values(g.attributes)) append(a.array);
    if (g.index) append(g.index.array);
    if (m.material.color) append(m.material.color.toArray());
  });
  if (!shapes || !Number.isInteger(triangles) || triangles < 1)
    throw Error("Empty geometry");
  return { shapes, triangles, stamp: stamp.toString(16).padStart(8, "0") };
}
export function workshop(clock) {
  const cache = new Map();
  const operation = {
    id: "orchard.sculpt",
    version: "1",
    revision: "orchard-models-1",
    pure: false,
    inputs: { collection: "object" },
    outputs: { manifest: "object" },
    execute({ collection }) {
      const staged = new Map(),
        manifest = {};
      for (const { id, family, count } of Object.values(collection.models)) {
        if (!Number.isInteger(count) || count < 1 || count > 20)
          throw Error("Variant count");
        for (let index = 0; index < count; index++) {
          const key = id + index;
          const model =
            family === "actor"
              ? figure(id, index)
              : family === "scenery"
                ? scenery(id, index)
                : fieldModel(id, index, collection, clock);
          manifest[key] = measure(model);
          staged.set(key, model);
        }
      }
      cache.clear();
      for (const [key, model] of staged) cache.set(key, model);
      return { manifest };
    },
  };
  return {
    operation,
    copy(key) {
      return cache.get(key).clone(true);
    },
  };
}
