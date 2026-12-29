// Match the First Light footprint, the two paper maps and a real walk
// beyond the east gate. All movement goes through the game.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {createOrchardGame} from "../src/game.js";
import {explored,chart} from "../src/orchard/shroud.js";
import {localMap,miniMap} from "../src/renderer/cartography.js";
import {mistLighting} from "../src/renderer/atmosphere.js";
import {rollingShroud} from "../src/renderer/shroud.js";
import * as T from "../src/vendor/three.js";

const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const game=await createOrchardGame({firstLight:true,fx:false,storage,verify:true});
const act=(key,arg)=>assert(game.act(key,arg),key);
act("start",{seed:9182});
let s=game.view();
const {estate,light,ledger}=game.product;
assert.equal(game.opening.elapsed,0);
const inside=[[0,0],[0,-16.66],[8,-24],[-12,-17.5],[19.5,-15],[-19.5,15],[19.5,15],[-19.5,-15]];
const outside=[[20,0],[-20,0],[0,15.1],[0,-25.1],[14,-15.1],[9.5,-19],[24,0],[0,20]];
const map=()=>localMap(game,s,false,()=>"");
for(const p of inside)assert(explored(s,...p),p);
for(const p of outside)assert(!explored(s,...p),p);
function checkMaps(){
  const markup=map();
  const ink=markup.match(/data-unexplored="true" d="([^"]*)"/)[1];
  const runs=[];
  const api=new Proxy({fillRect:(x,z,w,h)=>{if(api.fillStyle==="#131a1f")runs.push([x,z,w,h])}},{get:(o,p)=>o[p]??(()=>{})});
  miniMap({getContext:()=>api},estate,s,ledger.atlas);
  assert(runs.length>0);
  assert.equal(runs.length,ink.split("M").length-1);
  for(const [x,z,w,h] of runs){
    const dx=Math.round((w-.05)*2)/2,dz=Math.round((h-.05)*2)/2;
    assert(ink.includes("M"+x*10+" "+z*10+"h"+dx*10+"v"+dz*10+"h-"+dx*10+"z"));
    assert(!explored(s,x+dx/2,z+dz/2));
  }
  for(const [x,z] of [[18,14.9],[19.45,0],[0,-24.95],[-19.4,-14.85],...outside]){
    const hidden=runs.some(([u,v,w,h])=>x>=u&&x<u+w-.05&&z>=v&&z<v+h-.05);
    assert.equal(hidden,!explored(s,x,z),x+","+z);
  }
}
checkMaps();
game.step(.25,{x:1});act("skip");
const snapshot=name=>{
  if(process.env.FOG_FIXTURES)writeFileSync(process.env.FOG_FIXTURES+"/"+name+".json",JSON.stringify(s));
};
snapshot("porch");
function go(x,z){
  for(let i=0;i<380;i++){
    const a=x-s.player.x,b=z-s.player.z,d=Math.hypot(a,b);
    if(d<.2)return;
    game.step(1/30,{x:a/d,z:b/d,run:true});
  }
  assert.fail("Road blocked at "+JSON.stringify(s.player));
}
go(0,-3);go(2,0);
for(const [x,z] of estate.routes.find(r=>r.id==="east").points.slice(1)){
  if(x>=19.5)break;
  go(x,z);
}
go(19.1,0);
assert(!s.mist&&!explored(s,20,0));snapshot("rail");
go(23,0);go(30,0);
assert(explored(s,30,0)&&!explored(s,42,0));
snapshot("out");
const legacy=structuredClone(s);
delete legacy.mist;
const prior=await createOrchardGame({firstLight:true,fx:false,
  storage:{getItem:k=>k==="zombieOrchard.2.1"?JSON.stringify(legacy):null}});
assert(prior.act("load",1)&&!prior.opening);
assert(explored(prior.view(),legacy.player.x,legacy.player.z));
assert(explored(prior.view(),0,0)&&!explored(prior.view(),-24,0));
go(18,0);
checkMaps();
assert(explored(s,30,0));
assert(!explored(s,-24,0));
snapshot("back");
const saved=structuredClone(s.mist);
act("interrupt");act("save");act("title");act("load",1);s=game.view();
assert.deepEqual(s.mist,saved);
act("dusk");
for(let i=0;i<15;i++)game.step(1/30);
assert.equal(s.phase,"night");
assert.deepEqual(s.mist,saved);assert(explored(s,30,0));checkMaps();
// An earlier incomplete survey gains the home bounds without losing or
// inventing frontier bits. The renderer must not chart from its camera.
const old={...s,mist:{version:1,revision:5,x:18,z:0,plots:{"2,0":Array(18).fill(1)}}};
assert(explored(old,-18,13)&&explored(old,55,0)&&!explored(old,57,0));
const scene=new T.Scene(),lighting=mistLighting(light.fog);
const sun=new T.DirectionalLight(0xffe4bf,3),torch=new T.PointLight(0xffba6b,10,7),beacon=new T.PointLight(0xff922e,22,8);
sun.position.set(-13,18,7);
const update=rollingShroud(scene,{value:0},lighting,light.fog);
const history=JSON.stringify(old.mist);
update(old,true,0);
const u=scene.children[0].material.uniforms;
assert.equal(u.historyMap.value.image.data.filter(x=>x===255).length,18);
const v=u.historyMap.value.version;
lighting.update(0,sun,torch,beacon,false,false);
const sunny=u.skyMist.value.r;
sun.intensity=1.6;
lighting.update(0,sun,torch,beacon,true,false);
assert(u.skyMist.value.r<sunny);
torch.position.set(4,2,7);torch.intensity=20;
lighting.update(1,sun,torch,beacon,false,false);
assert(u.skyMist.value.r<sunny*.1&&u.fogTorch.value.x===4&&u.fogTorch.value.y===7);
update(old,true,0);
assert.equal(u.historyMap.value.version,v);
assert.equal(JSON.stringify(old.mist),history);
old.dive={};chart(old);update(old,true,0);assert(!scene.children[0].visible);
assert.equal(JSON.stringify(old.mist),history);
console.log(JSON.stringify({seed:s.seed,inside:inside.length,outside:outside.length,route:"porch-east gate-frontier-home-save-load-night",knownAt30:explored(s,30,0),westHidden:!explored(s,-24,0),mapChecks:3,revision:s.mist.revision}));
