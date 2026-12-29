import {pack} from "./cohesion.js";
import {normals,rise} from "./frontier.js";

// World-space cuts shared by the survey hologram and the instanced fence.
// A sloped beam spans socket to socket, never the terrain at its midpoint.
export function joinery(seed,e,kind){
  const [dx,dz]=normals[e.i],{post,span,postHeight,beam}=pack.land;
  const parts=[],gate=kind==="gate",yaw=Math.atan2(-dx,dz);
  for(let i=-span/2;i<=span/2;i+=post){
    if(gate&&!i)continue;
    const x=e.x+i*dz,z=e.z+i*dx,y=rise(seed,x,z);
    const add=(material,...args)=>parts.push({material,args});
    add("wood",x,y+postHeight/2-.14,z,.225,postHeight,.225);
    add("iron",x,y+postHeight-.20,z,.25,.075,.25);
    if(gate&&Math.abs(i)===post)add("wax",x,y+postHeight-.01,z,.236,.294,.236);
    if(i===span/2||gate&&i===-post)continue;
    const diff=rise(seed,x+post*dz,z+post*dx)-y;
    for(const h of beam)add("wood",x+post*dz/2,y+h+diff/2,z+post*dx/2,
      Math.hypot(post,diff)+.05,.14,.14,yaw,Math.atan2(diff,post));
  }
  return parts;
}
