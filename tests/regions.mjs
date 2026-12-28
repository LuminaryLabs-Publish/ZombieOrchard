import {survey,rail,rise,cell,stage} from "../src/orchard/frontier.js"
import assert from "node:assert/strict"
const radius=Number(process.argv[2]||1)
let edges=0,sites=0;
for(let seed of [9182,4021,0,4294967295]){
 for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
  const p=survey(seed,a,b);
  sites++;
  assert.deepEqual(p,survey(seed,a,b));
  assert.equal(cell(p.x),a);
  for(const [i,j,k] of [[a+1,b,1],[a,b+1,2]]){
   if(i>radius||j>radius)continue;
   const q=survey(seed,i,j);
   assert.equal(p.rails[k].id,q.rails[(k+2)%4].id)
   for(let n=-18;n<=18;n++){
     const v=rise(seed,p.x+(k===1?18:n),p.z+(k===1?n:18))
     assert.equal(v,rise(seed,q.x+(k===1?-18:n),q.z+(k===1?n:-18)))
   }
   edges++
  }
 }
}
console.log({radius,sites,edges,stage})

