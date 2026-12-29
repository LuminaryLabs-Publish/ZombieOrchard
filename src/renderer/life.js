import * as T from "../vendor/three.js";
import {pack} from "../orchard/cohesion.js";
import {watchSign} from "../orchard/night-signals.js";
import {farmLife} from "../orchard/farm-life.js";

// Reuse bounded, world-space batches. Nothing here participates in the economy.
export function porchProps(scene){
 const box=new T.BoxGeometry(),oval=new T.IcosahedronGeometry(1,1);
 const {timber,iron,wax,fruit,paper,heart}=pack.craft;
 const batch=(geometry,n)=>{
   const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.76}),n);
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);
   m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;
   scene.add(m);return m;
 };
 const shapes=[batch(box,160),batch(oval,48)];
 const tmp=new T.Object3D(),color=new T.Color();
 function stamp(type,tint,x,y,z,w,h,d,turn=0,tilt=0){
   const m=shapes[type],i=m.count++;
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,turn,tilt);
   tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix);m.setColorAt(i,color.set(tint));
 }
 const board=(...args)=>stamp(0,...args),apple=(...args)=>stamp(1,...args);
 return (s,estate,height,time,reduced,watch)=>{
   for(const m of shapes)m.count=0;
   const h=estate.homestead;
   if(h&&!s.dive){
     const life=farmLife(s),x=h.porch.x-2.74,z=h.porch.z+1.22,y=height(x,z);
     const wood=life.area.wood;
     // Sorting trestle with slats, end cheeks and a real basket of stock.
     if(Math.abs(s.player.x-x)<40&&Math.abs(s.player.z-z)<30){
       for(const a of [-1,1]){
         for(const b of [-1,1])board(wood,x+a*.66,y+.37,z+b*.29,.115,.79,.115);
         board(timber,x+a*.75,y+.91,z,.06,.26,.81);
         board(wood,x,y+.86,z+a*.37,1.52,.145,.055);
       }
       board(wood,x,y+.74,z,1.65,.105,.83);
       for(let i=0;i<life.fruit;i++)
         apple(i%4?fruit:heart,x+(i%3-1)*.42,y+.89+.09*(i%2),z+(Math.floor(i/3)-1)*.21,.137,.137,.125,i);
       // A different recognizable tool is hung for each specialist who set out.
       life.crew.forEach((tool,i)=>{
         const a=x-1.12+i*.42,b=y+1.59,c=z-.59;
         board(wood,a,b,c,.065,.89,.085,0,.17);
         if(tool==="cross")board("#d54331",a,b+.06,c+.05,.34,.093,.08);
         if(tool==="hammer")board(iron,a-.064,b+.37,c,.35,.19,.17);
         if(tool==="saw")for(let k=0;k<4;k++)board(iron,a-.07*k,b-.24+.14*k,c,.23,.154,.046,0,.15);
         if(tool==="scales")for(const sign of [-1,1])apple(wax,a+sign*.137,b+.18,c,.117,.048,.107);
         if(tool==="bow")for(const sign of [-1,1])board(wax,a+.09,b+sign*.18,c,.056,.42,.046,0,sign*.54);
         if(tool==="graft")for(const sign of [-1,1])apple(life.area.leaf,a+sign*.082,b+.27,c,.124,.067,.08);
       });
       if(life.crew.length)board(wood,x,y+1.43,z-.66,2.96,.17,.17);
       for(let i=0;i<life.baskets&&i<4;i++)board(paper,x-.56+i*.31,y+.6,z+.42,.085,.19,.055,0,.26);
     }
     // Forged upgrades stay on the door after returning from the mountain.
     if(s.clock){
       const a=h.porch.x+2.35,b=h.porch.z+.85,c=height(a,b);
       board(iron,a,c+.5,b,1.4,.16,.65);
       for(const sign of [-1,1])board(wood,a+sign*.56,c+.23,b,.13,.6,.62);
       for(let k=0;k<Math.min(s.ore??0,6);k++)
         apple(life.area.stone,a-.35+(k%3)*.33,c+.72+.16*Math.floor(k/3),b,.16,.13,.15);
       for(const [slot,grade] of life.depth.entries())for(let i=0;i<grade;i++){
         if(slot===1)for(const sign of [-1,1])board(wax,h.porch.x+sign*1.46,c+.52+i*.56,b,.33,.136,.26);
         else board(slot?heart:wax,a+(slot?.54:-.54),c+.71+i*.2,b,.126,.137,.15,0,slot?.78:0);
       }
     }
     if(life.shed){
       const a=life.shed.x,b=life.shed.z+.87,c=height(a,b);
       for(let i=0;i<Math.min(6,life.fruit);i++)
         apple(fruit,a+.12*(i-3),c+.29+.089*(i%2),b,.11,.1,.1);
       board(wood,a,c+.13,b,.97,.25,.38);
     }
     if(!reduced)for(const v of s.hands)if(v.cool>0&&s.phase==="day"){
       apple(fruit,v.x+.22*Math.cos(v.yaw),height(v.x,v.z)+.86+.025*Math.sin(6*time),v.z+.21,.128,.12,.12);
     }
     const signal=watchSign(s,estate,watch);
     if(s.ward||s.endless){
       const a=h.porch.x,b=h.porch.z+.55,c=height(a,b)+2.7;
       // Two lobes over a diamond carry the golden heart to the new target.
       if(s.endless){
         board(heart,a,c,b,.36,.36,.097,0,.785);
         for(const k of [-1,1])apple(heart,a+k*.13,c+.12,b,.155,.15,.078);
       }
       for(let i=0;i<pack.watch.teeth;i++){
         const remaining=i<s.ward;
         board(remaining?signal.tint:iron,a+(i-1)*.265,c-.47,b,.16,remaining?.33:.08,.115);
       }
     }
     if(signal.lane>=0){
       const [dx,dz]=[[1,0],[0,1],[-1,0]][signal.lane];
       const flick=reduced?.65:Math.sin(time*pack.watch.pulse)**2;
       for(const side of [-1,1]){
         const a=dx*19.42+dz*side*1.88,b=dz*14.97+dx*side*1.88,c=height(a,b)+1.29;
         const yaw=dz?0:Math.PI*.5;
         board(wood,a,c-.27,b,.112,1.93,.13,yaw);
         board(iron,a,c+.67,b,.52,.13,.47,yaw);
         apple(signal.tint,a,c+.37,b,.17,.24,.182);
         for(const k of [-1,1])board(iron,a+k*dz*(.14+.16*flick),c+.39,
           b+k*dx*(.14+.16*flick),.146,.45,.117,yaw,k*(.12+.36*flick));
         // Swinging swallowtail and two staves remain readable when muted.
         board(signal.tint,a+side*dz*.33,c-.24,b+side*dx*.33,.58,.26,.064,yaw,side*.18*flick);
       }
     }
     const ford=s.itinerary?.find(e=>e.kind==="ford");
     if(ford&&(s.bridge||s.itinerary[s.day-2]?.kind==="ford")){
       const a=ford.z!==0?1:0,b=1-a;
       for(const sign of [-1,1]){
         const x=ford.x+a*sign*1.69,z=ford.z+b*sign*1.69,y=height(x,z);
         board(wood,x,y+.49,z,.116,1.12,.116);
         for(let i=0;i<4;i++)board(i===3?fruit:wax,x,y+.35+i*.165,z,.136,.052,.138);
       }
     }
   }
   for(const m of shapes){
     m.visible=m.count>0;
     if(!m.count)continue;
     m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
   }
 };
}
