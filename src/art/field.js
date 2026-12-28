import * as T from "../vendor/three.js";
import { random } from "../orchard/factory.js";
import { terrain, meadow, hill, foothill } from "./landscape.js";

const { PI, sin, cos, abs, max, min, pow, floor } = Math;
const TAU = 2 * PI;
const clamp = (t) => min(1, max(0, t));

// Coordinates are local to each model so leaf ribs, sockets and laminated
// arrowheads remain part of each instance after GPU batching.
function assembly() {
  const positions = [],
    colors = [],
    uv = [],
    index = [];
  function add(x, y, z, c, shade = 1, u = 0, v = 0) {
    positions.push(x, y, z);
    colors.push(c.r * shade, c.g * shade, c.b * shade);
    uv.push(u, v);
    return positions.length / 3 - 1;
  }
  function ring(base, sides) {
    for (let i = 0; i < sides; i++) {
      const a = base + i,
        b = base + ((i + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  function mesh(material) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const obj = new T.Mesh(g, material);
    obj.castShadow = true;
    obj.receiveShadow = true;
    return obj;
  }
  return { add, index, ring, mesh };
}

function wax() {
  // Russet lenticels and sugar streaks in fruit-local coordinates.
  const n = 256,
    pixels = new Uint8Array(n * n * 4),
    r = random(871);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (TAU * i) / n,
        v = j / n;
      const stripe =
        0.46 * sin(23 * u + sin(v * 5)) +
        0.39 * sin(43 * u + cos(v * 24)) +
        0.15 * sin(55 * u);
      const pore = r() > 0.98;
      const c = 225 + stripe * 11 + r() * 11;
      pixels.set(
        pore ? [249, 253, 203, 255] : [c, c - 6 + stripe * 8, c - 8, 255],
        4 * (i + n * j),
      );
    }
  const map = new T.DataTexture(pixels, n, n);
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  map.needsUpdate = true;
  return map;
}
const fruitMap = wax();
const peel = [0x741006, 0xbc5904].map(
  (glow, i) =>
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.375,
      roughnessMap: fruitMap,
      bumpMap: fruitMap,
      bumpScale: 0.00055,
      map: fruitMap,
      emissive: glow,
      emissiveIntensity: i ? 0.76 : 0.42,
    }),
);
const leafMat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
  side: T.DoubleSide,
});
// radius, height, crown flare, number of lobes, stem-cavity depth
const CULTIVARS = [
  ["Baldwin", 0.286, 0.508, 0.13, 5, 0.088],
  ["Pippin", 0.279, 0.466, 0.088, 6, 0.065],
  ["Fire pearmain", 0.247, 0.548, 0.207, 5, 0.059],
  ["Golden russet", 0.256, 0.452, 0.124, 4, 0.083],
  ["Cortland", 0.293, 0.444, 0.061, 5, 0.099],
  ["Winter gold", 0.234, 0.532, 0.228, 6, 0.067],
  ["Wine sap", 0.257, 0.52, 0.054, 4, 0.087],
  ["Roxbury", 0.296, 0.425, 0.132, 5, 0.051],
  ["Wild crab", 0.221, 0.436, 0.157, 6, 0.066],
  ["Summer sweet", 0.251, 0.496, 0.175, 5, 0.071],
  ["Northern spy", 0.292, 0.534, 0.132, 6, 0.076],
  ["Spitzenberg", 0.272, 0.524, 0.206, 4, 0.092],
];
const GROWTH = ["young", "lopsided", "ripe", "ribbed", "windfall"];
function apple(group, index, palette) {
  const cultivar = index % 12,
    form = floor(index / 12);
  const [name, R, H, flare, lobes, pit] = CULTIVARS[cultivar];
  group.name = name + " / " + GROWTH[form];
  const r = random(99413 + index * 5289),
    gold = index & 1,
    skin = assembly(),
    trim = assembly();
  const base = new T.Color(
    gold ? (palette?.gold ?? 0xffc246) : (palette?.apple ?? 0xe72d29),
  );
  const blush = new T.Color(gold ? 0xf77a12 : 0x8d0c0b);
  const glint = new T.Color(gold ? 0xffed86 : 0xff7626);
  const angle = r() * TAU;
  const sides = 24,
    bands = 16;
  const W = R * [0.87, 0.99, 1, 0.92, 0.96][form],
    height = H * [0.91, 0.97, 1, 0.98, 0.86][form];
  const lean = [0.014, 0.083, 0.012, 0.034, 0.063][form],
    amplitude = [0.013, 0.031, 0.019, 0.062, 0.038][form];
  const offsets = [];
  let floorY = Infinity;
  for (let j = 0; j <= bands; j++) {
    // Increasing polar angle rises from the calyx to the stem cavity.
    const phi = PI * (0.018 + (0.964 * j) / bands),
      v = -cos(phi);
    const shoulder = (1 + flare * v) * (1 + 0.072 * cos(2 * phi));
    const rad = W * sin(phi) * shoulder;
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides,
        rib = cos(a * lobes + angle + 0.12 * v);
      const dent =
        form === 4
          ? 1 - 0.19 * pow(max(0, cos(a - angle)), 9) * pow(sin(phi), 3)
          : 1;
      const radius =
        rad * (1 + amplitude * rib + 0.038 * cos(2 * a - angle)) * dent;
      const x = sin(a) * radius + lean * v * 0.36,
        z = cos(a) * radius;
      const y =
        height * (0.5 + 0.5 * v) -
        pit * pow(max(0, v), 11) +
        0.046 * pow(max(0, -v), 9) +
        sin(phi) * (0.025 * abs(v) * rib + 0.44 * lean * sin(a + angle));
      const light = 0.43 + 0.37 * cos(a - angle) + 0.11 * sin(a * 8 + 0.64 * v);
      const c = base
        .clone()
        .lerp(blush, clamp(light * 0.82))
        .lerp(glint, clamp((v + 0.4) * (0.36 - light * 0.18)));
      floorY = min(floorY, y);
      offsets.push([
        x,
        y,
        z,
        c,
        (0.84 + 0.16 * v) * (1 - 0.33 * pow(abs(v), 9)) * (0.94 + 0.08 * r()),
        i / sides,
        j / bands,
      ]);
    }
  }
  for (const data of offsets) {
    data[1] -= floorY;
    skin.add(...data);
  }
  for (let j = 0; j < bands; j++) skin.ring(j * sides, sides);
  const pole = skin.add(-lean * 0.36, 0.046 - floorY, 0, blush, 0.3, 0.5, 0);
  const socket = skin.add(
    lean * 0.36,
    height - pit - floorY,
    0,
    blush,
    0.32,
    0.5,
    1,
  );
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    skin.index.push(
      pole,
      next,
      i,
      socket,
      bands * sides + i,
      bands * sides + next,
    );
  }
  const body = skin.mesh(peel[gold]);
  body.name = "Lobed fruit";
  group.add(body);
  // Stem follows the actual cavity. Its tip is the branch point for the leaf blades.
  const twig = new T.Color(0x62351a);
  const stemH = 0.112 + 0.047 * r(),
    stemX = lean * 0.36,
    stemY = height - pit - floorY - 0.011;
  const sx = (t) => stemX + 0.055 * t * t - 0.013 * sin(PI * t);
  for (let j = 0; j < 4; j++) {
    const t = j / 3,
      w = 0.019 - 0.006 * t;
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      trim.add(
        sx(t) + sin(a) * w,
        stemY + stemH * t,
        w * cos(a),
        twig,
        0.61 + 0.14 * j + 0.15 * sin(a),
      );
    }
    if (j) trim.ring((j - 1) * 6, 6);
  }
  trim.index.push(18, 19, 20, 18, 20, 21, 18, 21, 22, 18, 22, 23);
  const green = new T.Color(0x667c24),
    lime = new T.Color(0xbccb55);
  for (let blade = 0; blade < (form === 0 || form === 3 ? 2 : 1); blade++) {
    const a = blade ? PI + 0.18 * r() : -0.38 + 0.69 * r();
    const l = blade ? 0.135 : 0.19 + 0.072 * r(),
      w = blade ? 0.038 : 0.048 + 0.029 * r();
    const q = blade ? 0.6 : 0.82,
      tilt = 0.28 + r() * 0.41;
    let last;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        arc = 0.004 + sin(PI * t) * (i % 2 === 0 ? 0.91 : 1),
        x = sx(q) + cos(a) * t * l,
        y = stemY + q * stemH + 0.042 * sin(t * PI) + t * 0.016,
        z = sin(a) * l * t;
      const b = trim.add(
        x - w * arc * sin(a),
        y - tilt * w * arc,
        z + w * arc * cos(a),
        green,
        0.72 + 0.21 * t,
      );
      trim.add(x, y + 0.006 * arc, z, lime, 0.86 + 0.09 * t);
      trim.add(
        x + w * arc * sin(a),
        y + 0.32 * tilt * w * arc,
        z - w * arc * cos(a),
        green,
        1.07,
      );
      if (i)
        trim.index.push(
          last,
          b,
          last + 1,
          last + 1,
          b,
          b + 1,
          last + 1,
          b + 1,
          last + 2,
          last + 2,
          b + 1,
          b + 2,
        );
      last = b;
    }
  }
  const details = trim.mesh(leafMat);
  details.name = "Pedicel and leaves";
  group.add(details);
}

