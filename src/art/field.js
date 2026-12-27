import * as T from "../vendor/three.js";
import { random } from "../orchard/factory.js";

function terrain(estate) {
  const mesh = new T.PlaneGeometry(110, 110, 200, 200);
  mesh.rotateX(-Math.PI / 2);
  const v = mesh.attributes.position,
    c = [],
    r = random(41),
    brown = new T.Color(0xa0693d),
    green = new T.Color(0x77843e),
    gold = new T.Color(0xb49a4b);
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i),
      d = Math.hypot(x, z);
    const lane = Math.min(
      Math.abs(x + 0.6 * Math.sin(z * 0.42)),
      Math.abs(z + 0.45 * Math.sin(x * 0.45)),
      Math.abs(d - 3.7),
    );
    const t = green
      .clone()
      .lerp(
        gold,
        0.48 + Math.sin(x * 0.62 + z * 0.13) * 0.21 + Math.sin(z * 0.81) * 0.19,
      );
    t.lerp(brown, Math.min(1, Math.max(0, (1.3 - lane) * 1.8)));
    let ao = 1;
    for (const tree of estate.trees)
      ao = Math.min(ao, 0.6 + 0.3 * Math.hypot(x - tree.x, z - tree.z));
    t.multiplyScalar((0.86 + r() * 0.19) * ao);
    c.push(t.r, t.g, t.b);
    v.setY(
      i,
      -0.03 -
        r() * 0.026 +
        Math.min(Math.max(Math.abs(x) - 20, Math.abs(z) - 22, 0) * 0.15, 2) *
          (1 + Math.sin(x * 0.56 + z * 0.31)),
    );
  }
  mesh.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  mesh.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 1,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
  vec2 uvSoil=vViewPosition.xy*97.0;
  float grit=fract(sin(dot(floor(uvSoil),vec2(127.1,311.7)))*43758.5453);
  diffuseColor.rgb*=0.955+0.09*grit;`,
    );
  };
  const o = new T.Mesh(mesh, mat);
  o.receiveShadow = true;
  return o;
}
function meadow(time) {
  const r = random(388),
    positions = [],
    colors = [];
  for (let i = 0; i < 5300; i++) {
    const x = r() * 48 - 24,
      z = r() * 41 - 20;
    if (
      Math.abs(x) < 1 ||
      Math.abs(z) < 1 ||
      Math.abs(Math.hypot(x, z) - 3.7) < 0.7
    )
      continue;
    const h = 0.075 + r() * 0.22,
      col = new T.Color(
        [0x937d2d, 0xa0a830, 0x667321, 0xc09b3d, 0xd69d46][i % 5],
      );
    for (let b = 0; b < 3; b++) {
      const a = b * 2.1 + r(),
        dx = Math.cos(a) * 0.046,
        dz = Math.sin(a) * 0.046;
      positions.push(
        x - dx,
        -0.04,
        z - dz,
        x + dx,
        -0.04,
        z + dz,
        x + dz * 2.7,
        h * r(),
        z - dx * 2.7,
      );
      for (const f of [0.72, 0.72, 1.6])
        colors.push(col.r * f, col.g * f, col.b * f);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const m = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const ns = new Float32Array(positions.length);
  for (let i = 1; i < ns.length; i += 3) ns[i] = 1;
  g.setAttribute("normal", new T.BufferAttribute(ns, 3));
  m.onBeforeCompile = (s) => {
    s.uniforms.orchardTime = time;
    s.vertexShader =
      "uniform float orchardTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x+=max(position.y,0.)*sin(position.x*.84+position.z*.42+orchardTime*2.1)*.48;",
      );
  };
  const grass = new T.Mesh(g, m);
  grass.receiveShadow = true;
  return grass;
}
export function fieldModel(kind, variant, product, time) {
  const group = new T.Group();
  function part(g, color, x, y, z) {
    const o = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color, roughness: 0.66, flatShading: true }),
    );
    o.position.set(x, y, z);
    o.castShadow = true;
    group.add(o);
    return o;
  }
  if (kind === "ground") group.add(terrain(product.estate));
  if (kind === "grass") group.add(meadow(time));
  if (kind === "hill") {
    const o = part(
      new T.DodecahedronGeometry(1, 1),
      [0x466559, 0x554b5c, 0x807345][variant],
      0,
      0,
      0,
    );
    o.scale.set(8, 5, 7);
    o.castShadow = false;
  }
  if (kind === "bolt") {
    const bolt = part(new T.ConeGeometry(0.095, 0.68, 5), 0xfff385, 0, 0, 0);
    bolt.rotation.x = Math.PI / 2;
    bolt.material.emissive.set(0xffcc22);
  }
  if (kind === "apple") {
    const o = part(
      new T.SphereGeometry(0.29, 10, 7),
      variant ? product.palette.gold : product.palette.apple,
      0,
      0.29,
      0,
    );
    o.material.emissive.set(variant ? 0xffad05 : 0xff1600);
    o.material.emissiveIntensity = variant ? 0.75 : 0.33;
    o.material.roughness = 0.28;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setY(i, p.getY(i) * (0.83 + 0.12 * Math.sin(p.getX(i) * 8)));
    o.geometry.computeVertexNormals();
    part(
      new T.CylinderGeometry(0.02, 0.035, 0.21, 5),
      0x583023,
      0,
      0.58,
      0,
    ).rotation.z = -0.25;
    const leaf = part(
      new T.OctahedronGeometry(0.14),
      0xa7ce2f,
      0.119,
      0.628,
      0,
    );
    leaf.scale.set(1.24, 0.42, 0.62);
    leaf.rotation.z = 0.48;
  }
  return group;
}
export function sky(phase) {
  return new T.Mesh(
    new T.SphereGeometry(115, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { night: phase },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform float night;
 void main(){vec3 d=normalize(dir);float h=smoothstep(-.03,.52,d.y);vec3 c=mix(mix(vec3(1.45,.63,.24),vec3(.24,.14,.36),h),mix(vec3(.13,.16,.37),vec3(.006,.011,.045),h),night);
 float q=length(d-normalize(vec3(.49,.32,-1.)));c+=vec3(1.,.68,.25)*(.08/(.04+q*q)+2.*(1.-smoothstep(.105,.11,q)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
}
