// Exercise production input and presentation at both cadences without WebGL.
// Set ORCHARD_FIXTURES and FOG_FIXTURES to empty folders before running npm test.
import {createOrchardGame} from "../src/game.js";
import {workshop} from "../src/art/workshop.js";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";

const results = [];
for (const scene of ["porch", "siege", "deep-fight"]) {
  const porch = scene === "porch";
  const root = porch ? process.env.FOG_FIXTURES : process.env.ORCHARD_FIXTURES;
  const save = readFileSync(join(root, scene + ".json"), "utf8");
  let previous;
  for (const hz of [30, 60]) {
    const slots = new Map([["zombieOrchard.2.1", save], ["orchard.latest", "[1]"]]);
    const storage = {
      getItem: k => slots.get(k) ?? null,
      setItem: (k, v) => slots.set(k, v),
      removeItem: k => slots.delete(k)
    };
    const g = await createOrchardGame({storage, studio:workshop({value:0}), firstLight:true, fx:true});
    assert(g.act("load", 1));
    const dt = 1 / hz, times = [];
    let peak = 0;
    for (let i = 0; i < 6 * hz; i++) {
      assert.equal(g.route, "active-session");
      const input = {z:porch && i < 2*hz ? 1 : 0, x:porch && i >= 3*hz ? -1 : 0, attack:!porch};
      const t = performance.now();
      g.step(dt, input);
      const view = g.presentation();
      g.particles();
      g.preview();
      void g.compact;
      times.push(performance.now() - t);
      peak = Math.max(peak, view.pests.length);
    }
    const state = g.snapshot()["active-session"];
    if (previous) assert.deepEqual(state, previous);
    previous = state;
    if (!porch) assert(peak > 0, scene);
    times.sort((a, b) => a - b);
    const ms = p => +times[Math.ceil(times.length*p)-1].toFixed(3);
    results.push({scene, hz, n:times.length, peak, p50:ms(.5), p95:ms(.95), p99:ms(.99),
      max:ms(1), overBudget:times.filter(x => x > 1000/hz).length});
  }
}
console.log(JSON.stringify(results));
