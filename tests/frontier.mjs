import {createOrchardGame} from "../src/game.js";
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {keyOf,stage,survey} from "../src/orchard/frontier.js";
const dir=process.env.ORCHARD_FIXTURES;
const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const g=await createOrchardGame({storage,fx:false,verify:true});
let s;
const contacts=[];
g.listen("build",({payload})=>{if(payload.completion)contacts.push(payload)});
const act=(k,v)=>assert(g.act(k,v),[k,v,g.route].join("/"));
const tick=(x=0,z=0,hold=false)=>g.step(1/30,{x,z,run:true,hold});
function go(x,z){
 for(let i=0;i<320;i++){
   const a=x-s.player.x,b=z-s.player.z,d=Math.hypot(a,b);
   if(d<.25)return;
   tick(a/d,b/d)
 }
 assert.fail("stuck "+[x,z,s.player.x,s.player.z,s.day,s.phase])
}
function snap(id){writeFileSync(dir+"/front-"+id+".json",JSON.stringify(s))}
function reload(){act("interrupt");act("save");act("title");act("load",1);assert.deepEqual(g.view(),s);s=g.view()}
function hold(n=39){for(let i=0;i<n;i++)tick(0,0,true);tick()}
function choose(id){act("construction");act("preview",id)}
function out(){go(0,-3);go(2,0);for(const [x,z] of g.product.estate.routes[0].points.slice(1))go(x,z);go(30,0)}
act("play",{seed:Number(process.argv[2]||9182)});s=g.view();
const seed=keyOf(s);
assert.deepEqual(await g.product.front.record(seed,1,0),survey(seed,1,0));
go(2,2);go(2,0);for(const [x,z] of g.product.estate.routes[0].points.slice(1))go(x,z);
for(let visit=0;visit<50;visit++){go(17.3,0);go(18.7,0)}
go(30,0);snap("gate");assert.equal(g.preview()?.id,"clear");
hold(6);assert(!s.range.cells["1,0"].cut);assert.equal(contacts.length,0);
hold(4);act("interrupt");act("back");assert.equal(g.product.front.progress,0);
hold();
assert.equal(contacts.length,1);
assert.equal(contacts[0].verb,"clear");
assert(Math.abs(Math.hypot(...contacts[0].normal)-1)<1e-6);
assert.deepEqual(contacts[0].contact.filter((_,i)=>i!==1),[contacts[0].x,contacts[0].z]);
assert(contacts[0].tick<=s.frame&&contacts[0].tick>0);
go(36,0);go(36,5);hold();go(36,0);go(42,0);hold();
assert.equal(s.range.cells["1,0"].cut,7);reload();
const wood=s.wood;
choose("fence");hold(8);assert.equal(s.wood,wood);
for(let i=0;i<4;i++)hold();
assert(s.range.cells["1,0"].owned);
assert.equal(contacts.length,7);
assert.equal(new Set(contacts.map(c=>c.completion)).size,7);
assert.equal(s.wood,wood-9);
snap("claim");reload();
go(36,0);go(36,6);choose("sapling");tick(1,0);hold(4);act("rotate");
for(let i=0;i<12&&g.preview().reason;i++)tick(1,0);
assert(!g.preview().reason,g.preview().reason);
hold();assert.equal(s.range.cells["1,0"].planted.length,1);
go(36,6);go(36,0);
choose("turret");hold();assert(!s.built.length);act("cancel");
go(42,0);choose("turret");tick(0,1);
for(let i=0;i<18&&g.preview().reason;i++)tick(0,1);
if(!g.preview().reason){
 const target=g.preview();act("rotate");hold();
 assert.equal(s.built.at(-1).x,target.x);assert.equal(s.built.at(-1).kind,"turret");reload()
}else act("cancel");
go(42,0);go(36,0);go(36,-8.7);snap("mine");assert(!g.act("descend"));reload();
act("title");
data.set("zombieOrchard.2.1",readFileSync(dir+"/ward-rest.json","utf8"));act("load",1);s=g.view();
act("exchange");act("trade","clock");act("back");
out();go(36,0);go(36,-8.7);snap("clock");
const left=s.left;
act("descend");assert.equal(s.dive.portal.key,"1,0");reload();
const edge=s.dive.floor.rooms[0].doors[0];
const [dx,dz]={N:[0,-1],E:[1,0],W:[-1,0],S:[0,1]}[edge.side];
while(s.dive.room===0)tick(dx,dz);
go(0,0);for(let i=0;i<1000&&s.pests.length;i++)tick();
assert(s.dive?.ore>0);act("extract");assert.equal(s.left,left);assert(!g.act("descend"));reload();
go(36,0);go(25,0);
for(const [x,z] of g.product.estate.routes[0].points.slice(1).reverse())go(x,z);
go(2,0);go(0,-3);for(const [x,z] of g.product.estate.routes[3].points.slice(1,-1))go(x,z);go(0,-14.7);
act("dusk");for(let t=0;t<5000&&s.phase==="night"&&!s.ended;t++)tick();
assert.equal(s.day,10);assert(!s.ended);
console.log(JSON.stringify({stage,claimed:true,day:s.day,ore:s.ore,exposure:s.wardRest}));

