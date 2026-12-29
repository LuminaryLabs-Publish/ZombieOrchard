import * as T from "../vendor/three.js";
const { sin, cos, PI } = Math,
  tau = 2 * PI;

// [roughness, metalness, emitted light], per vertex so a whole body is one draw.
const surfaces = {
  cloth: [0.89, 0, 0],
  skin: [0.59, 0, 0],
  hide: [0.53, 0, 0],
  wood: [0.68, 0, 0],
  iron: [0.32, 0.82, 0],
  eye: [0.21, 0, 0.92],
  glass: [0.25, 0, 0],
};

function wovenBump() {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  let seed = 293;
  // Tileable low-frequency grime in G, accumulated deposits in B.
  const fields = [4, 8, 16, 32, 64].map((dim) => {
    const tex = Float32Array.from({ length: dim * dim }, () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed >>> 8) / 16777216;
    });
    const at = (x, y) => tex[(x % dim) + (y % dim) * dim];
    const smooth = (v) => v * v * (3 - 2 * v);
    return (x, y) => {
      const u = (x * dim) / n,
        v = (y * dim) / n;
      const a = Math.floor(u),
        b = Math.floor(v),
        w = smooth(u - a),
        h = smooth(v - b);
      return (
        (at(a, b) * (1 - w) + at(a + 1, b) * w) * (1 - h) +
        (at(a, b + 1) * (1 - w) + at(a + 1, b + 1) * w) * h
      );
    };
  });
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = i >> 8;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const twill =
      sin(((x - y * 0.5) * PI) / 2) +
      0.38 * cos((y * PI) / 2) * cos((x * PI) / 2);
    const k = Math.round(161 + 21 * twill + (seed >>> 26));
    const [a, b, c, d, e] = fields.map((sample) => sample(x, y));
    const dust = 0.31 * a + 0.27 * b + 0.19 * c + 0.14 * d + 0.09 * e;
    data.set([k, dust * 255, (0.7 * e + 0.3 * c) * 255, 255], 4 * i);
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const grain = wovenBump();
import {weave,orchardSurface} from "./thread.js";
const garmentWet={value:0};
export function setGarmentWeather(value){
  garmentWet.value=Math.min(1,Math.max(0,value));
}
const suits=new Map(), bindings=new WeakMap();
export function costume(plan,hit){
  if(!plan)return hit?wounded:skinMaterial;
  let pair=bindings.get(plan);
  if(!pair){pair=[];bindings.set(plan,pair);}
  if(pair[+hit])return pair[+hit];
  const key=JSON.stringify([plan.surface,plan.cloth,hit]);
  if(!suits.has(key))suits.set(key,garment(hit,plan));
  return pair[+hit]=suits.get(key);
}
function garment(hit,plan) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: grain,
    bumpScale: 0.00046,
    emissive: hit ? 0x983213 : 0,
    emissiveIntensity: hit ? 1.36 : 0,
  });
  if(plan){
    Object.assign(m,weave(plan));
    m.normalScale.setScalar(plan.surface.normal);
    m.name="Brushed cotton / leather / skin";
  }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.garmentWet=garmentWet;
    shader.vertexShader =
      "attribute vec3 finishData; varying vec3 seamFinish; varying vec3 fibreBind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n seamFinish=finishData; fibreBind=position;",
      );
    shader.fragmentShader =
      "uniform float garmentWet; varying vec3 seamFinish; varying vec3 fibreBind;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 ticket=texture2D(bumpMap,vBumpMapUv).rgb;
        float fibre=ticket.r;
        vec2 grainUv=fibreBind.xy+fibreBind.zy*vec2(.51,.12);
        float grain=texture2D(bumpMap,grainUv*vec2(1.69,1.03)).g;
        float wash=clamp((.54-grain)*2.54+.52*(.5-ticket.b),0.,1.);
        float fold=smoothstep(.64,.87,seamFinish.x);
        float wear=clamp(wash*(.37+fold*.45),0.,1.);
        float mud=1.-smoothstep(.065,.38,fibreBind.y+.22*(grain-.5)+.06*(ticket.b-.5));
        float damp=garmentWet*mix(.3,1.,fold)*(.67+.33*wash);
        diffuseColor.rgb*=1.-.26*damp;
        float clothWeave=1.-.52*wear + .25*(ticket.g-.5);
        diffuseColor.rgb *= mix(1.,clothWeave,.32+.68*fold);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.063,.038,.02),mud*(.14+.37*wash+.31*garmentWet));
        diffuseColor.rgb += vec3(.024,.021,.016)*smoothstep(.71,.89,ticket.b)*smoothstep(.4,.7,grain);
        diffuseColor.rgb *= (1.0 + (fibre-.755)*mix(.2,.88,smoothstep(.6,.88,seamFinish.x)));
        // Orange oxidation settles in recesses, and backlit skin stays warm.
        float oxide=seamFinish.y*smoothstep(.48,.8,ticket.g)*(.15+.33*wash);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.069,.031),oxide);
        float tissue=(1.-smoothstep(.004,.03,abs(seamFinish.x-.59)))*(1.-seamFinish.y);
        diffuseColor.rgb*=1.+tissue*vec3(.076,.018,-.024)*(ticket.b-.36);
        totalEmissiveRadiance += diffuseColor.rgb * seamFinish.z;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=clamp(seamFinish.x+.2*(fibre-.755)+.09*wear-.15*mud-.24*damp,.13,1.);"+
           (plan?"roughnessFactor*=texture2D(roughnessMap,vRoughnessMapUv).g;":""),
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor=seamFinish.y*(1.-oxide);"+
           (plan?"metalnessFactor*=texture2D(metalnessMap,vMetalnessMapUv).b;":""),
        );
    if(plan)orchardSurface(shader,m);
  };
  return m;
}
export const skinMaterial = garment(false),
  wounded = garment(true);

