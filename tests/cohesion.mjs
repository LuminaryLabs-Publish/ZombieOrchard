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
import {joinery} from "../src/orchard/joinery.js";
import {terrainGrid} from "../src/renderer/terrain-grid.js";
import {rise,grade,approach} from "../src/orchard/frontier.js";
const templates=new Set(),doors=new Set(),variants=new Set();
let checked=0,posts=0;
for(let site=0;site<18;site++){
 const seed=keyOf({...s,voyage:{...s.voyage,site}});
 const legacy=survey(seed,1,0,1);
 assert.deepEqual(legacy.brush.map(b=>[b.x,b.z]),[[30,0],[36,5],[42,0]]);
 assert.deepEqual(game.product.front.get({...s,voyage:{...s.voyage,site},landVersion:undefined},1,0),legacy);
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   if(!i&&!j)continue;
   const p=survey(seed,i,j);
   assert.equal(p.revision,2);
   templates.add(JSON.stringify(p.brush.map(b=>[b.x-p.x,b.z-p.z])));
   variants.add(p.salt%pack.counts.pine);
   for(const b of p.brush){
     assert(Math.min(Math.abs(p.x-b.x),Math.abs(p.z-b.z))>p.road);
     assert(!p.trees.some(t=>Math.hypot(t.x-b.x,t.z-b.z)<2));
   }
   if(p.door){
     doors.add([p.door.x-p.x,p.door.z-p.z].join());
     assert(!p.trees.some(t=>approach(p,t.x,t.z)<2.4));
   }
   const e=p.rails[1],q=survey(seed,i+1,j);
   const preview=joinery(seed,e,"gate"),built=joinery(seed,q.rails[3],"gate");
   for(const {args:[x,y,z,,height]} of preview.filter(c=>c.args[4]===pack.land.postHeight)){
     assert(Math.abs(y-height/2+.14-rise(seed,x,z))<1e-6);
     assert(built.some(({args:[a,b,c]})=>Math.hypot(x-a,y-b,z-c)<pack.quality.postTolerance));posts++;
   }
   checked++;
 }
}
assert(templates.size>1400&&doors.size>=5&&variants.size>40);
for(const [i,j] of [[1,0],[4,-2],[-4,5],[-2,0]]){
 const a=terrainGrid(survey(788,i,j)),b=terrainGrid(survey(788,i+1,j));
 for(let row=0;row<49;row++){
   const u=row*49+48,v=row*49;
   assert.equal(a.positions[u*3+1],b.positions[v*3+1]);
   for(const name of ["normals","colors","soil"])
     for(let k=0;k<3;k++)assert(Math.abs(a[name][u*3+k]-b[name][v*3+k])<.000001,name);
 }
}
console.log(JSON.stringify({checked,posts,templates:templates.size,portals:doors.size,trees:variants.size}));
// Move the texture window both ways while a strip is clearing.
for(const sign of [1,-1]){
 const q={generator:4,player:{x:17*sign,z:0}},field=retreat();
 field.step(q,0,0,0);
 q.player.x=20*sign;chart(q);field.step(q,sign,0,.05);
 const before=Math.max(...field.bytes);
 field.step(q,0,0,.05);assert(Math.max(...field.bytes)>before);
 const saved=JSON.stringify(q.mist);
 for(const x of [1,0,1,0])field.step(q,x*sign,0,1/30);
 assert.equal(JSON.stringify(q.mist),saved);
 field.step(q,sign,0,0,true);
 assert.deepEqual(field.bytes,field.target);
}
import {farmLife} from "../src/orchard/farm-life.js";
import {trade} from "../src/orchard/rules.js";
for(const recruited of [false,true]){
 const q=structuredClone(s);
 q.voyage.roles=recruited?[4]:[];
 q.rescued=0;q.apples=5;q.money=0;
 const before=farmLife(q);
 assert(!before.crew.includes("hammer"));
 assert.equal(before.baskets,1);
 assert(trade(q,"sell",{},game.product.estate,()=>{},game.product.watch));
 assert.equal(q.money,recruited?24:18);
 assert(!trade(q,"sell",{},game.product.estate,()=>{},game.product.watch));
 assert.equal(farmLife(unpackPlot(packPlot(q))).fruit,0);
 assert.equal(q.money,before.trade);
 q.voyage.roles.push(q.rescued);
 assert(farmLife(q).crew.includes("hammer"));
}
import {gateIndex,watchSign,sizeAtDusk} from "../src/orchard/night-signals.js";
import {dusk} from "../src/orchard/rules.js";
for(const ward of [0,1,3]){
 for(const [x,z,lane] of [[24,0,0],[0,21,1],[-24,0,2],[0,-13,null]]){
  const q={...s,ward,endless:true,phase:"day",day:11,left:3,player:{x,z},pests:[]};
  const sig=watchSign(q,game.product.estate,game.product.watch);
  const count=sizeAtDusk(q,game.product.watch);
  assert.equal(sig.status,ward===1?"last":ward?"sealed":"exposed");
  assert.equal(sig.lane,lane??gateIndex(q,count,false));
  assert(dusk(q,()=>{},game.product.watch));assert.equal(q.remaining,count);
  q.pests=[{x:0,z:-13,lane:2},{x:4,z:13,lane:1}];q.heart={x:0,z:-16};
  assert.equal(watchSign(q,game.product.estate,game.product.watch).lane,2);
 }
}
import {atHook} from "../src/orchard/shroud.js";
for(const [x,z,ok] of [[0,0,false],[19,0,true],[-19,0,true],[0,15,true],[0,-15,false]]){
 const q={generator:4,player:{x,z}};
 assert.equal(atHook(q),ok);q.dive={};assert(!atHook(q));
}
// A surveyed, displaced entrance must work after an actual packed-save round trip.
for(const [i,j] of [[3,3],[-6,3],[0,-3]]){
 const field=survey(keyOf(s),i,j),q=unpackPlot(packPlot({...s,landVersion:2,
   phase:"day",day:9,clockDay:0,endless:true,clock:true,player:{...s.player,...field.door},
   range:{cells:{[field.key]:{found:true}}}}));
 assert.notEqual(field.door.x,field.x);
 assert(canUseClock(q,"descend",game.product.watch));
 assert.deepEqual(clockTarget(q),{...field.door,name:field.title,inside:true});
}
