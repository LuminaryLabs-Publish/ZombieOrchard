// Isolate one strike at a time. Earned inventory and full nights are checked
// separately in clock.mjs and clock-valley.mjs.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createOrchardGame } from "../src/game.js";
import { advance, dusk } from "../src/orchard/rules.js";
import { useClock } from "../src/orchard/descent.js";
const read = id => JSON.parse(readFileSync(process.env.ORCHARD_FIXTURES+"/"+id+".json"));
const data = new Map([["zombieOrchard.2.1",JSON.stringify(read("deep-home"))]]);
const game = await createOrchardGame({storage:{getItem:k=>data.get(k)??null},fx:false});
assert(game.act("load",1));
const {estate:field,watch} = game.product;
const ctx={field,watch,emit:()=>{},limits:{watch:32,live:18},radii:{trunk:.53,shrine:1.25,structure:1.04}};
const step=(s,attack=false)=>advance(s,{x:0,z:0,attack},ctx);
const night=structuredClone(game.view());
dusk(night,ctx.emit,watch);
step(night);
const sample=(level,kind,ward=0)=>{
  const mine = kind.startsWith("mine");
  const s = mine ? read("deep-fight") : structuredClone(night);
  Object.assign(s,{blade:level,brace:level,rune:level,built:[],hands:[],bolts:[],ward});
  const e=s.pests[0], p=s.player;
  s.pests=[e];
  p.cool=0;
  const target = kind==="porch" ? s.heart : p;
  Object.assign(e,{hp:100,kind:"walker",wind:.01,victim:"heart",stun:0,damage:10,x:target.x,z:target.z+1});
  if(kind==="bolt")s.built.push({kind:"turret",x:p.x+4,z:p.z,cool:0,hp:75});
  const hp=p.hp;
  step(s,kind.includes("blade"));
  if(kind==="bolt") return s.bolts[0].damage;
  if(kind==="porch")return 100-s.heart.hp;
  if(kind==="mine-bite")return hp-p.hp;
  return 100-e.hp;
};
for (const kind of ["blade","mine-blade","bolt","porch"]) {
  const base=sample(0,kind);
  assert(base>0);
  for(let n=1;n<=3;n++)assert.equal(sample(n,kind),base+(kind==="porch"?-n:n),kind);
}
assert.equal(sample(3,"porch",1),0);
assert.equal(sample(3,"mine-bite",1),10);
const door=read("clock-ready");
const before=door.clockDay;
assert.equal(useClock(door,"descend",{...ctx,mine:{floor(){throw Error("injected assembly failure");}}}),false);
assert.equal(door.clockDay,before);
assert.equal(door.dive,undefined);
console.log("Forge levels 0–3, ward boundary and blocked entrance passed.");
