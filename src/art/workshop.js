import { treatment } from "./relief.js";
import { parameters, surfaces } from "./surfaces.js";
import { Box3, Vector3 } from "../vendor/three.js";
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
  let data, keys, light, finish;
  const cache = new Map(),
    edits = new Map();
  let finishes;
  function make({ id, index, family }) {
    const controls = edits.get(id + index) ?? finishes[id].controls;
    const enabled=light && (light.approval.scope==="valley" ||
      (id==="keeper"||id==="barn") && index===light.approval[id]);
    const root =
      family === "actor"
        ? figure(id, index, enabled?light:null)
        : family === "scenery"
          ? scenery(id, index, enabled?{...controls,light}:controls)
          : fieldModel(id, index, data, clock);
    if(enabled&&finish)finish(root,id,index,family);
    root.scale.set(controls.width, controls.height, controls.width);
    if (controls.exposure !== 1) {
      // Never modify a material shared by another recipe.
      root.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.material.color) return;
        mesh.geometry = mesh.geometry.clone();
        const color = mesh.geometry.attributes.color;
        if (!color) return;
        for (let i = 0; i < color.count; i++) {
          color.setXYZ(
            i,
            color.getX(i) * controls.exposure,
            color.getY(i) * controls.exposure,
            color.getZ(i) * controls.exposure,
          );
        }
      });
    }
    return root;
  }
  function forget(root) {
    root.traverse((m) => {
      m.geometry?.dispose();
      m.skeleton?.dispose();
      if (m.material?.userData?.orchardLocal) m.material.dispose();
    });
  }
  function release() {
    for (const root of cache.values()) forget(root);
    cache.clear();
  }
  const operation = {
    id: "orchard.sculpt",
    version: "1",
    revision: "first-light-6",
    pure: false,
    inputs: { collection: "object", finishes: "object" },
    outputs: { manifest: "object" },
    execute({ collection, finishes: palette }) {
      release();
      finishes = palette;
      edits.clear();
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
      if(light?.release && Object.keys(manifest).length!==light.release.models)
        throw Error("realism-release / count changed");
      return { manifest };
    },
  };
  return {
    configure(plan){light=plan;finish=plan.materials?treatment(plan,clock):null},
    operation,
    operations: [surfaces, operation],
    // Edits affect a single local preview. Never invalidate a gameplay receipt
    // or silently resize an obstacle in an active expedition.
    edit(id, index, values = {}) {
      const key = id + index;
      if (!keys.has(key)) throw Error("Unknown recipe " + key);
      const controls = parameters(id, { ...finishes[id].controls, ...values });
      if (cache.has(key)) forget(cache.get(key));
      cache.delete(key);
      edits.set(key, controls);
      return this.inspect(id, index);
    },
    inspect(id, index) {
      const key = id + index,
        root = this.copy(key),
        recipe = keys.get(key);
      const signature = measure(root);
      const b = new Box3().setFromObject(root, true);
      const parts = [];
      root.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        const g = mesh.geometry,
          m = mesh.material;
        const d = {
          name: mesh.name || m.name || id,
          kind: m.type,
          triangles: (g.index?.count ?? g.attributes.position.count) / 3,
        };
        if (g.userData.leanCount) d.leanTriangles = g.userData.leanCount / 3;
        if (m.roughness !== undefined) d.roughness = m.roughness;
        if (m.metalness !== undefined) d.metalness = m.metalness;
        parts.push(d);
      });
      const sockets = (root.userData.fruitSockets ?? []).map((v) =>
        new Vector3(...v).multiply(root.scale).toArray(),
      );
      const placements =
        data.estate.props
          ?.filter((p) => p.kind === id && p.variant === index)
          .map((p) => [p.x, p.z]) ?? [];
      const meta = {
        ...recipe,
        ...signature,
        source: operation.revision,
        profile: finishes[id].material,
        controls: { ...(edits.get(key) ?? finishes[id].controls) },
        bounds: { min: b.min.toArray(), max: b.max.toArray() },
        size: b.getSize(new Vector3()).toArray(),
        sockets,
        parts,
        placements,
        seed: data.estate.seed,
      };
      root.getObjectByName("actor-surface")?.skeleton?.dispose();
      return meta;
    },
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
