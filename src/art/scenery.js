import * as T from "../vendor/three.js";

// Orchard scenery producers. Local +Y is up, +Z is the front, X/Z are ground units.
// Every seeded variation is baked down to one surface and at most one luminous surface.
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const timber = 0x844834,
  bark = 0x572e27,
  light = 0xd89356,
  cream = 0xffe3af,
  dark = 0x382329,
  brass = 0xe3a341,
  iron = 0x404052,
  sky = 0x375266;
const paint = [0x983124, 0xbc4130, 0xa32d26, 0xb93724, 0xd95b39, 0xb6432a];
const slate = [0x294251, 0x324657, 0x3e5961, 0x365361, 0x344259];
const tint = (color, factor) => new T.Color(color).multiplyScalar(factor);
const polar = (a, r, y) => [sin(a) * r, y, cos(a) * r];
const up = new T.Vector3(0, 1, 0);
// A single nearest-filtered lookup assigns roughness (G) and metalness (B) to
// plaster/foliage, iron, brass, slate, timber and fruit in a shared draw.
const properties = new T.DataTexture(
  new Uint8Array([
    0, 228, 0, 255, 0, 122, 123, 255, 0, 99, 134, 255, 0, 171, 47, 255, 0, 203,
    0, 255, 0, 123, 0, 255,
  ]),
  6,
  1,
);
properties.name = "Orchard surface finishes";
properties.channel = 1;
properties.needsUpdate = true;
const finishes = new Map([
  [iron, 1],
  [brass, 2],
  [sky, 3],
  ...slate.map((c) => [c, 3]),
  ...[...paint, timber, bark, cream, light].map((c) => [c, 4]),
  ...[0x991f29, 0xf43029, 0xff5434].map((c) => [c, 5]),
]);

// Tileable flecks, grain and pigment variation. Mipmaps keep distant boards quiet.
function paintGrain() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 197;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const field = Array.from({ length: size * size }, rnd);
  const mix = (a, b, t) => a + (b - a) * t;
  const noise = (x, y, n) => {
    const a = Math.floor(x),
      b = Math.floor(y);
    const read = (i, j) => field[(j % n) * size + (i % n)];
    return mix(
      mix(read(a, b), read(a + 1, b), x - a),
      mix(read(a, b + 1), read(a + 1, b + 1), x - a),
      y - b,
    );
  };
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size,
      v = Math.floor(i / size) / size;
    const wash = noise(u * 6, v * 6, 6);
    const fiber = noise(u * 48, v * 48, 48);
    const value = Math.round(190 + wash * 35 + fiber * 24 + rnd() * 6);
    pixels.set(
      [value, Math.max(0, value - 2), Math.max(0, value - 4), 255],
      i * 4,
    );
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.name = "Orchard paint grain";
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}
const lit = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 1,
  map: paintGrain(),
  color: new T.Color(1.15, 1.15, 1.15),
  roughnessMap: properties,
  metalnessMap: properties,
  flatShading: true,
});
const lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
lit.name = "Orchard • painted timber and fruit";
lamp.name = "Orchard • lamplight";

// A small mesh builder. Per-face grain, contact darkening and irregular ring profiles
// stay in vertex data so hundreds of boards and leaves do not become hundreds of draws.
function atelier(seed) {
  let state = (seed ^ 0x41c64e6d) >>> 0;
  const r = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (lo, hi) => lo + r() * (hi - lo);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const surfaces = [
    { p: [], c: [], finish: [] },
    { p: [], c: [], finish: [] },
  ];
  let map = (p) => p;
  function frame(origin, q, draw) {
    const old = map;
    const v = new T.Vector3();
    map = (p) => {
      v.fromArray(p).applyQuaternion(q);
      return old([v.x + origin[0], v.y + origin[1], v.z + origin[2]]);
    };
    draw();
    map = old;
  }
  function at(x, y, z, angle, draw) {
    frame([x, y, z], new T.Quaternion().setFromAxisAngle(up, angle), draw);
  }
  function face(c, p0, p1, p2, p3, glow = false) {
    const surface = surfaces[+glow];
    const rgb = tint(c, glow ? 1 : range(0.93, 1.055));
    const finish = finishes.get(c) ?? 0;
    for (let p of p3 ? [p0, p1, p2, p0, p2, p3] : [p0, p1, p2]) {
      const point = map(p);
      // Seat the angled feet of braces on the same Y=0 plane as the upright posts.
      if (point[1] < 1e-7) point[1] = 0;
      const ao = glow ? 1 : Math.min(1, 0.56 + Math.max(0, point[1]) * 1.05);
      surface.p.push(...point);
      surface.finish.push(finish);
      surface.c.push(rgb.r * ao, rgb.g * ao, rgb.b * ao);
    }
  }
  function box(c, x, y, z, w, h, d, glow = false) {
    const a = x - w / 2,
      b = x + w / 2,
      u = y - h / 2,
      v = y + h / 2,
      i = z - d / 2,
      j = z + d / 2;
    face(c, [a, u, j], [b, u, j], [b, v, j], [a, v, j], glow);
    face(c, [b, u, i], [a, u, i], [a, v, i], [b, v, i], glow);
    face(c, [b, u, j], [b, u, i], [b, v, i], [b, v, j], glow);
    face(c, [a, u, i], [a, u, j], [a, v, j], [a, v, i], glow);
    face(c, [a, v, j], [b, v, j], [b, v, i], [a, v, i], glow);
    face(c, [a, u, i], [b, u, i], [b, u, j], [a, u, j], glow);
  }
  // Each profile pair is [height, radius]. Optional modulation sculpts every vertex.
  function turn(c, n, profile, warp, glow = false, caps = true) {
    const rows = profile.map(([y, radius], level) =>
      Array.from({ length: n }, (_, i) => {
        const a = (TAU * i) / n;
        return warp ? warp(a, radius, y, i, level) : polar(a, radius, y);
      }),
    );
    for (let k = 0; k < rows.length - 1; k++)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          lo = rows[k],
          hi = rows[k + 1];
        const shade = typeof c === "function" ? c(i, k) : c;
        if (profile[k][1] === 0) face(shade, lo[i], hi[j], hi[i], null, glow);
        else if (profile[k + 1][1] === 0)
          face(shade, lo[i], lo[j], hi[i], null, glow);
        else face(shade, lo[i], lo[j], hi[j], hi[i], glow);
      }
    if (caps)
      for (const k of [0, rows.length - 1]) {
        if (!profile[k][1]) continue;
        const row = rows[k],
          a = typeof c === "function" ? c(0, Math.max(0, k - 1)) : c;
        for (let i = 1; i < n - 1; i++)
          face(a, row[0], row[k ? i : i + 1], row[k ? i + 1 : i], null, glow);
      }
  }
  function beam(c, from, to, width, depth = width, radial = 0, top = width) {
    const axis = new T.Vector3(...to).sub(new T.Vector3(...from));
    const len = axis.length();
    if (len < 0.0001) return;
    frame(
      from,
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
      () => {
        if (radial)
          turn(c, radial, [
            [0, width],
            [len, top],
          ]);
        else box(c, 0, len * 0.5, 0, width, len, depth);
      },
    );
  }
  function rod(c, from, to, r1, r2 = r1, sides = 6) {
    beam(c, from, to, r1, r1, sides, r2);
  }
  function finish(kind, variant) {
    const group = new T.Group();
    group.name = kind + "-" + variant;
    group.userData = { kind, variant };
    surfaces.forEach(({ p, c, finish }, i) => {
      if (!p.length) return;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      if (!i) {
        const normal = g.getAttribute("normal");
        const uv = new Float32Array(finish.length * 2);
        const finishUV = new Uint8Array(finish.length * 2);
        for (let j = 0; j < finish.length; j++) {
          const x = p[3 * j],
            y = p[3 * j + 1],
            z = p[3 * j + 2];
          const nx = Math.abs(normal.getX(j)),
            ny = Math.abs(normal.getY(j)),
            nz = Math.abs(normal.getZ(j));
          const vertical = finish[j] === 4 && ny < 0.72;
          uv[j * 2] = (nx > nz && nx > ny ? z : x) * (vertical ? 2.15 : 0.86);
          uv[j * 2 + 1] =
            (ny > nx && ny > nz ? z : y) * (vertical ? 0.37 : 0.86);
          finishUV[j * 2] = Math.round(((finish[j] + 0.5) * 255) / 6);
          finishUV[j * 2 + 1] = 128;
        }
        g.setAttribute("uv", new T.BufferAttribute(uv, 2));
        g.setAttribute("uv1", new T.BufferAttribute(finishUV, 2, true));
      }
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new T.Mesh(g, i ? lamp : lit);
      mesh.name = kind + (i ? ".light" : ".surface");
      mesh.castShadow = mesh.receiveShadow = !i;
      group.add(mesh);
    });
    return group;
  }
  return { range, pick, at, face, box, turn, beam, rod, finish };
}

