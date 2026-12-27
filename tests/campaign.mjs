import { writeFileSync } from "node:fs";
import { join } from "node:path";
// With an explicit scratch directory, retain real pre-outcome states for browser tests.
function fixture(label, previous) {
  if (process.env.ORCHARD_FIXTURES)
    writeFileSync(
      join(process.env.ORCHARD_FIXTURES, label + ".json"),
      JSON.stringify(previous),
    );
}
// The driver can observe the orchard. All changes go through buttons or timed controls.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { createOrchardGame } from "../src/game.js";

const dt = 1 / 30;
const memory = () => {
  const slots = new Map();
  return {
    getItem: (key) => slots.get(key) ?? null,
    setItem: (key, value) => slots.set(key, String(value)),
    removeItem: (key) => slots.delete(key),
  };
};
const route = {
  exchange: ["timber", "sell", "scrap", "axe", "scythe"],
  construction: ["barricade", "turret", "shed", "mend", "repair"],
  roster: ["hire"],
};
function press(game, action, data) {
  assert.equal(
    game.act(action, data),
    true,
    [game.route, action, data, game.view().message].join(" "),
  );
}
function trade(game, item, shouldPass = true) {
  const menu = Object.keys(route).find((key) => route[key].includes(item));
  press(game, menu);
  const before = game.snapshot()["active-session"];
  assert.equal(
    game.act("trade", item),
    shouldPass,
    item + " " + game.view().message,
  );
  if (!shouldPass) {
    // Rejections may update status text, never the simulation or the ledger.
    const omitNotice = ({ message, note, ...run }) => run;
    assert.deepEqual(omitNotice(game.view()), omitNotice(before));
  }
  if (game.route === menu) press(game, "back");
  assert.equal(game.route, "active-session");
}
function run(game, frames, input) {
  for (let i = 0; i < frames; i++) game.step(dt, input);
}
const newGame = (storage) => createOrchardGame({ storage, fx: false });
const start = (game, options) => press(game, "start", options);
const pref = (game, key, value) => press(game, "pref", { key, value });