// Each head is a longitudinal profile (distance from ferrule, radius).
// These include broadheads, chisel faces and fluted points. Five fletch cuts
// control the cross section, length and twist of the rear vanes.
const HEADS = [
  [
    "Bodkin",
    [
      [0, 0.024],
      [0.03, 0.047],
      [0.108, 0.029],
      [0.235, 0.002],
    ],
    4,
  ],
  [
    "Leaf",
    [
      [0, 0.019],
      [0.056, 0.064],
      [0.14, 0.057],
      [0.22, 0.002],
    ],
    6,
  ],
  [
    "Chisel",
    [
      [0, 0.023],
      [0.059, 0.048],
      [0.143, 0.041],
      [0.169, 0.038],
    ],
    4,
  ],
  [
    "Socket",
    [
      [0, 0.039],
      [0.058, 0.039],
      [0.069, 0.064],
      [0.204, 0.003],
    ],
    8,
  ],
  [
    "Spindle",
    [
      [0, 0.023],
      [0.057, 0.04],
      [0.088, 0.046],
      [0.151, 0.031],
      [0.207, 0.002],
    ],
    8,
  ],
  [
    "Barb",
    [
      [0, 0.024],
      [0.054, 0.031],
      [0.031, 0.073],
      [0.158, 0.031],
      [0.203, 0.003],
    ],
    6,
  ],
  [
    "Fork",
    [
      [0, 0.021],
      [0.081, 0.025],
      [0.131, 0.053],
      [0.176, 0.069],
    ],
    4,
  ],
  [
    "Blunt",
    [
      [0, 0.019],
      [0.04, 0.034],
      [0.07, 0.054],
      [0.126, 0.054],
      [0.16, 0.029],
    ],
    10,
  ],
  [
    "Diamond",
    [
      [0, 0.026],
      [0.108, 0.06],
      [0.201, 0.003],
    ],
    4,
  ],
  [
    "Harpoon",
    [
      [0, 0.018],
      [0.066, 0.024],
      [0.04, 0.053],
      [0.12, 0.03],
      [0.094, 0.054],
      [0.217, 0.002],
    ],
    6,
  ],
];
const FLETCH = [
  ["shield", 3, 0.142, 0.037, 0],
  ["spiral", 3, 0.185, 0.025, 0.48],
  ["crescent", 4, 0.126, 0.045, 0.11],
  ["split", 2, 0.174, 0.04, -0.12],
  ["swift", 4, 0.188, 0.032, -0.37],
];
const steel = new T.Color(0xb0bdc5),
  bronze = new T.Color(0xcc8130),
  oak = new T.Color(0x9a6438);