function orchardTree(a, v) {
  const { at, range, turn, rod, face } = a;
  const palette = [
    [0x956032, 0xce7727, 0xffb224, 0xffdb4f],
    [0x653224, 0xb23c1e, 0xed6326, 0xff9838],
    [0x42572b, 0x73862c, 0xb9af30, 0xdcd55c],
    [0x6d381f, 0xaa5327, 0xdd892d, 0xf8b94a],
    [0x465324, 0x738629, 0x9daa38, 0xc8c849],
  ][v % 5];
  const twist = range(-0.14, 0.14),
    lean = range(-0.14, 0.14);
  turn(
    (i) => tint(timber, i % 2 ? 0.88 : 0.67),
    8,
    [
      [0, 0.27],
      [0.21, 0.15],
      [0.64, 0.127],
      [0.89, 0.15],
      [1.25, 0.08],
    ],
    (angle, w, h, i, k) => {
      const [x, y, z] = polar(
        angle + 0.14 * k,
        w * (k === 0 && i % 2 === 0 ? 1.7 : 1),
        h,
      );
      return [x + h * twist + (k === 2 ? -0.085 : 0), y, z + h * lean];
    },
  );
  const start = range(-0.65, 0.65);
  for (let i = 0; i < 5; i++) {
    const angle = start + (i * TAU) / 5,
      dx = sin(angle),
      dz = cos(angle);
    const y = range(1.37, 1.62),
      ex = dx * 0.66,
      ez = dz * 0.66;
    const fork = [dx * 0.41 + twist, range(0.95, 1.19), dz * 0.41 + lean];
    rod(
      bark,
      [twist * 0.75, 0.7 + i * 0.064, lean * 0.75],
      fork,
      0.086,
      0.062,
      5,
    );
    rod(timber, fork, [ex, y, ez], 0.065, 0.038, 5);
    rod(
      timber,
      fork,
      [ex * 0.74 - dz * 0.21, y + 0.05, ez * 0.74 + dx * 0.21],
      0.043,
      0.018,
      4,
    );
    rod(bark, [0, 0.18, 0], [dx * 0.5, 0.025, dz * 0.5], 0.105, 0.019, 5);
    // A bough ends in a group of differently sized leaf masses with a warm sun-facing top.
    crown(ex, y, ez, 0.55, 0.44, 7);
    crown(ex * 0.8 - dz * 0.26, y + 0.27, ez * 0.8 + dx * 0.26, 0.42, 0.36, 6);
    crown(
      dx * 1.01 + dz * 0.15,
      y - 0.11,
      dz * 1.01 - dx * 0.15,
      0.25,
      0.23,
      5,
    );
    for (let j = 0; j < 2; j++) {
      const side = j ? -0.28 : 0.28,
        h = y + (j ? -0.28 : 0.05);
      at(dx * 1.12 - dz * side, h, dz * 1.12 + dx * side, angle, () => {
        turn((n, k) => (k === 0 ? 0x991f29 : n % 2 ? 0xf43029 : 0xff5434), 5, [
          [-0.109, 0],
          [-0.03, 0.108],
          [0.055, 0.106],
          [0.094, 0],
        ]);
        rod(bark, [0, 0.077, 0], [0.024, 0.178, -0.032], 0.016, 0.01, 3);
        rod(
          bark,
          [0.024, 0.178, -0.032],
          [-side, 0.146 + y - h, -0.427],
          0.014,
          0.032,
          3,
        );
        const blade = [0.147, 0.176, 0.013],
          tip = [0.022, 0.139, -0.02],
          fold = [0.083, 0.159, 0.065];
        face(0x83a135, tip, fold, blade);
        face(0xaab331, tip, blade, fold);
      });
    }
  }
  crown(twist, 2.024, lean, 0.69, 0.514, 8);
  // The upper canopy catches the last light in folded sprays, visible in plan view.
  for (let j = 0; j < 11; j++) {
    const a = start + (j * TAU) / 11;
    const shade = palette[2 + (j % 2)];
    const point = polar(a, 0.59, range(1.94, 2.1));
    at(...point, a, () => {
      for (const s of [-1, 1]) {
        const root = [0, 0, -0.31],
          mid = [0.073 * s, 0.09, -0.09],
          tip = [0.221 * s, 0.102, 0.144];
        const l = [0.017 * s, 0.03, 0.043],
          r = [0.224 * s, 0.015, -0.094];
        face(shade, root, l, tip, mid);
        face(shade, root, mid, tip, l);
        face(palette[2], root, r, tip, mid);
        face(palette[2], root, mid, tip, r);
      }
    });
  }
  function crown(x, y, z, w, h, n) {
    at(x, y, z, range(0, TAU), () => {
      turn(
        (i, k) => tint(palette[k], range(0.75, 1.22)),
        n,
        [
          [-h, 0],
          [-h * 0.58, w * 0.84],
          [0.015, w],
          [h * 0.7, w * 0.8],
          [h, 0],
        ],
        (angle, r, y, i, k) => {
          return r
            ? polar(
                angle + k * 0.29,
                r * range(0.85, 1.15),
                y + range(-h * 0.22, h * 0.22),
              )
            : [0, y, 0];
        },
      );
    });
  }
}

