// Orchard.pure Sequence operations deliver portable transforms, never meshes.
// The legacy operation is injected so that old saves keep the original random
// stream, prop order and fruit indexing even as new land generation evolves.
import { surveyFarm, routeFarm, plantRows, decorate, mix } from "./estate.js";
import { farm, groundHeight, lanes } from "./land.js";
import { settleGates } from "./gates.js";
function operation(name, inputs, key, fn) {
  return {
    id: "orchard." + name,
    version: "1",
    pure: true,
    inputs: Object.fromEntries(inputs.map((s) => [s, "object"])),
    outputs: { [key]: "object" },
    execute: (args) => ({ [key]: fn(args) }),
  };
}

function fitBuildings(routed, models) {
  if (!routed.land) return routed;
  const props = [],
    counts = {};
  function place(kind, x, z, yaw = 0, scale = 1) {
    if (!models[kind]) throw Error("Missing orchard model " + kind);
    const id = kind + "-" + (counts[kind] = (counts[kind] ?? 0) + 1);
    const y = groundHeight(routed, x, z);
    props.push({ id, kind, x, y, z, yaw, scale });
  }
  // Align the local entrance (+Z, 3 m from the root) to the northern apron.
  const apron = routed.land.apron;
  place("barn", apron[0], apron[1] - 3 * farm.barnScale, 0, farm.barnScale);
  place("heart", 0, 0);
  place("ground", 0, 0);
  place("grass", 0, 0);
  for (const side of [-1, 1]) {
    // Three metre panels meet at their end posts. A whole panel is omitted
    // in the middle of each wall, centered on the gate's actual route.
    for (let i = -6; i <= 6; i++) if (i) place("fence", i * 3, side * farm.railZ);
    for (let i = -4; i <= 4; i++)
      if (i) place("fence", side * farm.railX, i * 3, Math.PI / 2);
    for (const end of [-1, 1]) {
      place("lantern", end * 1.72, side * 14.48, side > 0 ? Math.PI : 0, 0.83);
      place("lantern", side * 18.94, end * 1.78, (-side * Math.PI) / 2, 0.83);
    }
    for (let i = 0; i < 4; i++)
      place(
        "crate",
        side * (9.4 + 1.15 * (i % 2)),
        -16.42 - Math.floor(i / 2) * 1.12,
        (i - 1.5) * 0.06,
        0.92,
      );
    for (let i = 0; i < 5; i++)
      place("pumpkin", side * (5.5 + i * 1.21), 14.18, 0.71 * i, 0.68);
  }
  return { ...routed, props };
}

function fitTrees(lot, models) {
  const orchard = plantRows(lot);
  if (!lot.land) return orchard;
  const diameter = models.tree.bounds.max[0] * 2;
  const props = orchard.props.slice();
  for (const [i, t] of orchard.trees.entries()) {
    let nearest = 100;
    for (const q of orchard.trees)
      if (q !== t) {
        const d = (q.x - t.x) ** 2 + (q.z - t.z) ** 2;
        if (d < nearest) nearest = d;
      }
    const seed = mix(lot.seed, i + 121);
    // Keep mature crown envelopes from cutting into one another in dense
    // rows. The ground footprint is always the simulation's full 53 cm.
    const scale = Math.min(
      0.89 + (seed % 17) * 0.009,
      (Math.sqrt(nearest) - 0.05) / diameter,
    );
    props.push({
      id: "tree-" + i,
      kind: "tree",
      x: t.x,
      z: t.z,
      y: groundHeight(orchard, t.x, t.z),
      scale,
      yaw: (seed / 4294967296) * Math.PI * 2,
    });
  }
  return { ...orchard, props };
}

