import * as T from "../vendor/three.js";
import {cell,at,rise,grade,stage,keyOf,normals} from "../orchard/frontier.js";
import {soilMaterial} from "../art/landscape.js";
import {random} from "../orchard/factory.js";

function terrain(p,clock){
 const n=48,g=new T.PlaneGeometry(36,36,n,n).rotateX(-Math.PI/2);
 const v=g.attributes.position,colors=[],soil=[],norm=g.attributes.normal;
 const rng=random(p.salt), shade=new T.Color(),grass=new T.Color(0x546138),stone=new T.Color(0x73665b), earth=new T.Color(0x876240);
 const h=(x,z)=>rise(p.seed,x,z);
 for(let i=0;i<v.count;i++){
  const a=v.getX(i),b=v.getZ(i),x=p.x+a,z=p.z+b,y=h(x,z);
  const track=Math.min(Math.abs(a+.55*Math.sin(.38*z)),Math.abs(b+.52*Math.sin(.36*x))),land=grade(p.seed,x,z);
  const edge=T.MathUtils.smoothstep(Math.max(Math.abs(a),Math.abs(b)),13,18);
  const bare=T.MathUtils.smoothstep(T.MathUtils.lerp(p.road,1.35,edge)+.45*Math.sin(x+z)-track,-.6,.85);
  const mulch=p.trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.4);
  shade.set(p.tint).lerp(grass,Math.max(edge,1-T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),18,27))).lerp(stone,Math.min(.92,land*1.35)).lerp(earth,Math.max(bare,mulch?.48:0))
   .multiplyScalar((mulch?.52:.82)+.12*Math.sin(.55*x+.45*z)+T.MathUtils.lerp(rng(),.5,edge)*.17);
  colors.push(...shade.toArray());
  soil.push(bare*Math.exp(-((track-.72)**2)*9),bare,p.spring?Math.max(0,.7-y):0);
  v.setY(i,y);
  const dx=h(x-.25,z)-h(x+.25,z),dz=h(x,z-.25)-h(x,z+.25),d=Math.hypot(dx,.5,dz);
  norm.setXYZ(i,dx/d,.5/d,dz/d)
 }
 g.setAttribute("soil",new T.Float32BufferAttribute(soil,3));
 g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 const m=new T.Mesh(g,soilMaterial(clock,p.spring?.6:.12));
 m.position.set(p.x,0,p.z);m.receiveShadow=true;m.userData.own=true;return m
}
export function trailScene(scene,game,model,clock){
 const kit=game.product.front,tiles=new Map(),tmp=new T.Object3D(),box=new T.BoxGeometry(),log=new T.CylinderGeometry(.78,1,1,9),rock=new T.DodecahedronGeometry(1,0);
 const mat=new T.MeshStandardMaterial({roughness:.92}),lit=new T.MeshBasicMaterial(),ghost=new T.MeshBasicMaterial({color:0x78ffed,depthWrite:false,transparent:true,opacity:.48});
 const group=new T.Group();scene.add(group);
 const batch=(parent,geo,material,instances,cast=true)=>{
   const mesh=new T.InstancedMesh(geo,material,instances.length);
   instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,new T.Color(color))});
   mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);
 };
 function place(x,y,z,w,h,d,angle=0,roll=0){
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,angle,roll);tmp.updateMatrix();return tmp.matrix.clone()
 }
 function build(p,s){
   const group=new T.Group(),c=s.range?.cells[p.key],shapes=new Map();
   const h=(x,z)=>rise(p.seed,x,z),rng=random(p.salt),wood=0x805030;
   group.add(terrain(p,clock));
   function shape(geo,color,x,y,z,w,b,d,a=0,r=0){
     if(!shapes.has(geo))shapes.set(geo,[]);
     shapes.get(geo).push([place(x,h(x,z)+y,z,w,b,d,a,r),color])
   }
   const block=(...args)=>shape(box,...args);
   const all=[...p.trees,...(c?.planted||[]).map(t=>({...t,kind:"tree",scale:.78}))];
   for(const kind of ["pine","tree"]){
     const points=all.filter(t=>t.kind===kind);
     if(!points.length)continue;
     const tree=model(kind,p.salt%3);tree.updateMatrixWorld(true);
     const matrices=points.map(t=>place(t.x,h(t.x,t.z)-.1,t.z,t.scale,t.scale,t.scale,rng()*6.28));
     tree.traverse(o=>{
       if(o.isMesh)batch(group,o.geometry,o.material,matrices.map(m=>[m.clone().multiply(o.matrixWorld)]))
     })
   }
   for(let i=0;i<220;i++){
     const x=p.x+rng()*35-17.5,z=p.z+rng()*35-17.5;
     if(Math.min(Math.abs(x-p.x),Math.abs(z-p.z))<2)continue;
     const scale=rng()*.26+.07;
     if(i%6===0)shape(rock,0x847765,x,.01,z,scale*1.7,scale,scale,rng()*4);
     else for(let j=-1;j<=1;j++)block(j?0x63712c:0x9b942f,x+j*.09,scale*.4,z,.047,scale,.045,rng()*4,j*.53)
   }
   for(const t of p.brush){
    if(c?.cut&(1<<t.id))continue;
    for(let i=0;i<7;i++)shape(log,i%2?0x593c29:0x432823,t.x+rng()*.6-.3,.39,t.z+rng()*.5-.25,.19,.7+rng()*.5,.18,i,(rng()-.5)*1.5);
    for(let j=0;j<4;j++)shape(rock,0xd55024,t.x+.33,.48+j*.12,t.z+j*.09,.19,.085,.2);
    block(0xdaa66a,t.x-.45,.76,t.z,.09,1.6,.1);
    block(0xb32e20,t.x-.25,1.42,t.z,.46,.29,.08)
   }
   if(p.door){
     const {x,z}=p.door,y=h(x,z);
     for(let i=0;i<26;i++){
       const a=i*2.4,r=1.5+rng()*2,b=x+Math.sin(a)*r,d=z-1.6+Math.cos(a)*1.25;
       shape(rock,[0x71614b,0x493e35,0x88765b][i%3],b,y-h(b,d)+.65,d,1.28,1.6+rng()*1.35,1.1,a,.2)
     }
     block(0x100d0b,x,1.21,z,2.65,2.9,.4);
     for(const k of [-1,1]){
       block(wood,x+1.29*k,1.42,z+.25,.31,3.55,.43);
       block(0x31261e,x+k*1.23,2.38,z+.32,.24,1.7,.32,0,-k*.69);
       block(0xffba4e,x+1.29*k,1.85,z+.54,.25,.45,.24);
       block(0x251a14,x+1.29*k,2.12,z+.54,.34,.12,.29);
       block(0x3a3530,x+.69*k,.09,z+1.4,.11,.14,2.9);
     }
     block(wood,x,2.87,z+.3,3.65,.46,.45);
     for(let j=0;j<6;j++)block(0x65452d,x,.035,z+j*.5,2.07,.1,.26);
     for(let j=0;j<12;j++)block(0xd5b777,x+.48*Math.cos(j*.524),2.9+.48*Math.sin(j*.524),z+.59,.12,.11,.08);
     block(0xf6da88,x,2.96,z+.64,.08,.58,.08,0,.35);
     const light=new T.PointLight(0xff952f,13,6);light.position.set(x,y+2,z+1.3);group.add(light)
   }
   if(c?.owned){
    block(wood,p.x-2,1.6,p.z-2,.13,3.25,.13);
    block(0xa9341f,p.x-1.46,2.73,p.z-2,1.1,.74,.09);
    block(0xf6bc49,p.x-1.56,2.74,p.z-2,.29,.29,.11,0,.78)
   }
   for(const a of c?.planted||[])if(a.harvest<s.day)for(let k=0;k<3;k++)
     shape(rock,0xd62c16,a.x+Math.cos(k*2)*.68,1+k*.18,a.z+Math.sin(k*2)*.68,.17,.18,.17);
   for(const e of p.rails){
     const item=s.range?.rails[e.id];
     if(!item)continue;
     const [dx,dz]=normals[e.i];
     if((dx<0||dz<0)&&(p.i+dx!==0||p.j+dz!==0))continue;
     for(let i=-18;i<=18;i+=2){
       let x=e.x+i*dz,z=e.z+i*dx;
       if(item==="gate"&&i===0)continue;
       block(wood,x,.48,z,.22,1.55,.22);
       if(i===18||item==="gate"&&i===-2)continue;
       const dh=h(x+2*dz,z+2*dx)-h(x,z);
       for(const level of [.42,.94])block(0xa37148,x+dz,level,z+dx,Math.hypot(2,dh)+.06,.14,.14,dx?-dx*Math.PI/2:dz<0?Math.PI:0,Math.atan2(dh,2))
     }
     if(item==="gate")for(let k of [-2,2])block(0xffc66d,e.x+dz*k,1.44,e.z+dx*k,.28,.41,.28)
   }
   for(const [geo,items] of shapes)batch(group,geo,mat,items);
   return group
 }
 let warmed,preview,tag="",last;
 function drop(o){
   group.remove(o);
   o.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.userData.own){m.geometry.dispose();m.material.dispose()}})
 }
 return (s,title,estate)=>{
   group.visible=!!estate.homestead&&!title;
   if(!group.visible)return;
   const p=s.player,i=cell(p.x),j=cell(p.z),active=new Set();
   const region=keyOf(s)+"/"+i+"/"+j;
   if(warmed!==region){
     warmed=region;
     for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)kit.get(s,i+x,j+z)
   }
   const stamp=keyOf(s)+":"+s.range?.revision;
   if(last!==estate){for(const o of tiles.values())drop(o);tiles.clear();last=estate;tag=""}
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const a=i+dx,b=j+dz;
      if(!a&&!b||Math.abs(a*36-p.x)>50||Math.abs(b*36-p.z)>42)continue;
      const q=kit.get(s,a,b),id=q.key;
      active.add(id);
      let o=tiles.get(id);
      const revision=s.day+"/"+stamp.split(":")[0]+JSON.stringify(s.range?.cells[q.key])+q.rails.map(e=>s.range?.rails[e.id]||"").join("/");
      if(!o||o.name!==revision){
        if(o)drop(o);
        o=build(q,s);o.name=revision;tiles.set(id,o);group.add(o)
      }
      // Leave a full crown and a rolling bank beyond the sight limit.
      // Keep adjacent terrain resident for the next crossing.
      const known=!!s.mist?.plots[id];
      const dxEdge=Math.max(0,Math.abs(q.x-p.x)-18);
      const dzEdge=Math.max(0,Math.abs(q.z-p.z)-18);
      o.visible=Math.abs(q.x-p.x)<48&&Math.abs(q.z-p.z)<40&&
        (known||Math.hypot(dxEdge,dzEdge)<q.sight.bank+7);
   }
   for(const [id,o] of tiles)if(!active.has(id)){drop(o);tiles.delete(id)}
   const action=game.preview();
   const key=kit.work?.id||"";
   if(key!==tag){
     if(preview)drop(preview);
     preview=null;tag=key;
     if(key){
       if(action?.side){
         preview=new T.Group();
         function piece(x,y,w,h){
           const m=new T.Mesh(box,ghost);m.position.set(x,y,0);m.scale.set(w,h,.16);preview.add(m)
         }
         for(let i=-18;i<=18;i+=2){
           if(!i&&key==="gate")continue;
           piece(i,0,.18,1.6);
           if(i<18&&(i!==-2||key!=="gate"))for(const y of [-.28,.24])piece(i+1,y,2,.12)
         }
       }else preview=model(key==="sapling"?"tree":key,0);
       preview.traverse(o=>{if(o.isMesh)o.material=ghost});group.add(preview)
     }
   }
   if(preview&&action){
     const {x,z,side,yaw}=action;
     preview.position.set(x,side?.62:0,z);
     preview.position.y+=Math.max(Math.abs(x),Math.abs(z))>18?rise(keyOf(s),x,z):0;
     preview.rotation.y=yaw;
     if(side)preview.position.y+=.14;
     ghost.color.set(action.reason?0xf35334:0x68ffe7);ghost.opacity=.37+.39*kit.progress
   }
 }
}
