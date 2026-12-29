import * as T from "../vendor/three.js";

// The Nexus recipe binds the same packed image to several standard PBR
// inputs. Sample once per distinct texture/UV set, including wetness. The
// six-entry timber finish table has its own UV channel and stays separate.
const chunks = T.ShaderChunk;
const localLights = chunks.lights_fragment_begin.replace(
  /(pointLight = pointLights\[ i \];[\s\S]*?)(RE_Direct\( directLight,)/,
  "$1if ( directLight.visible ) $2",
);
export function orchardSurface(shader, material) {
  const packed = material.roughnessMap === material.aoMap;
  let fragment = shader.fragmentShader
    .replace("#include <lights_fragment_begin>", localLights);
  if (material.metalnessMap === material.roughnessMap) {
    const sample = packed ? "orchardORM" : "orchardFinish";
    const fetch = packed ? "" : "vec4 orchardFinish=texture2D(roughnessMap,vRoughnessMapUv);";
    fragment = fragment
      .replace("#include <roughnessmap_fragment>", chunks.roughnessmap_fragment)
      .replace("#include <metalnessmap_fragment>", chunks.metalnessmap_fragment)
      .replace(/texture2D\(\s*roughnessMap,\s*vRoughnessMapUv\s*\)/g, sample)
      .replace(/texture2D\(\s*metalnessMap,\s*vMetalnessMapUv\s*\)/g, sample)
      .replace("#include <color_fragment>", "#include <color_fragment>\n"+fetch+"\n");
  }
  shader.fragmentShader = fragment
    .replace("#include <aomap_fragment>", chunks.aomap_fragment)
    .replace(/texture2D\(\s*aoMap,\s*vAoMapUv\s*\)/g, "orchardORM")
    .replace("#include <color_fragment>",
      "#include <color_fragment>\nvec4 orchardORM=texture2D(aoMap,vAoMapUv);\n");
}

// Height, dye and the three physical response channels share one repeatable
// surface. A raised warp crosses the weft on alternating picks. Sampling in
// bind space keeps every fibre attached to a moving sleeve.
const tiles=new Map();
export function weave(plan,type="twill"){
  const {threads,twill}=plan.cloth,N=plan.surface.size, key=[type,N,threads,twill].join("-");
  if(tiles.has(key))return tiles.get(key);
  const h=new Float32Array(N*N),layers=Array.from({length:3},()=>new Uint8Array(N*N*4));
  const {sin,cos,PI}=Math, period=PI*2/N, cloth=type==="twill";
  let seed=937;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=i+j*N,x=i*period,y=j*period;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const speck=seed/4294967296-.5;
    const a=threads*x+.26*sin(3*y), b=threads*y+.32*cos(5*x);
    const pick=.5+.5*cos(twill*(x-y)), nap=.055*sin(x*7+3*sin(y*2));
    const bark=sin(9*x+2*sin(y*3)+.7*cos(x*6));
    const pores=cos(23*x+6*cos(y*3))*sin(19*y+2*sin(7*x));
    const f=cloth?(cos(a)*pick+cos(b)*(1-pick)):
      type==="timber"? .7*bark+.3*cos(a) :
      type==="botanic"?.45*cos(b+sin(x*3))+.28*pores:.64*pores+.36*bark;
    const m=h[k]=.5+.26*f+nap+speck*.17;
    const dye=Math.min(255,226+32*m+speck*13);
    layers[0].set([dye,dye-1,dye-3,255],4*k);
    layers[2].set([Math.min(255,196+80*m),Math.min(255,209+44*m),Math.min(255,226+32*m),255],4*k);
  }
  const at=(x,y)=>h[(x&(N-1))+(y&(N-1))*N];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1);
    const l=127/Math.hypot(dx,dy,1);
    layers[1].set([128+l*dx,128+l*dy,128+l,255],(x+y*N)*4);
  }
  const [map,normalMap,orm]=layers.map((data,i)=>{
    const t=new T.DataTexture(data,N,N);
    t.name=type+" "+plan.surface.channels[i];
    if(!i)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.anisotropy=4;t.needsUpdate=true;
    return t;
  });
  const tile={map,normalMap,aoMap:orm,aoMapIntensity:.64,roughnessMap:orm,metalnessMap:orm};
  tiles.set(key,tile);
  return tile;
}
