import * as T from "../vendor/three.js";
import {weave, orchardSurface} from "./thread.js";
import {costume} from "./actorSurface.js";

// All material bindings are local to a workshop. Preserve existing bark,
// hammered metal, wax, canopy alpha, mineral strata and stream shaders.
export function treatment(plan,clock){
  const surfaces=new WeakMap();
  function material(source,type) {
    if(!source.isMeshStandardMaterial)return source;
    let set=surfaces.get(source);
    if(!set){set=new Map();surfaces.set(source,set);}
    if(set.has(type))return set.get(type);
    const tile=weave(plan,type), m=source.clone();
    m.map??=tile.map;
    m.normalMap??=tile.normalMap;
    if(m.normalMap===tile.normalMap)m.normalScale.setScalar(type==="botanic" ? .18 : .3);
    m.aoMap=tile.aoMap;
    m.aoMapIntensity=.61;
    m.roughnessMap??=tile.roughnessMap;
    m.metalnessMap??=tile.metalnessMap;
    m.userData.relief=type;
    const key=source.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+"/relief-v2";
    m.onBeforeCompile=(shader,renderer)=>{
      source.onBeforeCompile(shader,renderer);
      shader.uniforms.wetRelief=clock.wet;
      shader.fragmentShader="uniform float wetRelief;\n"+shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        `float film=wetRelief*texture2D(aoMap,vAoMapUv).r;
         diffuseColor.rgb*=1.-film*.16;
         roughnessFactor=clamp(roughnessFactor*(1.-film*${plan.surface.wet}),.14,1.);
         #include <lights_physical_fragment>`);
      orchardSurface(shader,m);
    };
    set.set(type,m);
    return m;
  }
  return function finish(root,id,index,family){
    const type=plan.materials.lookup[id];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,a=g.attributes;
      if(family==="actor"){
        if(!o.isSkinnedMesh)o.material=costume(plan,false);
        return;
      }
      if(!type)throw Error("valley-surfaces / "+id);
      if(!o.material.isMeshStandardMaterial)return; // emissive lamp lens
      if(!a.uv){
        // Continuous slope projection on the farm, ridge and blade patches.
        const p=a.position,uv=new Float32Array(2*p.count);
        for(let i=0;i<p.count;i++){
          uv[2*i]=(p.getX(i)+.27*p.getY(i))*.49;
          uv[2*i+1]=(p.getZ(i)+.61*p.getY(i))*.49;
        }
        g.setAttribute("uv",new T.BufferAttribute(uv,2));
      }
      // Tint only generated local vertices. Keep color and UV data shared
      // across render instances. Weather lines gather near feet and bases.
      const p=a.position,c=a.color,n=a.normal;
      if(c&&n&&!g.userData.seasoned){
        g.userData.seasoned=true;
        const seed=index*.643;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          const vein=Math.sin(11*x+seed+2*Math.cos(5*z+y))*.5+.5;
          const dirt=Math.max(0,1-Math.abs(y)*4.3)*(.08+.12*vein);
          const v=1-.09*Math.max(0,-n.getY(i))-.043*vein;
          c.setXYZ(i,c.getX(i)*(v-dirt*.62),c.getY(i)*(v-dirt*.88),c.getZ(i)*(v-dirt));
        }
      }
      o.material=material(o.material,type);
    });
  };
}

// Count the pixels occupied by one upright adult. Avoid oscillation near
// either transition, and never remove triangles supporting a joint.
export function detailBand(previous,pixels,{mid,close,margin}){
  const near=close*(previous===2?1-margin:1+margin);
  const far=mid*(previous===0?1+margin:1-margin);
  return pixels>near?2:pixels<far?0:1;
}
