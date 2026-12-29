// Hills and field use the same climate palette. Geometry and surface
// weights vary between estates. X/Z are world metres throughout this producer.
import * as T from "../vendor/three.js";
import { drainage, elevation, lanes } from "../orchard/land.js";
import { random } from "../orchard/factory.js";

const { sin, cos, abs, min, max, floor, exp, sqrt, PI } = Math;
const TAU = 2 * PI;
const sat = (t) => max(0, min(1, t));
function ease(t) {
  const u = sat(t);
  return u * u * (3 - 2 * u);
}
const mix = (a, b, t) => a + (b - a) * t;
const climates = {
  // compacted dirt, pasture, dry grasses, bedrock, water table, rainfall
  river: [0x605449, 0x374a36, 0x788152, 0x5d6061, 0.55, 1.24],
  mill: [0x796054, 0x465535, 0x9d8853, 0x7f6856, 0.13, 0.88],
  terrace: [0x6a5847, 0x465834, 0x9e8a54, 0x7e7666, 0.2, 0.97],
  hedge: [0x5f4d40, 0x31472e, 0x74804b, 0x585647, 0.34, 1.14],
  quarry: [0x756b60, 0x505943, 0x927657, 0x757375, 0.08, 0.78],
  old: [0x615149, 0x3a4834, 0x8a7645, 0x59514b, 0.32, 1],
};
function climate(estate) {
  const [earth, turf, straw, slate, water, cover] =
    climates[estate.biome] || climates.old;
  return {
    earth: new T.Color(earth),
    turf: new T.Color(turf),
    straw: new T.Color(straw),
    slate: new T.Color(slate),
    water,
    cover,
  };
}
function mineralMap() {
  // RG: micro-normal XZ, B: aggregate and cavity, A: organic pigment.
  // Periodic interpolation in every octave removes tile-edge discontinuities.
  const n = 384,
    rand = random(93012),
    data = Float32Array.from({ length: n * n }, () => rand());
  const texels = new Uint8Array(n * n * 4),
    heights = new Float32Array(n * n);
  function sample(x, y, f) {
    x *= f;
    y *= f;
    const ix = floor(x),
      iy = floor(y),
      fx = ease(x - ix),
      fy = ease(y - iy);
    const a = (ix + 1) % f,
      b = ((iy + 1) % f) * n;
    return mix(
      mix(data[ix + iy * n], data[a + iy * n], fx),
      mix(data[ix + b], data[a + b], fx),
      fy,
    );
  }
  for (let k = 0; k < data.length; k++) {
    const u = (k % n) / n,
      v = floor(k / n) / n;
    const gravel = sample(u, v, 64),
      marl = sample(u, v, 19);
    const chips = ease((gravel * 0.86 + marl * 0.14 - 0.62) * 6);
    const h =
      0.16 * data[k] +
      gravel * 0.22 +
      chips * 0.21 +
      0.26 * marl +
      0.15 * sample(u, v, 101);
    heights[k] = h;
    texels[k * 4 + 2] = Math.round(sat(h * 0.85 + 0.15 * chips) * 255);
    texels[k * 4 + 3] = Math.round(
      255 *
        (sample(u, v, 6) * 0.56 +
          0.29 * sample(u, v, 13) +
          0.15 * sample(u, v, 38)),
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      const dx =
        heights[y * n + ((x + n - 1) % n)] - heights[y * n + ((x + 1) % n)];
      const dz =
        heights[((y + n - 1) % n) * n + x] - heights[((y + 1) % n) * n + x];
      texels[k * 4] = Math.round(sat(0.5 + dx * 0.75) * 255);
      texels[k * 4 + 1] = Math.round(sat(0.5 + dz * 0.75) * 255);
    }
  const map = new T.DataTexture(texels, n, n);
  map.name = "Glacial silt · XZ slope / grit / humus";
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
// Short blade thatch and pebble contact are packed once at boot and sampled
// below the silhouette grass. Tile boundaries wrap while painting each stroke.
// RG = grass and clover, BA = gravel and early autumn leaf fall.
function floorMap() {
  const n = 512,
    rng = random(651739),
    px = new Uint8Array(n * n * 4);
  const cell = (x, z) => 4 * ((floor(z) & 511) * n + (floor(x) & 511));
  for (let i = 0; i < px.length; i += 4) {
    px[i] = 39 + rng() * 44;
    px[i + 1] = 72;
    px[i + 2] = 92 + rng() * 43;
  }
  for (let i = 0; i < 3400; i++) {
    const x = rng() * n,
      z = rng() * n,
      a = TAU * rng(),
      hue = 210 * rng();
    for (let j = 0; j < 5; j++) {
      const yaw = a + (rng() - 0.5) * 2.3;
      const l = 6 + rng() * 16,
        dx = cos(yaw),
        dz = sin(yaw);
      for (let k = 0; k < l; k++) {
        const t = k / l,
          bend = 2 * sin(t * PI);
        let ix = x + dx * k + dz * bend,
          iz = z + dz * k - dx * bend;
        const shadow = cell(ix - 1, iz + 1);
        px[shadow] *= 0.62;
        const base = cell(ix, iz);
        px[base] = 88 + 154 * t;
        px[base + 1] = hue;
        if (t < 0.55) {
          const second = cell(ix + dz, iz - dx);
          px[second] = 61 + 127 * t;
          px[second + 1] = hue;
        }
      }
    }
  }
  // The collision-free grit uses lit rims, a cool core and an occluded skirt.
  for (let i = 0; i < 1450; i++) {
    const x = rng() * n,
      z = rng() * n,
      a = rng() * TAU,
      sz = 1.4 + rng() ** 3 * 7;
    const depth = sz * (0.52 + 0.39 * rng()),
      dx = cos(a),
      dz = sin(a),
      tone = 83 + 106 * rng();
    const leaf = i % 7 === 0;
    for (let j = -sz - 2; j <= sz + 2; j++)
      for (let k = -sz - 2; k <= sz + 2; k++) {
        const u = (k * dx + j * dz) / sz,
          v = (j * dx - k * dz) / depth;
        const d = leaf ? abs(u) + abs(v) : sqrt(u * u + v * v);
        if (d > 1.2) continue;
        const c = cell(x + k, z + j);
        if (leaf) {
          px[c + 3] = d > 1 ? 0.06 * 255 : 134 + 92 * abs(v) + 29 * u;
        } else {
          px[c + 2] =
            d > 0.97 ? 44 : min(255, tone + (51 * (j - k)) / sz + 45 * (1 - d));
        }
      }
  }
  const map = new T.DataTexture(px, n, n);
  map.name = "Thatch, clover, pea gravel and leaves";
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
let mineral, groundCover;
const blank = { value: 0 };
export function soilMaterial(clock, table) {
  const surface = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
  });
  surface.name = "Sod, wheel ruts and rain";
  surface.userData.orchardLocal = true;
  surface.customProgramCacheKey = () => "orchard-soil-v4";
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.orchardMineral = { value: (mineral ??= mineralMap()) };
    shader.uniforms.orchardUnderstory = { value: (groundCover ??= floorMap()) };
    shader.uniforms.orchardRain = clock?.wet || blank;
    shader.uniforms.orchardTable = { value: table };
    shader.uniforms.orchardSeconds = clock || blank;
    shader.vertexShader =
      "attribute vec3 soil; varying vec3 vSoil; varying vec2 vMetres;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vMetres=(modelMatrix*vec4(position,1.)).xz; vSoil=soil;`,
      );
    shader.fragmentShader =
      `
      varying vec2 vMetres;
      varying vec3 vSoil;
      uniform sampler2D orchardMineral;
      uniform sampler2D orchardUnderstory;
      uniform float orchardRain;
      uniform float orchardSeconds;
      uniform float orchardTable;
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
       // Different orientations and periods keep fine detail independent of
       // the wheel marks. Hardware mipmaps filter these signals at distance.
       vec4 grit=texture2D(orchardMineral,vMetres*.61);
       mat2 R=mat2(.8,.6,-.6,.8);
       vec4 humus=texture2D(orchardMineral,R*vMetres*.189);
       vec4 sod=texture2D(orchardMineral,vMetres*.052);
       vec4 coverA=texture2D(orchardUnderstory,vMetres*.234+vec2(.021,-.027)*sod.a);
       vec4 coverB=texture2D(orchardUnderstory,R*vMetres*.145+.016*humus.a);
       vec4 thatch=mix(coverA,coverB,smoothstep(.26,.72,sod.a));
       float rut=clamp(vSoil.x*1.38+.25*(humus.a-.6),0.,1.);
       float mud=smoothstep(.14,.75,vSoil.y+.60*(humus.a-.5)+.33*(grit.b-.42)+.18*(thatch.b-.48));
       float lowland=.50*vSoil.z+.35*sod.a+.15*humus.a;
       float moisture=clamp(orchardTable*.72+orchardRain*.88,0.,1.);
       float pool=smoothstep(.82-.27*moisture,.91-.26*moisture,lowland+.14*(humus.b-.45)+.09*(grit.b-.41))*moisture;
       float stone=smoothstep(.51,.71,grit.b+.12*(sod.b-.51));
       float speckle=.18+grit.b*.59+humus.b*.63+sod.a*.58;
       vec3 dirt=diffuseColor.rgb*speckle*(.76+.47*humus.a);
       vec3 grassTint=mix(vec3(.42,.67,.60),vec3(1.68,1.55,1.1),thatch.g);
       float mown=(.21+1.52*thatch.r);
       dirt*=mix(grassTint*mown,vec3(.97,.95,.94)*(.32+thatch.b*1.37),mud);
       vec3 dryLeaf=vec3(.34,.151,.041)*(.4+thatch.a*1.05);
       float fallMask=clamp(coverA.a+coverB.a*.49,0.,1.);
       dirt=mix(dirt,dryLeaf,fallMask*(1.-.56*mud)*(.33+.82*humus.a));
       dirt=mix(dirt,vec3(.15,.151,.144)*speckle,stone*(.06+.32*mud));
       // Dusty sun-bleached clay between the wheel ruts, drier than the verge.
       float crown=mud*(1.-rut)*(.48+.41*humus.b);
       dirt=mix(dirt,vec3(.19,.126,.071)*(.52+grit.b+sod.a*.46),crown*.56);
       dirt=mix(dirt,dirt*vec3(.58,.63,.72),moisture*(.54+.36*mud));
       diffuseColor.rgb=mix(dirt,dirt*.22+vec3(.026,.041,.061),pool);
       diffuseColor.rgb*=1.-.40*rut;
    `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
       roughnessFactor=mix(clamp(.96-.24*moisture-.14*rut-.13*grit.b,.48,.98),.145,pool);
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
       vec2 nXZ=(grit.rg-.5)*.71+transpose(R)*(humus.rg-.5)*1.07;
       // In saturated depressions the water film hides the granular normal.
       // Wind crosses only the water and never displaces the soil texture.
       vec2 ripple=vec2(sin(vMetres.y*24.+vMetres.x*4.+orchardSeconds*3.),sin(vMetres.x*21.-orchardSeconds*4.));
       nXZ=mix(nXZ,ripple*.014,pool);
       normal=normalize(normal+mat3(viewMatrix)*vec3(nXZ.x,0.,nXZ.y));
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
       // Fresnel sky tint bounded by the current incident light. This stays
       // dark at night, even with the point lights switched off.
       float grazing=1.-max(0.,dot(normal,geometryViewDir));
       vec3 bounce=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse;
       outgoingLight+=pool*(.36+grazing*grazing*2.1)*vec3(.53,.89,1.32)*bounce;
       #include <opaque_fragment>`,
        );
  };
  return surface;
}

