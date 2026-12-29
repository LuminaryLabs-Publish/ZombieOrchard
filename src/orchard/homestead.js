import {pack} from "./cohesion.js";
import {cell,rise,keyOf,at,distance,grade,rail,normals,sides,survey,stage} from "./frontier.js";
import {constrainPlayer} from "./gates.js";

export const plans=["fence","gate","turret","shed","barricade","sapling"];
export const prices={fence:{wood:2},gate:{wood:3},sapling:{apples:1}};
export const newLand=()=>({version:1,revision:0,cells:{},rails:{}});
export function record(s,p){return s.range?.cells[p.key]}
export function complete(s,p){return p.rails.every(e=>s.range?.rails[e.id])&&p.rails.some(e=>s.range?.rails[e.id]==="gate")}
export function remote(v){return Math.abs(v.x)>20.3||v.z>16||v.z< -22}
export function reveal(s,p){
 const f=s.range??=newLand();
 return f.cells[p.key]??={cut:0,owned:false,planted:[],last:0}
}
export function passage(s){
 if(s.generator!==4)return;
 const v=s.dive?.porch??s.player;
 if(!remote(v))return;
 const p=survey(keyOf(s),cell(v.x),cell(v.z),s.landVersion??1);
 if(p.door&&distance(p.door,v)<2.6)return p
}
function check(v){if(!v)throw Error("Damaged frontier record")}
export function checkLand(s){
 check(s.landVersion===undefined||s.generator===4&&[1,2].includes(s.landVersion));
 if(s.range===undefined)return;
 const f=s.range;
 check(s.generator===4&&f.version===1&&Number.isSafeInteger(f.revision)&&f.revision>=0);
 for(const [id,r] of Object.entries(f.rails))check(/^[xz]-?\d+:-?\d+$/.test(id)&&["gate","fence"].includes(r));
 for(const [id,c] of Object.entries(f.cells)){
   const [i,j]=id.split(",").map(Number),p=survey(keyOf(s),i,j,s.landVersion??1);
   check(p.key===id&&!p.home&&Number.isInteger(c.cut)&&c.cut>=0&&c.cut<=7&&typeof c.owned==="boolean"&&(!c.owned||c.cut===7));
   check(Array.isArray(c.planted)&&c.planted.length<=32&&Number.isInteger(c.last)&&c.last>=0&&c.last<=s.day);
   for(const v of c.planted)check(Number.isFinite(v.x)&&Number.isFinite(v.z)&&at(v)===id&&Number.isInteger(v.harvest)&&v.harvest<=s.day);
 }
}
export function hint(s,kit){
 if(s.generator!==4||s.dive)return null;
 const v=s.player,p=kit.get(s,cell(v.x),cell(v.z)),c=record(s,p), w=kit.work;
 if(w){
   let q={...w,p,x:v.x+Math.sin(v.yaw)*p.offset,z:v.z+Math.cos(v.yaw)*p.offset,yaw:w.rot*Math.PI/2};
   if(w.id==="gate"||w.id==="fence"){
     const side=p.rails[w.rot];
     const [dx,dz]=normals[w.rot];
     if(w.id==="fence"&&p.i+dx===0&&p.j+dz===0&&!p.home)
       return {...q,x:side.x,z:side.z,side,reason:"Leave a gate toward home"};
     return {...q,x:side.x,z:side.z,side,reason:p.home?"Cross the gate first":s.range?.rails[side.id]&&!(w.id==="gate"&&s.range.rails[side.id]==="fence")?"Already fenced":w.id==="fence"&&p.rails.every(e=>e===side||s.range?.rails[e.id]==="fence")?"Finish with a gate":""}
   }
   let reason="";
   if(!p.home&&!c?.owned)reason="Claim this plot first";
   else if(at(q)!==p.key)reason="Outside plot";
   else if(s.built.some(b=>distance(q,b)<2.25)||s.pests.some(b=>distance(q,b)<2))reason="Occupied";
   else if(!p.home){
     const dx=Math.abs(q.x-p.x),dz=Math.abs(q.z-p.z);
     if(Math.max(dx,dz)>15||Math.min(dx,dz)<2)reason="Keep trails open";
     else if(grade(p.seed,q.x,q.z)>p.slope)reason="Too steep";
     else if(p.trees.concat(c.planted).some(t=>distance(t,q)<2.1)||p.door&&distance(p.door,q)<3)reason="Blocked";
     else if(w.id==="sapling"&&c.planted.length>=32)reason="Orchard full";
   }else if(w.id==="sapling")reason="Plant on claimed land";
   else reason=kit.blocked(s,q,w.id);
   if(!reason&&!["sapling"].includes(w.id)&&s.built.filter(b=>at(b)===p.key).length>=10)reason="Plot full";
   if(!reason&&w.id==="shed"&&s.built.some(b=>b.kind==="shed"))reason="One cider shed per farm";
   return {...q,reason};
 }
 if(p.home)return null;
 const near=p.brush.find(b=>!((c?.cut||0)&(1<<b.id))&&distance(b,v)<p.reach);
 if(near)return {...near,id:"clear",bit:1<<near.id,p};
 const fruit=c?.planted.find(a=>a.harvest<s.day&&distance(a,v)<p.reach);
 if(fruit)return {id:"harvest",fruit,p,x:fruit.x,z:fruit.z};
 const tree=p.trees.find(t=>distance(t,v)<p.reach);
 if(tree&&c?.last!==s.day)return {id:"wood",p,x:tree.x,z:tree.z};
 return null
}
export function choose(s,kit,id,rot){
 const p=kit.get(s,cell(s.player.x),cell(s.player.z));
 const open=p.rails.findIndex(e=>{
   const [dx,dz]=normals[e.i];
   return !s.range?.rails[e.id]&&(id!=="fence"||p.i+dx!==0||p.j+dz!==0)
 });
 kit.work={id,rot:rot??(id==="fence"||id==="gate"?Math.max(0,open):0)};
 kit.progress=0
}
function note(s,text){s.message=text;s.note=2}
export function work(s,input,ctx){
 const k=ctx.front;
 if(!k||!input.hold||s.player.hurt>0||s.player.moving||s.ended||!ctx.current()){
   if(k){k.progress=0;k.lock=null;if(!input.hold)k.latched=false}
   return
 }
 if(k.latched)return;
 const h=hint(s,k);
 if(!h){k.progress=0;k.lock=null;return}
 const {p,x,z,id,side}=h,tag=[id,x,z,p.key].join("/");
 const cost=k.cost(id);
 const reason=h.reason||Object.keys(cost).some(t=>s[t]<cost[t])&&"Missing supplies";
 if(reason){k.progress=0;note(s,reason);return}
 if(k.lock!==tag){k.progress=0;k.lock=tag}
 const ticks=side?21:id==="clear"?16:id==="harvest"?8:p.hold;
 k.progress+=1/ticks;
 s.player.swing=.24;
 if(k.progress<.99999)return;
 k.latched=true;k.progress=0;k.lock=null;
 let message="Built · "+id;
 const c=p.home?null:reveal(s,p);
 if(id==="clear"){c.cut|=h.bit;s.wood+=4;message="Cleared · +4 wood"}
 else if(id==="wood"){s.wood+=3;c.last=s.day;message="Gathered +3 wood"}
 else if(id==="sapling"){c.planted.push({x,z,harvest:s.day});message="Planted · Fruit at dawn"}
 else if(id==="harvest"){h.fruit.harvest=s.day;s.apples+=3;message="+3 apples"}
 else if(side){
   s.range.rails[side.id]=id;
   message=sides[h.rot]+" "+id+" finished";
 }else{
   const hp=id==="barricade"?(s.voyage.roles.includes(1)?165:125):75;
   s.built.push({id:++s.serial,kind:id,x,z,hp,max:hp,cool:0,yaw:h.yaw,hurt:0})
 }
 for(const [key,v] of Object.entries(cost))s[key]-=v;
 k.work=null;
 if(side){
   const open=p.rails.filter(e=>!s.range.rails[e.id]);
   if(open.length){
     const [a,b]=normals[open[0].i];
     const gate=(! (p.i+a)&&!(p.j+b))||(open.length===1&&!p.rails.some(e=>s.range.rails[e.id]==="gate"));
     choose(s,k,gate?"gate":"fence")
   }
 }
 if(c&&c.cut===p.required&&complete(s,p)&&!c.owned){c.owned=true;message="Claimed · "+p.title+" · Plant and build"}
 if(side){
   const [dx,dz]=normals[side.i],other=k.get(s,p.i+dx,p.j+dz),adj=record(s,other);
   if(adj&&!adj.owned&&adj.cut===other.required&&complete(s,other)){
     adj.owned=true;message+=" · Claimed neighboring "+other.title
   }
 }
 if(s.range)s.range.revision++;
 const cue=pack.work[id]??pack.work.build;
 // A long fence is struck at the post nearest the keeper.
 let cx=x,cz=z;
 if(side){
   const [a,b]=normals[side.i],step=pack.land.post;
   let along=step*Math.round(((s.player.x-x)*b+(s.player.z-z)*a)/step);
   if(!along&&id==="gate")along=step;
   cx+=b*along;cz+=a*along;
 }
 const y=(a,b)=>rise(p.seed,a,b);
 const nx=y(cx-.5,cz)-y(cx+.5,cz),nz=y(cx,cz-.5)-y(cx,cz+.5),len=Math.hypot(nx,1,nz);
 ctx.emit(id==="harvest"?"pick":"build",{x:cx,z:cz,kind:id,verb:id,
   target:side?.id??tag,surface:id==="sapling"?"soil":id==="harvest"?"fruit":"wood",
   contact:[cx,y(cx,cz)+cue.height,cz],normal:[nx/len,1/len,nz/len],
   completion:[p.key,s.frame,s.range?.revision??0,id].join("/"),tick:s.frame});
 note(s,message);k.dirty=true
}

