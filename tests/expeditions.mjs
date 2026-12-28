// Long-run test uses the exact fixed-tick season system directly. Full Nexus host tests
// cover the event bus, scheduling, saves and animation separately.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { plant } from "../src/orchard/factory.js";
import {
  Worker,
  isMainThread,
  workerData,
  parentPort,
} from "node:worker_threads";
import {
  newValley,
  depart,
  interact,
  opportunity,
} from "../src/orchard/valley.js";
import { grow, fingerprint, freshSeed } from "../src/orchard/estate.js";
import {
  fresh,
  validateSave,
  advance,
  dusk,
  available,
  trade,
  replenish,
  dist,
} from "../src/orchard/rules.js";
const emit = () => {},
  limits = { structures: 10, hands: 3, live: 18 },
  radii = { trunk: 0.53, shrine: 1.25, structure: 1.04 };
const modes = ["gentle", "standard", "blight"],
  tactics = ["harvest", "fortify", "crew", "combat"];
function play(seed, mode, tactic, field, watch) {
  const v = newValley(),
    w = depart(v, seed % 18);
  const s = fresh(field, seed, mode, w, 1),
    ctx = { field, watch, limits, radii, emit };
  const buy = (id) => trade(s, id, limits, field, emit, watch);
  const step = (x = 0, z = 0) =>
    advance(
      s,
      { x, z, assist: true, auto: tactic !== "combat", run: true },
      ctx,
    );
  function approach(t, reach = 1.6) {
    const x = t.x - s.player.x,
      z = t.z - s.player.z,
      d = Math.hypot(x, z);
    if (d > reach) step(x / d, z / d);
    else step();
  }
  const results = { solved: 0 };
  for (let d = 1; d <= 5 && !s.ended; d++) {
    if (tactic === "fortify" && d === 1) {
      // A future stream bed is reserved even on day one. Walk to the
      // eastern approach before building if the southern pad is flooded.
      if (field.itinerary.some((o) => o.kind === "ford" && o.z === 4)) {
        for (let t = 0; t < 11; t++) step(1, 0);
        for (let t = 0; t < 10; t++) step(0, -1);
      }
      assert(buy("turret"), s.message);
    }
    if (tactic === "crew" && s.hands.length < 3) buy("hire");
    if (tactic === "harvest" || tactic === "crew") {
      const o = opportunity(s);
      if (o) {
        for (let i = 0; i < 100 && dist(o, s.player) > 2; i++) approach(o);
        if (interact(s, "use", emit)) results.solved++;
      }
      for (let i = 0; i < 270; i++) {
        let best = null,
          range = Infinity;
        for (const a of s.fruit)
          if (dist(a, s.player) < range) {
            best = a;
            range = dist(a, s.player);
          }
        if (best) approach(best, 0.35);
        else step();
      }
      if (s.player.hp < 74) buy("heal");
      if (s.heart.hp < 70) buy("repair");
      while (s.apples >= 5 && buy("sell")) {}
      for (let i = 0; i < 90 && dist(s.heart, s.player) > 2.2; i++)
        approach(s.heart);
    }
    if (!s.owned.includes("scythe") && s.money >= 64 && s.scrap >= 4)
      buy("scythe");
    else if (!s.owned.includes("axe") && s.money >= 28) buy("axe");
    if (tactic === "fortify" && s.built.length < 3) buy("turret");
    if (tactic !== "combat" && s.money >= 25 && s.hands.length < 3) buy("hire");
    dusk(s, emit, watch);
    for (let i = 0; i < 3000 && s.phase === "night" && !s.ended; i++) {
      let t = { x: 0, z: 1.4 },
        r = 6;
      for (const e of s.pests) {
        let d = Math.hypot(e.x, e.z);
        if (d < r) {
          r = d;
          t = e;
        }
      }
      approach(t, 1.7);
      if (i === 300 && d === 2 && !s.ended) validateSave(s, field, watch);
    }
    if (s.phase === "night" && !s.ended) break;
  }
  return { ...results, end: s.ended || "stuck", frame: s.frame };
}
function landscapes(N) {
  let min = 100,
    max = 0,
    recent = [],
    sites = Array(6).fill(0),
    repeats = 0;
  for (let i = 0; i < N; i++) {
    const seed = freshSeed(i, i % 18, recent),
      key = fingerprint(seed, i % 18);
    if (recent.includes(key)) repeats++;
    recent = [key, ...recent].slice(0, 10);
    const f = grow(seed, i % 18);
    sites[i % 6]++;
    assert.equal(new Set(f.itinerary.map((o) => o.kind)).size, 4);
    assert(f.itinerary.some((o) => o.kind === "rescue"));
    assert(f.trees.length >= 26);
    min = Math.min(min, f.trees.length);
    max = Math.max(max, f.trees.length);
    for (const t of f.trees) {
      assert(
        Math.hypot(t.x, t.z) >= 5.6 && Math.abs(t.x) < 17 && Math.abs(t.z) < 13,
      );
    }
    assert.deepEqual(f.trees[0], { x: seed & 1 ? 1.7 : -1.7, z: 5.76 });
    if (i % 100 === 0)
      assert.deepEqual(grow(seed, i % 18, 3).trees[0], { x: 0, z: 5.75 });
    if (i % 100 === 0) assert.deepEqual(f, grow(seed, i % 18));
  }
  for (const n of [0, 1, 25, 26, 52, 100]) {
    const s = { fruit: [], rng: 1, serial: 0 };
    replenish(s, { trees: Array.from({ length: n }, (_, x) => ({ x, z: 0 })) });
    assert.equal(s.fruit.length, Math.min(n, 26));
  }
  return { starts: N, regions: sites, minTrees: min, maxTrees: max, repeats };
}
if (isMainThread) {
  const n = +(process.argv[2] || 500),
    workers = Math.min(n, Math.max(1, Math.min(6, Number(process.env.ORCHARD_WORKERS) || 6)));
  const out = Array.from(
    { length: workers },
    (_, i) =>
      new Promise((resolve, reject) => {
        const w = new Worker(new URL(import.meta.url), {
          workerData: { n, i, workers },
        });
        w.on("message", resolve);
        w.on("error", reject);
      }),
  );
  const a = landscapes(n * 100);
  const all = (await Promise.all(out)).flat(),
    groups = {};
  assert.equal(all.length, n * 12);
  for (const r of all) {
    const k = r.mode + "/" + r.tactic,
      g = (groups[k] ??= { won: 0, keeper: 0, heart: 0, stuck: 0 });
    g[r.end]++;
  }
  const stuck = all.filter((r) => r.end === "stuck");
  console.log(
    JSON.stringify(
      {
        worlds: a,
        sessions: all.length,
        ticks: all.reduce((a, r) => a + r.frame, 0),
        resolvedEvents: all.reduce((a, r) => a + r.solved, 0),
        groups,
        stalls: stuck.length,
        examples: stuck.slice(0, 10),
      },
      null,
      2,
    ),
  );
  if (stuck.length) process.exitCode = 1;
} else {
  const all = [];
  const { n, i, workers } = workerData;
  // Use the production estate (including the walkable gate limits) for
  // gameplay. The separate seed sweep above probes the crop generator.
  const { models, watch } = (await createOrchardGame({ fx: false, verify: true })).product;
  const brief = JSON.parse(readFileSync(new URL("../src/orchard/brief.json", import.meta.url)));
  for (let seed = i; seed < n; seed += workers) {
    const field = plant.execute({ brief: { ...brief, seed, site: seed % 18 }, models }).estate;
    assert(field.homestead && field.homestead.forage.length === 3);
    for (const mode of modes)
      for (const tactic of tactics)
        all.push({ seed, mode, tactic, ...play(seed, mode, tactic, field, watch) });
  }
  parentPort.postMessage(all);
}
