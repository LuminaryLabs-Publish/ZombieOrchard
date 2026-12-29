import {waveFor} from "./watch.js";
import {isOutside} from "./gates.js";
import {pack} from "./cohesion.js";

export const directions=["East","South","West"];
export function sizeAtDusk(s,watch){
  return waveFor(watch,s.day).count+
    Math.min(watch.growth-1,Math.floor(s.pressure/24))+
    (s.mode==="blight"?5:s.mode==="gentle"?-3:0);
}
export function gateIndex(s,i,hunt){
  if(hunt)return s.player.x>18?0:s.player.x< -18?2:1;
  return (s.gate+s.day+i)%3;
}
export function watchSign(s,estate,watch){
  const status=s.ward===1?"last":s.ward>1?"sealed":"exposed";
  const ready=s.endless&&!s.dive&&(s.phase==="night"||s.left<=pack.watch.warning);
  let lane=-1;
  if(ready){
    // Follow the closest actual attacker after the first warning. Scouts are
    // already out in the fields and don't telegraph a fictitious fourth gate.
    let min=Infinity;
    for(const e of s.pests){
      if(e.scout||e.lane==null)continue;
      const d=(e.x-s.heart.x)**2+(e.z-s.heart.z)**2;
      if(d<min){min=d;lane=e.lane}
    }
    if(lane<0){
      const count=s.phase==="night"?s.remaining:sizeAtDusk(s,watch);
      if(count>0)lane=gateIndex(s,count,isOutside(s.player,estate)&&
        (s.phase==="day"||s.age<.15||count%3===0));
    }
  }
  return {lane,status,tint:pack.watch[status],name:directions[lane]??""};
}