function pine({ turn, range, rod }, variant) {
  const base = [0x21413b, 0x365346, 0x1c3e42][variant % 3];
  rod(timber, [0, 0, 0], [0, 3.87, 0], 0.193, 0.052, 7);
  for (let layer = 0; layer < 5; layer++) {
    const y = 0.62 + layer * 0.73,
      w = 1.39 - layer * 0.222,
      h = 1.94 - layer * 0.11;
    turn(
      (i, k) =>
        tint(base, (0.65 + layer * 0.12 + k * 0.21) * range(0.84, 1.11)),
      14,
      [
        [y + 0.08, 0],
        [y, w],
        [y + 0.55, w * 0.61],
        [y + h, 0],
      ],
      (a, r, y, i, k) => {
        if (!r) return [0, y, 0];
        return polar(
          a + layer * 0.32 + k * 0.07,
          r * (i % 2 ? 0.77 : 1) * range(0.87, 1.16),
          y + (i % 2 ? 0.12 : -0.17) + range(-0.1, 0.1),
        );
      },
    );
  }
}

function pumpkins({ turn, at, range, rod, face }, variant) {
  for (const [x, z, w, c] of [
    [0, 0, 0.36, 0xef6b19],
    [-0.42, 0.19, 0.225, 0xff9322],
    [0.37, 0.26, 0.208, variant % 2 ? 0xedc26f : 0xcb4614],
  ]) {
    at(x, 0, z, range(0, TAU), () => {
      turn(
        (i, k) => tint(c, (k === 0 ? 0.68 : 1) * range(0.88, 1.1)),
        18,
        [
          [0, w * 0.38],
          [w * 0.36, w * 0.87],
          [w * 0.84, w],
          [w * 1.43, w * 0.76],
          [w * 1.63, w * 0.38],
          [w * 1.43, 0],
        ],
        (a, r, y, i) => polar(a, r * (i % 2 ? 0.86 : 1), y),
      );
      rod(
        0x70632e,
        [0, w * 1.45, 0],
        [w * 0.09, w * 1.86, 0],
        w * 0.16,
        w * 0.09,
        5,
      );
      rod(
        0xa88a3b,
        [w * 0.09, w * 1.86, 0],
        [w * 0.31, w * 1.98, 0],
        w * 0.093,
        w * 0.053,
        5,
      );
      for (const s of [-1, 1]) {
        const root = [0, w * 1.648, 0],
          point = [-0.617 * w, w * 1.607, 0.36 * w];
        const v = [-0.278 * w, w * 1.81, 0.199 * w],
          edge = [-0.302 * w, w * 1.67, w * (0.18 + s * 0.321)];
        face(0x6d7329, root, v, point, edge);
        face(0x9fa938, root, edge, point, v);
      }
    });
  }
}

function stone({ turn, pick, at, range }) {
  for (const [x, z, s] of [
    [0, 0, 0.58],
    [0.45, 0.2, 0.34],
    [-0.38, 0.4, 0.195],
  ]) {
    at(x, 0, z, range(0, TAU), () => {
      const base = pick([0x797578, 0x817470, 0x86817b, 0x69687b]);
      turn(
        (i, k) => tint(k === 2 ? 0x9f934d : base, range(0.77, 1.15)),
        7,
        [
          [0, s],
          [s * 0.51, s * 0.95],
          [s * 0.97, s * 0.57],
          [s, 0],
        ],
        (a, r, y) =>
          !r
            ? [0, y, 0]
            : polar(a, r * range(0.69, 1.12), y * range(0.83, 1.07)),
      );
    });
  }
}

