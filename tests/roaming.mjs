import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createOrchardGame} from "../src/game.js";
import {keyOf,cell,survey,rise} from "../src/orchard/frontier.js";
import {roam} from "../src/orchard/homestead.js";
const dir=process.env.ORCHARD_FIXTURES;
const store=new Map([["zombieOrchard.2.1",readFileSync(dir+"/front-gate.json","utf8")]]);
const game=await createOrchardGame({storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},fx:false,verify:true});
const act=(k,v)=>assert(game.act(k,v),k);
act("load",1);
const step=(x,z)=>game.step(1/30,{x,z,run:true});
let s=game.view(),p=s.player;
for(let i=0;i<268;i++)step(1,0);
assert(p.x>72);
const position=p.x;
act("interrupt");act("save");act("title");act("load",1);
assert.equal(game.view().player.x,position);
s=game.view();
const seed=keyOf(s),q=await game.product.front.record(seed,-41,28);
assert.deepEqual(q,survey(seed,-41,28));
act("dusk");
step(0,0);assert(s.pests[0].scout);
for(let i=0;i<125;i++)step(0,0);
act("interrupt");act("save");act("title");act("load",1);
s=game.view();assert(s.phase==="night"||s.day===2);
const field=game.product.estate;
const probe={seed:s.seed,voyage:s.voyage,player:{x:36,z:0}};
let crossings=0;
for(const delta of [.25,-.25]){
 for(let n=0;n<72000;n++){
   const old={...probe.player};
   probe.player.x+=delta;
   roam(probe,field,game.product.front,old);
   if(cell(old.x)!==cell(probe.player.x))crossings++;
 }
}
assert.equal(crossings,1000);
assert.equal(probe.player.x,36);
console.log(JSON.stringify({position,crossings,return:probe.player.x,sites:Object.keys(probe.range.cells).length}));

