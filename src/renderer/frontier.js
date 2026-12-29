import {explored} from "../orchard/shroud.js";
import {pack,district} from "../orchard/cohesion.js";
import {joinery} from "../orchard/joinery.js";
import * as T from "../vendor/three.js";
import {cell,rise,keyOf,normals} from "../orchard/frontier.js";
import {soilMaterial} from "../art/landscape.js";
import {random} from "../orchard/estate.js";
import {terrainGrid} from "./terrain-grid.js";
import {instanceWindow, patchWindow} from "./visibility.js";

// Warm only the approach to the visible ring. Keep the immediate path for a
// teleport, a cold resume or a browser without module workers. Never wait on
// a worker to fill visible land. A stale reply cannot overwrite another farm.
export function terrainQueue(create) {
  let worker, serial = 0, disabled = false;
  const pending = new Map();
  function stop() {
    disabled = true;
    worker?.terminate();
    pending.clear();
  }
  return {
    warm(plot) {
      if (disabled || pending.has(plot.key)) return;
      try {
        if (!worker) {
          worker = create();
          worker.onerror = e => { e.preventDefault(); stop(); };
          worker.onmessage = ({data}) => {
            const slot = pending.get(data.key);
            if (slot?.id === data.id) slot.grid = data.grid;
          };
        }
        const id = ++serial;
        pending.set(plot.key,{id});
        worker.postMessage({id,plot});
      } catch { stop(); }
    },
    take(plot) {
      const entry = pending.get(plot.key);
      pending.delete(plot.key);
      return entry?.grid ?? terrainGrid(plot);
    },
    retain(keys) {
      for (const key of pending.keys()) if (!keys.has(key)) pending.delete(key);
    },
    clear() { pending.clear(); }
  };
}