function fence({ box, beam, at, range, turn }, variant) {
  for (const x of [-1.38, 1.38])
    at(x, 0, 0, 0.08, () => {
      const h = range(1, 1.19);
      turn(
        (i, k) => (k === 2 ? light : tint(timber, i % 2 ? 0.69 : 1)),
        4,
        [
          [0, 0.166],
          [h - 0.16, 0.145],
          [h, 0.143],
          [h + 0.14, 0.055],
        ],
        (a, w, y) => polar(a + 0.78, w, y),
      );
      box(iron, 0, h - 0.11, 0, 0.216, 0.064, 0.216);
    });
  for (const h of [0.34, 0.78]) {
    const slope = range(-0.081, 0.081);
    beam(
      0xa7693d,
      [-1.49, h - slope, 0.132],
      [1.49, h + slope, 0.132],
      0.169,
      0.098,
    );
    beam(
      light,
      [-1.49, h + 0.072 - slope, 0.18],
      [1.49, h + 0.072 + slope, 0.183],
      0.022,
      0.012,
    );
    for (const x of [-1.38, 1.38])
      box(dark, x, h + (slope * x) / 1.49, 0.19, 0.05, 0.05, 0.02);
  }
  if (variant % 3 === 1)
    beam(timber, [-1.28, 0.18, -0.065], [1.31, 0.86, -0.065], 0.148, 0.063);
}

function crate({ at, box, beam, pick }) {
  const boards = [0x8b5030, 0xa56537, 0xc0783a];
  for (let i = 0; i < 4; i++)
    at(0, 0, 0, (i * TAU) / 4, () => {
      for (let j = 0; j < 4; j++)
        box(pick(boards), 0, 0.14 + j * 0.16, 0.395, 0.793, 0.145, 0.066);
      for (const z of [-1, 1]) {
        box(light, 0.37 * z, 0.395, 0.444, 0.112, 0.762, 0.075);
        for (const y of [0.063, 0.736])
          box(iron, 0.371 * z, y, 0.492, 0.053, 0.057, 0.024);
      }
      for (const h of [0.055, 0.736])
        box(light, 0, h, 0.437, 0.852, 0.11, 0.112);
      beam(
        0xe5a05e,
        [-0.318, 0.129, 0.474],
        [0.318, 0.667, 0.474],
        0.094,
        0.044,
      );
    });
  for (let j = 0; j < 5; j++)
    box(pick(boards), -0.322 + j * 0.161, 0.755, 0, 0.15, 0.052, 0.769);
}

function lightCage({ box, turn, at }, x, y, z, s = 1) {
  at(x, y, z, 0, () => {
    const w = 0.143 * s;
    box(0xffd76b, 0, 0, 0, 2 * w, 0.334 * s, 2 * w, true);
    for (const p of [-w, w])
      for (const q of [-w, w])
        box(iron, p, 0, q, 0.04 * s, 0.382 * s, 0.04 * s);
    for (const sign of [-1, 1])
      box(iron, 0, sign * 0.187 * s, 0, 2.5 * w, 0.054 * s, 2.5 * w);
    turn(
      brass,
      4,
      [
        [0.21 * s, 1.91 * w],
        [0.355 * s, 0.67 * w],
      ],
      (a, w, h) => polar(a + 0.785, w, h),
    );
    box(brass, 0, 0, 0, 0.326 * s, 0.031 * s, 0.326 * s);
  });
}

function lantern(a) {
  const { turn, beam, box } = a;
  turn(timber, 6, [
    [0, 0.18],
    [0.24, 0.156],
    [0.34, 0.096],
    [2.42, 0.078],
    [2.56, 0.018],
  ]);
  for (const y of [0.18, 0.35, 1.35, 2.3])
    turn(iron, 7, [
      [y, y > 0.2 ? 0.115 : 0.18],
      [y + 0.064, y > 0.2 ? 0.115 : 0.18],
    ]);
  beam(0xa86134, [-0.299, 2.285, 0], [0.769, 2.338, 0], 0.114, 0.152);
  beam(light, [0, 1.806, 0], [0.364, 2.276, 0], 0.079, 0.086);
  box(iron, 0.521, 2.233, 0, 0.04, 0.222, 0.04);
  lightCage(a, 0.521, 1.86, 0);
}

function barricade({ box, rod, at, beam, range }) {
  for (const s of [-1, 1]) {
    beam(bark, [-0.82, 0.33, s * 0.25], [0.82, 0.33, s * 0.25], 0.18, 0.196);
    for (const x of [-0.51, 0.51])
      beam(timber, [x, 0.049, s * 0.64], [x, 0.68, -s * 0.3], 0.163, 0.188);
    for (let i = -2; i <= 2; i++)
      at(i * 0.31, 0, 0, 0, () => {
        const h = range(0.7, 1);
        rod(0xaf6739, [0, 0.23, s * 0.08], [0, h, s * 0.47], 0.099, 0.083);
        rod(cream, [0, h, s * 0.47], [0, h + 0.247, s * 0.6], 0.084, 0.006);
      });
  }
  for (const x of [-0.61, 0, 0.61]) box(iron, x, 0.343, 0, 0.106, 0.214, 0.738);
}

