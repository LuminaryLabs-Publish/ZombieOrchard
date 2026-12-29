import * as T from "../vendor/three.js";
import {cell} from "../orchard/frontier.js";

// One local texture follows the visible neighborhood. Keep the noise fixed to
// world coordinates when the map recenters. The overlay hides crowns as well
// as ground, while interface controls and attack bearings stay on top.
export function rollingShroud(scene,kit,clock){
 const bytes=new Uint8Array(54*54),map=new T.DataTexture(bytes,54,54,T.RedFormat);
 map.minFilter=map.magFilter=T.LinearFilter;
 const keeper=new T.Vector2(),origin=new T.Vector2(),limits=new T.Vector2(),drift=new T.Vector2();
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
   uniforms:{reveal:{value:1},historyMap:{value:map},keeper:{value:keeper},origin:{value:origin},
     limits:{value:limits},drift:{value:drift},time:clock},
   vertexShader:`
     varying vec2 ground;
     uniform vec2 keeper;
     void main(){
       ground=position.xz+keeper;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 ground;
     uniform float reveal;
     uniform sampler2D historyMap;
     uniform vec2 keeper,origin,limits,drift;
     uniform float time;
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
     void main(){
       vec2 ray=ground-keeper;
       float d=length(ray);
       if(d<limits.x-1.1)discard;
       vec2 uv=(ground-origin)/108.;
       float seen=texture2D(historyMap,uv).r;
       vec2 shift=vec2(.00926,.00926);
       seen=.44*seen+.14*(texture2D(historyMap,uv+shift).r+texture2D(historyMap,uv-shift).r+
         texture2D(historyMap,uv+vec2(shift.x,-shift.y)).r+texture2D(historyMap,uv+vec2(-shift.x,shift.y)).r);
       if(any(greaterThan(abs(uv-.5),vec2(.5))))seen=0.;
       vec2 q=ground+drift;
       float t=time*.31;
       vec2 curl=vec2(noise(q*.34+vec2(-t,t*.39)),noise(q*.29+vec2(.63*t,-t)));
       float roll=noise(q*.65+curl*1.72-vec2(t,.2*t)-ray/max(d,1.)*.8);
       float mist=.48*curl.x+.36*roll+.16*noise(q*1.76+curl*2.+t*.66);
       float away=smoothstep(limits.x,limits.y,d+1.95*(mist-.5));
       float edge=away*(1.-smoothstep(.04,.98,seen));
       float opacity=mix(edge,away,.13);
       float rim=4.*edge*(1.-edge);
       vec3 ink=vec3(.009,.014,.023)+vec3(.009,.017,.021)*mist;
       vec3 vapor=vec3(.36,.45,.48)*(.24+mist*.86);
       gl_FragColor=vec4(mix(ink,vapor,rim),(smoothstep(.0,.87,opacity)*.945+.055*opacity)*reveal);
     }`
 });
 const curtain=new T.Mesh(new T.PlaneGeometry(240,240).rotateX(-Math.PI/2),mat);
 curtain.renderOrder=10000;curtain.frustumCulled=false;scene.add(curtain);
 let previous,stamp;
 return function update(s,visible,height,alpha=1){
   mat.uniforms.reveal.value=alpha;
   curtain.visible=visible&&s.generator===4&&alpha>0;
   if(!visible||s.generator!==4)return;
   const {x,z}=s.player,i=cell(x),j=cell(z),f=s.mist;
   const key=i+","+j+"/"+(f?.revision??0);
   curtain.position.set(x,height,z);keeper.set(x-i*36,z-j*36);
   if(f===previous&&stamp===key)return;
   const sight=kit.get(s,i,j).sight;
   limits.set(sight.clear,sight.bank);origin.set(-54,-54);
   drift.set((i*36)%4096,(j*36)%4096);
   bytes.fill(0);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
     const rows=f?.plots[(i+a)+","+(j+b)];
     if(!rows)continue;
     for(let v=0;v<18;v++)for(let u=0;u<18;u++)
       if(rows[v]&(1<<u))bytes[((b+1)*18+v)*54+(a+1)*18+u]=255
   }
   previous=f;stamp=key;map.needsUpdate=true
 }
}

