import * as T from "../vendor/three.js";
import { groundHeight, drainage } from "../orchard/land.js";
import {patchWindow} from "./visibility.js";

// Both the low ground banks and the frontier use the current scene lights.
// Independent of the exploration mask, so even a bright ward lights the
// vapor at the boundary without uncovering any terrain behind it.
export function mistLighting(recipe){
  const day=new T.Color(recipe.day),night=new T.Color(recipe.night);
  const uniforms={
    skyMist:{value:new T.Color()},sunward:{value:new T.Vector2()},
    fogTorch:{value:new T.Vector4()},fogBeacon:{value:new T.Vector4()},
    torchTint:{value:new T.Color()},beaconTint:{value:new T.Color()},
    dusk:{value:0}
  };
  function lamp(data,tint,source){
    const {position:p,distance:d,intensity,color}=source;
    data.value.set(p.x,p.z,1/Math.max(1,d*d),Math.min(1.6,intensity/26));
    tint.value.copy(color);
  }
  return {uniforms,update(n,sun,torch,beacon,rain,snow){
    uniforms.dusk.value=n;
    uniforms.sunward.value.set(sun.position.x-sun.target.position.x,sun.position.z-sun.target.position.z).normalize();
    uniforms.skyMist.value.copy(day).lerp(sun.color,snow ? .05 : .12)
      .multiplyScalar(.48+.18*sun.intensity+(snow ? .12 : 0)-(rain ? .08 : 0)).lerp(night,n);
    lamp(uniforms.fogTorch,uniforms.torchTint,torch);
    lamp(uniforms.fogBeacon,uniforms.beaconTint,beacon);
  }};
}
export const mistShader=`
  uniform vec3 skyMist, torchTint, beaconTint;
  uniform vec4 fogTorch, fogBeacon;
  uniform vec2 sunward;
  uniform float dusk;
  float glowAt(vec2 p,vec4 lamp){
    vec2 d=p-lamp.xy;
    float falloff=max(0.,1.-dot(d,d)*lamp.z);
    return falloff*falloff*lamp.w;
  }
  vec3 mistColor(vec2 p,float form,float lightSide){
    float scatter=.53+.38*form+.29*lightSide;
    vec3 lamps=torchTint*glowAt(p,fogTorch)+beaconTint*glowAt(p,fogBeacon);
    return skyMist*scatter+lamps*(.45+.35*form);
  }
`;

// Coherent noise is advected along the farm wind. Terrain and opaque geometry
// depth-test each bank separately, so mist stays behind people and structures.
export function veil(scene, climate, clock, lighting, release) {
  const breeze = { value: new T.Vector2(...climate.wind) };
  const observer = { value: new T.Vector2() };
  const opacity = { value: 0 };
  const banks = [];
  const geometry = new T.PlaneGeometry(72, 60, 72, 60);
  geometry.rotateX(-Math.PI / 2);
  const damp = new T.BufferAttribute(
    new Float32Array(geometry.attributes.position.count),
    1,
  );
  geometry.setAttribute("hollow", damp);
  for (let i = 0; i < 3; i++) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        breeze,
        observer,
        ...lighting.uniforms,
        opacity,
        seconds: clock,
        level: { value: i },
      },
      vertexShader: `
     uniform float level;
     attribute float hollow;
     varying vec2 spot;
     varying float density;
     void main(){
       spot=position.xz;density=hollow;
       vec3 pos=position;
       pos.y+=.15+level*.29;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
     }`,
      fragmentShader: `
    uniform vec2 breeze,observer;
    uniform float seconds,opacity,level;
    ${mistShader}
    varying float density;
    varying vec2 spot;
    float rand2(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float bank(vec2 q){
      vec2 p=floor(q),f=fract(q);
      f=f*f*(3.-2.*f);
      return mix(mix(rand2(p),rand2(p+vec2(1,0)),f.x),mix(rand2(p+vec2(0,1)),rand2(p+1.),f.x),f.y);
    }
    void main(){
      float guard=smoothstep(2.5,8.0,length(spot-observer))*smoothstep(1.,4.5,length(spot));
      vec2 q=(spot-breeze*seconds*(.48+.15*level))*vec2(.14,.27);
      float n=bank(q+level*.17)*.59+bank(q*2.33+seconds*.04)*.28+bank(q*5.6-level*.33)*.13;
      float a=smoothstep(.36,.84,n)*opacity*clamp(density,0.,1.)*guard/(1.+level*.7);
      float lightSide=clamp(.5+(n-bank(q+sunward*.42))*.98,0.,1.);
      gl_FragColor=vec4(mistColor(spot,n,lightSide),a);
      #include <colorspace_fragment>
    }`,
    });
    const fog = new T.Mesh(geometry, mat);
    fog.renderOrder = -5 + i;
    scene.add(fog);
    banks.push(fog);
  }
  const amount = { value: 0 };
  const grain = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: { amount, seconds: clock },
      vertexShader: "void main(){ gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: `
     uniform float seconds,amount;
     void main(){
       vec3 p=fract(vec3(gl_FragCoord.xy, floor(seconds*30.))*vec3(.1031,.1030,.0973));
       p+=dot(p,p.yzx+33.33);
       float value=fract((p.x+p.y)*p.z);
       gl_FragColor=vec4(vec3(value),amount*2.);
     }`,
    }),
  );
  grain.renderOrder = 500;
  grain.frustumCulled = false;
  scene.add(grain);
  let last, select;
  const grid = geometry.index;
  return (estate, p, n, rain, snow, opts, signal, title, view) => {
    if (estate !== last) {
      last = estate;
      const a = geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          z = a.getZ(i),
          h = groundHeight(estate, x, z);
        a.setY(i, h);
        damp.setX(
          i,
          0.48 +
            Math.min(0.32, Math.max(-h, 0) * 2) +
            (estate.land?.saturation || 0) * 0.27 +
            (estate.land ? drainage(estate.land, x, z) * 0.47 : 0),
        );
      }
      a.needsUpdate = damp.needsUpdate = true;
      if (select) geometry.dispose();
      geometry.setIndex(grid);
      // The three banks share one footprint. Include the top layer at 0.73 m.
      select = patchWindow(banks[0], release.patchMetres, .73);
    }
    select(view, true);
    observer.value.set(p.x, p.z);
    opacity.value = title
      ? 0.18
      : rain
        ? climate.fog.rain
        : climate.fog.day + (climate.fog.night - climate.fog.day) * n;
    for (let i = 0; i < 3; i++)
      banks[i].visible = i === 0 || opts.quality === "high";
    grain.visible = signal > 0 && !title;
    amount.value = signal;
  };
}
// Use instanceColor only as a fade attribute. Keep the original leaf shader,
// silhouettes and full shadow caster. The bark mesh never changes size.
export function fadeLeaves(source) {
  const m = source.clone();
  m.customProgramCacheKey = () => "orchard-leaf-veil-v1";
  m.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.vertexShader =
      "varying float orchardCut;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `
     #include <color_vertex>
     orchardCut=0.;
     #ifdef USE_INSTANCING_COLOR
        orchardCut=instanceColor.r;
        vColor.xyz=color.xyz;
     #endif
   `,
      );
    shader.fragmentShader =
      "varying float orchardCut;\n" +
      shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `
      #include <alphatest_fragment>
      float stipple = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(stipple<orchardCut)discard;
   `,
      );
  };
  return m;
}