// Ten right-of-way designs crossed with seven relief types. The center remains
// walkable; larger elevation changes occur outside the combat perimeter.
const TRACKS = [
  "orchard cross",
  "fork",
  "switchback",
  "mill circle",
  "cart loop",
  "bridleway",
  "double alley",
  "oxbow",
  "diagonal",
  "ladders",
];
const RELIEF = [
  "paired ruts",
  "cobble",
  "drain",
  "plough",
  "root bed",
  "hummocks",
  "shale",
];
// Trace each compressed wheel line through its reserved lane. Quarter points
// round the cart turns while the actual gate and event sockets stay fixed.
// Curvature is bounded by the shoulder allowance, even beside the spur.
function wornCourse(routes) {
  const sample = lanes(
    routes.map(({ id, width, points }) => {
      if (id === "ring") return { id, width, points };
      const path = [points[0]];
      for (let i = 1; i < points.length - 1; i++) {
        const [x, z] = points[i],
          [a, b] = points[i - 1],
          [c, d] = points[i + 1];
        const reach = id === "spur" ? 1.55 : 1.18;
        const u = Math.min(0.46, reach / Math.hypot(x - a, z - b));
        const v = Math.min(0.46, reach / Math.hypot(c - x, d - z));
        for (let k = 0; k <= 4; k++) {
          const t = k / 4,
            lead = u * (1 - t) ** 2,
            trail = v * t * t;
          path.push([
            x + (a - x) * lead + (c - x) * trail,
            z + (b - z) * lead + (d - z) * trail,
          ]);
        }
      }
      path.push(points.at(-1));
      return { id, width, points: path };
    }),
  );
  return sample;
}
export function surfaceAt(estate, index) {
  const survey = estate.land,
    planned = estate.routes ? lanes(estate.routes) : null,
    worn = planned ? wornCourse(estate.routes) : null;
  const mixSeed = (estate.seed ?? 917) >>> 0;
  const phase = ((mixSeed % 271) / 271) * TAU;
  const kind = index % 10,
    cut = floor(index / 10) % 7;
  const [X, Z] = estate.extent || [18, 14];
  const biome = estate.biome;
  const width = planned
    ? 1.15 + 0.045 * cos(phase + kind)
    : 0.99 + 0.12 * cos(phase) + 0.08 * (kind % 3);
  const bend = biome === "river" ? 1.65 : biome === "hedge" ? 0.52 : 1;
  function track(x, z, d = sqrt(x * x + z * z)) {
    if (planned) return planned(x, z);
    let a = x + 0.44 * bend * sin(z * 0.52 + phase),
      b = z + 0.55 * bend * sin(x * 0.47 + phase);
    let ring = abs(d - 3.77);
    switch (kind) {
      case 1:
        a = abs(x) - max(0, z - 1) * 0.63 + 0.3 * cos(z * 0.43);
        break;
      case 2:
        b = z + sin(x * 0.39) * 2.4;
        a = x + sin(z * 0.57) * 1.56;
        break;
      case 3:
        ring = min(ring, abs(d - 10.2) * 1.45);
        break;
      case 4:
        a = abs(x) - 4.5 - 0.7 * sin(z * 0.45);
        b = abs(z) - 3.6 - 0.44 * cos(x * 0.36);
        break;
      case 5:
        b = z + 0.36 * x;
        a = x - 0.34 * z + 0.62 * sin(z * 0.45);
        break;
      case 6:
        a = min(abs(a), abs(abs(x) - 8) * 1.18);
        break;
      case 7:
        b = z + 2.8 * sin(0.34 * x) * cos(0.17 * x);
        a = x + 1.03 * sin(z * 0.6);
        break;
      case 8:
        a = (x - z) * 0.74 + sin(z * 0.44) * 0.4;
        b = (x + z) * 0.69;
        break;
      case 9:
        b = min(abs(b), abs(abs(z) - 7.3) * 1.38);
        break;
    }
    return min(abs(a), abs(b), ring);
  }
  function sample(x, z) {
    const d = sqrt(x * x + z * z),
      lane = track(x, z, d);
    const e =
      sin(x * 0.88 + phase) * cos(z * 0.61) + 0.48 * sin(z * 1.8 + 0.52 * x);
    const cross = cos(1.33 * z - 0.43 * x + phase);
    let bare, rut, rise;
    if (worn) {
      // A beaten yard at the shrine gives way to two shallow wheel lines.
      // The crown wears away at junctions. Fine oblique variation diffuses
      // transitions in coarse grids, without drifting under the tree roots.
      const wavex =
        0.137 * sin(0.77 * z + 0.31 * x + phase) +
        0.061 * cos(z * 2.6 + x * 0.59);
      const wavez =
        0.122 * cos(0.69 * x - 0.23 * z + phase) +
        0.053 * sin(x * 2.48 - z * 0.77);
      const pressure = worn(x + wavex, z + wavez);
      const mottling = sin(3.26 * x + 0.39 * z) * cos(z * 2.55 + 0.49 * x);
      const wornEdge = pressure + 0.17 * cross + 0.14 * e + 0.085 * mottling;
      const laneMask = 1 - ease((wornEdge - 0.13) / (1.51 + 0.14 * cross));
      const yard = 1 - ease((d - 1.31 + 0.22 * cross + 0.11 * mottling) / 2.12);
      bare = max(laneMask, yard) * (1 - ease((lane - 0.79) / 0.92));
      if (d < 2.6) bare = max(bare, yard);
      const wheel = 1 - ease(abs(pressure - 0.49 - 0.047 * cross) / 0.36);
      rut = wheel * (0.25 + 0.16 * cross + 0.055 * e) * ease((d - 2.63) / 2.34);
      if (estate.homestead) {
        // The yard is swept from the loading bays to the flagstone sill.
        const door = estate.homestead.porch;
        const sweep = abs(x - door.x) / 6 + 0.16 * e;
        const dist = abs(z - door.z - 0.45) + sweep * sweep;
        bare = max(bare, 1 - ease((dist - 0.51) / 1.42));
        rut *= ease(dist / 1.65);
      }
    } else {
      bare = max(
        1 - ease((lane - 0.39 + e * 0.22) / (width - 0.19)),
        1 - ease((d - 1.42) / 1.62),
      );
      rut = 1 - ease(abs(lane - 0.49) / 0.32);
    }
    switch (cut) {
      case 0:
        rise = -rut * bare;
        break;
      case 1:
        rise = bare * (0.5 + 0.5 * cos(8 * x) * cos(7 * z));
        rut *= 0.33;
        break;
      case 2:
        rise = -ease(1 - abs(lane - 1.22) * 1.95);
        rut = -rise;
        break;
      case 3:
        rise = (1 - bare) * sin(x * 4.7 + 0.42 * e);
        break;
      case 4:
        rise = (1 - bare) * sin(x * 2.3 + z * 3 + e * 2.3) * cross;
        break;
      case 5:
        rise =
          (1 - bare) * sin(z * 1.35 + phase) * cos(x * 0.97) -
          bare * rut * 0.75;
        break;
      case 6:
        rise = (1 - bare) * abs(sin(4 * x - 3 * z)) * cross;
        break;
    }
    const border = max(abs(x) - X, abs(z) - Z - 4);
    const flood = survey
      ? drainage(survey, x, z) * survey.saturation
      : biome === "river"
        ? ease(1 - abs(x + X + 3 + sin(z * 0.47) * 1.3) / 2.45) *
          ease(border / 0.45)
        : 0;
    const far = ease((border - 5) / 21);
    const outer =
      biome === "terrace"
        ? floor(6 * far) * 0.44
        : far * (2.7 + sin(x * 0.33 + phase) + cos(z * 0.48));
    // Detail grooves are deliberately narrower than a boot, with less than
    // one centimetre of residual displacement from the analytic surface.
    const y = survey
      ? elevation(survey, x, z) +
        0.005 * rise -
        0.002 * e +
        0.0015 * cos(kind + x * 6 + z * 4)
      : min(0.002, -0.009 + 0.011 * rise - 0.004 * e) - flood * 0.15 + outer;
    const basin = sat(
      0.24 -
        0.23 * rise +
        0.21 * bare +
        0.118 * cross +
        0.68 * flood +
        0.12 * rut * bare,
    );
    return { lane, d, e, bare, rut, y, basin };
  }
  return { sample, track, width, title: TRACKS[kind] + " / " + RELIEF[cut] };
}
function finish(positions, colors, indices) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function terrain(estate, index, clock) {
  const { earth, turf, straw, slate, water } = climate(estate);
  const { sample, title } = surfaceAt(estate, index);
  const axes = (n, reach) => {
    const out = [];
    for (let i = -n; i <= n; i++) {
      let u = abs(i) / n;
      out.push(
        Math.sign(i) *
          (u < 0.81
            ? (reach * u) / 0.81
            : reach + ((55 - reach) * (u - 0.81)) / 0.19),
      );
    }
    return out;
  };
  // Keep the survey pitch through the outer forage sites too.
  const xs = estate.homestead ? axes(103, 26.5) : axes(88, 22.5),
    zs = estate.homestead ? axes(86, 23) : axes(72, 19);
  const pos = [],
    colors = [],
    indices = [],
    soil = [];
  const tint = new T.Color();
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i],
        z = zs[j],
        { e, bare, rut, y, basin } = sample(x, z);
      let close = 2.56;
      if (abs(x) < 20 && abs(z) < 16)
        for (const tree of estate.trees || []) {
          const dx = tree.x - x,
            dz = tree.z - z;
          if (abs(dx) < 1.6 && abs(dz) < 1.6)
            close = min(close, dx * dx + dz * dz);
        }
      const mulch = 1 - ease(close * 0.72);
      const pigment =
        0.3 + e * 0.18 + 0.15 * cos(x * 0.51 - z * 0.32) - 0.2 * basin;
      tint
        .copy(turf)
        .lerp(straw, sat(pigment))
        .lerp(earth, sat(bare + 0.7 * mulch));
      if (estate.biome === "quarry") tint.lerp(slate, sat(0.3 * e + 0.18));
      // Contact darkening continues beneath the barn and every fence rail.
      const fence = Math.min(abs(abs(x) - 19.5), abs(abs(z) - 15)),
        shade = estate.land
          ? (1 - ease(fence / 0.71)) * (1 - bare) * 0.24 +
            (1 - ease(max(abs(x) - 7.6, z + 16.7) / 0.83)) * 0.42
          : 0;
      tint.multiplyScalar((0.94 + e * 0.11) * (1 - 0.48 * mulch) * (1 - shade));
      pos.push(x, y, z);
      colors.push(tint.r, tint.g, tint.b);
      soil.push(rut * bare, bare, basin);
      if (i && j) {
        const d = j * xs.length + i,
          c = d - 1,
          b = d - xs.length,
          a = b - 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  const g = finish(pos, colors, indices);
  g.setAttribute("soil", new T.Float32BufferAttribute(soil, 3));
  const m = new T.Mesh(g, soilMaterial(clock, water));
  m.receiveShadow = true;
  m.name = title;
  return m;
}

