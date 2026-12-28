import {survey,grade,rise} from "../src/orchard/frontier.js";
import {mix} from "../src/orchard/estate.js";
import assert from "node:assert/strict";
let flat=0,crag=0,green=0,sparse=0,mines=0,repairs=0,edges=0;
const N=Number(process.argv[2]||50000);
for(let k=0;k<N;k++){
 const a=k%401-200,b=Math.floor(k/401)-67,seed=mix(k,513+k%18);
 const p=survey(seed,a,b);
 if(p.home)continue;
 if(p.door)mines++;
 if(p.rock<.12){flat++;green+=p.trees.length}
 if(p.rock>.85){crag++;sparse+=p.trees.length}
 for(const t of p.trees)assert(Math.min(Math.abs(t.x-p.x),Math.abs(t.z-p.z))>2.5);
 for(const [,attempt] of p.repair){assert(attempt<=2);repairs++}
 for(const [i,j,n] of [[1,0,1],[0,1,2],[-1,0,3],[0,-1,0]]){
  const q=survey(seed,a+i,b+j);
  assert.equal(q.rails[(n+2)%4].id,p.rails[n].id);
  const x=p.x+i*18,z=p.z+j*18;
  assert.equal(rise(seed,x,z),rise(seed,q.x-i*18,q.z-j*18));
  assert(Number.isFinite(grade(seed,x,z)));edges++
 }
}
assert(green/flat>sparse/crag);
console.log(JSON.stringify({neighborhoods:N,edges,mines,repairs,flatTrees:green/flat,mountainTrees:sparse/crag}));
