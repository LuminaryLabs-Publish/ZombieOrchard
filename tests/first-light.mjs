import assert from "node:assert/strict";
import { createOrchardGame } from "../src/game.js";
import { blocking,stages } from "../src/orchard/first-light.js";
import { explored } from "../src/orchard/shroud.js";
import { workshop } from "../src/art/workshop.js";
import { pose } from "../src/art/figures.js";
import { Vector3 } from "../src/vendor/three.js";

const rows=new Map(),storage={
 getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)
};
const studio=workshop({value:0});
const boot=(extra={})=>createOrchardGame({fx:false,firstLight:true,storage,...extra});
const g=await boot({studio,verify:true});
assert(g.act("start",{seed:9182}));
const s=g.view(),a=g.product.light, barn=g.product.estate.props.find(o=>o.kind==="barn");
assert.equal(s.hero,51);assert.equal(barn.variant,5);
const original=structuredClone(s);
const home=g.product.estate.homestead.porch;
assert.equal(g.opening.elapsed,0);
assert(explored(s,barn.x,barn.z-3.46*barn.scale)&&explored(s,0,s.fruit[0].z));
assert(explored(s,16,12)&&explored(s,0,0));
assert(!explored(s,0,-27)&&!explored(s,20,0)&&!explored(s,0,16));
assert.equal(s.mist,undefined,"the opening must not scout the wilderness");
assert.equal(s.player.z,home.z+a.site.offset);
const actor=studio.copy("keeper51"), building=studio.copy("barn5");
const vector=(obj,id)=>obj.getObjectByName(id).getWorldPosition(new Vector3());
let high=0,previous=-100;
for(let i=0;i<=600;i++){
  const t=i/60,be=blocking({...g.opening,elapsed:t},a,s);
  const z=be.player.z;
  assert(z>=previous && (i===0 || z-previous<.035));
  previous=z;
  for(const side of [-1,1]){
    const leaf=building.getObjectByName("door"+side);
    leaf.rotation.y=be.leaf*side;
    if(t>=a.motion.out[0]){
      // Test the moving keeper capsule against both rotating door solids.
      const p=new Vector3(0,1,(z-barn.z)/barn.scale);
      leaf.worldToLocal(p);
      const sep=leaf.geometry.boundingBox.distanceToPoint(p)*barn.scale;
      assert(sep>.29,"door separation at "+t+" = "+sep);
    }
  }
  pose(actor,{time:t,touch:be.touch,speed:1,blend:Math.sin(Math.PI*be.progress),distance:be.progress*2.4,ground:()=>0});
  if(be.touch===1){
    const gap=vector(actor,"brim").distanceTo(vector(actor,"fingertips"));
    high=Math.max(high,gap);assert(gap<.006,"finger separation "+gap);
  }
}
const copy=await boot();
assert(copy.act("load",1));assert(!copy.opening);assert.deepEqual(copy.view(),original);
for(let i=0;i<40;i++){
  assert(!g.act("dusk"));assert(!g.act("trade","axe"));
  g.step(.25,{x:1,attack:true,collect:true,hold:true});
  assert.deepEqual(g.view(),original);
}
assert(!g.opening);assert(!g.act("skip"));
g.step(1/30);
assert.equal(s.picked,0);
g.step(.2,{z:1});assert.equal(s.picked,1);
const exits=[0,1.65,2.41,4.95,5.93,6.41,7.05,9.999,"reduced","direct"];
for(const t of exits){
 rows.clear();
 const game=await boot();
 if(t==="reduced")game.act("pref",{key:"reduced",value:true});
 if(t==="direct")game.act("pref",{key:"intro",value:false});
 game.act("start",{seed:9182});
 if(typeof t==="number"){
   for(let i=0;i<t;i+=.25)game.step(Math.min(.25,t-i),{z:1,attack:true,collect:true});
   assert(game.act("skip"));
 }
 assert(!game.opening && !game.act("skip"));assert.deepEqual(game.view(),original);
 game.act("pref",{key:"auto",value:false});
 game.step(.25,{z:-1});assert.equal(game.view().picked,0);
 game.step(.25,{z:1});game.step(1/30,{collect:true});
 assert.equal(game.view().picked,1);
 game.act("interrupt");game.act("save");
 const resumed=await boot();assert(resumed.act("load",1));
 assert.deepEqual(resumed.view(),game.view());
}
console.log(JSON.stringify({seed:9182,pair:[s.hero,barn.variant],scenes:stages.length,
 sampledFrames:601,tipGapMaxM:high,exits,auto:s.picked,manual:exits.length,restored:true}));
rows.clear();
const failed=await boot();
assert(failed.act("start",{seed:9182})&&failed.opening);
assert(failed.bypassIntro()&&!failed.bypassIntro());
assert.deepEqual(failed.view(),original);
