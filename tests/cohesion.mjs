import assert from "node:assert/strict";
import { createOrchardGame } from "../src/game.js";
import { retreat } from "../src/renderer/shroud.js";
import { pack,district } from "../src/orchard/cohesion.js";
import { chart,explored,validateMist } from "../src/orchard/shroud.js";
import { clockTarget,clockHint,canUseClock } from "../src/orchard/descent.js";
import { cell,survey,keyOf } from "../src/orchard/frontier.js";
import { packPlot,unpackPlot } from "../src/orchard/plot-save.js";
const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
const game=await createOrchardGame({storage,fx:false,verify:true});
function act(id,arg){assert.ok(game.act(id,arg),id)}
act("play",{seed:9182});
const s=game.view();
assert(!s.lantern);act("lantern");assert(s.lantern);act("interrupt");act("save");act("title");act("load",1);
assert(game.view().lantern);
act("lantern");
assert.equal(game.view().lantern,false);
assert.throws(()=>validateMist({...s,lantern:1}));
const frame=game.view().frame;
act("ledger");
for(const [, ...pages] of pack.book.leaves)for(const page of pages){
  act("page",page);
  game.step(.2,{x:1});assert.equal(game.view().frame,frame);
}
act("back");
function timeToClear(hz,lantern,reduced=false){
 const q={player:{x:15,z:0},generator:4,lantern},f=retreat();
 f.step(q,0,0,1/hz);
 q.player.x=24;chart(q);
 const before=JSON.stringify(q.mist);
 let frames=0,last=0;
 do{
   f.step(q,1,0,1/hz,reduced);frames++;
   const level=Math.max(...f.bytes);
   assert(level>=last);
   if(!reduced&&frames===1)assert(level>0&&level<255);
   last=level;
   assert(frames<=hz);
 }while(last<255);
 assert.equal(before,JSON.stringify(q.mist));
 assert(explored(q,24,0)&&!explored(q,40,0));
 const saved=unpackPlot(packPlot(q)),reload=retreat();
 reload.step(saved,1,0,0);assert.deepEqual(reload.bytes,reload.target);
 return frames/hz;
}
for(const hz of pack.quality.profiles) {
 const lit=timeToClear(hz,true),plain=timeToClear(hz,false);
 assert(lit<plain*.6);
 assert(Math.abs(plain-pack.light.seconds)<=1.01/hz);
 assert.equal(timeToClear(hz,false,true),1/hz);
}
for(let site=0;site<pack.quality.sites;site++){
 const q={...s,voyage:{...s.voyage,site},clock:true,clockDay:0,endless:true,day:7,player:{...s.heart},range:{cells:{}}};
 assert(district(site).wood);
 assert(clockTarget(q).fallback);
 q.range.cells["1,0"]={found:true};
 assert(!clockHint(q).includes("porch"));
 assert(!canUseClock(q,"descend",game.product.watch));
 q.player={...survey(keyOf(q),1,0).door};
 assert(canUseClock(q,"descend",game.product.watch));
}
console.log("Carried light, stable survey, three paused leaves, Clock target across 18 farms passed");
