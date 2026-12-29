// Each plot uses 18 rows of 18 bits. Visit data belongs to the current farm,
// independent of surveying, claiming and the three save slots.
export const sight=Object.freeze({reach:7,clear:7.6,bank:10.8});
function index(a){return Math.floor((a+18)/36)}
function bit(a,i){return Math.floor((a+18)/2)-18*i}
export function chart(s){
 if(s.generator!==4||s.dive)return;
 const p=s.player,x=Math.floor(p.x),z=Math.floor(p.z);
 const f=s.mist??={version:1,plots:{},revision:0};
 if(f.x===x&&f.z===z)return;
 f.x=x;f.z=z;
 let changed=false;
 for(let v=z-7;v<=z+7;v++)if(v%2)
   for(let u=x-7;u<=x+7;u++)if(u%2&&(u-x-.5)**2+(v-z-.5)**2<=sight.reach**2){
     const i=index(u),j=index(v),row=bit(v,j),flag=1<<bit(u,i);
     const rows=f.plots[i+","+j]??=Array(18).fill(0);
     if(!(rows[row]&flag)){rows[row]|=flag;changed=true}
   }
 if(changed)f.revision++
}
export function explored(s,x,z){
 if(s.generator!==4||s.dive)return true;
 if((x-s.player.x)**2+(z-s.player.z)**2<sight.clear**2)return true;
 const i=index(x),j=index(z);
 return !!(s.mist?.plots[i+","+j]?.[bit(z,j)]&(1<<bit(x,i)))
}
export function validateMist(s){
 if(s.mist===undefined)return;
 const f=s.mist;
 if(s.generator!==4||f.version!==1||![f.x,f.z,f.revision].every(Number.isSafeInteger)||f.revision<0||
    !f.plots||Array.isArray(f.plots)||typeof f.plots!=="object"||
    Object.entries(f.plots).some(([id,rows])=>!/^[-]?\d+,[-]?\d+$/.test(id)||!Array.isArray(rows)||rows.length!==18||
      rows.some(n=>!Number.isInteger(n)||n<0||n>=262144)))throw Error("Damaged survey history")
}


// Seed only the home apron. Never chart from the camera or a loaded slot.
export function unveilYard(s,porch,{side,behind,path}){
  chart(s);
  const f=s.mist;
  for(let v=Math.floor((porch.z-behind)/2)*2+1;v<=porch.z+path;v+=2){
    const width=v>porch.z+2?5:side;
    for(let u=1-width-(width%2);u<width;u+=2){
      const x=u+porch.x,i=index(x),j=index(v);
      const rows=f.plots[i+","+j]??=Array(18).fill(0);
      rows[bit(v,j)]|=1<<bit(x,i);
    }
  }
  f.revision++;
}