const boltMat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.49,
  metalness: 0.35,
  side: T.DoubleSide,
  emissive: 0x823107,
  emissiveIntensity: 0.62,
});
function bolt(group, index) {
  const kind = index % 10,
    style = floor(index / 10);
  const [head, path, n] = HEADS[kind],
    [tail, count, reach, w, twist] = FLETCH[style];
  const b = assembly();
  const shaft = 0.35 - path[path.length - 1][0];
  const feathers = new T.Color(
    [0xd69428, 0x66a3a0, 0xcf532c, 0xe2d5b8, 0x9a8842][style],
  );
  function lathe(nodes, tone, sides, flat = 1, flute = false) {
    let row = -1,
      first;
    for (const [z, width] of nodes) {
      let start;
      for (let i = 0; i < sides; i++) {
        const a = (-TAU * i) / sides;
        const h = b.add(
          sin(a) * width,
          cos(a) * width * flat,
          z + (flute && z === 0.35 ? abs(sin(a)) * 0.035 - 0.035 : 0),
          tone,
          0.75 + 0.22 * cos(a) + 0.21 * (i % 2),
        );
        if (!i) start = h;
      }
      if (row >= 0) b.ring(row, sides);
      else first = start;
      row = start;
    }
    for (let i = 1; i < sides - 1; i++) {
      b.index.push(row, row + i, row + i + 1);
      // The shaft joins the head inside the ferrule. Avoid coplanar caps.
      if (tone !== steel) b.index.push(first, first + i + 1, first + i);
    }
  }
  lathe(
    [
      [-0.35, 0.015],
      [-0.332, 0.019],
      [-0.29, 0.016],
      [shaft, 0.018],
    ],
    oak,
    7,
  );
  const bladed = [1, 2, 5, 6, 9].includes(kind);
  lathe(
    path.map(([z, r]) => [z + shaft, r]),
    steel,
    n,
    bladed ? 0.42 : 1,
    kind === 6,
  );
  for (const z of [-0.337, -0.317, shaft - 0.044, shaft - 0.029, shaft - 0.014])
    lathe(
      [
        [z, 0.019],
        [z + 0.004, 0.023],
        [z + 0.013, 0.019],
      ],
      bronze,
      7,
    );
  // Countersunk rear ferrule surrounding the nock.
  lathe(
    [
      [-0.349, 0.0152],
      [-0.344, 0.021],
      [-0.339, 0.021],
      [-0.338, 0.019],
    ],
    bronze,
    8,
  );
  for (let i = 0; i < count; i++) {
    let last;
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        z = -0.3 + t * reach,
        a = (i * TAU) / count + twist * t;
      const shape = [
        1 - 0.72 * t * t,
        sin(PI * t) * 0.8 + 0.26,
        0.66 + 0.34 * cos(TAU * t),
        0.72 + 0.27 * cos(3 * PI * t),
        1 - 0.78 * t,
      ][style];
      const radius = 0.016 + w * shape * (j % 2 === 1 ? 0.89 : 1);
      const b0 = b.add(0.012 * sin(a), 0.012 * cos(a), z, feathers, 0.59);
      b.add(
        radius * sin(a),
        radius * cos(a),
        z - 0.009 - 0.021 * sin(PI * t),
        feathers,
        j % 2 === 0 ? 1.17 : 0.84,
      );
      if (j) b.index.push(last, last + 1, b0, last + 1, b0 + 1, b0);
      last = b0;
    }
  }
  group.name = head + " / " + tail;
  group.add(b.mesh(boltMat));
}

