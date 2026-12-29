import {pack} from "./cohesion.js";
// Portable motion, camera, weather and contact recipes. No DOM or GPU objects.
function op(name, inputs, output, recipe) {
  return {
    id: "orchard." + name,
    version: "1",
    pure: true,
    inputs: Object.fromEntries(inputs.map((k) => [k, "object"])),
    outputs: { [output]: "object" },
    execute: (data) => ({ [output]: recipe(data) }),
  };
}
export const presentationOperations = [
  op("motion", ["brief"], "strides", ({ brief }) => ({
    walk: 5.25,
    sprint: 8.7,
    step: 1.27,
    blendRate: 14,
    resetMetres: 1.5,
    harvest: 0.38,
    repair: 0.64,
  })),
  op("camera", ["motion"], "focus", ({ motion }) => ({
    enter: 0.12,
    exit: 0.05,
    settle: 0.3,
    close: 0.45,
    open: 0.25,
    zoom: 0.04,
    walkGrain: 0.007,
    sprintGrain: 0.015,
    run: motion.sprint,
    walk: motion.walk,
    follow: 12,
    canopyFade: 9,
  })),
  op("weather", ["brief"], "climate", ({ brief }) => ({
    extent: brief.extent,
    skyTint: brief.sun.color,
    wind: [0.48, 0.19],
    fog: { day: 0.23, rain: 0.48, night: 0.39 },
    rainColor: 0x94c9ee,
  })),
  op("responses", ["brief", "weather"], "effects", ({ brief, weather }) => {
    const recipes = {
      pick: [6, 0xffae3d, 0.72],
      gold: [10, 0xffdd63, 0.83],
      kill: [13, 0xbace4d, 0.86],
      hurt: [6, 0xff5741, 0.68],
      hit: [4, 0xfadf9b, 0.95],
      smash: [21, 0xbaa07a, 0.14],
      build: [11, 0xca9159, 0.46],
      ford: [14, weather.rainColor, 0.22],
      rescue: [9, 0xffce70, 1],
      rot: [10, 0x9cce58, 0.64],
      cut: [13, 0xd0a560, 0.57],
      frost: [14, 0xff9545, 0.26],
      press: [10, 0xe99a26, 0.84],
      ruin: [14, 0xc3a78c, 0.53],
      king: [18, 0xeda149, 0.2],
      won: [30, 0xffce48, 1.4],
      heal: [7, 0xb4ff80, 0.7],
      step: [3, 0xb79a6e, 0.04],
      splash: [5, weather.rainColor, 0.06],
      bolt: [2, 0xffc35c, 1.05],
    };
    for(const [id,{pieces,color,height}] of Object.entries(pack.work))
      recipes[id]=[pieces,parseInt(color.slice(1),16),height];
    return Object.fromEntries(
      Object.entries(recipes).map(([id, [count, color, height]]) => {
        const contact = ["step", "splash"].includes(id),
          fast = contact || id === "bolt";
        const w = contact ? 0.77 : 1.8;
        return [
          id,
          {
            color,
            height,
            size: id === "step" ? 0.055 : id === "splash" ? 0.064 : 0.108,
            emitter: {
              ...brief.burst.emitters[0],
              id,
              count,
              lifetimeTicks: fast ? 8 : pack.work[id]?Math.round(pack.work[id].duration*30):18,
              velocity: {
                min: [-w, fast ? 0.2 : 1, -w],
                max: [w, fast ? 1.25 : 3, w],
              },
            },
          },
        ];
      }),
    );
  }),
];