// Shared cliff material uses slope and strata from the same packed texture.
// Project rock in world metres after instancing, with soil and moss on shelves.
const cliff = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.91,
});
cliff.name = "Exposed glacial ledges";
cliff.customProgramCacheKey = () => "orchard-cliff-v4";
cliff.onBeforeCompile = (shader) => {
  shader.uniforms.orchardRock = { value: (mineral ??= mineralMap()) };
  shader.vertexShader =
    "varying vec3 vCliff;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       vec4 localRock=vec4(position,1.);
       #ifdef USE_INSTANCING
         localRock=instanceMatrix*localRock;
       #endif
       vCliff=(modelMatrix*localRock).xyz;`,
    );
  shader.fragmentShader =
    "varying vec3 vCliff; uniform sampler2D orchardRock;\n" +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
       vec3 cliffSlope=normalize(cross(dFdx(vCliff),dFdy(vCliff)));
       vec3 weights=pow(abs(cliffSlope),vec3(3.));
       weights/=max(dot(weights,vec3(1.)),.0001);
       vec2 strataUV=vec2(.131*vCliff.x+.123*vCliff.z,
        .29*vCliff.y+.058*sin(.68*vCliff.x-.37*vCliff.z));
       vec4 strata=texture2D(orchardRock,strataUV);
       vec3 coords=vCliff*.54+.069*strata.a;
       vec4 shale=texture2D(orchardRock,coords.zy)*weights.x+
         texture2D(orchardRock,coords.xz)*weights.y+
         texture2D(orchardRock,coords.xy)*weights.z;
       float seam=smoothstep(.15,.70,strata.a+.30*(shale.b-.43));
       float line=abs(fract(strataUV.y*4.+.53*strata.a)-.5);
       float crack=(1.-smoothstep(.025,.085+fwidth(line),line))*(1.-weights.y);
       float moss=weights.y*smoothstep(.36,.76,shale.a+.23*strata.a);
       vec3 mineral=mix(vec3(.12,.106,.085),vec3(.22,.22,.205),seam);
       diffuseColor.rgb=mix(diffuseColor.rgb,mineral,(1.-weights.y)*.45);
       diffuseColor.rgb*=.38+.24*seam+.53*strata.b+.65*shale.b;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.087,.034)*(.51+shale.a),.65*moss);
       diffuseColor.rgb*=1.-.36*crack;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
       roughnessFactor=clamp(.79+.12*moss+.18*crack-.23*shale.b,.49,1.);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
       vec3 chip=vec3(shale.r-.5,strata.r-.5,shale.g-.5);
       normal=normalize(normal+mat3(viewMatrix)*chip*(.53+.26*crack));`,
      );
};
// Plant only in the setback between the masonry and the rock face. Borrow
// the nearby forest's recipes so that these still batch with the same pines.
export function flankingPines(estate) {
  if (!estate.homestead) return [];
  const { x, z } = estate.homestead.porch;
  const bank = estate.props.filter(p => p.kind === "pine");
  if (!bank.length) return [];
  const rand = random(estate.seed ^ 0x115a233);
  const trees = [];
  for (const s of [-1, 1]) {
    for (const [i, [dx, dz, scale]] of [
      [8.21, 1.73, 0.41], [8.89, 4.05, 1.06], [10.58, 4.61, 0.68],
      [12.03, 3.8, 0.53], [13.01, 5.36, 1.23], [14.69, 4.1, 0.79],
      [17.53, 4.55, 0.61], [18.84, 5.41, 0.94],
    ].entries()) {
      const u = x + s * (dx + 0.23 * rand()), v = z - dz - 0.21 * rand();
      trees.push({
        id: "bank-" + s + "-" + i, kind: "pine",
        variant: bank[floor(rand() * bank.length)].variant,
        x: u, y: elevation(estate.land, u, v), z: v,
        scale: scale * (0.84 + 0.28 * rand()), yaw: rand() * TAU,
      });
    }
  }
  return trees;
}

