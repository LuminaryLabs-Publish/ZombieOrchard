// Browser and node share identical pixels, without a canvas or external asset host.
import * as T from "../vendor/three.js";
const { cos, sin, min, max, abs, floor } = Math;
const byte = (v) => max(0, min(255, Math.round(v)));
function random(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function tiled(data, w, h, label, repeat = true) {
  const m = new T.DataTexture(data, w, h);
  m.name = label;
  if (repeat) m.wrapS = m.wrapT = T.RepeatWrapping;
  m.generateMipmaps = true;
  m.anisotropy = 4;
  m.magFilter = T.LinearFilter;
  m.minFilter = T.LinearMipmapLinearFilter;
  m.needsUpdate = true;
  return m;
}
function materials() {
  // The same seamless engraving gets narrow board UVs, long bark UVs and
  // near-isotropic stone UVs. Heights and color share cracks and knots.
  const N = 512,
    C = N * N,
    rnd = random(975),
    field = Float32Array.from({ length: C }, rnd);
  const albedo = new Uint8Array(C * 4),
    heights = new Float32Array(C),
    normal = new Uint8Array(C * 4);
  const smooth = (t) => t * t * (3 - 2 * t);
  function noise(x, y, n) {
    x *= n;
    y *= n;
    const i = floor(x),
      j = floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    const read = (a, b) => field[(a & (n - 1)) + N * (b & (n - 1))];
    return (
      (read(i, j) * (1 - u) + read(i + 1, j) * u) * (1 - v) +
      (read(i, j + 1) * (1 - u) + read(i + 1, j + 1) * u) * v
    );
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = i / N,
        y = j / N,
        k = j * N + i;
      const knot = noise(x, y, 4),
        warp = noise(x, y, 8),
        q = x + 0.028 * warp + 0.055 * knot;
      const grain = noise(q, y, 32),
        ridge = noise(q * 2, y, 32),
        edge = noise(x, y, 64),
        dust = rnd();
      // High-frequency wood fibres, interrupted by resin knots and wear.
      const fibres = sin(2 * Math.PI * (q * 89 + ridge * 1.58 + warp * 0.32));
      const wear =
        0.32 * grain +
        0.28 * ridge +
        0.24 * edge +
        0.16 * dust +
        0.053 * fibres;
      const split = max(0, 0.38 - wear) * 1.65;
      const value = byte(117 + wear * 152 + warp * 57 - split * 194);
      albedo.set(
        [
          value,
          byte(value * (0.94 + 0.1 * knot)),
          byte(value * (0.86 + 0.2 * knot)),
          255,
        ],
        k * 4,
      );
      heights[k] = wear * 0.85 + 0.11 * knot - split * 0.72;
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i,
        at = (x, y) => heights[(x & (N - 1)) + N * (y & (N - 1))];
      const a = (at(i - 1, j) - at(i + 1, j)) * 1.6,
        b = (at(i, j - 1) - at(i, j + 1)) * 1.6,
        iz = 127 / Math.hypot(a, b, 1);
      normal.set(
        [byte(128 + iz * a), byte(128 + iz * b), byte(128 + iz), 255],
        k * 4,
      );
    }
  return {
    map: tiled(albedo, N, N, "Weathered orchard grain"),
    normalMap: tiled(normal, N, N, "Raised grain and pores"),
    normalScale: new T.Vector2(0.53, 0.53),
  };
}
// Draw a small tree of connected leaf blades and one increasingly fine axis.
// Tapered strokes are used for needles, stems and veins. Four different sprigs
// per sheet, sampled with a gutter to avoid pulling adjacent cards into a mip.
function shoots(needle) {
  const W = 512,
    H = 512,
    S = W / 2,
    rgba = new Uint8Array(W * H * 4);
  // Give transparent texels the local leaf color. A black transparent border
  // would tint every mip level and make a distant sprig look charred.
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 148;
    rgba[i + 1] = 151;
    rgba[i + 2] = 131;
  }
  const r = random(needle ? 701 : 1623);
  const clamp = (x, a, b) => max(a, min(x, b));
  function blade(x, y, tipX, tipY, w, tone, stem = false) {
    const dx = tipX - x,
      dy = tipY - y,
      length = Math.hypot(dx, dy);
    if (length < 0.01) return;
    const lx = max(0, floor(min(x, tipX) - w)),
      rx = min(W - 1, Math.ceil(max(x, tipX) + w));
    const ly = max(0, floor(min(y, tipY) - w)),
      ry = min(H - 1, Math.ceil(max(y, tipY) + w));
    const mid = tone * (0.8 + r() * 0.35);
    for (let j = ly; j <= ry; j++)
      for (let i = lx; i <= rx; i++) {
        const u = ((i - x) * dx + (j - y) * dy) / (length * length);
        if (u < 0 || u > 1) continue;
        const d = ((j - y) * dx - (i - x) * dy) / length;
        const profile = stem
          ? 1 - 0.65 * u
          : Math.pow(sin(Math.PI * u), 0.78) * (1.23 - 0.5 * u);
        if (abs(d) > w * profile) continue;
        const v = stem
          ? mid
          : mid *
            (0.67 + 0.32 * u + (d > 0 ? 0.1 : 0) + (abs(d) < 0.6 ? 0.21 : 0));
        const k = (j * W + i) * 4;
        rgba[k] = byte(v * (stem ? 1.03 : 1.02));
        rgba[k + 1] = byte(v * (stem ? 0.82 : 1));
        rgba[k + 2] = byte(v * (stem ? 0.55 : 0.86));
        rgba[k + 3] = 255;
      }
  }
  for (let idx = 0; idx < 4; idx++) {
    const ox = (idx % 2) * S,
      oy = floor(idx / 2) * S;
    const pad = (p) => clamp(p, 8, S - 9),
      bend = r() * 30 - 15;
    let lastX = ox + 128,
      lastY = oy + 6;
    const stemX = (t) => ox + 128 + bend * t + 6 * sin(7 * t);
    for (let i = 1; i <= 10; i++) {
      const t = i / 10,
        u = stemX(t),
        v = oy + 6 + 223 * t;
      blade(lastX, lastY, u, v, 3 - t * 2.1, 96, true);
      lastX = u;
      lastY = v;
    }
    const count = needle ? 15 : 8;
    function sprig(px, py, angle, len, density) {
      const dx = sin(angle),
        dy = cos(angle);
      blade(
        px,
        py,
        px + dx * len,
        py + dy * len,
        needle ? 1.65 : 1.38,
        114,
        true,
      );
      for (let k = 0; k < density; k++) {
        const t = (k + r()) / density,
          a = angle + (k % 2 ? 1 : -1) * (0.49 + r() * 0.91) * (1 - 0.55 * t);
        const w = needle ? 1.35 : 4.5 + r() * 4.5;
        const l = (needle ? 10 + 12 * r() : 20 + r() * 18) * (1 - 0.22 * t);
        const x = px + t * dx * len,
          y = py + t * dy * len;
        blade(
          x,
          y,
          ox + pad(x - ox + sin(a) * l),
          oy + pad(y - oy + cos(a) * l),
          w,
          155 + r() * 101,
        );
      }
    }
    for (let j = 0; j < count; j++) {
      const t = (j + 1) / (count + 1),
        width =
          (needle ? 1 - 0.75 * t : 0.42 + 0.57 * sin(t * Math.PI)) *
          (0.75 + 0.25 * r());
      for (const side of [-1, 1]) {
        const a = (needle ? 1.04 : 1.31) + r() * 0.47 - t * 0.48;
        sprig(
          stemX(t),
          oy + 6 + t * 223,
          side * a,
          (needle ? 106 : 103) * width,
          needle ? 30 : 8,
        );
      }
    }
    sprig(stemX(0.72), oy + 168, bend * 0.006, 65, needle ? 40 : 15);
  }
  return tiled(
    rgba,
    W,
    H,
    needle ? "Fir sprays" : "Orchard leaves and spur wood",
    false,
  );
}
const pulse = { value: 0 };
function leafMaterial(conifer) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    map: shoots(conifer),
    alphaTest: conifer ? 0.28 : 0.37,
    roughness: 0.78,
    side: T.DoubleSide,
  });
  m.name = conifer ? "Orchard fir needles" : "Orchard autumn leaves";
  m.shadowSide = T.DoubleSide;
  m.onBeforeCompile = (s) => {
    s.uniforms.orchardWind = pulse;
    s.vertexShader =
      "uniform float orchardWind;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   vec3 root = vec3(0.);
   #ifdef USE_INSTANCING
     root = instanceMatrix[3].xyz;
   #endif
   float phase = root.z * 0.61 + root.x * 0.86 + position.y * 1.25;
   float amp = sin(phase+orchardWind*1.65)*.020+sin(phase*4.+orchardWind*2.7)*.009;
   transformed.x += amp * clamp(position.y - .5, 0., 2.);
   transformed.z += amp * .36;
  `,
      );
    // A fraction of sky light crosses the thin blade at grazing angles.
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
   vec3 skyFill=diffuseColor.rgb*reflectedLight.indirectDiffuse;
   outgoingLight += (gl_FrontFacing ? .15 : .36)*skyFill;
   #include <opaque_fragment>
  `,
    );
  };
  return m;
}
const leaf = leafMaterial(false),
  needles = leafMaterial(true);
