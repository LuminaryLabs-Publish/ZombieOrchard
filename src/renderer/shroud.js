import {pack} from "../orchard/cohesion.js";
import * as T from "../vendor/three.js";
import {cell} from "../orchard/frontier.js";
import {farm} from "../orchard/land.js";
import {mistShader} from "./atmosphere.js";

// A ground projection cannot tell the roof from the unknown land behind it.
// Mark the actual home silhouettes in the normal opaque pass. Keep materials
// used by frontier instances untouched. The renderer releases these on reset.
export function preserveSilhouette(mesh) {
  const source=mesh.material;
  if(!mesh.isMesh||!source||source.transparent)return;
  const local=source.clone();
  local.onBeforeCompile=source.onBeforeCompile;
  local.customProgramCacheKey=source.customProgramCacheKey;
  local.userData.orchardLocal=true;
  local.stencilWrite=true;
  local.stencilRef=1;
  local.stencilZPass=T.ReplaceStencilOp;
  mesh.material=local;
}

// Store a soft distance to explored paths in the same one-byte texture.
// Only a real visit reaches 255. Stamp these precomputed falloffs when
// discovery changes, instead of filtering several textures per pixel.
const kernel=[];
for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++){
  const strength=Math.round(255*(1-Math.hypot(x,z)/4));
  if(strength>0)kernel.push([x,z,strength]);
}
function stampCell(bytes,x,z){
  for(const [dx,dz,strength] of kernel){
    const u=x+dx,v=z+dz;
    if(u<0||u>=54||v<0||v>=54)continue;
    const i=v*54+u;
    if(strength>bytes[i])bytes[i]=strength;
  }
}

// Two CPU fields, one GPU sampler. Only the target comes from the saved survey.
// Rebase overlap in world cells so crossing a plot never restarts the roll.
export function retreat() {
  const bytes=new Uint8Array(54*54),target=new Uint8Array(bytes.length),
    eased=new Float32Array(bytes.length);
  let oldI,oldJ,oldRevision,previous,rolling=false;
  function step(s,i,j,dt,reduced=false,reset=false) {
    const f=s.mist,revision=f?.revision??0;
    const fresh=reset||oldI===undefined||!!(previous&&previous!==f&&revision<=oldRevision);
    const dx=(i-oldI)*18,dz=(j-oldJ)*18;
    const changed=fresh||dx||dz||oldRevision!==revision;
    if(changed){
      target.fill(0);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const rows=f?.plots[(i+a)+","+(j+b)];
        if(!rows)continue;
        for(let v=0;v<18;v++)for(let u=0;u<18;u++)
          if(rows[v]&(1<<u))stampCell(target,(a+1)*18+u,(b+1)*18+v);
      }
      if(fresh)eased.set(target);
      else if(dx||dz){
        const old=eased.slice();
        for(let k=0;k<bytes.length;k++){
          const x=k%54+dx,z=Math.floor(k/54)+dz;
          eased[k]=x>=0&&x<54&&z>=0&&z<54?old[z*54+x]:target[k];
        }
      }
      oldI=i;oldJ=j;oldRevision=revision;previous=f;
    }
    if(!changed&&!rolling)return false;
    const rate=reduced?255:255*Math.min(.1,Math.max(0,dt))/(s.lantern?pack.light.carried:pack.light.seconds);
    rolling=false;
    for(let k=0;k<bytes.length;k++){
      eased[k]=Math.min(target[k],eased[k]+rate);
      if(eased[k]<target[k])rolling=true;
      bytes[k]=Math.round(eased[k]);
    }
    return true;
  }
  return {step,bytes,target};
}

