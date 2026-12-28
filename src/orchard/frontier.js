// Pure, editable survey operations. Streaming and synchronous collision use the
// same operation implementations as the recorded Nexus Sequences.
import {sight} from "./shroud.js";
import {mix} from "./estate.js";
export const stage="open";
export const cell=n=>Math.floor((n+18)/36);
export const addr=(x,z)=>x+","+z;
export const at=p=>addr(cell(p.x),cell(p.z));
const span=Math.hypot;
export const distance=(a,b)=>span(a.x-b.x,a.z-b.z);
const ease=x=>{let t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
const hash=(x,z,seed)=>mix(mix(seed,x),z)>>>0;
const fract=(x,z,seed)=>hash(x,z,seed)/4294967296;
export function hill(seed,x,z){
 const a=seed%607,u=x*.041+a,v=z*.049-a;
 const fold= Math.sin(u)*Math.cos(v)+.32*Math.sin(u*2+v*.8);
 return ease((fold+.33)*.91);
}
export function rise(seed,x,z){
 const d=Math.max(Math.abs(x),Math.abs(z)), edge=ease((d-18)/10);
 if(!edge)return 0;
 const u=x-cell(x)*36,v=z-cell(z)*36, hillWeight=hill(seed,x,z);
 const spine=ease((Math.min(Math.abs(u),Math.abs(v))-2)/12);
 const ridge=cell(x)===1&&cell(z)===0 ? 3.5*ease((-v-5)/10)*ease((18-Math.abs(u))/6)*ease((18+v)/3) : 0;
 return edge*(ridge+.6*Math.sin(.103*x+.044*z)+.54*Math.cos(z*.096)+
  spine*(.27+hillWeight*6)*(.78+.15*Math.sin(x*.36)+.07*Math.sin(z*.54)));
}
export function grade(seed,x,z){
 return span(rise(seed,x+.5,z)-rise(seed,x-.5,z),rise(seed,x,z+.5)-rise(seed,x,z-.5))
}
export const keyOf=s=>mix(s.seed,s.voyage.site+513)>>>0;
export const sides=["North","East","South","West"];
export const normals=[[0,-1],[1,0],[0,1],[-1,0]];
export function rail(p,i){
 const [x,z]=normals[i];
 return {x:p.x+18*x,z:p.z+18*z,id:x?"x"+(p.i+(x>0))+":"+p.j:"z"+p.i+":"+(p.j+(z>0)),i}
}
const operations={
 frontier:({i,j,seed})=>{
   if(![i,j,seed].every(Number.isSafeInteger))throw Error("Bad plot");
   return {i,j,seed,x:36*i,z:36*j,key:addr(i,j),salt:hash(i,j,seed),home:!i&&!j,east:i===1&&!j}
 },
 watershed:p=>({...p,rock:p.east?.39:hill(p.seed,p.x,p.z),spring:!p.east&&p.salt%7===2}),
 trails:p=>({...p,road:1.65,buffer:2.6}),
 prospect:p=>({...p,door:(!p.home&&(p.east||p.salt%5===0||(! (p.i%3)&&!(p.j%3))))?{x:p.x,z:p.z-10}:null}),
 habitat:p=>{
   const trees=[], repair=[];
   const count=p.home?0:Math.round(3+(1-p.rock)*32);
   for(let n=0;n<count;n++){
     for(let t=0;t<=2;t++){
       let u=fract(n,t,p.salt)*29-14.5,v=fract(t,n,p.salt^3751)*29-14.5;
       let x=p.x+u,z=p.z+v;
       if(Math.min(Math.abs(u),Math.abs(v))<p.buffer||grade(p.seed,x,z)>.61||
          (p.i===0&&p.j===-1&&v>7&&Math.abs(u)<11)||
          (p.east&&u< -10&&Math.abs(v)<6)||
          trees.some(b=>span(b.x-x,b.z-z)<3))continue;
       trees.push({x,z,scale:.72+fract(n,5,p.salt)*.65,kind:(n%4||p.rock>.55)?"pine":"tree",id:n});
       if(t)repair.push([n,t]);
       break
     }
   }
   return {...p,trees,repair}
 },
 interactions:p=>({...p,reach:2.35}),
 clearing:p=>({...p,brush:p.home?[]:[[-6,0],[0,5],[6,0]].map(([x,z],id)=>({x:p.x+x,z:p.z+z,id}))}),
 placement:p=>({...p,offset:2.45,slope:.34}),
 construction:p=>({...p,hold:36}),
 boundary:p=>({...p,rails:normals.map((_,i)=>rail(p,i)),gate:1.7}),
 claim:p=>({...p,required:(1<<p.brush.length)-1}),
 expedition:p=>({...p,portal:p.door?mix(p.salt,8105)>>>0:null}),
 siege:p=>({...p,siegePeriod:210}),
 "frontier-ledger":p=>({...p,title:p.home?"Old orchard":p.east?"East hollow":p.rock>.6?"High crags":p.spring?"Alder fen":"Wildwood"}),
 shroud:p=>({...p,sight}),
 surface:p=>({...p,tint:p.rock>.56?0x777363:p.spring?0x596f45:0x809354}),
 "plot-state":p=>({...p,revision:1}),
 stream:p=>({...p,radius:2}),
 orchestration:p=>{
   if(p.rails.length!==4||p.trees.some(t=>p.door&&distance(t,p.door)<2))throw Error("Unsafe survey");
   return p
 }
};
export const names=Object.keys(operations);
export const landOps=names.map(id=>({id:"orchard.front-"+id,version:"1",pure:true,inputs:{plot:"object"},outputs:{result:"object"},execute:({plot})=>({result:operations[id](plot)})}));
export function survey(seed,i,j){
 let p={seed,i,j};
 for(const name of names)p=operations[name](p);
 return p
}
export async function frontierKit(n,source,verify){
 const docs=await Promise.all(names.map(id=>source(id+".nexus")));
 async function record(seed,i,j){
   let plot={seed,i,j};
   for(const doc of docs){
     const inputs={plot};
     if(!n.sequence.lint(doc,{inputs}).ok)throw Error(doc.id+JSON.stringify(n.sequence.lint(doc,{inputs}).diagnostics));
     const result=await n.sequence.run(doc,inputs,{record:true});
     if(verify&&JSON.stringify((await n.sequence.reproduce(result.receipt)).outputs)!==JSON.stringify(result.outputs))throw Error("Replay "+doc.id);
     plot=result.outputs.plot;
   }
   if(JSON.stringify(plot)!==JSON.stringify(survey(seed,i,j)))throw Error("Plot drift");
   return plot
 }
 const cache=new Map();
 function get(s,i,j){
   const seed=keyOf(s),id=seed+"/"+addr(i,j);
   if(!cache.has(id)){
     if(cache.size>=64)cache.delete(cache.keys().next().value);
     cache.set(id,survey(seed,i,j))
   }
   return cache.get(id)
 }
 return {record,get,work:null,prepare(s){
   if(s.generator!==4)return;
   const seed=keyOf(s);
   const id=seed+"/1,0";
   if(!cache.has(id))record(seed,1,0).then(p=>{if(cache.size<64||cache.has(id))cache.set(id,p)}).catch(err=>console.error(err));
 }}
}