const properties = new T.DataTexture(
  new Uint8Array([
    0, 218, 0, 255, 0, 137, 183, 255, 0, 99, 172, 255, 0, 178, 63, 255, 0, 201,
    0, 255, 0, 116, 0, 255,
  ]),
  6,
  1,
);
properties.name = "Orchard surface finishes";
properties.channel = 1;
properties.needsUpdate = true;
const lit = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 1,
  ...materials(),
  color: new T.Color(1.03, 1.03, 1.03),
  roughnessMap: properties,
  metalnessMap: properties,
});
// Derive roughness variation from the same pore heights and wear used for
// albedo. The six finish samples retain individual roughness/metal profiles.
lit.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <roughnessmap_fragment>",
      `
        #include <roughnessmap_fragment>
        float weathering = dot(sampledDiffuseColor.rgb, vec3(.27,.56,.17));
        roughnessFactor = clamp(roughnessFactor + .24*(.82-weathering), .15, 1.);
      `,
    )
    .replace(
      "#include <metalnessmap_fragment>",
      `
        #include <metalnessmap_fragment>
        float patina = metalnessFactor * (1. - smoothstep(.46,.82,weathering));
        metalnessFactor *= (1.-patina*.7);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.19,.076,.031),patina*.41);
      `,
    );
};
const lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
lit.name = "Orchard • weathered timber, stone and metal";
lamp.name = "Orchard • lamplight";
export function setFarmAtmosphere(time, wetness = 0) {
  pulse.value = Number.isFinite(time) ? time : 0;
  const t = Number.isFinite(wetness) ? max(0, min(1, wetness)) : 0;
  lit.roughness = 1 - t * 0.42;
  lit.color.setScalar(1.03 - 0.21 * t);
  leaf.roughness = needles.roughness = 0.78 - 0.42 * t;
}
export { lit, lamp, leaf, needles };

// Clear shallow water uses the same wet timber normal atlas, with a moving
// capillary wave on top. Freeze its time uniform with reduced motion.
export const streamWater = lit.clone();
streamWater.name = "Orchard • stream";
streamWater.color.setScalar(1.6);
streamWater.metalness = 0.15;
streamWater.roughness = 0.29;
streamWater.normalScale.set(0.09, 0.09);
streamWater.onBeforeCompile = (shader) => {
  shader.uniforms.fordTime = pulse;
  shader.fragmentShader =
    "uniform float fordTime;\n" +
    shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `
 #include <normal_fragment_maps>
 float u=dot(vMapUv,vec2(15.,21.))+2.6*fordTime;
 float r=sin(u+1.7*cos(vMapUv.x*8.-fordTime))*cos(vMapUv.y*37.+fordTime);
 normal=normalize(normal+vec3(r*.09,sin(u*.51)*.06,0.));
 diffuseColor.rgb+=vec3(.115,.21,.25)*(.63+.37*r);
 `,
    );
};