// One small texture follows the keeper. Only exploration changes its contents.
// Exact datum planes for home are independent of the 2 m memory resolution.
export function rollingShroud(scene,clock,lighting,recipe,wind=[1,0]){
  const field=retreat(),bytes=field.bytes,map=new T.DataTexture(bytes,54,54,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  const keeper=new T.Vector2(),offset=new T.Vector2(),drift=new T.Vector2();
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
    stencilWrite:true,stencilFunc:T.EqualStencilFunc,stencilRef:0,
    uniforms:{
      ...lighting.uniforms,
      breeze:{value:new T.Vector2(...wind)},lightRadius:{value:0},through:{value:new T.Vector2(pack.light.dayThrough,pack.light.nightThrough)},
      arrival:{value:1},historyMap:{value:map},keeper:{value:keeper},
      offset:{value:offset},drift:{value:drift},time:clock,
      fence:{value:new T.Vector2(farm.railX,farm.railZ)},
      yard:{value:new T.Vector4(farm.loadingHalfWidth,farm.loadingBack,farm.barnHalfWidth,farm.barnBack)},
      widths:{value:new T.Vector2(recipe.dayBank,recipe.nightBank)}
    },
    vertexShader:`
      varying vec2 ground;
      uniform vec2 keeper;
      void main(){
        ground=position.xz+keeper;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${mistShader}
      varying vec2 ground;
      uniform float arrival,time,lightRadius;
      uniform vec2 through,breeze;
      uniform sampler2D historyMap;
      uniform vec2 keeper,offset,drift,fence,widths;
      uniform vec4 yard;
      float hash(vec2 v){
        vec3 p=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec2 v){
        vec2 a=floor(v),f=fract(v);f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
          mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
      }
      float outside(vec2 p){
        float x=abs(p.x);
        float rails=length(max(abs(p)-fence,vec2(0.)));
        float dock=length(max(vec2(x-yard.x,max(yard.y-p.y,p.y+fence.y)),vec2(0.)));
        float barn=length(max(vec2(x-yard.z,max(yard.w-p.y,p.y+fence.y)),vec2(0.)));
        return min(rails,min(dock,barn));
      }
      void main(){
        vec2 world=ground+offset;
        float gap=outside(world);
        if(gap<=0.)discard;
        vec2 uv=ground/108.+.5;
        if(all(lessThan(abs(uv-.5),vec2(.5)))){
          // A remembered cell is completely clear, even along a thin path.
          if(texelFetch(historyMap,ivec2(floor(uv*54.)),0).r>.999)discard;
          gap=min(gap,max(0.,8.*(1.-texture2D(historyMap,uv).r)-1.48));
        }
        vec2 ray=ground-keeper;
        float d=length(ray);
        vec2 q=ground+drift-breeze*time*.23;
        float t=time*.31;
        vec2 curl=vec2(noise(q*.34+vec2(-t,t*.39)),noise(q*.29+vec2(.63*t,-t)));
        float roll=noise(q*.65+curl*1.72-vec2(t,.2*t)-ray/max(d,1.)*.8);
        float wisps=noise(q*1.76+curl*2.+t*.66);
        float mist=smoothstep(.20,.82,.41*curl.x+.37*roll+.22*wisps);
        // The near bank transmits daylight. Unvisited land beyond it stays dark.
        gap=max(0.,gap-(1.-smoothstep(0.,lightRadius,d))*.75);
        float width=mix(widths.x,widths.y,dusk);
        float bank=1.-smoothstep(.3,width,gap+2.8*(.5-mist));
        bank*=1.-smoothstep(width,6.5,gap);
        float lit=clamp(.5+dot(curl-.5,sunward),0.,1.);
        vec3 vapor=mistColor(world,mist,lit);
        vec3 ink=vec3(.001,.0015,.0027)*(.44+mist*.85)*(1.-.52*dusk);
        float veil=mix(through.x,through.y,dusk);
        float alpha=smoothstep(0.,mix(2.65,.86,mist),gap);
        alpha*=1.-(1.-smoothstep(width*.75,width+2.,gap))*veil;
        alpha*=smoothstep(.5,lightRadius,d);
        vec3 color=mix(ink,vapor,bank*(.23+.71*mist)*mix(.6,1.,arrival));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  const curtain=new T.Mesh(new T.PlaneGeometry(240,240).rotateX(-Math.PI/2),mat);
  curtain.renderOrder=10000;curtain.frustumCulled=false;scene.add(curtain);
  let hidden=true;
  return function update(s,visible,height,arrival=1,dt=1/60,reduced=false,reset=false){
    mat.uniforms.arrival.value=arrival;
    mat.uniforms.lightRadius.value=pack.light.feet+(s.lantern?pack.light.heart:0);
    curtain.visible=visible&&s.generator===4&&!s.dive;
    if(!curtain.visible){hidden=true;return}
    const {x,z}=s.player,i=cell(x),j=cell(z);
    curtain.position.set(x,height,z);
    keeper.set(x-i*36,z-j*36);
    offset.set(i*36,j*36);
    drift.set(i*36,j*36);
    if(field.step(s,i,j,dt,reduced,reset||hidden))map.needsUpdate=true;
    hidden=false;
  };
}
