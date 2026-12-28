// Run after tests/watch-release.mjs with the same ORCHARD_FIXTURES.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createOrchardGame } from "../../../src/game.js";

async function watch(takeTrip) {
  const start = readFileSync(process.env.ORCHARD_FIXTURES + "/clock-ready.json","utf8");
  const records = new Map([["zombieOrchard.2.1",start]]);
  const storage = {
    getItem:k=>records.get(k)??null,
    setItem:(k,v)=>records.set(k,v),
    removeItem:k=>records.delete(k),
  };
  const host = await createOrchardGame({storage,fx:false,verify:true});
  const act = key => assert(host.act(key),key);
  const tick = () => host.step(1/30,{});
  assert(host.act("load",1));
  let s = host.view();
  while(s.left>1/30+1e-8)tick();
  assert.equal(s.phase,"day");
  assert(s.left>0);
  const time=s.left, frame=s.frame;
  if(takeTrip) {
    act("descend");
    for(let i=0;i<600;i++)tick();
    act("interrupt");act("save");act("title");
    assert(host.act("load",1));
    s=host.view();
    assert.equal(s.dive.ticks,600);
    assert.equal(s.left,time);
    assert.equal(s.frame,frame);
    act("extract");
    assert(!host.act("descend"));
  }
  let ticks=0;
  while(s.phase==="day" && ticks<3){ tick(); ticks++; }
  assert.equal(s.phase,"night");
  assert(!host.act("descend"));
  assert(!s.ward && s.wardRest===1);
  return {time,frame,ticks,day:s.day,remaining:s.remaining,wardRest:s.wardRest,
    curse:s.curse,score:s.score,money:s.money,serial:s.serial,rng:s.rng};
}
const direct=await watch(false);
const returned=await watch(true);
assert.deepEqual(direct,returned);
console.log(JSON.stringify({direct,returned}));