const counts = { apple: 60, ground: 70, grass: 80, hill: 60, bolt: 50 };
export function fieldModel(kind, variant, product, time) {
  if (
    !Object.hasOwn(counts, kind) ||
    !Number.isInteger(variant) ||
    variant < 0 ||
    variant >= counts[kind]
  )
    throw new RangeError("Unknown field design");
  const group = new T.Group();
  switch (kind) {
    case "apple":
      apple(group, variant, product.palette);
      break;
    case "bolt":
      bolt(group, variant);
      break;
    case "ground":
      group.add(terrain(product.estate, variant, time));
      if (product.estate.homestead) group.add(foothill(product.estate));
      break;
    case "hill":
      group.add(hill(product.estate, variant));
      break;
    case "grass":
      group.add(meadow(product.estate, variant, time));
      break;
  }
  if (!group.name) group.name = group.children[0].name;
  group.userData.design = kind + "-" + variant;
  return group;
}

export function sky(phase, time) {
  return new T.Mesh(
    new T.SphereGeometry(115, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        night: phase,
        clockTime: time || { value: 0 },
        cloudCover: time?.wet || { value: 0 },
      },
      vertexShader: `varying vec3 dir;
     void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
     uniform float night, clockTime, cloudCover;
     float skyHash(vec2 p){
       vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
       q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
     }
     float skyNoise(vec2 p){
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(skyHash(i),skyHash(i+vec2(1,0)),f.x),mix(skyHash(i+vec2(0,1)),skyHash(i+1.),f.x),f.y);
     }
     void main(){
       vec3 d=normalize(dir);
       float h=smoothstep(-.03,.58,d.y);
       vec3 c=mix(mix(vec3(1.16,.65,.37),vec3(.19,.36,.64),h),mix(vec3(.109,.16,.28),vec3(.005,.008,.029),h),night);
       vec2 p=d.xz*2.4/max(.15,d.y+.2)+vec2(clockTime*.007,0.);
       float vapour=.52*skyNoise(p)+.28*skyNoise(p*2.4)+.13*skyNoise(p*5.4)+.07*skyNoise(p*13.);
       float coverage=smoothstep(.35,.79,vapour+cloudCover*.24)*smoothstep(-.04,.31,d.y);
       vec3 scatter=mix(vec3(.97,.88,.81),vec3(.065,.079,.15),night);
       c=mix(c,scatter*(.89-.42*cloudCover),coverage);
       float q=length(d-normalize(vec3(.49,.32,-1.)));
       c+=vec3(1.,.68,.25)*(.052/(.045+q*q)+2.*(1.-smoothstep(.103,.116,q)))*(1.-coverage)*(1.-night);
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
    }),
  );
}