function shrine(a) {
  const { turn, at, box, face, beam, rod, pick } = a;
  const stoneTones = [0x535262, 0x747084, 0x676375, 0x595967];
  const colors = Array.from({ length: 12 }, () => pick(stoneTones));
  turn((i) => colors[i], 12, [
    [0, 1.08],
    [0.145, 1.08],
    [0.201, 0.989],
    [0.227, 0.8],
    [0.62, 0.8],
    [0.754, 0.92],
    [0.853, 0.92],
    [0.895, 0.851],
    [0.895, 0.673],
    [0.72, 0.641],
  ]);
  turn(
    0xfdb936,
    12,
    [
      [0.253, 0.817],
      [0.285, 0.817],
      [0.304, 0.795],
    ],
    null,
    true,
  );
  turn(brass, 12, [
    [0.749, 0.933],
    [0.781, 0.933],
    [0.815, 0.924],
  ]);
  turn(
    0xffd96a,
    16,
    [
      [0.782, 0.651],
      [0.809, 0.646],
    ],
    null,
    true,
  );
  turn(0x713c36, 10, [
    [0.81, 0.41],
    [0.97, 0.301],
    [1.06, 0.373],
  ]);
  turn(brass, 10, [
    [1.024, 0.374],
    [1.12, 0.41],
    [1.143, 0.322],
  ]);
  for (let i = 0; i < 12; i++)
    at(0, 0, 0, ((i + 0.5) * TAU) / 12, () => {
      box(0x8e816a, 0, 0.91, 0.735, 0.284, 0.046, 0.136);
      box(brass, 0, 0.941, 0.735, 0.129, 0.025, 0.072);
      box(0x353747, 0, 0.472, 0.784, 0.29, 0.258, 0.041);
      for (const s of [-1, 1]) {
        beam(brass, [0, 0.355, 0.811], [0.105 * s, 0.482, 0.811], 0.043, 0.034);
        beam(brass, [0.105 * s, 0.482, 0.811], [0, 0.605, 0.811], 0.043, 0.034);
      }
      box(0xffc054, 0, 0.48, 0.81, 0.078, 0.092, 0.052, true);
      if (i % 3 === 0) {
        box(0x645860, 0, 0.456, 0.911, 0.242, 0.537, 0.242);

        at(0, 0, 0.912, 0, () => {
          turn(brass, 6, [
            [0.687, 0.188],
            [0.779, 0.154],
            [0.849, 0.191],
          ]);
          turn(
            0xffcd44,
            6,
            [
              [0.844, 0.083],
              [0.971, 0.107],
              [1.1, 0],
            ],
            null,
            true,
          );
        });
      }
    });
  // Five-lobed apple and folded enamel leaves.
  const gold = [0xc55b14, 0xee8b17, 0xffb718, 0xffdc3d, 0xffe377, 0xf59819];
  turn(
    (i, k) => tint(gold[k], i % 4 === 0 ? 0.845 : 1.13),
    20,
    [
      [1.131, 0],
      [1.11, 0.224],
      [1.223, 0.37],
      [1.599, 0.501],
      [1.849, 0.469],
      [1.948, 0.28],
      [1.818, 0],
    ],
    (a, r, h) =>
      !r
        ? [0, h, 0]
        : polar(a, r * (1 + 0.042 * cos(5 * a)), h + 0.021 * cos(5 * a)),
  );
  rod(timber, [0, 1.815, 0], [0.042, 2.048, 0], 0.062, 0.045);
  rod(timber, [0.042, 2.04, 0], [0.186, 2.25, -0.01], 0.047, 0.026);
  for (const [angle, scale] of [
    [-1.136, 1],
    [1.819, 0.68],
  ]) {
    at(0.06, 2.094, 0, angle, () => {
      const root = [0, 0, 0],
        ridge = [0, 0.136, 0.304 * scale],
        tip = [-0.066, 0.183, 0.544 * scale];
      for (const s of [-1, 1]) {
        const edge = [s * 0.187 * scale, 0.042, 0.265 * scale];
        face(s > 0 ? 0x79b753 : 0xb4d765, root, edge, tip, ridge);
        face(0x51843d, root, ridge, tip, edge);
      }
      rod(0xdce07a, root, ridge, 0.017, 0.009, 4);
    });
  }
  at(0, 1.589, 0, -0.496, () => {
    beam(0xfff6ab, [-0.05, 0.011, 0.515], [0.015, 0.161, 0.515], 0.042, 0.027);
    box(0xffef8d, 0.076, 0.163, 0.498, 0.068, 0.066, 0.051, true);
  });
}

function turret({ at, turn, box, rod, beam }) {
  for (let i = 0; i < 4; i++)
    at(0, 0, 0, (i * TAU) / 4, () => {
      beam(timber, [-0.49, 0.005, 0.49], [-0.332, 1.21, 0.332], 0.169);
      beam(0xb16e38, [-0.48, 0.228, 0.48], [0.37, 1.095, 0.37], 0.127, 0.085);
      box(bark, 0, 0.176, 0.486, 1.24, 0.145, 0.138);
      box(iron, -0.49, 0.168, 0.49, 0.218, 0.19, 0.218);
      box(light, 0, 1.091, 0.425, 0.933, 0.193, 0.116);
      box(brass, -0.371, 1.094, 0.497, 0.079, 0.079, 0.03);
    });
  turn(iron, 8, [
    [1.189, 0.615],
    [1.292, 0.615],
    [1.358, 0.276],
    [1.578, 0.213],
  ]);
  turn(brass, 8, [
    [1.291, 0.616],
    [1.33, 0.467],
  ]);
  box(timber, 0, 1.597, -0.064, 0.222, 0.189, 1.332);
  box(iron, 0, 1.645, 0.247, 0.287, 0.175, 0.227);
  box(brass, 0, 1.618, -0.593, 0.26, 0.224, 0.123);
  for (const s of [-1, 1]) {
    const tip = [s * 0.838, 1.729, -0.21],
      elbow = [s * 0.459, 1.659, 0.145];
    beam(0xb86029, [0, 1.65, 0.265], elbow, 0.114);
    beam(light, elbow, tip, 0.095);
    rod(brass, tip, [s * 0.914, 1.769, -0.34], 0.081, 0.038);
    rod(cream, tip, [0, 1.766, -0.574], 0.014, 0.014, 4);
    box(0xb83124, s * 0.061, 1.771, -0.541, 0.09, 0.12, 0.244);
  }
  rod(cream, [0, 1.778, -0.649], [0, 1.778, 0.651], 0.049);
  rod(iron, [0, 1.778, 0.634], [0, 1.778, 0.935], 0.132, 0, 5);
}

