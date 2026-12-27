import { createOrchardGame } from "../src/game.js";
import { validateSave } from "../src/orchard/rules.js";
let counts = { won: 0, heart: 0, keeper: 0, stuck: 0 },
  frames = 0,
  maxWave = 0,
  maxLength = 0,
  issues = [];
const game = await createOrchardGame({ fx: false });
for (let seed = 0; seed < 24; seed++) {
  game.act("start", {
    mode: ["gentle", "standard", "blight"][seed % 3],
    seed: seed * 271,
  });
  const s = game.view();
  function trade(k, i) {
    game.act(k);
    game.act("trade", i);
    if (game.route !== "active-session") game.act("back");
  }
  trade("roster", "hire");
  for (let d = 1; d < 6 && !s.ended; d++) {
    for (let i = 0; i < 450; i++) game.step(1 / 30);
    while (s.apples >= 5) trade("exchange", "sell");
    if (!s.owned.includes("scythe") && s.money >= 64 && s.scrap >= 4)
      trade("exchange", "scythe");
    else if (!s.owned.includes("axe")) trade("exchange", "axe");
    if (s.hands.length < 3) trade("roster", "hire");
    game.act("dusk");
    maxWave = Math.max(maxWave, s.remaining);
    let i = 0;
    for (; i < 2400 && s.phase === "night" && !s.ended; i++) {
      let target = { x: 0, z: 1.4 },
        range = 6;
      for (const e of s.pests) {
        let r = Math.hypot(e.x, e.z);
        if (r < range) {
          range = r;
          target = e;
        }
      }
      const x = target.x - s.player.x,
        z = target.z - s.player.z;
      game.step(1 / 30, Math.hypot(x, z) > 1.7 ? { x, z, run: true } : {});
      if (!s.ended && i % 180 === 0) validateSave(s, game.product.estate);
      frames++;
    }
    maxLength = Math.max(maxLength, i);
    if (i === 2400) {
      issues.push({ seed, d, enemies: s.pests });
      break;
    }
  }
  counts[s.ended || "stuck"]++;
  game.act("title");
}
if (counts.stuck || !counts.won || !counts.keeper)
  throw Error("Run matrix failed");
console.log(JSON.stringify({ counts, frames, maxWave, maxLength, issues }));
