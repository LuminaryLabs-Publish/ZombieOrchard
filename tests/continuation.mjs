// The paid decision survives reload, while a new plot and its rewards win
// over an older tab. Exercise each boundary through the same public controls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
const key = "zombieOrchard.2.1", log = "orchard.valley.1";
const won = readFileSync(process.env.ORCHARD_FIXTURES + "/won.json","utf8");
const data = new Map([[key, won]]);
const storage = {
  getItem: k => data.get(k) ?? null,
  setItem: (k, v) => data.set(k, v),
  removeItem: k => data.delete(k),
};
const boot = () => createOrchardGame({ storage, fx: false, verify: true });
const finish = async () => {
  const g = await boot();
  assert(g.act("load", 1));
  for (let i = 0; i < 24 && g.route === "active-session"; i++) g.step(1/30);
  assert.equal(g.view().ended, "won");
  assert.equal(g.valley.won, 1);
  return g;
};
const oldTitle = await boot();
const victor = await finish(), earned = victor.valley;
assert.equal(oldTitle.latest, 1);
assert.equal(oldTitle.resumable(1).ended, "won");
assert.equal(victor.read(1),null);
const again = await boot();
assert.equal(again.latest,1);
assert(again.act("load",1));
assert.equal(again.route,"outcome");
assert.deepEqual(again.view(),victor.view());
assert(again.act("stay"));
assert.equal(again.view().day,6);
assert.deepEqual(again.valley,earned);
assert(!victor.act("stay"));
assert(!victor.act("start",{plot:1,seed:33}));
assert(!victor.act("start",{plot:1,seed:victor.view().seed,retry:true}));
const active = await boot();
assert(active.act("load",1));
assert(active.act("dusk"));
const other = await boot();
assert(other.act("start",{plot:2,seed:897}));
assert(other.act("dusk"));
for (let i=0;i<4000 && !other.view().ended;i++) other.step(1/30);
assert.equal(other.view().ended,"heart");
assert.equal(other.valley.tried,2);
const settled = data.get(log);
for (let i=0;i<7000 && !active.view().ended;i++) active.step(1/30,{x:1,z:1});
assert.equal(active.view().ended,"heart");
assert.equal(data.get(log),settled);
assert.deepEqual((await boot()).valley, other.valley);
const newer=await boot();
assert(newer.act("start",{plot:1,seed:48}));
const last = data.get(key);
assert(again.act("interrupt"));
assert(!again.act("save"));
assert.equal(data.get(key),last);
// An uncredited or corrupted victory cannot open endless play.
const stale = victor.view();
for (const edit of [{ticket:stale.ticket+1},{practice:true},{day:3},{remaining:1}]) {
  data.set(key, JSON.stringify({...stale, ...edit}));
  assert(!(await boot()).act("load",1));
}
// A campaign purchase including night five is honored through the handoff.
for (const coverage of [1,2,3]) {
  data.clear();
  data.set(key,JSON.stringify({...JSON.parse(won),ward:coverage}));
  const g=await finish();
  assert(g.act("stay"));
  const s=g.view();
  assert.equal(s.ward,coverage-1);
  assert.equal(s.wardRest,coverage===1?1:0);
  assert(g.act("exchange"));
  assert(!g.act("trade","ward"));
  assert.equal(g.valley.won,1);
}
console.log("Victory reload, pending choice, old tabs, one settlement and carried ward passed.");
