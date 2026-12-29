import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createOrchardGame} from "../src/game.js";
import {fresh} from "../src/orchard/rules.js";
import {depart,newValley} from "../src/orchard/valley.js";
import {plant} from "../src/orchard/factory.js";
import {legalPlayer} from "../src/orchard/gates.js";
import {placeKeeper} from "../src/orchard/first-light.js";
import {explored,validateMist} from "../src/orchard/shroud.js";
const {product:{models,light}}=await createOrchardGame({fx:false,verify:true});
const brief=JSON.parse(readFileSync("src/orchard/brief.json"));
const n=+(process.argv[2]||50000);
const first=+(process.argv[3]||0);
const pairs=new Set(),farms=new Set();
assert(Number.isInteger(n)&&n>=18);
for(let seed=first;seed<n+first;seed++){
  const site=seed%18,{estate}=plant.execute({brief:{...brief,seed,site},models});
  const s=fresh(estate,seed,"standard",{...depart(newValley()),site},1);
  const {rng,enemyRng,serial}=s;
  const b=estate.props.find(p=>p.kind==="barn");
  const open=placeKeeper(s,estate,light);
  assert(open&&legalPlayer(s.player,estate),"keeper "+seed);
  const p=s.player,a=s.fruit[0];
  assert(legalPlayer(a,estate)&&explored(s,a.x,a.z),"apple "+seed);
  assert(Math.hypot(a.x-p.x,a.z-p.z)>1.4&&a.z-p.z<=2.1);
  assert(s.fruit.every(f=>Math.hypot(f.x-p.x,f.z-p.z)>1.4),"early auto harvest "+seed);
  for(const sign of [-1,1]){
    assert(explored(s,b.x+sign*6,b.z-3.46*b.scale));
    for(const end of [-1,1])assert(explored(s,sign*19.5,end*15));
    assert(!explored(s,sign*22,0));
  }
  for(const o of estate.props){
    if(["tree","fence","barn","heart","lantern","crate"].includes(o.kind))
      assert(explored(s,o.x,o.z),o.id+" on "+seed);
  }
  assert(estate.homestead.forage.every(f=>!explored(s,f.x,f.z)));
  assert(!s.mist&&!s.range);
  validateMist(s);
  assert(rng===s.rng&&enemyRng===s.enemyRng&&serial===s.serial);
  pairs.add(s.hero+"-"+b.variant);farms.add(site);
}
console.log(JSON.stringify({first,n,farms:farms.size,naturalPairs:pairs.size}));
