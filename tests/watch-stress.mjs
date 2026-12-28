// Controlled later-night states. These test crowd safety and reachability,
// not how long a real player survives. See watch.mjs for the earned campaign.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createOrchardGame } from "../src/game.js";
import { fresh, advance, dusk, validateSave, stay } from "../src/orchard/rules.js";
import { depart, newValley } from "../src/orchard/valley.js";
import { plant } from "../src/orchard/factory.js";
import { legalPlayer } from "../src/orchard/gates.js";
import { waveFor } from "../src/orchard/watch.js";
const game = await createOrchardGame({fx:false,verify:true});
const brief = JSON.parse(readFileSync("src/orchard/brief.json"));
const {watch,models}= game.product;
const emit=()=>{};
const results={sites:18,tests:0,reopened:0,peak:0,timeouts:[],waves:{},won:0,lost:0};
for(let site=0;site<18;site++){
  const seed=2091+site*117;
  const field=plant.execute({brief:{...brief,seed,site},models}).estate;
  const ctx={watch,field,radii:{trunk:.53,shrine:1.25,structure:1.04},
    limits:{live:18,watch:32,hands:3,structures:10},emit};
  for(const mode of ["gentle","standard","blight"]){
    for(const day of [6,10,21]){
      const s=fresh(field,seed,mode,depart(newValley(),site),1);
      Object.assign(s,{day:5,phase:"night",ended:"won"});
      assert(stay(s,field,watch,emit));
      s.day=day;
      s.owned.push("scythe");s.tool="scythe";
      s.player.z=-14.8;s.player.x=0;
      if (day!==10) s.ward=1;
      dusk(s,emit,watch);
      const expected=waveFor(watch,day);
      results.waves[mode+day]=s.remaining;
      let last=0;
      for(let i=0;i<6400&&!s.ended&&s.phase==="night";i++){
        advance(s,{x:0,z:0,assist:true},ctx);
        results.peak=Math.max(results.peak,s.pests.length);
        assert(s.pests.length<=expected.live);
        if(i%21===0)assert(s.pests.every(e=>legalPlayer(e,field)));
        if(s.ward)assert(s.heart.hp===100 && s.player.hp===100);
        if(!s.ended && i===400){validateSave(s,field,watch);results.reopened++}
        if(s.kills>last)last=s.kills;
      }
      results.tests++;
      if(s.phase==="day")results.won++;
      else if(s.ended)results.lost++;
      else results.timeouts.push({site,day,mode,remaining:s.remaining,live:s.pests.length,enemy:s.pests[0]});
    }
  }
}
console.log(JSON.stringify({...results,timeouts:results.timeouts.length,example:results.timeouts[0]}));
assert.equal(results.timeouts.length,0);
assert.equal(results.peak,32);
