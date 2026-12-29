// Restore each plot in a fresh Nexus host. This driver can use only public actions,
// directional controls and time. The saved states double as browser fixtures.
import { createOrchardGame } from "../src/game.js";
import { target, actions } from "../src/orchard/valley.js";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const slots = new Map();
const storage = {
  getItem: (k) => slots.get(k) ?? null,
  setItem: (k, x) => slots.set(k, String(x)),
  removeItem: (k) => slots.delete(k),
};
const firstLight=process.env.ORCHARD_INTRO==="1";
const boot = () => createOrchardGame({ storage, fx: false, firstLight });
const record = (key, x) => {
  if (process.env.ORCHARD_FIXTURES)
    writeFileSync(
      process.env.ORCHARD_FIXTURES + "/" + key + ".json",
      JSON.stringify(x),
    );
};
const stats = {
  attempts: 0,
  won: 0,
  reloads: 0,
  nights: 0,
  events: {},
  mutants: 0,
  slots: [],
};
let g = await boot();
function act(a, v) {
  assert(
    g.act(a, v),
    a + "/" + v + " / " + g.route + " / " + g.view()?.message,
  );
}
function buy(k) {
  act("exchange");
  act("trade", k);
  act("back");
}
for (let j = 0; j < 35 && stats.won < 19; j++) {
  const v = g.valley,
    plot = 1 + (j % 3),
    seed = 62335 + j;
  stats.attempts++;
  if (!stats.slots.includes(plot)) stats.slots.push(plot);
  act("start", { plot, seed, mode: "gentle", autoSeed: true });
  if(g.opening){
    for(let tick=0;tick<40;tick++)g.step(.25);
    assert.equal(g.view().frame,0);
    assert(!g.opening);
  }
  let s = g.view();
  if(firstLight){
    assert.equal(s.player.z,g.product.estate.homestead.porch.z+g.product.light.site.offset);
    // Leave the gate, take the windfall and reach the heart by the road.
    for(let tick=0;tick<120 && s.player.z<-1.4;tick++)g.step(1/30,{z:1});
    assert(s.picked>=1 && s.player.z>=-1.4);
  }
  assert.equal(s.voyage.site, target(v));
  if (stats.won === 18) assert(s.voyage.year >= 2);
  buy("axe");
  act("interrupt");
  act("save");
  const prior = structuredClone(s);
  g = await boot();
  act("load", plot);
  s = g.view();
  assert.deepEqual(s, prior);
  stats.reloads++;
  const move = (p, range = 1.55) => {
    const x = p.x - s.player.x,
      z = p.z - s.player.z;
    g.step(1 / 30, Math.hypot(x, z) > range ? { x, z, run: true } : {});
  };
  for (let day = 1; day <= 5 && !s.ended; day++) {
    assert.equal(s.day, day);
    if (day > 1) {
      const o = s.itinerary[day - 2];
      for (let i = 0; i < 120; i++) {
        const p = s.player;
        const blocked =
          p.x * o.x + p.z * o.z < 0 && Math.abs(p.x * o.z - p.z * o.x) < 6;
        move(blocked ? { x: o.z ? 3 : p.x, z: o.x ? 3 : p.z } : o, 0.25);
      }
      if (Object.entries(actions[o.kind][0]).every(([k, n]) => s[k] >= n)) {
        if (!stats.events[o.kind]) record(o.kind, s);
        assert(
          Math.hypot(s.player.x - o.x, s.player.z - o.z) < 2.6,
          JSON.stringify([j, day, s.player, o]),
        );
        act("event", "use");
        assert(!g.act("event", "use"), "duplicate payout");
        assert.equal(s.solved[day - 2], o.kind);
        stats.events[o.kind] = (stats.events[o.kind] ?? 0) + 1;
      }
      if (!s.owned.includes("scythe") && s.money >= 64 && s.scrap >= 2)
        buy("scythe");
      for (let i = 0; i < 55; i++) move({ x: 0, z: 1.4 });
    }
    act("dusk");
    stats.nights++;
    for (let i = 0; i < 3600 && !s.ended && s.phase === "night"; i++) {
      let p = { x: 0, z: 1.4 },
        range = 6;
      for (const e of s.pests) {
        const d = Math.hypot(e.x, e.z);
        if (e.mutant && e.hp === e.max) stats.mutants++;
        if (d < range) {
          range = d;
          p = e;
        }
      }
      move(p);
    }
  }
  assert.equal(g.route, "outcome");
  if (s.ended === "won") {
    stats.won++;
    if (stats.won <= 18)
      record("victory-" + s.voyage.site, { plot, ledger:g.valley, decision:s });
  }
  assert.equal(g.valley.won, stats.won);
  assert.equal(g.valley.tried, j + 1);
  act("journal");
  for (const [i, cost] of [3, 4, 4, 5, 6].entries())
    if (!g.valley.works.includes(i) && g.valley.bank >= cost) act("works", i);
  if (g.valley.roles.includes(2) && g.valley.works.includes(2)) {
    for (const i of [1, 2, 3])
      if (!g.valley.mastery.includes(i) && g.valley.stock >= i * 2)
        act("graft", i);
  }
  if (g.valley.sites[0] === 1 && g.valley.bank >= 3) act("town", 0);
  if (g.valley.sites[0] === 2 && g.valley.bank >= 6) act("town", 0);
  const saved = g.valley;
  g = await boot();
  assert.deepEqual(g.valley, saved);
  if (stats.won === 18) record("restored", saved);
}
const v = g.valley;
assert.equal(stats.won, 19);
assert.equal(v.year, 3);
assert.equal(v.sites.filter(Boolean).length, 18);
assert.equal(v.roles.length, 6);
assert.equal(v.works.length, 5);
assert.equal(v.mastery.length, 3);
assert.equal(v.sites[0], 3);
assert(stats.mutants > 0);
delete stats.mutants;
console.log(
  JSON.stringify(
    {
      ...stats,
      mutations: true,
      restored: 18,
      year: v.year,
      roles: v.roles,
      facilities: v.works,
      cultivars: v.mastery,
    },
    null,
    2,
  ),
);
