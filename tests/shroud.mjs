import {chart,explored,validateMist} from "../src/orchard/shroud.js";
import {packPlot,unpackPlot} from "../src/orchard/plot-save.js";
import assert from "node:assert/strict";
for(const dx of [-1,1])for(const dz of [-1,1]){
 const s={generator:4,player:{x:0,z:0}};
 chart(s);assert(explored(s,0,0));assert(!explored(s,12,12));
 const revision=s.mist.revision;
 chart(s);assert.equal(s.mist.revision,revision);
 for(let i=0;i<501;i++){s.player.x=i*dx;s.player.z=i*dz;chart(s)}
 const restored=unpackPlot(packPlot(s));validateMist(restored);
 for(let i=0;i<501;i++){
   assert(explored(restored,i*dx,i*dz));
   assert(!explored(restored,i*dx+dx*18,i*dz))
 }
 const prev=JSON.stringify(restored.mist);
 restored.dive={};restored.player.x=2000;chart(restored);
 assert.equal(prev,JSON.stringify(restored.mist));
 restored.mist.plots["0,0"][0]=1<<18;assert.throws(()=>validateMist(restored))
}
console.log("Shroud preserved diagonal paths across 4 quadrants, reload, duplicate steps, underground pause and invalid masks");

