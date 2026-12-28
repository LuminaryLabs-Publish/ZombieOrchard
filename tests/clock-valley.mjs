// Fork each real paid victory from journey.mjs into isolated local storage.
// Never grant money, change the clock, or move the keeper by assignment.
import { createOrchardGame } from "../src/game.js";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const dir=process.env.ORCHARD_FIXTURES, sides={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const results=[];
const data=new Map();
const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const game=await createOrchardGame({storage,fx:false,verify:true});
const act=(k,arg)=>assert(game.act(k,arg),[k,arg,game.route,game.view().message].join("/"));
const move=(x=0,z=0)=>game.step(1/30,{x,z,run:true});
const full=Number(process.argv[2]??18);
for(let site=0;site<full;site++){
  const {ledger,plot,decision}=JSON.parse(readFileSync(dir+"/victory-"+site+".json"));
  data.clear();
  data.set("orchard.valley.1",JSON.stringify(ledger));
  data.set("zombieOrchard.2."+plot,JSON.stringify(decision));
  act("load",plot);
  assert.equal(game.route,"outcome");
  act("stay");
  let s=game.view();
  assert.equal(s.voyage.site,site);
  const initial=s.money;
  const go=(x,z)=>{
    for(let n=0;n<120;n++){
      const dx=x-s.player.x,dz=z-s.player.z,l=Math.hypot(dx,dz);
      if (l<.25)return;
      move(dx/l,dz/l);
    }
    assert.fail("blocked on "+site+" to "+[x,z]+" at "+[s.player.x,s.player.z]);
  };
  const hold=()=>{
    act("dusk");
    for(let n=0;n<5000&&!s.ended&&s.phase==="night";n++) move();
    assert(!s.ended&&s.phase==="day","failed at "+site+" on "+s.day);
  };
  const side=s.player.x<0?-2.3:2.3;
  if(s.player.z>0) go(side,2);
  go(side,-2);
  go(0,-3);
  for(const [x,z] of game.product.estate.routes[3].points.slice(1,-1))go(x,z);
  go(0,-14.7);
  assert(!game.act("descend"));
  while(s.money<game.product.watch.clock.price && s.day<12) hold();
  const bought=s.day;
  act("exchange");act("trade","clock");act("back");act("descend");
  const f=s.dive.floor;
  assert.deepEqual(f,await game.product.verifyFloor({seed:s.seed,site,day:bought,depth:1}));
  const queue=[[0,[]]],seen=new Set();
  let path;
  for(const [id,steps] of queue){
    if(id===f.boss){path=steps;break;}
    if(seen.has(id))continue;
    seen.add(id);
    for(const e of f.rooms[id].doors)queue.push([e.to,steps.concat(e)]);
  }
  const frozen=s.left;
  for(const edge of path){
    go(0,0);
    for(let t=0;t<80&&s.dive.room!==edge.to;t++)move(...sides[edge.side]);
    assert.equal(s.dive.room,edge.to);
    if(edge.to===f.boss){
      writeFileSync(dir+"/king-"+site+".json",JSON.stringify(s));
      act("interrupt");act("save");act("title");act("load",plot);
      assert.deepEqual(game.view(),s);
      s=game.view();
    }
    for(let t=0;t<1500 && s.dive && s.pests.length;t++){
      const boss=s.pests.find(e=>e.kind==="king"&&e.mark&&e.slam<.65);
      const aim=boss?(boss.mark.x>0?-3:3):0;
      const {x,z}=s.player;
      move(Math.abs(x-aim)>.16?Math.sign(aim-x):0,Math.abs(z)>.16?-Math.sign(z):0);
    }
    assert(s.dive && !s.pests.length,"fight "+site+" / "+edge.to);
  }
  act("extract");assert.equal(s.relics,1);assert.equal(s.left,frozen);
  act("exchange");act("trade","brace");act("back");
  assert(!game.act("descend"));
  hold();
  assert.equal(s.day,bought+1);
  assert.deepEqual(game.valley,ledger);
  results.push({site,theme:f.theme,initial,bought,ore:s.ore+5,day:s.day});
  act("title");
}
console.log(JSON.stringify(results));