async function clockAndStorage() {
  const store = memory();
  const a = await newGame(store),
    b = await newGame();
  assert.equal(a.act("load", 1), false);
  assert.equal(a.act("play", { plot: 4 }), false);
  assert.equal(a.act("play", { mode: "invalid" }), false);
  assert.equal(a.act("play", { seed: NaN }), false);
  press(a, "new");
  start(a, { plot: 2, seed: 53 });
  start(b, { seed: 53 });
  const initial = b.snapshot();
  for (const [x, z] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const controls = { x, z, run: true, collect: true };
    run(a, 120, controls);
    for (let i = 0; i < 240; i++) b.step(dt / 2, controls);
    assert.deepEqual(a.snapshot(), b.snapshot(), "30 and 60 Hz diverged");
    assert.ok(
      Math.abs(a.view().player.x) <= 18 && Math.abs(a.view().player.z) <= 14,
    );
  }
  assert.ok(a.view().picked > 0);
  assert.ok(a.view().player.stamina < 100);
  run(a, 200);
  assert.equal(a.view().player.stamina, 100);
  assert.equal(a.act("trade", "hire"), false);
  for (const menu of [
    "knowledge",
    "construction",
    "inventory",
    "roster",
    "exchange",
    "interrupt",
  ]) {
    press(a, menu);
    const paused = a.snapshot();
    run(a, 12, { x: 1, attack: true });
    assert.deepEqual(a.snapshot(), paused);
    assert.equal(a.act("dusk"), false);
    if (menu === "interrupt") {
      press(a, "settings");
      pref(a, "volume", 0.25);
      run(a, 12);
      press(a, "back");
      assert.equal(a.route, "interrupt");
      press(a, "save");
    }
    press(a, "back");
  }
  const saved = a.snapshot();
  press(a, "title");
  start(a, { plot: 3, mode: "blight", seed: 54 });
  assert.notDeepEqual(a.view().fruit, initial["active-session"].fruit);
  assert.equal(a.read(3).mode, "blight");
  assert.equal(a.read(1), null);
  assert.deepEqual(a.read(2), saved["active-session"]);
  const reloaded = await newGame(store);
  assert.equal(reloaded.settings.volume, 0.25);
  press(reloaded, "saves");
  press(reloaded, "load", 2);
  assert.deepEqual(reloaded.snapshot(), saved);
  assert.equal(reloaded.slot, 2);
  // Compare continuation after an in-flight night save against an uninterrupted game.
  press(reloaded, "dusk");
  run(reloaded, 250, { x: -1 });
  press(reloaded, "interrupt");
  press(reloaded, "save");
  press(reloaded, "back");
  const second = await newGame(store);
  press(second, "load", 2);
  for (const game of [reloaded, second])
    run(game, 120, { z: 1, run: true, attack: true });
  assert.deepEqual(reloaded.snapshot(), second.snapshot());
  for (const data of [
    "{",
    "{}",
    '{"version":1}',
    JSON.stringify({ ...saved["active-session"], player: null }),
  ]) {
    store.setItem("zombieOrchard.2.1", data);
    assert.equal(second.read(1), null);
  }
  const denied = () => {
    throw Error("Storage blocked");
  };
  const local = await newGame({
    getItem: denied,
    setItem: denied,
    removeItem: denied,
  });
  start(local);
  run(local, 5);
  press(local, "interrupt");
  assert.equal(local.act("save"), false);
  assert.equal(local.view().frame, 5);
}
async function market() {
  const game = await newGame(memory());
  start(game);
  trade(game, "sell", false);
  trade(game, "scythe", false);
  trade(game, "timber");
  trade(game, "scrap");
  assert.equal(game.view().money, 18);
  assert.equal(game.view().wood, 17);
  assert.equal(game.view().scrap, 5);
  trade(game, "shed");
  trade(game, "shed", false);
  trade(game, "barricade", false);
  assert.equal(game.view().built[0].kind, "shed");
  press(game, "title");
  start(game);
  trade(game, "hire");
  run(game, 1150);
  const runState = game.view();
  assert.ok(runState.picked >= 10 && runState.pressure > 0);
  const wallet = runState.money,
    apples = runState.apples;
  trade(game, "sell");
  assert.equal(runState.money, wallet + 18);
  assert.equal(runState.apples, apples - 5);
  while (runState.apples >= 5) trade(game, "sell");
  trade(game, "axe");
  trade(game, "axe", false);
  assert.equal(runState.tool, "axe");
  press(game, "inventory");
  assert.equal(game.act("equip", "scythe"), false);
  press(game, "equip", "branch");
  assert.equal(runState.tool, "branch");
  press(game, "equip", "axe");
  press(game, "back");
  press(game, "title");
  start(game);
  trade(game, "turret");
  press(game, "dusk");
  const tower = game.view().built[0];
  assert.equal(tower.kind, "turret");
  run(game, 450);
  assert.ok(game.view().kills > 0);
  assert.ok(tower.cool > 0 || tower.yaw !== 0);
  press(game, "title");
  start(game, { seed: 1 }); // South approach contacts the wall at the player start.
  pref(game, "assist", false);
  trade(game, "barricade");
  trade(game, "mend", false);
  press(game, "dusk");
  for (
    let i = 0;
    i < 700 && game.view().built[0].hp === game.view().built[0].max;
    i++
  )
    game.step(dt);
  trade(game, "mend");
  assert.equal(game.view().built[0].hp, game.view().built[0].max);
  press(game, "title");
  start(game, { seed: 1 });
  trade(game, "hire");
  run(game, 1050);
  press(game, "dusk");
  const s = game.view();
  for (let i = 0; i < 1200 && (s.heart.hp === 100 || s.player.hp === 100); i++)
    game.step(
      dt,
      s.player.hp < 100 && s.player.x < 9 ? { x: 1, run: true } : {},
    );
  const hp = s.player.hp,
    heart = s.heart.hp;
  assert.ok(hp < 100 && heart < 100);
  press(game, "heal");
  trade(game, "repair");
  assert.equal(s.player.hp, Math.min(100, hp + 35));
  assert.equal(s.heart.hp, Math.min(100, heart + 30));
}

async function defeatAndRetry() {
  const storage = memory(),
    game = await newGame(storage);
  start(game, { plot: 3 });
  const first = game.snapshot();
  run(game, 1510);
  assert.equal(
    game.view().phase,
    "night",
    "day timer must advance automatically",
  );
  const threats = game.view().remaining + game.view().pests.length;
  assert.equal(game.act("dusk"), false);
  let previous;
  for (let i = 0; i < 1800 && !game.view().ended; i++) {
    if (process.env.ORCHARD_FIXTURES) previous = structuredClone(game.view());
    game.step(dt);
  }
  fixture("heart", previous);
  assert.equal(game.route, "outcome");
  assert.equal(game.view().ended, "heart");
  assert.equal(game.read(3), null);
  start(game, { plot: 3, retry: true });
  const retry = game.snapshot();
  assert(retry["active-session"].practice);
  assert.deepEqual(
    { ...retry["active-session"], practice: false },
    first["active-session"],
  );
  assert.deepEqual(retry["orchard-world"], first["orchard-world"]);
  assert.equal(retry.valley.tried, 1);
  press(game, "title");
  start(game, { mode: "blight", seed: 1 });
  pref(game, "assist", false);
  run(game, 5, { z: 1 });
  press(game, "dusk");
  assert.ok(game.view().remaining > threats);
  run(game, 1200);
  assert.equal(game.route, "outcome");
  assert.equal(game.view().ended, "keeper");
  assert.ok(game.view().heart.hp > 0);
  press(game, "title");
  start(game, { mode: "gentle" });
  press(game, "dusk");
  run(game, 2, { attack: true });
  assert.ok(game.view().player.swing > 0);
  assert.equal(game.view().mode, "gentle");
  assert.ok(game.view().pests.length);
}

