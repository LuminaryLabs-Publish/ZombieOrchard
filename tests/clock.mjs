// Use the unedited saves earned by campaign.mjs and watch.mjs.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { validateSave } from "../src/orchard/rules.js";
const root=process.env.ORCHARD_FIXTURES;
const input=name=>readFileSync(root+"/"+name+".json","utf8");
const key="zombieOrchard.2.1", data=new Map();
const storage={
  getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k)
};
let g;
function save(name) { writeFileSync(root+"/"+name+".json",JSON.stringify(s())); }
const s=()=>g.view(), d=()=>s().dive;
const step=(input={})=>g.step(1/30,input);
const act=(a,b)=>assert(g.act(a,b),[a,b,g.route,s().message].join(" · "));
async function load(name){
  if(name) data.set(key,input(name));
  g=await createOrchardGame({storage,fx:false,verify:true});
  act("load",1);
}
async function reload(){
  act("interrupt"); act("save");
  const before=structuredClone(s());
  await load();
  assert.deepEqual(s(),before);
}
const moves={E:[1,0],W:[-1,0],S:[0,1],N:[0,-1]};
function walk(side) {
  const id=d().room;
  const door=d().floor.rooms[id].doors.find(e=>e.side===side);
  assert(door && !s().pests.length);
  for (let i=0;i<100 && Math.hypot(s().player.x,s().player.z)>.25;i++){
    const {x,z}=s().player;
    step({x:-Math.sign(x)*(Math.abs(x)>.14),z:-Math.sign(z)*(Math.abs(z)>.14),run:true});
  }
  const [x,z]=moves[side];
  for(let i=0;i<75 && d().room===id;i++)step({x,z,run:true});
  assert.equal(d().room,door.to);
}
function path(target){
  const q=[[d().room,[]]],seen=new Set();
  for(const [id,steps] of q){
    if(id===target)return steps;
    if(seen.has(id))continue;
    seen.add(id);
    for(const e of d().floor.rooms[id].doors)q.push([e.to,steps.concat(e.side)]);
  }
  assert.fail("unreachable");
}
let replayed=false;
async function clearTo(target) {
  for (const side of path(target)){
    walk(side);
    const r=d().floor.rooms[d().room];
    if (s().pests.length) {
      assert(!g.act("extract"));
      if(!replayed) {
        step();
        save("deep-fight");
        await reload();
        replayed=true;
      }
    }
    if(r.kind==="trap") save("deep-trap");
    if(r.kind==="boss") save("deep-king");
    for(let i=0;i<900 && s().pests.length;i++) {
      // Stand in the central crossing. Sidestep the king's telegraphed attack.
      const king=s().pests.find(e=>e.kind==="king" && e.mark);
      const target=king && king.slam<.67?(king.mark.x>0?-3:3):0;
      const {x,z}=s().player;
      step({x:Math.abs(x-target)>.18?Math.sign(target-x):0,z:Math.abs(z)>.18?-Math.sign(z):0,run:true});
      assert(d(),"keeper died");
    }
    assert(d().cleared.includes(r.id),"unresolved room "+r.id);
  }
}
await load("won");
for(let i=0;i<20 && !s().ended;i++) step();
assert.equal(s().ended,"won");act("stay");
act("exchange");
assert(!g.act("trade","clock")); // The original winning route has 135 coins.
act("back");
await load("ward-rest");
const farm=structuredClone(s()), credit=g.valley;
assert.equal(farm.voyage.site,0);
assert.equal(farm.wardRest,1);
assert(!g.act("descend"));
act("exchange"); act("trade","clock"); assert(!g.act("trade","clock")); act("back");
assert.equal(s().money,farm.money-250);
assert(!g.act("deeper"));
save("clock-ready");
await reload();
act("descend");
assert(!g.act("extract"));
assert(!g.act("descend"));
assert(!g.act("dusk"));
assert(!g.act("exchange"));
assert(!g.act("construction"));
const f=d().floor;
assert.deepEqual(f,await g.product.verifyFloor({seed:f.seed,site:0,day:f.day,depth:1}));
save("deep-entry");
for(let i=0;i<16;i++)step();
for(const r of f.rooms) if(!d().cleared.includes(r.id))await clearTo(r.id);
assert.equal(d().cleared.length,f.rooms.length);
assert.equal(d().relics,1);
assert.equal(d().ore,f.rooms.reduce((n,r)=>n+r.reward,0));
assert.equal(s().left,farm.left);
assert.equal(s().frame,farm.frame);
assert.equal(s().wardRest,1);
assert.deepEqual(s().built,farm.built);
assert.deepEqual(s().fruit,farm.fruit);
assert.deepEqual(s().hands,farm.hands);
assert.deepEqual(s().heart,farm.heart);
save("deep-cleared");
await reload();
const ore=d().ore;
act("deeper");
assert.equal(d().floor.depth,2);
assert.equal(d().ore,ore);
assert.equal(d().relics,1);
await reload();
for(let i=0;i<12;i++)step();
save("deep-second");
act("extract");
assert(!g.act("extract"));
assert.equal(s().ore,ore);
assert.equal(s().bestDepth,1);
assert.equal(s().relics,1);
assert.equal(s().left,farm.left);
assert.equal(s().wardRest,1);
assert(!g.act("descend"));
await reload();
assert(!g.act("descend"));
save("deep-home");
act("exchange");
assert(!g.act("trade","ward"));
for (const id of ["temperdeep","brace","rune"])act("trade",id);
assert(!g.act("trade","rune"));
assert.equal(s().ore,ore-10);
assert.equal(s().relics,0);
assert.equal(s().blade+s().brace+s().rune,3);
act("back"); act("dusk"); assert(!g.act("descend"));
const wave=s().remaining;
for(let t=0;t<7000&&s().phase==="night"&&!s().ended;t++)step();
assert(!s().ended);
assert.equal(s().day,farm.day+1);
assert.equal(s().wardRest,0);
assert.equal(s().clockDay,farm.day);
assert.deepEqual(g.valley,credit);
act("descend");
assert.equal(d().floor.depth,1);
assert.notDeepEqual(d().floor.rooms,f.rooms);
const bank=s().ore;
await clearTo(d().floor.rooms.find(r=>r.kind==="fight").id);
assert(d().ore>0);
act("pref",{key:"assist",value:false});
const next=d().floor.rooms[d().room].doors.find(e=>!d().cleared.includes(e.to)&&d().floor.rooms[e.to].enemies.length);
assert(next); walk(next.side);
for(let i=0;i<6000&&d();i++)step();
assert(!d()&&s().player.hp>0&&s().player.hp<=25);
assert.equal(s().ore,bank);
assert(!g.act("descend"));
await reload();
assert.deepEqual(g.valley,credit);
const forged=JSON.parse(input("deep-fight"));
const malformed=[
 v=>v.clockDay--,v=>v.dive.ore++,v=>v.dive.floor.rooms[0].doors.pop(),
 v=>v.dive.room=-1,v=>v.dive.visited=[],v=>v.dive.porch.z=50,
 v=>v.pests[0].damage=0,v=>v.clock=false,v=>v.wardRest=2,v=>v.phase="night",v=>v.rune=4,
 v=>v.dive.porch.hp=100,v=>v.dive.entryHealth="25",v=>v.player.z=5.9,
];
for(const corrupt of malformed) {
  const v=structuredClone(forged); corrupt(v);
  assert.throws(()=>validateSave(v,g.product.estate,g.product.watch));
}
console.log(JSON.stringify({site:f.site,seed:f.seed,day:f.day,name:f.name,cleared:f.rooms.length,ore,spent:10,wave,dayAfter:s().day,deathHealth:s().player.hp,corruptRejected:malformed.length}));
// A second open tab cannot extract the same cargo over the first tab's upgrades.
await load("deep-cleared");
const other=g;
await load();
act("extract"); act("exchange"); act("trade","brace");
const upgraded=data.get(key);
assert(!other.act("extract"));
assert(!other.act("deeper"));
assert.equal(data.get(key),upgraded);
console.log("Stale boss room cannot replay an extraction or overwrite an upgrade.");
