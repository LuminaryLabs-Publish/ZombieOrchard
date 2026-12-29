import * as T from "../vendor/three.js";
import {pack,district} from "../orchard/cohesion.js";
import {rise,grade,approach} from "../orchard/frontier.js";
import {random} from "../orchard/estate.js";

// Close both terrain producers over the same world-space section. No random
// sample, neighboring order, camera or asynchronous timing enters this band.
const soilBase=new T.Color(0x59473a),turfBase=new T.Color(0x505637);
export function seam(x,z){
 const u=x-36*Math.floor((x+18)/36),v=z-36*Math.floor((z+18)/36);
 const dist=Math.min(Math.abs(u),Math.abs(v));
 const road=1-T.MathUtils.smoothstep(dist,.54,pack.land.road+.08);
 const rut=road*Math.exp(-((dist-.55)**2)*9)*.44;
 const pigment=.94+.12*Math.sin(.55*x+.45*z)+.06*Math.cos(.31*x-.87*z);
 return [turfBase.clone().lerp(soilBase,road).multiplyScalar(pigment),rut,road,0];
}
export function bindYard(geometry){
 const {position:v,color,normal,soil}=geometry.attributes,c=new T.Color();
 for(let i=0;i<v.count;i++){
   const x=v.getX(i),z=v.getZ(i),r=Math.max(Math.abs(x),Math.abs(z));
   const weight=T.MathUtils.smoothstep(r,15.6,18);
   if(!weight)continue;
   const [tint,rut,path]=seam(x,z);
   c.fromBufferAttribute(color,i).lerp(tint,weight);
   color.setXYZ(i,c.r,c.g,c.b);
   soil.setXYZ(i,T.MathUtils.lerp(soil.getX(i),rut,weight),T.MathUtils.lerp(soil.getY(i),path,weight),soil.getZ(i)*(1-weight));
   if(r>=18)normal.setXYZ(i,0,1,0);
 }
 color.needsUpdate=normal.needsUpdate=soil.needsUpdate=true;
}
// The worker and synchronous first sight use the same Nexus survey output,
// pitch, seeded pigmentation and boundary normals. No scene handles cross.
export function terrainGrid(p){
 const n=48,g=new T.PlaneGeometry(36,36,n,n).rotateX(-Math.PI/2);
 const v=g.attributes.position,colors=new Float32Array(v.count*3),soil=new Float32Array(v.count*3),norm=g.attributes.normal;
 const region=district(p.site);
 const rng=random(p.salt), tint=new T.Color(p.tint).lerp(new T.Color(region.leaf),.38),shade=new T.Color(),grass=new T.Color(0x546138),stone=new T.Color(region.stone), earth=new T.Color(0x876240);
 const h=(x,z)=>rise(p.seed,x,z);
 for(let i=0;i<v.count;i++){
  const a=v.getX(i),b=v.getZ(i),x=p.x+a,z=p.z+b,y=h(x,z);
  const edge=T.MathUtils.smoothstep(Math.max(Math.abs(a),Math.abs(b)),18-pack.land.blend,18);
  const bend=(1-edge)*(.39+.17*Math.sin(p.salt));
  const track=Math.min(Math.abs(a+bend*Math.sin(.38*z)),Math.abs(b+bend*Math.sin(.36*x)),approach(p,x,z)),land=grade(p.seed,x,z);
  const bare=T.MathUtils.smoothstep(T.MathUtils.lerp(p.road,1.35,edge)+.45*Math.sin(x+z)-track,-.6,.85);
  const mulch=p.trees.some(t=>(t.x-x)**2+(t.z-z)**2<1.4**2);
  shade.copy(tint).lerp(grass,Math.max(edge,1-T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),18,27))).lerp(stone,Math.min(.92,land*1.35)).lerp(earth,Math.max(bare,mulch?.48:0))
   .multiplyScalar((mulch?.52:.82)+.12*Math.sin(.55*x+.45*z)+T.MathUtils.lerp(rng(),.5,edge)*.17);
  shade.toArray(colors,i*3);
  soil[i*3]=bare*Math.exp(-((track-.72)**2)*9);
  soil[i*3+1]=bare;soil[i*3+2]=p.spring?Math.max(0,.7-y):0;
  if(edge>0){
    const [c,rut,path]=seam(x,z);
    shade.lerp(c,edge).toArray(colors,i*3);
    soil[i*3]=T.MathUtils.lerp(soil[i*3],rut,edge);
    soil[i*3+1]=T.MathUtils.lerp(bare,path,edge);
    soil[i*3+2]*=1-edge;
  }
  v.setY(i,y);
  const dx=h(x-.25,z)-h(x+.25,z),dz=h(x,z-.25)-h(x,z+.25),d=Math.hypot(dx,.5,dz);
  norm.setXYZ(i,dx/d,.5/d,dz/d)
 }
 return {positions:v.array, normals:norm.array, soil, colors, uv:g.attributes.uv.array, index:g.index.array};
}
