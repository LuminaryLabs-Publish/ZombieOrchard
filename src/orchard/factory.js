import { standard, ACTIVE } from "./watch.js";
import { farmStages, buildFarm } from "./assembly.js";
import { decorate } from "./estate.js";
import * as N from "../vendor/nexus.js";
export function random(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
const forms = {
  id: "orchard.forms",
  version: "1",
  pure: true,
  inputs: { brief: "object" },
  outputs: { models: "object", light: "object", burst: "object" },
  execute({ brief }) {
    const models = {};
    for (const [family, entries] of Object.entries(brief.families))
      for (const [id, [w, h, d, count]] of Object.entries(entries)) {
        if (
          ![w, h, d].every((v) => Number.isFinite(v) && v > 0) ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 100 ||
          Object.hasOwn(models, id)
        )
          throw Error("Invalid family " + id);
        models[id] = {
          id,
          family,
          count,
          bounds: { min: [-w / 2, 0, -d / 2], max: [w / 2, h, d / 2] },
        };
      }
    return { models, light: brief.sun, burst: brief.burst };
  },
};
const legacy = {
  id: "orchard.plant",
  version: "1",
  pure: true,
  inputs: { brief: "object", models: "object" },
  outputs: { estate: "object" },
  execute({ brief, models, plot }) {
    const rand = random(brief.seed),
      trees = [],
      props = [],
      [X, Z] = brief.extent;
    function add(kind, x, z, scale = 1, yaw = 0, y = 0) {
      if (!models[kind]) throw Error("Missing model " + kind);
      // Orthographic play looks north. South ridges and pines can project
      // over the usable rows even if their bases are well beyond the fence.
      // Allow the full rotated footprint and projected height at max scale.
      if (kind === "pine" && z > 21 && Math.abs(x) < 23) z = Math.max(z, 28);
      if (kind === "pine" && Math.abs(x) > 20 && Math.abs(x) < 23)
        x = 23 * Math.sign(x);
      props.push({
        kind,
        x,
        z,
        y,
        scale,
        yaw,
        variant: Math.floor(rand() * models[kind].count),
      });
    }
    const layout = brief.site == null ? null : plot;
    if (layout) {
      for (const t of layout.trees) {
        trees.push(t);
        add("tree", t.x, t.z, 0.85 + rand() * 0.18, rand() * 6.28);
      }
    } else
      for (let i = -4; i <= 4; i++)
        for (let j = -3; j <= 3; j++) {
          const x = i * brief.spacing[0],
            z = j * brief.spacing[1];
          if (Math.hypot(x, z) < brief.clearing || (Math.abs(x) < 1 && j < 0))
            continue;
          const t = { x: x + rand() * 0.55 - 0.28, z: z + rand() * 0.6 - 0.3 };
          trees.push(t);
          add("tree", t.x, t.z, 0.78 + rand() * 0.28, rand() * 6);
        }
    add("barn", 3, -20, 1.22, -0.13);
    add("heart", 0, 0);
    add("ground", 0, 0);
    add("grass", 0, 0);
    for (let side of [-1, 1]) {
      for (let i = -6; i <= 6; i++)
        if (Math.abs(i) > 1) add("fence", i * 3, side * (Z + 1));
      for (let i = -4; i <= 4; i++)
        if (i) add("fence", side * (X + 1), i * 3, 1, Math.PI / 2);
      for (const s of [-1, 1]) {
        add("lantern", side * 4.5, s * (Z + 0.9));
        add("lantern", side * (X + 0.9), s * 1.5);
        add("pumpkin", side * 4.9, s * 14.5, 1.3);
      }
      for (let i = 0; i < 50; i++) {
        const x = rand() * 68 - 34,
          z = rand() * 58 - 29;
        if (
          (Math.abs(x) > 20 || Math.abs(z) > 21) &&
          !(x > -6 && x < 13 && z < -14 && z > -25)
        )
          add("pine", x, z, 0.7 + rand() * 1.15, rand() * 6);
        add(
          i % 4 === 0 ? "pumpkin" : "stone",
          side * (20.3 + rand() * 3),
          rand() * 29 - 14,
          0.5 + rand(),
          rand() * 6,
        );
      }
      for (let i = 0; i < 10; i++) {
        add(
          "hill",
          i * 10 - 45,
          side * ((side > 0 ? 54 : 33) + rand() * 9),
          1 + rand() * 2,
          rand(),
        );
        add("pine", side * (23 + rand() * 4), i * 5 - 24, 1.8, rand() * 6);
      }
    }
    for (let i = 0; i < 8; i++) {
      add(
        "crate",
        -3.75 - (i % 3) * 1.22,
        -16.1 - Math.floor(i / 3) * 1.25,
        0.95,
        i * 0.14,
      );
      add("pumpkin", 6 + i * 1.18, -14.15, 0.64 + rand() * 0.22, i);
    }
    const estate = {
      ...layout,
      seed: brief.seed,
      biome: layout?.biome || "old",
      trees,
      props,
      extent: brief.extent,
      palette: brief.palette,
    };
    return { estate: decorate(estate, models) };
  },
};
const stages = farmStages(legacy);
export const plant = buildFarm(stages);
export function createCore(extra = [], operations = []) {
  const kits = [
    N.createSpatialKit(),
    N.createWorldDomain({ childDomains: false }),
    N.createVectorMathKit(),
    N.createSimulationKit(),
    N.createParticleSystemKit({ tickSeconds: 1 / 30, maxParticles: 1024 }),
    N.createObjectRegistryKit(),
    N.createActorRegistryKit(),
    N.createAssetRegistryKit(),
    N.createCameraKit(),
    N.createMaterialDescriptorKit(),
    N.createLightingDescriptorKit(),
    N.createInteractionKit(),
    N.createPresentationKit({ config: { badge: "orchard", compact: 680 } }),
    N.createDiagnosticsKit(),
    N.createHostCapabilityKit(),
    ...N.createRenderDomain(),
    ...N.createPhysicsDomain(),
    N.createPolicyKit(),
    N.createComputeKit(),
    N.defineRuntimeKit({
      id: "orchard-production",
      operations: [forms, ...stages, plant, ...operations],
    }),
    ...extra,
  ];
  return N.createEngine({ kits });
}
export async function produce(engine, document, brief, verify = false) {
  const { n } = engine;
  const report = n.sequence.lint(document, { inputs: { brief } });
  if (!report.ok) throw Error(JSON.stringify(report.diagnostics));
  const { outputs, receipt } = await n.sequence.run(
    document,
    { brief },
    { record: true },
  );
  if (
    verify &&
    JSON.stringify((await n.sequence.reproduce(receipt)).outputs) !==
      JSON.stringify(outputs)
  )
    throw Error("Factory reproduction mismatch");
  const { models, estate, sun, burst } = outputs;
  n.asset.registerProvider({
    id: "orchard",
    async load(a) {
      return { portable: models[a.id] };
    },
  });
  for (const m of Object.values(models)) {
    n.asset.registerAsset({ id: m.id, type: "json", providerId: "orchard" });
    await n.asset.request(m.id);
    n.object.register({
      id: m.id,
      objectType: m.family,
      bounds: m.bounds,
      groundAnchor: [0, 0, 0],
    });
    if (m.family === "actor")
      n.actor.register({ id: m.id, kind: m.id, embodimentId: m.id });
  }
  n.world.setDescriptor("orchard", "layout", estate);
  n.lightingDescriptions.setDescriptor("sun", "key", sun);
  n.materialDescriptions.setDescriptor("orchard", "palette", estate.palette);
  n.camera.setDescriptor("view", "play", {
    span: 17.5,
    compactSpan: 18.5,
    elevation: 52,
  });
  n.physics.setDescriptor("collision", "radii", {
    trunk: 0.53,
    shrine: 1.25,
    structure: 1.04,
  });
  n.policy.setDescriptor("budget", "wave", {
    live: standard.live,
    watch: ACTIVE,
    structures: 10,
    hands: 3,
  });
  n.render.setDescriptor("quality", "tiers", { high: 1.6, low: 1 });
  return {
    models: Object.fromEntries(
      Object.keys(models).map((id) => [id, n.asset.getValue(id)]),
    ),
    estate: n.world.getDescriptors("orchard").layout,
    sun: n.lightingDescriptions.getDescriptors("sun").key,
    palette: n.materialDescriptions.getDescriptors("orchard").palette,
    camera: n.camera.getDescriptors("view").play,
    quality: n.render.getDescriptors("quality").tiers,
    burst,
    receipt,
  };
}
