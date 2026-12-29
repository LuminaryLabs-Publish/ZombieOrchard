import * as T from "../vendor/three.js";
import {rise,grade} from "../orchard/frontier.js";
import {random} from "../orchard/estate.js";

// The worker and synchronous first sight use the same Nexus survey output,
// pitch, seeded pigmentation and boundary normals. No scene handles cross.
export function terrainGrid(p){
 const n=48,g=new T.PlaneGeometry(36,36,n,n).rotateX(-Math.PI/2);
 const v=g.attributes.position,colors=new Float32Array(v.count*3),soil=new Float32Array(v.count*3),norm=g.attributes.normal;
 const rng=random(p.salt), tint=new T.Color(p.tint),shade=new T.Color(),grass=new T.Color(0x546138),stone=new T.Color(0x73665b), earth=new T.Color(0x876240);
 const h=(x,z)=>rise(p.seed,x,z);
 for(let i=0;i<v.count;i++){
  const a=v.getX(i),b=v.getZ(i),x=p.x+a,z=p.z+b,y=h(x,z);
  const track=Math.min(Math.abs(a+.55*Math.sin(.38*z)),Math.abs(b+.52*Math.sin(.36*x))),land=grade(p.seed,x,z);
  const edge=T.MathUtils.smoothstep(Math.max(Math.abs(a),Math.abs(b)),13,18);
  const bare=T.MathUtils.smoothstep(T.MathUtils.lerp(p.road,1.35,edge)+.45*Math.sin(x+z)-track,-.6,.85);
  const mulch=p.trees.some(t=>(t.x-x)**2+(t.z-z)**2<1.4**2);
  shade.copy(tint).lerp(grass,Math.max(edge,1-T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),18,27))).lerp(stone,Math.min(.92,land*1.35)).lerp(earth,Math.max(bare,mulch?.48:0))
   .multiplyScalar((mulch?.52:.82)+.12*Math.sin(.55*x+.45*z)+T.MathUtils.lerp(rng(),.5,edge)*.17);
  shade.toArray(colors,i*3);
  soil[i*3]=bare*Math.exp(-((track-.72)**2)*9);
  soil[i*3+1]=bare;soil[i*3+2]=p.spring?Math.max(0,.7-y):0;
  v.setY(i,y);
  const dx=h(x-.25,z)-h(x+.25,z),dz=h(x,z-.25)-h(x,z+.25),d=Math.hypot(dx,.5,dz);
  norm.setXYZ(i,dx/d,.5/d,dz/d)
 }
 return {positions:v.array, normals:norm.array, soil, colors, uv:g.attributes.uv.array, index:g.index.array};
}