function shed(a) {
  const { at, box, beam, pick } = a;
  box(timber, 0, 0.528, 0, 1.52, 1.053, 1.31);
  for (let i = 0; i < 4; i++)
    at(0, 0, 0, (i * TAU) / 4, () => {
      const span = i % 2 ? 1.31 : 1.54,
        z = i % 2 ? 0.778 : 0.672;
      for (let j = 0; j < 9; j++)
        box(
          pick(paint),
          span * ((j + 0.5) / 9 - 0.5),
          0.558,
          z,
          span / 9 - 0.005,
          1.084,
          0.053,
        );
      for (const s of [-1, 1])
        box(
          cream,
          s * (span / 2 - 0.036),
          0.557,
          z + 0.025,
          0.086,
          1.114,
          0.092,
        );
      box(light, 0, 0.067, z + 0.025, span, 0.115, 0.088);
      if (i % 2 === 0) {
        for (let j = 0; j < 7; j++)
          box(
            pick(paint),
            0,
            1.132 + j * 0.065,
            z + 0.014,
            1.54 - j * 0.228,
            0.074,
            0.065,
          );
        for (const s of [-1, 1])
          beam(
            cream,
            [0, 1.58, z + 0.162],
            [s * 0.937, 1.062, z + 0.162],
            0.097,
            0.054,
          );
      }
    });
  for (let j = -2; j <= 2; j++)
    box(
      j % 2 ? timber : 0x98542d,
      j * 0.126 - 0.202,
      0.484,
      0.721,
      0.124,
      0.966,
      0.109,
    );
  for (const h of [0.156, 0.866])
    box(light, -0.2, h, 0.792, 0.645, 0.076, 0.054);
  beam(light, [-0.478, 0.191, 0.786], [0.084, 0.837, 0.786], 0.076, 0.052);
  box(iron, 0.065, 0.484, 0.821, 0.062, 0.068, 0.055);
  box(cream, 0.451, 0.698, 0.706, 0.372, 0.414, 0.081);
  box(0xffc55b, 0.451, 0.698, 0.752, 0.291, 0.332, 0.039, true);
  box(timber, 0.451, 0.698, 0.79, 0.034, 0.366, 0.036);
  for (const s of [-1, 1])
    for (let j = -3; j <= 3; j++) {
      beam(
        pick(slate),
        [0, 1.579, 0.24 * j],
        [s * 0.952, 1.054, 0.24 * j],
        0.107,
        0.243,
      );
      beam(
        0x58717a,
        [0, 1.642, 0.24 * j - 0.12],
        [s * 0.975, 1.106, 0.24 * j - 0.12],
        0.027,
        0.027,
      );
    }
  box(iron, 0, 1.604, 0, 0.152, 0.106, 1.738);
  box(0x924833, 0.422, 1.536, -0.333, 0.214, 0.583, 0.264);
  box(iron, 0.422, 1.856, -0.333, 0.279, 0.112, 0.318);
}

function windowFrame(a, x, y, z, width, height) {
  const { box } = a;
  box(dark, x, y, z, width + 0.207, height + 0.202, 0.107);
  for (let i = 0; i < 8; i++) {
    box(
      [
        0xff9f3e, 0xffaf3b, 0xffbc46, 0xffca5e, 0xffd370, 0xffd97f, 0xffdf8c,
        0xffe396,
      ][i],
      x,
      y + height * ((i + 0.5) / 8 - 0.5),
      z + 0.059,
      width,
      height / 8,
      0.056,
      true,
    );
  }
  for (const side of [-1, 1]) {
    box(
      cream,
      x + side * (width * 0.5 + 0.046),
      y,
      z + 0.089,
      0.093,
      height + 0.168,
      0.093,
    );
    box(
      side > 0 ? cream : light,
      x,
      y + side * (height * 0.5 + 0.054),
      z + 0.109,
      width + 0.248,
      0.109,
      0.18,
    );
  }
  box(timber, x, y, z + 0.115, 0.067, height, 0.082);
  box(timber, x, y, z + 0.112, width, 0.067, 0.085);
  // A thrown shadow from the sill and an interior candle motif.
  box(0xfd9335, x, y - height * 0.466, z + 0.092, width, 0.051, 0.018, true);
  box(
    0x7a4432,
    x - width * 0.274,
    y - height * 0.412,
    z + 0.114,
    0.064,
    height * 0.169,
    0.035,
  );
  box(
    0xffefaf,
    x - width * 0.274,
    y - height * 0.286,
    z + 0.119,
    0.062,
    0.119,
    0.022,
    true,
  );
}

function silo({ turn, at, box, beam, rod }) {
  at(5.151, 0, -1.444, 0, () => {
    turn(0x70636b, 18, [
      [0, 1.59],
      [0.355, 1.59],
      [0.433, 1.481],
    ]);
    turn((i) => tint(0xb98155, 0.8 + 0.21 * (i % 2)), 36, [
      [0.427, 1.462],
      [4.781, 1.451],
    ]);
    for (let j = 0; j <= 6; j++) {
      const h = 0.44 + j * 0.705;
      turn(iron, 18, [
        [h, 1.489],
        [h + 0.072, 1.485],
      ]);
      turn(0x797784, 18, [
        [h + 0.065, 1.497],
        [h + 0.087, 1.495],
      ]);
    }
    turn((i, k) => tint(k === 0 ? iron : sky, 0.9 + 0.16 * (i % 2)), 18, [
      [4.717, 1.584],
      [4.889, 1.574],
      [5.477, 1.146],
      [5.82, 0.587],
      [5.918, 0.284],
    ]);
    turn(iron, 10, [
      [5.838, 0.293],
      [6.134, 0.223],
      [6.141, 0.38],
      [6.369, 0],
    ]);
    for (let j = 0; j < 9; j++)
      at(0, 0, 0, (j * TAU) / 9, () => {
        rod(0x718287, [0, 4.89, 1.581], [0, 5.482, 1.152], 0.019);
        rod(0x718287, [0, 5.482, 1.152], [0, 5.831, 0.589], 0.019);
      });
    at(0, 0, 0, 0.327, () => {
      box(dark, 0, 1.008, 1.49, 0.949, 1.652, 0.13);
      for (let j = -2; j <= 2; j++)
        box(timber, j * 0.174, 0.991, 1.572, 0.152, 1.547, 0.083);
      for (const h of [0.411, 1.508])
        box(iron, 0, h, 1.644, 0.876, 0.107, 0.128);
      beam(sky, [-0.614, 2.022, 1.516], [0.614, 2.022, 1.516], 0.13, 0.624);
    });
    at(0, 0, 0, 1.159, () => {
      for (const x of [-0.259, 0.259])
        rod(iron, [x, 0.12, 1.598], [x, 5.084, 1.598], 0.047);
      for (let j = 0; j < 15; j++)
        box(0x77676a, 0, 0.226 + j * 0.334, 1.625, 0.562, 0.052, 0.066);
      for (const y of [1.1, 2.86, 4.443])
        for (const s of [-1, 1])
          box(iron, s * 0.264, y, 1.51, 0.083, 0.082, 0.311);
    });
  });
}

