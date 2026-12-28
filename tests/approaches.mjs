// Isolate the last runner of the night. Exercise both sides of each rail
// with the actual movement, threats and damage in the fixed-step game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { plant } from "../src/orchard/factory.js";
import { isOutside, legalPlayer } from "../src/orchard/gates.js";
import { fresh, advance, dusk, stay, trade, validateSave } from "../src/orchard/rules.js";
import { depart, newValley } from "../src/orchard/valley.js";

const brief = JSON.parse(readFileSync("src/orchard/brief.json"));
const game = await createOrchardGame({ fx: false, verify: true });
const { models, watch } = game.product;
const emit = () => {};
const checks = { shoulder: 0, returnToRoad: 0, escapedOnFoot: 0, pickerReturns: 0 };
for (let site = 0; site < 18; site++) {
  const seed = 9182 + site;
  const { estate: field } = plant.execute({ brief: { ...brief, site, seed }, models });
  const ctx = {
    watch, field, emit,
    radii: { trunk: 0.53, shrine: 1.25, structure: 1.04 },
    limits: { live: 18, watch: 32, hands: 3, structures: 10 },
  };
  // A picker hired on any outside arm must enter through a real opening.
  for (const [x, z] of [[24, 1.42], [-24, 1.42], [-1.42, 20], [0, -16.25]]) {
    const s = fresh(field, seed, "standard", depart(newValley(), site), 1);
    Object.assign(s.player, { x, z });
    assert(trade(s, "hire", ctx.limits, field, emit));
    const [picker] = s.hands;
    for (let i = 0; i < 500 && !s.picked; i++) {
      advance(s, {}, ctx);
      assert(legalPlayer(picker, field));
    }
    assert.equal(s.picked, 1);
    assert(!isOutside(picker, field));
    checks.pickerReturns++;
  }
  for (const [lane, [east, south]] of [[1, 0], [0, 1], [-1, 0]].entries()) {
    const gate = field.extent[south];
    const at = (r, offset = 0) => ({
      x: east * r - south * offset,
      z: south * r + Math.abs(east) * offset,
    });
    function runner(day, offset) {
      const s = fresh(field, seed, "standard", depart(newValley(), site), 1);
      Object.assign(s, { day: 5, phase: "night", ended: "won" });
      assert(stay(s, field, watch, emit));
      s.day = day;
      Object.assign(s.player, at(gate + offset, 1.42));
      assert(isOutside(s.player, field) && legalPlayer(s.player, field));
      assert(dusk(s, emit, watch));
      s.remaining = 1;
      advance(s, {}, ctx);
      const [enemy] = s.pests;
      assert.equal(enemy.kind, "runner");
      assert.equal(enemy.lane, lane);
      return s;
    }
    function checkReturn(s) {
      const [enemy] = s.pests;
      for (let i = 0; i < 1400 && !s.ended && s.heart.hp === 100; i++) {
        advance(s, {}, ctx);
        assert(legalPlayer(enemy, field));
      }
      assert(s.heart.hp < 100 && enemy.node > 1 && s.player.hp > 0);
    }
    for (const day of [6, 10, 10000]) {
      for (let offset = 3; offset <= 7; offset += 0.5) {
        const s = runner(day, offset);
        const [enemy] = s.pests;
        // A runner already inside must be able to follow the keeper out.
        // Previously this sent it back to the gate as it reached the shoulder.
        Object.assign(enemy, at(gate - 1));
        for (let i = 0; i < 100 && s.player.hp === 100; i++) {
          advance(s, {}, ctx);
          assert(legalPlayer(enemy, field));
        }
        assert(Math.abs(100 - s.player.hp - 2 * enemy.damage) < 1e-6);
        checks.shoulder++;
        if (offset !== 6) continue;
        // Break contact, round-trip the saved chase and let the same runner
        // resume its approach to the farmhouse with no additional spawns.
        Object.assign(s.player, { x: lane === 0 ? -18 : 18, z: 14 });
        checkReturn(validateSave(s, field, watch));
        checks.returnToRoad++;
      }
    }
    if (site !== 0) continue;
    // Now cross without changing either actor's position during the chase.
    const s = runner(6, 6);
    for (let i = 0; i < 90 && s.player.hp === 100; i++) advance(s, {}, ctx);
    assert(s.player.hp < 100);
    for (const target of [at(gate + 4), at(gate - 1), at(gate - 2, 5), at(gate - 2, 10)]) {
      for (let i = 0; i < 90; i++) {
        const dx = target.x - s.player.x, dz = target.z - s.player.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.23) break;
        advance(s, { x: dx / d, z: dz / d, run: true }, ctx);
        assert(legalPlayer(s.pests[0], field));
      }
    }
    assert(!isOutside(s.player, field));
    checkReturn(s);
    checks.escapedOnFoot++;
  }
}
console.log(JSON.stringify(checks));