export class Surface {
  pos = [];
  col = [];
  tri = [];
  finishType = "cloth";

  finishData = [];
  skinIds = [];
  weights = [];
  texCoords = [];
  bone = 0;
  secondary = 0;
  blend = null;

  bind(main, secondary = main, blend = null) {
    this.bone = main;
    this.secondary = secondary;
    this.blend = blend;
  }

  // A ring profile may bend and taper. No separate draw for each component.
  rings(color, n, count, evaluate, facet = 0, poles = false) {
    const off = this.pos.length / 3;
    const c = new T.Color(color);
    let previous = off;
    for (let row = 0; row < count; row++) {
      const start = this.pos.length / 3;
      const single = poles && (row === 0 || row === count - 1);
      for (let i = 0; i < (single ? 1 : n); i++) {
        const a = (i * tau) / n;
        const [x, y, z] = evaluate(row, a);
        this.pos.push(x, y, z);
        const [rough, metal, glow] = surfaces[this.finishType];
        this.finishData.push(rough, metal, glow);
        const w = this.blend ? Math.max(0, Math.min(1, this.blend(y, a))) : 0;
        const secondary =
          typeof this.secondary === "function"
            ? this.secondary(sin(a) < 0 ? -1 : 1)
            : this.secondary;
        this.skinIds.push(this.bone, secondary, 0, 0);
        this.weights.push(1 - w, w, 0, 0);
        // Continuous bind-space cloth coordinates, unaffected by the camera.
        const scale = {
          cloth: 6,
          skin: 11,
          hide: 5,
          wood: 3,
          iron: 4,
          eye: 0,
          glass: 1,
        }[this.finishType];
        this.texCoords.push((x + 0.52 * z) * scale, (y + 0.34 * z) * scale);
        const k =
          (0.77 + (0.23 * row) / (count - 1)) * (1 + facet * sin(i * 12.1));
        this.col.push(c.r * k, c.g * k, c.b * k);
      }
      if (row) {
        for (let i = 0; i < n; i++) {
          const next = (i + 1) % n;
          if (single) this.tri.push(previous + i, previous + next, start);
          else if (poles && row === 1)
            this.tri.push(previous, start + next, start + i);
          else
            this.tri.push(
              previous + i,
              previous + next,
              start + i,
              previous + next,
              start + next,
              start + i,
            );
        }
      }
      previous = start;
    }
    if (!poles)
      for (let i = 1; i < n - 1; i++)
        this.tri.push(
          off,
          off + i + 1,
          off + i,
          previous,
          previous + i,
          previous + i + 1,
        );
  }

  // Each profile knot is [height, half width, half depth, x drift, z drift].
  loft(color, profile, n = 10, shape = 1, warp) {
    function bend(t) {
      return Math.sign(t) * Math.pow(Math.abs(t), shape);
    }
    this.rings(
      color,
      n,
      profile.length,
      (j, a) => {
        const [y, w, d = w, x = 0, z = 0] = profile[j];
        const flex =
          this.finishType === "cloth" && w > 0.052 && y < 1.46
            ? 1 +
              0.027 * sin(5 * a + y * 11) +
              0.018 * sin(9 * a - y * 28) +
              0.012 * cos(11 * a + 4 * j)
            : 1;
        return [
          x + w * flex * bend(sin(a)),
          y + (warp?.(j, a) || 0),
          z + d * flex * bend(cos(a)),
        ];
      },
      0.038,
    );
  }

  oval(color, x, y, z, w, h, d, roll = 0, n = 8, rows = 5) {
    const c = cos(roll),
      s = sin(roll);
    this.rings(
      color,
      n,
      rows + 1,
      (j, a) => {
        const b = PI * (j / rows - 0.5),
          u = sin(a) * w * cos(b),
          v = h * sin(b);
        return [x + c * u - s * v, y + s * u + c * v, z + d * cos(a) * cos(b)];
      },
      0,
      true,
    );
  }

  // Variable-radius swept branch, cord or embroidery with a transported frame.
  cord(color, points, radius, n = 6) {
    const path = points.map((p) => new T.Vector3(...p));
    let right = new T.Vector3(1, 0, 0);
    const frames = path.map((p, j) => {
      const up = path[Math.min(path.length - 1, j + 1)]
        .clone()
        .sub(path[Math.max(0, j - 1)])
        .normalize();
      if (Math.abs(right.dot(up)) > 0.98) right = new T.Vector3(0, 0, 1);
      const front = new T.Vector3().crossVectors(right, up).normalize();
      right = new T.Vector3().crossVectors(up, front).normalize();
      return [right, front];
    });
    this.rings(
      color,
      n,
      path.length,
      (j, a) => {
        const [u, v] = frames[j],
          r = points[j][3] ?? radius;
        return path[j]
          .clone()
          .addScaledVector(u, r * sin(a))
          .addScaledVector(v, r * cos(a))
          .toArray();
      },
      0.1,
    );
  }

  finish(name, mat = skinMaterial) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.tri);
    geo.computeVertexNormals();
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.texCoords, 2));
    geo.setAttribute(
      "finishData",
      new T.Float32BufferAttribute(this.finishData, 3),
    );
    const actor = name === "actor-surface";
    if (actor) {
      geo.setAttribute(
        "skinIndex",
        new T.Uint8BufferAttribute(this.skinIds, 4),
      );
      geo.setAttribute(
        "skinWeight",
        new T.Float32BufferAttribute(this.weights, 4),
      );
    }
    const mesh = actor ? new T.SkinnedMesh(geo, mat) : new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
