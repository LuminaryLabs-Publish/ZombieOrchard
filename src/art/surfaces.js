// Authoring limits are expressed as factors of the approved reference geometry.
// A surface recipe is portable. Texture and material references remain local.
export const offsets = {
  height: [0.86, 1.14],
  width: [0.86, 1.14],
  exposure: [0.68, 1.32],
  spread: [0.81, 1.14],
  fork: [0.91, 1.09],
  taper: [0.83, 1.19],
};
export function parameters(id, values = {}) {
  const inputs = { height: 1, width: 1, exposure: 1 };
  if (id === "tree") Object.assign(inputs, { spread: 1, fork: 1, taper: 1 });
  for (const [name, value] of Object.entries(values)) {
    if (!Object.hasOwn(inputs, name))
      throw new TypeError("Invalid control " + name);
    const [lo, hi] = offsets[name];
    if (!Number.isFinite(value) || value < lo || value > hi)
      throw new RangeError(name + " outside authoring bounds");
    inputs[name] = value;
  }
  return inputs;
}

const profiles = {
  barn: "gambrel slate / weathered siding / house lanterns / brass apple",
  tree: "bark / spur wood / peel / broadleaf",
  pine: "bark / fir sprays",
  stone: "weathered slate / moss",
  pumpkin: "rind / dry vine",
  lantern: "timber / wrought iron / warm glass",
  ford: "bank stone / wet pine / flowing water",
  heart: "fieldstone / brass / lit fruit",
  apple: "waxy peel / leaf / stem",
  bolt: "oak / steel / fletching",
  ground: "soil / gravel / compressed lanes / foothill masonry",
  hill: "strata / mineral / moss",
  grass: "leaf litter / grass blades",
};
export const surfaces = {
  id: "orchard.surfaces",
  version: "1",
  pure: true,
  inputs: { collection: "object" },
  outputs: { finishes: "object" },
  execute({ collection }) {
    const finishes = {};
    for (const { family, id } of Object.values(collection.models)) {
      finishes[id] = {
        material:
          profiles[id] ??
          (family === "actor"
            ? "skin / woven cloth / leather / iron"
            : "wood / iron / brass / stone"),
        controls: parameters(id, collection.style?.[id]),
      };
    }
    return { finishes };
  },
};