async function campaign(harvest = false) {
  const storage = memory(),
    game = await createOrchardGame({ storage, verify: true });
  const waves = [],
    enemies = new Set(),
    times = [];
  start(game, { mode: "standard", seed: 9182 });
  const s = game.view();
  if (harvest) {
    trade(game, "hire");
    run(game, 1200);
    assert.ok(s.picked >= 5);
    const money = s.money;
    while (s.apples >= 5) trade(game, "sell");
    assert(s.money > money);
  }
  trade(game, "axe");
  const startTime = performance.now();
  for (let day = 1; day <= 5; day++) {
    assert.equal(s.day, day);
    assert.equal(s.phase, "day");
    const kills = s.kills;
    press(game, "dusk");
    waves.push(s.remaining);
    for (
      let frame = 0;
      frame < 90 * 30 && s.phase === "night" && !s.ended;
      frame++
    ) {
      // Intercept the closest threat inside the clearing. Return when it is safe.
      let target = { x: 0, z: 1.4 },
        range = 6;
      for (const e of s.pests) {
        enemies.add(e.kind);
        const d = Math.hypot(e.x, e.z);
        if (d < range) {
          range = d;
          target = e;
        }
      }
      const x = target.x - s.player.x,
        z = target.z - s.player.z;
      const previous =
        process.env.ORCHARD_FIXTURES && day === 5 && s.remaining === 0
          ? structuredClone(s)
          : null;
      const before = performance.now();
      game.step(dt, Math.hypot(x, z) > 1.7 ? { x, z, run: true } : {});
      times.push(performance.now() - before);
      if (harvest && s.ended === "won") fixture("won", previous);
      assert.ok(s.pests.length <= 18);
    }
    assert.equal(s.kills - kills, waves.at(-1), "unresolved night " + day);
    if (day < 5) {
      if (!s.owned.includes("scythe") && s.money >= 64) trade(game, "scythe");
      else if (s.money >= 25 && s.hands.length < 3) trade(game, "hire");
    }
  }
  const elapsed = performance.now() - startTime;
  times.sort((a, b) => a - b);
  assert.equal(game.route, "outcome");
  assert.equal(s.ended, "won");
  assert.equal(s.tool, "scythe");
  assert.deepEqual([...enemies].sort(), ["brute", "king", "runner", "walker"]);
  assert.equal(game.read(1), null);
  assert.equal(Number(storage.getItem("orchard.record")), s.score);
  assert.ok(waves.every((n, i) => i === 0 || n > waves[i - 1]));
  console.log(
    JSON.stringify({
      campaign: s.mode,
      harvest,
      picked: s.picked,
      seed: s.seed,
      waves,
      kills: s.kills,
      health: s.player.hp,
      heart: s.heart.hp,
      score: s.score,
      ended: s.ended,
      frames: s.frame,
      simSeconds: s.frame * dt,
      elapsedMs: +elapsed.toFixed(2),
      headlessTickP95ms: +times[Math.floor(times.length * 0.95)].toFixed(3),
    }),
  );
  start(game);
  assert.equal(game.view().kills, 0);
  assert.equal(game.view().day, 1);
}
await clockAndStorage();
await market();
await defeatAndRetry();
await campaign();
await campaign(true);
async function recency() {
  const saves = memory(),
    g = await newGame(saves);
  for (const plot of [1, 2, 3]) {
    start(g, { plot });
    assert.equal(g.latest, plot);
    if (plot < 3) press(g, "title");
  }
  press(g, "dusk");
  run(g, 2200);
  assert.equal(g.route, "outcome");
  assert.equal(g.latest, 2);
  const reopened = await newGame(saves);
  assert.equal(reopened.latest, 2);
  saves.setItem("orchard.latest", "1");
  assert.equal(reopened.latest, 1);
}
await recency();
console.log("Campaign, market, clock, recovery and replay passed.");