function cupola({ at, box, turn, beam, rod, face }) {
  at(0, 5.394, 0, 0, () => {
    box(bark, 0, 0.582, 0, 1.28, 1.066, 1.213);
    for (let i = 0; i < 4; i++)
      at(0, 0, 0, (i * TAU) / 4, () => {
        box(cream, 0, 0.717, 0.621, 1.198, 0.846, 0.136);
        box(0xfeac40, 0, 0.703, 0.7, 0.85, 0.595, 0.057, true);
        for (let j = -1; j <= 1; j++)
          box(0x684439, 0, 0.701 + j * 0.151, 0.758, 0.883, 0.073, 0.099);
        for (const s of [-1, 1])
          box(light, s * 0.464, 0.695, 0.781, 0.07, 0.641, 0.079);
      });
    box(iron, 0, 1.124, 0, 1.742, 0.154, 1.742);
    turn(
      sky,
      4,
      [
        [1.181, 1.256],
        [1.729, 0.215],
      ],
      (a, w, h) => polar(a + 0.785, w, h),
    );
    rod(iron, [0, 1.688, 0], [0, 2.657, 0], 0.044, 0.031, 6);
    beam(brass, [-0.674, 2.139, 0], [0.694, 2.139, 0], 0.04, 0.057);
    rod(brass, [-0.501, 2.139, 0], [-0.828, 2.139, 0], 0.172, 0.005, 4);
    for (const x of [0.528, 0.671])
      for (const s of [-1, 1])
        beam(
          brass,
          [x, 2.139, 0],
          [x + 0.148, 2.139 + 0.126 * s, 0],
          0.056,
          0.036,
        );
    const vane = [
      [-0.365, 2.559],
      [-0.226, 2.617],
      [-0.204, 2.702],
      [-0.15, 2.63],
      [-0.098, 2.687],
      [-0.06, 2.536],
      [0.078, 2.453],
      [0.234, 2.61],
      [0.353, 2.654],
      [0.29, 2.523],
      [0.389, 2.523],
      [0.217, 2.409],
      [0.14, 2.283],
      [-0.068, 2.235],
      [-0.194, 2.353],
      [-0.227, 2.509],
    ];
    for (let j = 0; j < vane.length; j++) {
      const p = [...vane[j], 0],
        q = [...vane[(j + 1) % vane.length], 0],
        c = [0, 2.411, 0];
      face(brass, c, p, q);
      face(brass, c, q, p);
    }
  });
}