export function roam(s,field,k,old){
 const v=s.player;

 if(!remote(old)&&!remote(v)){constrainPlayer(v,field);return}

 if(Math.abs(v.x)<20.4&&v.z<16.3&&v.z> -22.3){
   if(Math.abs(v.x)>17&&Math.abs(v.z)<.84||Math.abs(v.x)<.84&&v.z>14)return;
   if(!remote(old)){constrainPlayer(v,field);return}
   Object.assign(v,old);return
 }
 const p=k.get(s,cell(v.x),cell(v.z));
 if(p.home){s.range??=newLand();return}
 const c=record(s,p);
 for(const edge of p.rails){
   const fence=s.range?.rails[edge.id];if(!fence)continue;
   const [a,b]=normals[edge.i],along=Math.abs(a?(v.z-edge.z):(v.x-edge.x));
   if(fence==="gate"&&along<p.gate)continue;
   if(Math.abs(a?(v.x-edge.x):(v.z-edge.z))<.42){Object.assign(v,old);return}
 }
 if(p.door&&v.z<p.door.z-.45&&v.z>p.door.z-3.8&&Math.abs(v.x-p.door.x)<3)Object.assign(v,old);
 for(const t of [...p.trees,...c?.planted||[]]){
   const d=distance(t,v);
   if(d<.55&&d>0){v.x=t.x+(v.x-t.x)*.55/d;v.z=t.z+(v.z-t.z)*.55/d}
 }
 if(!c||p.door&&!c.found&&distance(v,p.door)<4){
   const found=reveal(s,p);k.dirty=true;
   if(p.door&&distance(v,p.door)<4){found.found=true;note(s,"Mine discovered · Mountain Clock")}
   else note(s,p.title+" · Clear three blighted stumps")
 }
}

