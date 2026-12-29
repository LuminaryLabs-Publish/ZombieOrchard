// The clock changes where the existing Run is simulated. It never owns a
// second campaign, wallet, reward ticket, ward countdown or dusk transition.
import { buildFloor, depthOperations } from "./depths.js";

function operation(name, inputs, result, run) {
  return {
    id: "orchard." + name, version: "1", pure: true,
    inputs: Object.fromEntries(inputs.map(k => [k, "object"])),
    outputs: { [result]: "object" },
    execute: inputs => ({ [result]: run(inputs) }),
  };
}
export const improvements = { temperdeep: "blade", brace: "brace", rune: "rune" };
const descriptions = {
  temperdeep: ["Hone the blade", "All weapons gain 1 damage above and below ground."],
  brace: ["Brace the porch", "The farmhouse takes 10% less damage per level."],
  rune: ["Etch tower bolts", "Each bolt tower gains 1 damage."],
};
export const clockOperations = [
  ...depthOperations,
  operation("threshold", ["brief","watch"], "threshold", ({brief, watch}) => {
    const { door, radius } = brief.mountain;
    if (door !== "porch" || watch.defend !== door || watch.rewardThrough !== 5 ||
        !(radius >= 1 && radius <= 3.5) || watch.last !== 0)
      throw Error("Clock requires an accessible watch entrance");
    return { door, radius, opens: watch.rewardThrough + 1 };
  }),
  operation("wind-clock", ["brief","threshold"], "clock", ({brief, threshold}) => {
    const {price, usesPerDay, recoveryHealth} = brief.mountain;
    if (!Number.isSafeInteger(price) || price < 1 || usesPerDay !== 1 ||
        !Number.isInteger(recoveryHealth) || recoveryHealth < 1 || recoveryHealth > 50)
      throw Error("Invalid clock terms");
    return { ...threshold, price, usesPerDay, recoveryHealth };
  }),
  operation("deep-forge", ["brief"], "forge", ({brief}) =>
    Object.fromEntries(Object.keys(improvements).map(key => {
      const cost = brief.mountain.forge[key];
      if (!Number.isSafeInteger(cost) || cost <= 0) throw Error("Invalid forge price");
      return [key, [...descriptions[key], { [key === "rune" ? "relics" : "ore"]: cost }]];
    }))),
];

export const isMountainItem = id => id === "clock" || Object.hasOwn(improvements, id);
export function mountainOffer(id, watch) {
  return id === "clock"
    ? ["Mountain Clock", "Keep it on this plot. One daylight trip from a mine. Use the porch until you discover one. Daylight stops underground.", {money: watch.clock.price}]
    : watch.forge[id];
}
export function mountainStock(s) {
  if (!s.endless || s.practice || s.dive || s.phase !== "day") return [];
  if (!s.clock) return ["clock"];
  return Object.keys(improvements).filter(id => s[improvements[id]] < 3);
}
export function forge(s, id) {
  if (id === "clock")
    Object.assign(s, {clock:true, clockDay:0, ore:0, relics:0, blade:0, brace:0, rune:0, bestDepth:0});
  else s[improvements[id]]++;
}

export const requestFor = (s, depth) => ({
  seed: s.dive?.portal?.seed ?? s.seed, site: s.voyage.site, day: s.day, depth,
});

// Prepare the *next* floor with the actual registered Sequences while the
// surface or current room runs. No async continuation can mutate the Run.
// A synchronous load or immediate input invokes the very same pure operations.
export function mineHost(n, scenes, verify) {
  let cache;
  const key = r => [r.site, r.seed, r.day, r.depth].join("/");
  async function produce(request, replay = verify) {
    let inputs = { request };
    for (const scene of scenes) {
      const lint = n.sequence.lint(scene, {inputs});
      if (!lint.ok) throw Error(JSON.stringify(lint.diagnostics));
      const result = await n.sequence.run(scene, inputs, {record: true});
      if (replay && JSON.stringify(result.outputs) !==
            JSON.stringify((await n.sequence.reproduce(result.receipt)).outputs))
        throw Error(scene.id + " changed on replay");
      inputs = result.outputs;
    }
    if (replay && JSON.stringify(inputs.floor) !== JSON.stringify(buildFloor(request)))
      throw Error("Runtime dungeon differs from its Sequence");
    return inputs.floor;
  }
  return {
    produce,
    prepare(s) {
      if (!s.endless || !s.clock || s.phase !== "day" ||
          (!s.dive && s.clockDay === s.day)) return;
      const request = requestFor(s, (s.dive?.floor.depth ?? 0) + 1);
      if (cache?.key === key(request)) return;
      const entry = cache = { key: key(request) };
      produce(request).then(floor => { entry.floor = floor; },
        err => { entry.error = err; });
    },
    floor(request) {
      const ready = cache?.key === key(request) ? cache : null;
      if (ready?.error) throw ready.error;
      return ready?.floor ?? buildFloor(request);
    },
  };
}
