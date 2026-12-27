import { figure } from "./figures.js";
import { scenery } from "./scenery.js";
import { fieldModel } from "./field.js";
// Portable summaries go to Sequence. Model handles stay local to the rendering provider.
export function measure(root) {
  let shapes = 0,
    triangles = 0,
    geometry = 2166136261,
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
    for (const v of g.attributes.position.array)
      geometry = Math.imul(geometry ^ Math.round(v * 100), 16777619) >>> 0;
    triangles += (g.index?.count ?? g.attributes.position.count) / 3;
    for (const a of Object.values(g.attributes)) append(a.array);
    if (g.index) append(g.index.array);
    if (m.material.color) append(m.material.color.toArray());
  });
  if (!shapes || !Number.isInteger(triangles) || triangles < 1)
    throw Error("Empty geometry");
  return {
    geometry: geometry.toString(16),
    shapes,
    triangles,
    stamp: stamp.toString(16).padStart(8, "0"),
  };
}

// Compile on demand in play. Audit mode actually builds and fingerprints every
// recipe under Nexus Sequence, without retaining a whole catalog in GPU memory.
export function workshop(clock, { audit = false } = {}) {
  clock.wet ??= { value: 0 };
  let data, keys;
  const cache = new Map();
  function make({ id, index, family }) {
    return family === "actor"
      ? figure(id, index)
      : family === "scenery"
        ? scenery(id, index)
        : fieldModel(id, index, data, clock);
  }
  function release() {
    for (const root of cache.values())
      root.traverse((m) => {
        m.geometry?.dispose();
        m.skeleton?.dispose();
        if (m.material?.userData?.orchardLocal) m.material.dispose();
      });
    cache.clear();
  }
  const operation = {
    id: "orchard.sculpt",
    version: "1",
    revision: "orchard-models-3",
    pure: false,
    inputs: { collection: "object" },
    outputs: { manifest: "object" },
    execute({ collection }) {
      release();
      data = collection;
      keys = new Map();
      const manifest = {};
      for (const { id, family, count } of Object.values(collection.models)) {
        if (!Number.isInteger(count) || count < 1 || count > 100)
          throw Error("Variant count");
        for (let index = 0; index < count; index++) {
          const key = id + index,
            recipe = { id, family, index };
          keys.set(key, recipe);
          manifest[key] = audit
            ? { ...recipe, ...measure(make(recipe)) }
            : recipe;
        }
      }
      return { manifest };
    },
  };
  return {
    operation,
    reset(estate) {
      release();
      data = { ...data, estate };
    },
    size() {
      return cache.size;
    },
    copy(key) {
      if (!keys.has(key)) throw Error("Missing orchard design " + key);
      if (!cache.has(key)) cache.set(key, make(keys.get(key)));
      return cache.get(key).clone(true);
    },
  };
}
