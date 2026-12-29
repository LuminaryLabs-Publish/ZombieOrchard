import {farm} from "./land.js";

// Always known, even before the first tick and on slots without a survey.
// The fence crosses the 36 m plot grid. Keeping these exact bounds separate
// from the 2 m discovery cells avoids exposing a strip of the adjoining plots.
export function distanceFromFarm(x,z){
  const u=Math.abs(x);
  return Math.max(z-farm.railZ,Math.min(
    Math.max(u-farm.railX,-farm.railZ-z),
    Math.max(u-farm.loadingHalfWidth,farm.loadingBack-z),
    Math.max(u-farm.barnHalfWidth,farm.barnBack-z)
  ));
}

// Only walks in the wilderness cost save space. Each plot uses 18 rows
// of 18 bits. Returning to the yard or changing light never clears a bit.
export const sight=Object.freeze({reach:7,clear:7.6,bank:10.8});
function index(a){return Math.floor((a+18)/36)}
function bit(a,i){return Math.floor((a+18)/2)-18*i}
export function chart(s){
 if(s.generator!==4||s.dive)return;
 const p=s.player,x=Math.floor(p.x),z=Math.floor(p.z);
 if(distanceFromFarm(p.x,p.z)<=0)return;
 const f=s.mist??={version:1,plots:{},revision:0};
 if(f.x===x&&f.z===z)return;
 f.x=x;f.z=z;
 // Roll the bank away over the first few steps through a gate.
 const reach=Math.min(sight.reach,2+2*distanceFromFarm(x+.5,z+.5));
 let changed=false;
 for(let v=z-sight.reach;v<=z+sight.reach;v++)if(v%2)
   for(let u=x-sight.reach;u<=x+sight.reach;u++)if(u%2&&(u-x-.5)**2+(v-z-.5)**2<=reach**2){
     const i=index(u),j=index(v),row=bit(v,j),flag=1<<bit(u,i);
     const rows=f.plots[i+","+j]??=Array(18).fill(0);
     if(!(rows[row]&flag)){rows[row]|=flag;changed=true}
   }
 if(changed)f.revision++
}
export function explored(s,x,z){
 if(s.generator!==4||s.dive)return true;
 if(distanceFromFarm(x,z)<=0)return true;
 const i=index(x),j=index(z);
 return !!(s.mist?.plots[i+","+j]?.[bit(z,j)]&(1<<bit(x,i)))
}
export function validateMist(s){
 if(s.lantern!==undefined&&(s.generator!==4||typeof s.lantern!=="boolean"))throw Error("Invalid lamp");
 if(s.mist===undefined)return;
 const f=s.mist;
 if(s.generator!==4||f.version!==1||![f.x,f.z,f.revision].every(Number.isSafeInteger)||f.revision<0||
    !f.plots||Array.isArray(f.plots)||typeof f.plots!=="object"||
    Object.entries(f.plots).some(([id,rows])=>!/^[-]?\d+,[-]?\d+$/.test(id)||!Array.isArray(rows)||rows.length!==18||
      rows.some(n=>!Number.isInteger(n)||n<0||n>=262144)))throw Error("Damaged survey history")
}

// The gate hooks share their world positions with the fence and trail map.
export function atHook(s){
 if(s.generator!==4||s.dive)return false;
 const {x,z}=s.player;
 return Math.abs(Math.abs(x)-farm.railX)<2.3&&Math.abs(z)<2.2||
   Math.abs(z-farm.railZ)<2.3&&Math.abs(x)<2.2;
}