// One continuous retaining course and paired rock spurs. Reuse the mineral
// shader on the flagstones, masonry and natural stone. All offsets originate
// at the fitted threshold so the crossing keeps its width and elevation.
export function foothill(estate) {
  const { x: ox, z: oz } = estate.homestead.porch;
  const { slate, straw, turf } = climate(estate);
  const rand = random(estate.seed ^ 0x63616c65);
  const pos = [], colors = [], indices = [];
  const stone = new T.Color();
  function quad(a, b, c, d, tint, light) {
    const start = pos.length / 3;
    for (const p of [a, b, c, d]) {
      pos.push(p[0] + ox, p[1], p[2] + oz);
      const value = light * mix(0.61, 1, ease(p[1] / 0.38));
      colors.push(tint.r * value, tint.g * value, tint.b * value);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  function rock(x, z, y, w, depth, h, bevel, shade) {
    const shoulder = min(0.16 * h, bevel);
    const cut = min(w, depth) * (0.06 + 0.12 * rand());
    const shape = [
      [-w / 2 + cut, depth / 2], [w / 2 - cut, depth / 2],
      [w / 2, depth / 2 - cut], [w / 2, -depth / 2 + cut],
      [w / 2 - cut, -depth / 2], [-w / 2 + cut, -depth / 2],
      [-w / 2, -depth / 2 + cut], [-w / 2, depth / 2 - cut],
    ];
    const rim = shape.map(([u, v]) => [
      x + u * (1 - bevel / w),
      y + h,
      z + v * (1 - bevel / depth),
    ]);
    const shoulders = rim.map(([u, v, t], i) =>
      [x + shape[i][0], v - shoulder, z + shape[i][1]]);
    const root = shape.map(([u, v]) => [x + u, y, z + v]);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      quad(root[i], root[j], shoulders[j], shoulders[i], shade, 0.78 + 0.18 * rand());
      quad(shoulders[i], shoulders[j], rim[j], rim[i], shade, 1.09);
    }
    for (let i = 1; i < 7; i += 2)
      quad(rim[0], rim[i], rim[i + 1], rim[i + 2], shade, 1);
  }
  // A fractured face follows the same regional dip from its buried foot to
  // its crown. Each subsequent seam breaks at a different height and angle.
  function outcrop(x, z, w, depth, h) {
    const n = 7 + floor(rand() * 4), angle = TAU * rand();
    const tilt = (rand() - 0.5) * 0.35, drift = (rand() - 0.5) * w * 0.37;
    const shape = Array.from({length: n}, (_, i) => {
      const a = angle + (i + 0.43 * rand()) * TAU / n;
      const r = 0.84 + 0.27 * rand();
      return [w * sin(a) * r, depth * cos(a) * r];
    });
    const top = 0.36 + 0.38 * rand();
    let lower;
    for (const [level, size] of [[0, 1], [0.38, 0.94], [0.49, 0.83], [0.8, top + 0.15], [1, top]]) {
      const ring = shape.map(([u, v]) => {
        const swell = size * (0.94 + 0.12 * rand());
        const lift = tilt * u - 0.13 * v + (rand() - 0.5) * 0.14 * h;
        return [x + u * swell + drift * level,
          level ? h * level + lift * level : -0.38,
          z + v * swell - level * 0.33 * depth];
      });
      if (lower)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          quad(lower[i], lower[j], ring[j], ring[i], stone, 0.64 + 0.36 * level + 0.24 * rand());
        }
      lower = ring;
    }
    // Triangle fan over the slanted crown, without duplicated vertices.
    const start = pos.length / 3;
    for (const pt of lower) {
      pos.push(ox + pt[0], pt[1], oz + pt[2]);
      colors.push(stone.r, stone.g, stone.b);
    }
    for (let i = 1; i < n - 1; i++) indices.push(start, start + i, start + i + 1);
  }
  for (let side of [-1, 1]) {
    // Three courses of progressively lower and smaller talus. The first
    // course closes the saddle and the last settles behind the coping.
    for (const tier of [2, 1, 0]) {
      const size = [0.69, 1.27, 2.35][tier];
      for (let t = 0; t < 23;) {
        const w = size * (0.7 + 0.73 * rand()), depth = size * (0.89 + rand());
        const back = (t < 8.84 ? 8.7 : 3.54) + tier * 0.77 + rand() * 0.62;
        const h = size * (2.5 + 1.55 * rand() + 0.77 * cos(t * 0.83));
        stone.copy(slate).lerp(turf, rand() * 0.34).multiplyScalar(0.83 + rand() * 0.46);
        outcrop(side * (t + w * 0.85), -back - depth, w, depth, h);
        t += w * 1.29;
      }
    }
    // Hand-set courses with a staggered joint and lighter coping.
    for (let row = 0; row < 4; row++) {
      for (let t = 8.39; t < 19;) {
        const w = 0.73 + 0.63 * rand(), cap = row === 3;
        stone.copy(slate).lerp(straw, 0.13 + rand() * 0.24).multiplyScalar(cap ? 1.56 : 1);
        rock(side * (t + w / 2), -2.52 - row * 0.052 - 0.11 * rand(), row * 0.38 - 0.034,
          w - 0.012, cap ? 1.18 : 0.99, cap ? 0.14 + 0.1 * rand() : 0.389, 0.058, stone);
        t += w;
      }
    }
  }
  // Low worn flags sit below the player's ring and taper into the dirt.
  for (let row = 0; row < 8; row++) {
    const w = 0.48 - row * 0.013;
    for (let j = -3; j <= 3; j++) {
      if (row > 2 && abs(j) + row * 0.36 > 3.6 + rand()) continue;
      stone.copy(slate).lerp(straw, 0.31 + 0.27 * rand()).multiplyScalar(1.8);
      rock((j + (row % 2 ? -0.2 : 0.2)) * w, 0.25 + row * 0.35,
        -0.028, w - 0.016, 0.33, 0.043 + rand() * 0.008, 0.026, stone);
    }
  }
  const result = new T.Mesh(finish(pos, colors, indices), cliff);
  result.name = "Orchard rock shelter and gate threshold";
  result.castShadow = result.receiveShadow = true;
  return result;
}
const RIDGES = [
  "rounded spur",
  "twin tor",
  "cut bluff",
  "broken escarpment",
  "flat mesa",
  "north saddle",
  "needle peak",
  "moraine",
  "switchback",
  "plateau",
];
const FACES = [
  "gully",
  "terraces",
  "scree",
  "strata",
  "crown fissure",
  "long saddle",
];
export function hill(estate, index) {
  const kind = index % 10,
    face = floor(index / 10),
    phase = index * 2.399963;
  const { slate, turf, straw } = climate(estate);
  const count = 43 + (kind % 3),
    steps = 22 + (face % 3);
  const pos = [],
    colors = [],
    indices = [];
  const tint = new T.Color();
  for (let j = 0; j <= steps; j++) {
    const zz = (j / steps) * 2 - 1;
    for (let i = 0; i <= count; i++) {
      const xx = (i / count) * 2 - 1;
      const distance = sat(1 - xx * xx) * sat(1 - zz * zz);
      const x = xx * 6.5,
        z = zz * 4.7;
      const striation = sin(x * 3.37 + 0.3 * sin(z) + phase);
      let h;
      switch (kind) {
        case 0:
          h = distance;
          break;
        case 1:
          h = distance * (0.67 - 0.46 * cos(xx * 7));
          break;
        case 2:
          h = ease(distance * 2) * ease(1.1 + xx * 2.5);
          break;
        case 3:
          h = distance * (0.81 + 0.23 * sin(xx * 9 + zz * 7));
          break;
        case 4:
          h = ease(distance * 2.2);
          break;
        case 5:
          h = distance * (0.43 + 0.58 * abs(sin(zz * 3.6)));
          break;
        case 6:
          h = distance ** 2.7;
          break;
        case 7:
          h = distance * (0.69 + 0.28 * cos(zz * 8 + xx));
          break;
        case 8:
          h = distance * (0.63 + 0.29 * cos(7 * xx + sin(6 * zz)));
          break;
        case 9:
          h = ease((distance + 0.13 * xx) * 1.53) * distance ** 0.22;
          break;
      }
      if (face === 0)
        h *= 1 - 0.55 * exp(-((xx + sin(zz * 4) * 0.16) ** 2) * 66);
      if (face === 1) h = mix(h, floor(h * 7) / 7, 0.85);
      if (face === 2) h *= 0.92 + 0.12 * striation * sin(z * 7);
      if (face === 3) h *= 1 + 0.09 * sin(h * 35 + xx);
      if (face === 4) h *= 1 - 0.26 * exp(-((xx + 0.46 * zz) ** 2) * 40);
      if (face === 5) h *= 1 - 0.4 * exp(-(zz ** 2) * 16);
      // Broken scree at the toe and slanted shelf lines toward the crown.
      const cut = sin(21 * h + phase + 0.63 * x + 0.43 * z);
      const shelf =
        (0.034 * striation +
          0.021 * cut +
          0.012 * sin(x * 8.2 + z * 5.1 + phase)) *
        distance;
      pos.push(
        x + 0.063 * cut * distance,
        5.82 * sat(h + shelf) - 0.45,
        z + 0.041 * striation * distance,
      );
      tint
        .copy(turf)
        .lerp(straw, 0.22 + 0.14 * striation)
        .lerp(slate, ease((h - 0.24) * 2.4 + 0.13 * striation));
      tint.multiplyScalar(0.7 + 0.23 * h + 0.06 * cos(z * 2.47));
      colors.push(tint.r, tint.g, tint.b);
      if (i && j) {
        const d = j * (count + 1) + i;
        indices.push(
          d - count - 2,
          d - 1,
          d - count - 1,
          d - count - 1,
          d - 1,
          d,
        );
      }
    }
  }
  const m = new T.Mesh(finish(pos, colors, indices), cliff);
  m.name = RIDGES[kind] + " / " + FACES[face];
  return m;
}
const GRASSES = [
  // species, blade height, half width, lean to height, blade count, heads
  ["bentgrass", 0.16, 0.016, 0.64, 4, "fine"],
  ["rush", 0.35, 0.013, 0.23, 4, "catkin"],
  ["fescue", 0.23, 0.016, 0.58, 5, "awn"],
  ["matted couch", 0.087, 0.024, 1.2, 4, "fine"],
  ["timothy", 0.32, 0.02, 0.42, 4, "catkin"],
  ["orchard grass", 0.27, 0.021, 0.58, 5, "awn"],
  ["wood sorrel", 0.117, 0.029, 0.68, 4, "bloom"],
  ["sedge", 0.29, 0.022, 0.53, 5, "fine"],
  ["blue oat", 0.255, 0.018, 0.92, 5, "awn"],
  ["buckhorn plantain", 0.146, 0.036, 0.89, 4, "bloom"],
];
const HABITATS = [
  "windrow",
  "understory",
  "drift",
  "grazed",
  "verge",
  "tufts",
  "swale",
  "corners",
];
export function meadow(estate, index, clock) {
  const r = random(
    ((estate.seed ?? 917) ^ Math.imul(index + 37, 0x84914391)) >>> 0,
  );
  const pattern = floor(index / 10);
  const [species, height, width, lean, leaves, tip] = GRASSES[index % 10];
  const { turf, straw, cover, slate } = climate(estate);
  const { sample, track } = surfaceAt(
    estate,
    estate.props?.find((p) => p.kind === "ground")?.variant ?? 0,
  );
  const pos = [],
    colors = [],
    baseIndices = [],
    detailIndices = [],
    flex = [];
  // Always append whole clumps to a tier. Reducing the draw range retains
  // intact silhouettes and windfall distribution, without rebuilding geometry.
  let indices = baseIndices;
  const col = new T.Color(),
    cap = new T.Color(0xd3b777);
  const litter = [
    0x96612e, 0x893e23, 0xb3682b, 0x945028, 0xc18b3e, 0xad742d, 0x634021,
    0x725023,
  ].map((c) => new T.Color(c));
  // Wind weights are local to each blade, so the roots stay planted on sloping soil.
  function add(x, y, z, tone, shade, w) {
    pos.push(x, y, z);
    colors.push(tone.r * shade, tone.g * shade, tone.b * shade);
    flex.push(w);
    return flex.length - 1;
  }
  // Four triangles along a middle rib for a folded leaf, dry petal or flake.
  function flutter(x, y, z, a, radius, wth, lift, tone, wind) {
    const dx = cos(a) * radius,
      dz = sin(a) * radius,
      p = sin(a) * wth,
      q = -cos(a) * wth;
    const v = add(x - dx, y, z - dz, tone, 0.72, wind);
    add(x + p, y + lift, z + q, tone, 0.98, wind);
    add(x + dx, y + 0.32 * lift, z + dz, tone, 1.19, wind);
    add(x - p, y + 0.79 * lift, z - q, tone, 0.91, wind);
    add(x, y + 0.59 * lift, z, tone, 0.81, wind);
    indices.push(
      v,
      v + 1,
      v + 4,
      v + 1,
      v + 2,
      v + 4,
      v + 2,
      v + 3,
      v + 4,
      v + 3,
      v,
      v + 4,
    );
  }
  const roots = estate.habitat?.roots;
  function excluded(x, z) {
    if (!roots) return false;
    if (z < -15.68 && abs(x) < 8.25) return true;
    if (
      abs(x) < 20 &&
      abs(z) < 15.5 &&
      (abs(abs(x) - 19.5) < 0.24 || abs(abs(z) - 15) < 0.24)
    )
      return true;
    for (const q of roots) {
      const dx = x - q[0],
        dz = z - q[1];
      if (dx * dx + dz * dz < q[2] * q[2]) return true;
    }
    return false;
  }
  const swath = (estate.seed ?? 917) % 19;
  for (let i = 0; i < 4600 * cover; i++) {
    indices = i % 4 === 0 ? baseIndices : detailIndices;
    const x = (r() - 0.5) * 45,
      z = (r() - 0.5) * 39;
    const d = sqrt(x * x + z * z);
    const lane = track(x, z, d);
    if (
      d < 1.54 ||
      lane < (roots ? 1 + estate.habitat.verge : 0.65) ||
      excluded(x, z)
    )
      continue;
    const s = sample(x, z);
    const fringe = ease((lane - 0.6) / 0.78);
    const windrow =
      0.5 + 0.5 * sin(0.9 * x + 0.38 * sin(z) + swath) * cos(z * 1.13 + swath);
    let growth;
    switch (pattern) {
      case 0:
        growth = abs(sin(x * 0.95 + swath * 0.17));
        break;
      case 1:
        growth = 0.23 + ease((d - 4.9) / 4) * 0.76;
        break;
      case 2:
        growth = 0.62 + 0.31 * sin(z * 0.8 + 0.39 * x);
        break;
      case 3:
        growth = 0.4 + 0.45 * windrow;
        break;
      case 4:
        growth = 0.29 + 0.79 * (1 - ease((lane - 1.06) / 1.5));
        break;
      case 5:
        growth = 0.18 + 0.89 * ease(windrow);
        break;
      case 6:
        growth = 0.26 + 0.83 * s.basin;
        break;
      case 7:
        growth = 0.4 + 0.6 * ease((abs(x) + abs(z) - 9) * 0.13);
        break;
    }
    // Grass forms damp seams and tufts along the unworn side of lanes.
    growth *= 0.83 + 0.34 * s.basin + 0.14 * windrow;
    if (r() > 0.29 + 0.62 * growth) continue;
    const h =
      height *
      (0.56 + 0.72 * r()) *
      (0.34 + 0.83 * growth) *
      (0.3 + 0.7 * fringe) *
      min(1, 0.55 + d * 0.08);
    const y = s.y - 0.011,
      angle = r() * TAU;
    const baseDry = sat(
      0.26 + 0.22 * windrow + 0.37 * r() - (cover - 0.94) * 0.5,
    );
    if (i % 19 === 0 && growth > 0.48) {
      // Three folded wood-sorrel leaflets sharing one rooted crown.
      const length = 0.064 + r() * 0.04;
      for (let petal = 0; petal < 3; petal++) {
        const turn = angle + (petal * TAU) / 3;
        flutter(
          x + cos(turn) * length * 0.53,
          y + 0.017,
          z + sin(turn) * length * 0.53,
          turn,
          length * 0.57,
          length * 0.41,
          0.036,
          turf,
          0.013,
        );
      }
    }
    for (let j = 0; j < leaves; j++) {
      const a = angle + 2.39996 * j;
      const ca = cos(a),
        sa = sin(a),
        w = width * (0.63 + 0.57 * r());
      const blade = h * (0.63 + 0.54 * r()),
        l = lean * blade * (0.5 + 0.72 * r());
      const bx = x + l * 0.16 * ca,
        bz = z + l * 0.16 * sa;
      const mx = bx + l * 0.24 * ca,
        mz = bz + l * 0.24 * sa,
        my = y + blade * 0.58;
      const tx = bx + l * ca + 0.02 * windrow,
        tz = bz + l * sa,
        ty = y + blade;
      const ww = w * (tip === "bloom" ? 1.14 : 0.71);
      col
        .copy(turf)
        .lerp(straw, sat(baseDry - 0.29 + 0.28 * r()))
        .multiplyScalar(0.82 + 0.29 * r());
      const b = add(bx - w * sa, y, bz + w * ca, col, 0.37, 0);
      add(bx + w * sa, y, bz - w * ca, col, 0.42, 0);
      add(mx - ww * sa, my, mz + ww * ca, col, 0.94, blade * 0.29);
      add(mx + ww * sa, my, mz - ww * ca, col, 0.85, blade * 0.29);
      col.lerp(straw, 0.37 + r() * 0.39);
      add(tx, ty, tz, col, 1.37, blade);
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
      if (j !== 0 || tip === "fine" || r() > 0.27 || fringe < 0.8) continue;
      // Silhouettes for flowering heads, oat spikelets and compact rush catkins.
      if (tip === "bloom") {
        for (let k = 0; k < 4; k++)
          flutter(
            tx + cos((k * PI) / 2) * 0.019,
            ty,
            tz + sin((k * PI) / 2) * 0.019,
            (k * PI) / 2,
            0.023,
            0.016,
            0.015,
            cap,
            blade,
          );
      } else {
        const n = tip === "awn" ? 3 : 1;
        for (let k = 0; k < n; k++) {
          const offset = (k - 1) * 0.037;
          const q = n > 1 ? 0.009 : 0.015;
          const u = add(tx - q * sa, ty - 0.011, tz + q * ca, cap, 0.56, blade);
          add(tx + q * sa, ty - 0.011, tz - q * ca, cap, 0.72, blade);
          add(
            tx + offset * ca,
            ty + 0.067 - abs(offset) * 0.44,
            tz + offset * sa,
            cap,
            1.08,
            blade,
          );
          indices.push(u, u + 1, u + 2);
        }
      }
    }
  }
  indices = baseIndices;
  // Fallen leaves collect along the edges of the paths and around windfalls.
  for (let i = 0; i < 2190; i++) {
    const t =
      estate.trees?.length && i % 3 === 0
        ? estate.trees[floor(r() * estate.trees.length)]
        : null;
    const x = t ? t.x + (r() - 0.5) * 3.68 : (r() - 0.5) * 43;
    const z = t ? t.z + (r() - 0.5) * 3.68 : (r() - 0.5) * 36;
    const s = sample(x, z);
    if (s.d < 1.21 || (s.bare > 0.92 && r() < 0.72) || excluded(x, z)) continue;
    const size = 0.045 + r() * 0.093;
    flutter(
      x,
      s.y + 0.009,
      z,
      TAU * r(),
      size,
      size * (0.28 + 0.28 * r()),
      size * 0.24,
      litter[floor(r() * litter.length)],
      0,
    );
  }
  // Small dark stones at wheel-track edges retain a readable contact shadow.
  for (let i = 0; i < 620; i++) {
    const x = (r() - 0.5) * 39,
      z = (r() - 0.5) * 31,
      s = sample(x, z);
    if (s.d < 1.46 || (s.lane > 1.57 && r() > 0.27) || excluded(x, z)) continue;
    const h = 0.018 + 0.055 * r(),
      w = h * 1.6,
      y = s.y - 0.004;
    const v = add(x - w, y, z, slate, 0.56, 0);
    add(x + 0.15 * w, y, z - h, slate, 0.51, 0);
    add(x + w, y, z, slate, 0.57, 0);
    add(x - 0.12 * w, y, z + h, slate, 0.48, 0);
    add(x + 0.1 * w, y + h * 0.71, z, slate, 1.33, 0);
    indices.push(
      v,
      v + 4,
      v + 1,
      v + 1,
      v + 4,
      v + 2,
      v + 2,
      v + 4,
      v + 3,
      v + 3,
      v + 4,
      v,
    );
  }
  const g = finish(pos, colors, baseIndices.concat(detailIndices));
  g.userData.leanCount = baseIndices.length;
  g.setAttribute("sway", new T.Float32BufferAttribute(flex, 1));
  // Broad hemisphere normals prevent flipped, paper-thin blades turning black.
  const normals = g.attributes.normal;
  for (let i = 0; i < normals.count; i++) {
    const x = normals.getX(i) * 0.38,
      z = normals.getZ(i) * 0.38;
    normals.setXYZ(i, x, sqrt(1 - x * x - z * z), z);
  }
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness:.86,
    side: T.DoubleSide,
  });
  m.name = "Woodland floor · " + species;
  m.userData.orchardLocal = true;
  m.customProgramCacheKey = () => "orchard-verge-v4";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.orchardTime = clock || blank;
    shader.uniforms.orchardWet = clock?.wet || blank;
    shader.vertexShader =
      "attribute float sway; uniform float orchardTime; uniform float orchardWet;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    float gust=sin(position.x*.86+position.z*.61+orchardTime*1.65);
    float flutter=sin(position.z*4.41+orchardTime*4.74);
    transformed.x+=sway*(gust*.23+flutter*.081+.17*orchardWet);
    transformed.y-=sway*.12*orchardWet;
    transformed.z+=sway*gust*.085;`,
      );
    shader.fragmentShader =
      "uniform float orchardWet;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
      diffuseColor.rgb*=1.-orchardWet*.23;`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          `#include <normal_fragment_begin>
       normal*=faceDirection;`,
        );
  };
  const mesh = new T.Mesh(g, m);
  mesh.name = species + " / " + HABITATS[pattern];
  mesh.receiveShadow = true;
  return mesh;
}