function terrain(p,clock,grid){
 const g=new T.BufferGeometry();
 g.setIndex(new T.BufferAttribute(grid.index,1));
 for(const [key,buffer] of Object.entries({
   position:grid.positions,normal:grid.normals,uv:grid.uv,soil:grid.soil,color:grid.colors
 }))g.setAttribute(key,new T.BufferAttribute(buffer,key==="uv"?2:3));
 const m=new T.Mesh(g,soilMaterial(clock,district(p.site).wet));
 m.position.set(p.x,0,p.z);m.receiveShadow=true;m.userData.own=true;
 m.renderOrder=10;
 m.updateMatrixWorld();
 return m
}
export function trailScene(scene,game,model,clock){
 const release=game.product.light.release;
 const queue=terrainQueue(()=>new Worker(new URL("./terrain-worker.js",import.meta.url),{type:"module"}));
 const kit=game.product.front,tiles=new Map(),tmp=new T.Object3D(),box=new T.BoxGeometry(),log=new T.CylinderGeometry(.78,1,1,9),rock=new T.DodecahedronGeometry(1,0);
 const mat=new T.MeshStandardMaterial({roughness:pack.craft.roughWood}),
 iron=new T.MeshStandardMaterial({roughness:pack.craft.roughIron,metalness:.64}),
 stone=new T.MeshStandardMaterial({roughness:.98}),
 steel=box.clone(),ghost=new T.MeshBasicMaterial({color:0x78ffed,depthWrite:false,transparent:true,opacity:.48});
 const group=new T.Group();scene.add(group);
 const batch=(parent,geo,material,instances,cast=true)=>{
   const mesh=new T.InstancedMesh(geo,material,instances.length);
   instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,new T.Color(color))});
   mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);
   parent.userData.instances.push(instanceWindow(mesh,instances));
 };
 function place(x,y,z,w,h,d,angle=0,roll=0){
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,angle,roll);tmp.updateMatrix();return tmp.matrix.clone()
 }
 function build(p,s,base){
   const group=new T.Group(),c=s.range?.cells[p.key],shapes=new Map();
   const h=(x,z)=>rise(p.seed,x,z),rng=random(p.salt),site=district(s.voyage?.site),wood=p.spring?pack.craft.wetTimber:site.wood;
   group.userData.instances=[];
   const land=base || terrain(p,clock,queue.take(p));
   group.add(land);
   group.userData.land=land;
   land.userData.select??=patchWindow(land,release.patchMetres);
   function shape(geo,color,x,y,z,w,b,d,a=0,r=0){
     if(!shapes.has(geo))shapes.set(geo,[]);
     shapes.get(geo).push([place(x,h(x,z)+y,z,w,b,d,a,r),color])
   }
   const block=(...args)=>shape(box,...args);
   const all=[...p.trees,...(c?.planted||[]).map(t=>({...t,kind:"tree",scale:.78}))];
   for(const kind of ["pine","tree"]){
     const points=all.filter(t=>t.kind===kind);
     if(!points.length)continue;
     const tree=model(kind,(p.salt+17*(s.voyage?.site??0)+(p.spring?7:0))%pack.counts[kind]);tree.updateMatrixWorld(true);
     const matrices=points.map(t=>place(t.x,h(t.x,t.z)-.1,t.z,t.scale,t.scale,t.scale,rng()*6.28));
     tree.traverse(o=>{
       if(o.isMesh)batch(group,o.geometry,o.material,matrices.map(m=>[m.clone().multiply(o.matrixWorld)]))
     })
   }
   for(let i=0;i<220;i++){
     const x=p.x+rng()*35-17.5,z=p.z+rng()*35-17.5;
     if(Math.min(Math.abs(x-p.x),Math.abs(z-p.z))<2)continue;
     const scale=rng()*.26+.07;
     if(i%6===0)shape(rock,site.stone,x,.01,z,scale*1.7,scale,scale,rng()*4);
     else for(let j=-1;j<=1;j++)block(j?site.leaf:0x9b942f,x+j*.09,scale*.4,z,.047,scale,.045,rng()*4,j*.53)
   }
   for(const t of p.brush){
    if(!explored(s,t.x,t.z))continue;
    if(c?.cut&(1<<t.id)){
      shape(log,pack.craft.timber,t.x,.079,t.z,.34,.21,.33);
      shape(log,pack.craft.wax,t.x,.194,t.z,.253,.023,.25);
      for(let j=0;j<4;j++)block(pack.craft.wax,t.x+Math.cos(j*2)*.44,.035,t.z+Math.sin(j*2)*.49,.116,.064,.046,j);
      continue;
    }
    for(let i=0;i<7;i++)shape(log,i%2?0x593c29:0x432823,t.x+rng()*.6-.3,.39,t.z+rng()*.5-.25,.19,.7+rng()*.5,.18,i,(rng()-.5)*1.5);
    for(let j=0;j<4;j++)shape(rock,0xd55024,t.x+.33,.48+j*.12,t.z+j*.09,.19,.085,.2);
    block(0xdaa66a,t.x-.45,.76,t.z,.09,1.6,.1);
    block(0xb32e20,t.x-.25,1.42,t.z,.46,.29,.08)
   }
   if(p.door&&explored(s,p.door.x,p.door.z)){
     const {x,z}=p.door,y=h(x,z);
     const {teeth,scale,railHalf,spacing,ties}=pack.mine;
     // All lintels meet a shared elevation, even when the footings differ.
     const fix=(geo,col,a,b,c,...size)=>shape(geo,col,a,y+b-h(a,c),c,...size);
     for(let i=0;i<26;i++){
       const a=i*2.4,r=1.5+rng()*2,b=x+Math.sin(a)*r,d=z-1.6+Math.cos(a)*1.25;
       shape(rock,[site.stone,site.wet>.48?pack.craft.moss:0x493e35,site.stone,0x88765b][i%4],b,y-h(b,d)+.65,d,1.28,1.6+rng()*1.35,1.1,a,.2)
     }
     block(0x100d0b,x,1.21,z,2.65,2.9,.4);
     for(const k of [-1,1]){
       const axis=x+1.29*k,foot=h(axis,z+.25)-y-.25;
       fix(box,wood,axis,(3.2+foot)/2,z+.25,.31,3.2-foot,.43);
       fix(box,pack.craft.wetTimber,x+k*1.01,2.38,z+.32,.24,1.7,.32,0,-k*.69);
       fix(box,0xffba4e,axis,1.85,z+.54,.25,.45,.24);
       fix(steel,pack.craft.iron,axis,2.12,z+.54,.34,.12,.29);
       for(const t of [.26,2.69])fix(steel,pack.craft.iron,axis,t,z+.25,.345,.14,.47);
       for(let i=0;i<ties;i++){
         const a=x+railHalf*k,b=z+i*spacing,c=b+spacing/2,d=h(a,b+spacing)-h(a,b);
         shape(steel,pack.craft.iron,a,h(a,b)+d/2-h(a,c)+.135,c,
           Math.hypot(spacing,d)+.01,.105,.097,-Math.PI/2,Math.atan2(d,spacing));
       }
     }
     fix(box,wood,x,2.87,z+.3,3.65,.46,.45);
     for(let j=0;j<ties;j++){
       const v=z+j*spacing,d=h(x+1,v)-h(x-1,v);
       block(wood,x,.035+(h(x+1,v)+h(x-1,v))/2-h(x,v),v,Math.hypot(2.07,d),.1,.26,0,Math.atan2(d,2));
     }
     for(let j=0;j<teeth;j++){
       const a=j*2*Math.PI/teeth;
       fix(steel,pack.craft.wax,x+scale*Math.cos(a),2.9+scale*Math.sin(a),z+.59,.145,.11,.08,0,a);
     }
     fix(steel,pack.craft.heart,x,2.96,z+.64,.08,.58,.08,0,.35);
     const light=new T.PointLight(0xff952f,13,6);light.position.set(x,y+2,z+1.3);group.add(light)
   }
   if(c?.owned){
    block(wood,p.x-2,1.6,p.z-2,.13,3.25,.13);
    block(0xa9341f,p.x-1.46,2.73,p.z-2,1.1,.74,.09);
    block(0xf6bc49,p.x-1.56,2.74,p.z-2,.29,.29,.11,0,.78)
   }
   for(const a of c?.planted||[]){
     shape(log,pack.craft.timber,a.x,.01,a.z,.62,.095,.62);
     block(wood,a.x+.38,.52,a.z,.06,1.1,.06);
     block(pack.craft.wax,a.x+.34,.82,a.z,.23,.08,.072);
   }
   for(const a of c?.planted||[])if(a.harvest<s.day)for(let k=0;k<3;k++)
     shape(rock,0xd62c16,a.x+Math.cos(k*2)*.68,1+k*.18,a.z+Math.sin(k*2)*.68,.17,.18,.17);
   for(const e of p.rails){
     const item=s.range?.rails[e.id];
     if(!item)continue;
     const [dx,dz]=normals[e.i];
     if((dx<0||dz<0)&&(p.i+dx!==0||p.j+dz!==0))continue;
     for(const {material,args} of joinery(p.seed,e,item)){
       const geo=material==="wood"?box:steel;
       if(!shapes.has(geo))shapes.set(geo,[]);
       shapes.get(geo).push([place(...args),material==="wood"?wood:pack.craft[material]]);
     }
   }
   for(const [geo,items] of shapes)batch(group,geo,geo===steel?iron:geo===rock?stone:mat,items);
   return group
 }
 let warmed,preview,tag="",last;
 function drop(o){
   group.remove(o);
   o.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.userData.own){m.geometry.dispose();m.material.dispose()}})
 }
 return (s,title,estate,clip,view)=>{
   if(last!==estate){
     for(const o of tiles.values())drop(o);
     if(preview)drop(preview);
     preview=null;tiles.clear();queue.clear();last=estate;tag="";warmed=null;
   }
   group.visible=!!estate.homestead&&!title;
   if(!group.visible)return;
   const p=s.player,i=cell(p.x),j=cell(p.z),active=new Set();
   const seed=keyOf(s),region=seed+"/"+i+"/"+j;
   if(warmed!==region){
     warmed=region;
     for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)kit.get(s,i+x,j+z)
   }
   const stamp=s.day+"/"+(s.range?.revision??0)+"/"+(s.mist?.revision??0);
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const a=i+dx,b=j+dz;
      if(!a&&!b)continue;
      const x=Math.abs(a*36-p.x),z=Math.abs(b*36-p.z),pad=release.warmMetres;
      if(x>=48+pad||z>=40+pad)continue;
      const q={...kit.get(s,a,b),site:s.voyage?.site},id=q.key;
      const known=!!s.mist?.plots[id];
      const distance=Math.hypot(Math.max(0,x-18),Math.max(0,z-18));
      if(!known&&distance>=q.sight.bank+7+pad)continue;
      active.add(id);
      let o=tiles.get(id);
      if(x>=48||z>=40||(!known&&distance>=q.sight.bank+7)){
        if(o)o.visible=false;
        else queue.warm(q);
        continue;
      }
      // Buildings and crops change on edits or dawn. Preserve the terrain
      // and its GPU buffers when brush, rail or harvest state changes.
      if(!o||o.userData.stamp!==stamp){
        const c=s.range?.cells[id];
        const revision=JSON.stringify([q.door&&explored(s,q.door.x,q.door.z),
          q.brush.map(b=>explored(s,b.x,b.z)),c?.cut,c?.owned,c?.planted?.map(t=>[t.x,t.z,t.harvest<s.day]),
          ...q.rails.map(e=>s.range?.rails[e.id])]);
        if(!o||o.name!==revision){
          const land=o?.userData.land;
          if(o){o.remove(land);drop(o)}
          o=build(q,s,land);o.name=revision;tiles.set(id,o);group.add(o);
        }
        o.userData.stamp=stamp;
      }
      o.visible=true;
      o.userData.land.userData.select(view,true);
      for(const select of o.userData.instances)select(clip,view);
   }
   queue.retain(active);
   for(const [id,o] of tiles)if(!active.has(id)){drop(o);tiles.delete(id)}
   const action=game.preview();
   const key=kit.work?.id||"";
   const label=key+(action?.side?.id??"");
   if(label!==tag){
     if(preview)drop(preview);
     preview=null;tag=label;
     if(key){
       if(action?.side){
         const cuts=joinery(seed,action.side,key);
         preview=new T.InstancedMesh(box,ghost,cuts.length);
         cuts.forEach(({args},i)=>preview.setMatrixAt(i,place(...args)));
       }else preview=model(key==="sapling"?"tree":key,0);
       preview.traverse(o=>{if(o.isMesh)o.material=ghost});group.add(preview)
     }
   }
   if(preview&&action){
     const {x,z,side,yaw}=action;
     if(!side){
       preview.position.set(x,rise(seed,x,z),z);
       preview.rotation.y=yaw;
       preview.scale.setScalar((key==="sapling"?.78:1)*(action.reason?1+.018*Math.sin(clock.value*8):1));
     }
     ghost.color.set(action.reason?0xf35334:0x68ffe7);ghost.opacity=.37+.39*kit.progress
   }
 }
}