function habitat(plot, brief, models) {
  const props = plot.props.slice(),
    edge = [],
    track = lanes(plot.routes);
  const cast = (kind, x, z, scale, yaw, y = groundHeight(plot, x, z)) => {
    props.push({ id: kind + "-" + props.length, kind, x, y, z, scale, yaw });
  };
  const rand = (i) => mix(plot.seed, 639 + i) / 4294967296;
  const [X, Z] = brief.extent;
  // Retain the safety setback for every ridge variant. Foreground pines also
  // have to clear the southern projection of the orthographic play camera.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const base = side * 100 + 3 * i;
      cast(
        "hill",
        i * 10 - 45,
        side * ((side > 0 ? 54 : 33) + rand(base) * 9),
        1 + rand(base + 1) * 2,
        rand(base + 2),
        0,
      );
    }
    // Keep rocks grouped near the margins of the field. Vary the heights,
    // but leave approaches empty and daub a damp bank only where water runs.
    for (let i = 0; i < 80; i++) {
      const n = side * 480 + 5 * i;
      const x = side * (X + 2.6 + rand(n) * 3.9),
        z = rand(n + 1) * 29 - 14.5;
      const scale = 0.42 + 0.61 * rand(n + 2),
        r = scale * 0.88;
      if (Math.abs(z) < 2 + r || !track(x, z, r)) continue;
      if (edge.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (r + t.r) ** 2))
        continue;
      edge.push({ x, z, r });
      cast(i % 6 ? "stone" : "pumpkin", x, z, scale, rand(n + 3) * 6.28);
    }
    for (let i = 0; i < 98; i++) {
      const n = side * 997 + 4 * i;
      const x = side * (i < 56 ? X + 7.4 + rand(n) * 10 : rand(n) * 25);
      const z =
        i < 56
          ? rand(n + 1) * 51 - 25.5
          : (i % 2 === 0 ? -1 : 1) * (Z + 14 + rand(n + 1) * 6);
      const scale = 0.77 + rand(n + 2) * 1.05,
        r = scale * 1.27;
      if (
        Math.abs(z) < 2.1 + r ||
        edge.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (r + t.r) ** 2)
      )
        continue;
      edge.push({ x, z, r });
      cast("pine", x, z, scale, rand(n + 3) * Math.PI * 2);
    }
  }
  // Exclude props planted into the field from clump generation. A simple
  // spatial circle per root is sufficient even on the cheap draw range.
  const roots = props
    .filter((p) =>
      ["tree", "crate", "lantern", "stone", "pumpkin"].includes(p.kind),
    )
    .map((p) => [p.x, p.z, p.kind === "tree" ? 0.42 : p.scale * 0.68]);
  return decorate(
    {
      ...plot,
      props,
      extent: brief.extent,
      palette: brief.palette,
      habitat: {
        roots,
        verge: 0.14,
        swale: plot.land.saturation,
        seed: mix(plot.seed, 89),
      },
    },
    models,
  );
}

export function farmStages(legacy) {
  return [
    operation("land", ["brief"], "survey", ({ brief }) => surveyFarm(brief)),
    operation("routes", ["survey"], "routed", ({ survey }) =>
      routeFarm(survey),
    ),
    operation("fit", ["routed", "models"], "lot", ({ routed, models }) =>
      fitBuildings(routed, models),
    ),
    operation("rows", ["lot", "models"], "plot", ({ lot, models }) =>
      fitTrees(lot, models),
    ),
    operation(
      "habitat",
      ["plot", "brief", "models"],
      "estate",
      ({ plot, brief, models }) =>
        plot.land
          ? habitat(plot, brief, models)
          : legacy.execute({ brief, models, plot }).estate,
    ),
    operation("gates", ["estate"], "estate", ({ estate }) =>
      settleGates(estate, groundHeight),
    ),
  ];
}

// A synchronous host step cannot await a Sequence. Use exactly the same
// operations and bindings, including old generators. verifyEstate compares
// the two complete results through the pinned runtime's receipt API.
export function buildFarm(stages) {
  return operation(
    "plant",
    ["brief", "models"],
    "estate",
    ({ brief, models }) => {
      const [land, routes, fit, rows, habitat, gates] = stages;
      const { survey } = land.execute({ brief });
      const { routed } = routes.execute({ survey });
      const { lot } = fit.execute({ routed, models });
      const { plot } = rows.execute({ lot, models });
      const { estate } = habitat.execute({ plot, brief, models });
      return gates.execute({ estate }).estate;
    },
  );
}