function barn(a) {
  const { at, box, beam, rod, pick, range, face } = a;
  const profile = (x) =>
    Math.abs(x) < 2.427
      ? 5.813 - Math.abs(x) * 0.3885
      : 4.87 - (Math.abs(x) - 2.427) * 1.203;
  box(0x665363, 0, 0.201, 0, 7.872, 0.399, 5.521);
  box(bark, 0, 1.432, 0, 7.697, 2.842, 5.338);
  for (const side of [0, 1])
    at(0, 0, 0, side * Math.PI, () => {
      // Individually split siding, stains toward the sills, sun-bleached board edges.
      for (let j = -16; j <= 16; j++) {
        const x = j * 0.235,
          w = 0.231,
          top = profile(x);
        const l = x - w / 2,
          r = x + w / 2,
          c = pick(paint),
          base = 0.267;
        const front = 2.739,
          back = 2.56;
        const a = [l, base, front],
          b = [r, base, front],
          d = [l, profile(l), front],
          e = [r, profile(r), front];
        face(c, a, b, e, d);
        face(tint(c, 0.68), [l, base, back], a, d, [l, profile(l), back]);
        face(tint(c, 0.8), b, [r, base, back], [r, profile(r), back], e);
        face(bark, d, e, [r, profile(r), back], [l, profile(l), back]);
        face(
          tint(c, 0.58),
          [l, base, back],
          [l, profile(l), back],
          [r, profile(r), back],
          [r, base, back],
        );
        const y = range(0.41, top - 0.35);
        if (j % 3 !== 0)
          face(
            0xe27644,
            [x - 0.102, y - 0.121, 2.742],
            [x - 0.066, y + 0.17, 2.742],
            [x - 0.114, Math.min(top, y + 1.076), 2.742],
          );
        if (j % 2 === 0)
          face(
            0x7c2820,
            [x + 0.071, 0.286, 2.746],
            [x + 0.11, 0.286, 2.746],
            [x + 0.081, range(0.6, 1.566), 2.746],
          );
      }
      // A backing board closes the thin gaps between the split siding.
      for (const s of [-1, 1]) {
        const left = s < 0 ? -3.933 : 0,
          right = s < 0 ? 0 : 3.933;
        const span = s < 0 ? -2.427 : 2.427;
        face(
          bark,
          [left, 2.742, 2.539],
          [right, 2.742, 2.539],
          [right, profile(right), 2.539],
          [left, profile(left), 2.539],
        );
        face(
          bark,
          [left, profile(left), 2.539],
          [right, profile(right), 2.539],
          [span, profile(span), 2.539],
        );
      }
      box(light, 0, 0.329, 2.773, 7.814, 0.151, 0.175);
      for (const x of [-3.815, -1.724, 1.724, 3.815])
        box(cream, x, 1.649, 2.748, 0.158, 2.941, 0.193);
      box(cream, 0, 3.011, 2.769, 7.873, 0.163, 0.221);
      for (const x of [-3.815, -1.724, 1.724, 3.815]) {
        for (const y of [0.481, 2.995])
          rod(iron, [x, y, 2.838], [x, y, 2.894], 0.033, 0.031, 5);
      }
      box(0x722825, 0, 1.424, 2.832, 3.33, 2.85, 0.082);
      box(0xffb23f, 0, 1.389, 2.879, 0.19, 2.764, 0.011, true);
      for (const s of [-1, 1]) {
        const x = s * 0.831;
        windowFrame(a, s * 2.774, 1.77, 2.773, 1.056, 0.905);
        for (let j = -3; j <= 3; j++) {
          const px = x + j * 0.221,
            h = range(0.342, 1.544);
          box(pick(paint), px, 1.414, 2.878, 0.213, 2.817, 0.11);
          face(
            0x832523,
            [px - 0.064, 0.042, 2.935],
            [px - 0.014, 0.042, 2.935],
            [px - 0.037, h, 2.935],
          );
          face(
            0xd56030,
            [px + 0.07, h - 0.211, 2.936],
            [px + 0.098, h + 0.178, 2.936],
            [px + 0.061, h + 0.827, 2.936],
          );
        }
        for (const h of [0.216, 2.629])
          box(cream, x, h, 2.966, 1.53, 0.132, 0.106);
        for (const sign of [-1, 1]) {
          box(cream, x + sign * 0.703, 1.417, 2.981, 0.111, 2.79, 0.113);
          beam(
            cream,
            [x + sign * 0.69, 0.219, 2.958],
            [x - sign * 0.69, 2.611, 2.958],
            0.124,
            0.086,
          );
        }
        for (const h of [0.627, 2.212]) {
          box(iron, s * 1.427, h, 3.033, 0.412, 0.095, 0.082);
          box(brass, s * 1.261, h, 3.09, 0.064, 0.065, 0.041);
        }
        box(iron, s * 0.223, 1.381, 3.031, 0.121, 0.309, 0.061);
        rod(brass, [s * 0.221, 1.29, 3.112], [s * 0.221, 1.466, 3.112], 0.046);
        beam(
          cream,
          [s * 3.507, 3.077, 2.803],
          [s * 0.922, 4.886, 2.803],
          0.116,
          0.091,
        );
        lightCage(a, s * 1.758, 2.27, 3.061, 0.831);
        box(iron, s * 1.758, 2.574, 2.94, 0.074, 0.079, 0.431);
      }
      box(iron, 0, 2.852, 3.028, 4.564, 0.09, 0.149);
      for (const x of [-1.399, -0.363, 0.363, 1.399])
        box(iron, x, 2.787, 3.083, 0.103, 0.301, 0.074);
      windowFrame(a, 0, 4.043, 2.781, 1.401, 1.245);
      for (const x of [-1.149, 1.149]) {
        box(0x722625, x, 4.017, 2.811, 0.485, 1.313, 0.084);
        for (let j = 0; j < 5; j++)
          box(0xb95430, x, 3.556 + j * 0.229, 2.874, 0.432, 0.119, 0.061);
      }
      beam(iron, [-0.976, 4.862, 2.89], [0.976, 4.862, 2.89], 0.093, 0.47);
      // Gambrel rafters and two overlapping roof courses.
      for (const s of [-1, 1]) {
        const p = [
          [0, 5.801],
          [2.427, 4.858],
          [4.119, 2.822],
        ];
        for (let k = 0; k < 2; k++) {
          const [x1, y1] = p[k],
            [x2, y2] = p[k + 1];
          beam(cream, [s * x1, y1, 3.004], [s * x2, y2, 3.004], 0.181, 0.129);
          beam(
            light,
            [s * x1, y1 - 0.085, 3.003],
            [s * x2, y2 - 0.085, 3.003],
            0.037,
            0.147,
          );
        }
      }
    });
  for (const s of [-1, 1]) {
    at(3.83 * s, 0, 0, s * Math.PI * 0.5, () => {
      for (let j = -10; j <= 10; j++)
        box(pick(paint), j * 0.25, 1.62, 0, 0.242, 2.716, 0.17);
      for (const x of [-2.621, -0.874, 0.874, 2.621])
        box(cream, x, 1.606, 0.086, 0.124, 2.726, 0.154);
      for (const x of [-1.75, 0, 1.75])
        windowFrame(a, x, 1.72, 0.121, 1.017, 1.021);
      for (const y of [0.341, 2.814])
        box(light, 0, y, 0.105, 5.421, 0.143, 0.184);
    });
    for (let j = -9; j <= 9; j++) {
      const z = j * 0.31;
      beam(pick(slate), [0, 5.842, z], [s * 2.453, 4.891, z], 0.158, 0.309);
      beam(
        pick(slate),
        [s * 2.41, 4.924, z],
        [s * 4.152, 2.828, z],
        0.174,
        0.308,
      );
      beam(
        0x5c7480,
        [0, 5.927, z - 0.148],
        [s * 2.461, 4.968, z - 0.148],
        0.052,
        0.043,
      );
      beam(
        0x546871,
        [s * 2.466, 4.971, z - 0.148],
        [s * 4.236, 2.88, z - 0.148],
        0.052,
        0.04,
      );
    }
    box(iron, s * 2.463, 4.934, 0, 0.119, 0.109, 6.044);
    box(iron, s * 4.164, 2.847, 0, 0.124, 0.137, 6.049);
  }
  box(iron, 0, 5.884, 0, 0.247, 0.181, 6.134);
  cupola(a);
  silo(a);
}

const producers = {
  barn,
  tree: orchardTree,
  pine,
  fence,
  pumpkin: pumpkins,
  stone,
  crate,
  lantern,
  heart: shrine,
  shed,
  turret,
  barricade,
};
export function scenery(kind, variant = 0) {
  if (!Object.hasOwn(producers, kind))
    throw new RangeError("Unknown orchard scenery: " + kind);
  const index = Math.abs(Math.trunc(Number(variant) || 0)) >>> 0;
  const a = atelier(Math.imul(index + 27, 3947));
  producers[kind](a, index);
  return a.finish(kind, index);
}
