import * as T from "../vendor/three.js";

// Orchard scenery producers. Local +Y is up, +Z is the front, X/Z are ground units.
// Each model uses one physical surface and an optional light or botanical overlay.
import { streamWater, lit, lamp, leaf, needles } from "./farmMaterials.js";
export { setFarmAtmosphere } from "./farmMaterials.js";
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const timber = 0x664733,
  bark = 0x44362a,
  light = 0xa67951,
  cream = 0xc7b493,
  dark = 0x2a211b,
  brass = 0xbc8a43,
  iron = 0x464443,
  sky = 0x485054;
const paint = [0x723428, 0x893728, 0x6a2b22, 0x7a3528, 0x924b36, 0x702d20];
const slate = [0x294251, 0x324657, 0x3e5961, 0x365361, 0x344259];
function tint(color, factor) {
  const val = new T.Color(color).multiplyScalar(factor);
  val.finish = typeof color === "number" ? finishes.get(color) : color.finish;
  return val;
}
const polar = (a, r, y) => [sin(a) * r, y, cos(a) * r];
const up = new T.Vector3(0, 1, 0);
const finishes = new Map([
  [iron, 1],
  [brass, 2],
  [sky, 3],
  ...slate.map((c) => [c, 3]),
  ...[...paint, timber, bark, cream, light].map((c) => [c, 4]),
  ...[0x991f29, 0xf43029, 0xff5434, 0x8b2918, 0xb43722, 0xb13817, 0xba5d29].map(
    (c) => [c, 5],
  ),
]);
// Average continuous organic surfaces. Preserve hard seams across the
// cut ends of logs, folds of leaves and planar grain changes in timber.
function softenOrganic(geometry) {
  const normal = geometry.attributes.normal,
    p = geometry.attributes.position.array;
  const corners = new Map(),
    groups = [];
  for (let i = 0; i < normal.count; i++) {
    const physicalPoint =
      (Math.round(p[3 * i] * 10000) + 65536) * 131072 * 131072 +
      (Math.round(p[3 * i + 1] * 10000) + 65536) * 131072 +
      Math.round(p[3 * i + 2] * 10000) +
      65536;
    let ref = corners.get(physicalPoint);
    if (!ref) {
      ref = [];
      corners.set(physicalPoint, ref);
    }
    const x = normal.getX(i),
      y = normal.getY(i),
      z = normal.getZ(i);
    let patch = ref.find((f) => x * f.nx + y * f.ny + z * f.nz > 0.54);
    if (!patch) {
      patch = { nx: x, ny: y, nz: z, sx: 0, sy: 0, sz: 0 };
      ref.push(patch);
    }
    patch.sx += x;
    patch.sy += y;
    patch.sz += z;
    groups.push(patch);
  }
  for (let i = 0; i < normal.count; i++) {
    const { sx, sy, sz } = groups[i],
      length = Math.hypot(sx, sy, sz);
    if (length > 0.001) normal.setXYZ(i, sx / length, sy / length, sz / length);
  }
}
function atelier(seed, kind, controls = {}) {
  const fruitSockets = [];
  let state = (seed ^ 0x41c64e6d) >>> 0;
  const r = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (lo, hi) => lo + r() * (hi - lo);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const leaves = { p: [], c: [], uv: [] };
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
    const finish = c.finish ?? finishes.get(c) ?? 0;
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
  // A sprig is rooted at the center of the lower edge. Pitch and yaw are
  // measured in the local parent frame, so sprays can follow bent branches.
  function sprig(c, root, azimuth, pitch, roll, length, width) {
    const uvFrame = Math.floor(r() * 4);
    const A = Math.cos(roll),
      B = Math.sin(roll);
    const axis = [
      sin(azimuth) * cos(pitch),
      sin(pitch),
      cos(azimuth) * cos(pitch),
    ];
    const flank = [
      cos(azimuth) * A - sin(azimuth) * sin(pitch) * B,
      cos(pitch) * B,
      -sin(azimuth) * A - cos(azimuth) * sin(pitch) * B,
    ];
    const sections = kind === "tree" ? 3 : 2;
    for (let section = 0; section < sections; section++) {
      const bottom = section / sections,
        top = (section + 1) / sections;
      for (const [u, v] of [
        [0, bottom],
        [1, bottom],
        [1, top],
        [0, bottom],
        [1, top],
        [0, top],
      ]) {
        const point = map(
          root.map(
            (x, k) =>
              x +
              axis[k] * length * v +
              flank[k] * width * (u - 0.5) * (1.1 - 0.26 * v) +
              (k === 1 ? length * (0.42 * v * (1 - v) - 0.13 * v * v) : 0),
          ),
        );
        const rgb = tint(
          c,
          (0.74 + v * 0.59) * Math.min(1, 0.53 + point[1] * 0.32),
        );
        point[1] = Math.max(0.04, point[1]);
        leaves.p.push(...point);
        leaves.uv.push(
          ((uvFrame % 2) + u * 0.98 + 0.01) * 0.5,
          ((uvFrame >> 1) + v * 0.98 + 0.01) * 0.5,
        );
        leaves.c.push(rgb.r, rgb.g, rgb.b);
      }
    }
  }
  // Stop a sharp corner from aliasing in an overhead view. The chamfer is
  // cut into the original beam, so every board retains its design thickness.
  function plank(color, x, y, z, w, h, d, glow = false) {
    if (glow) return box(color, x, y, z, w, h, d, true);
    const b = Math.min(0.013, 0.15 * Math.min(w, h, d));
    const ring = (y, inset) => [
      [x - w / 2 + inset, y, z + d / 2 - inset],
      [x + w / 2 - inset, y, z + d / 2 - inset],
      [x + w / 2 - inset, y, z - d / 2 + inset],
      [x - w / 2 + inset, y, z - d / 2 + inset],
    ];
    const r0 = ring(y - h / 2, 0),
      r1 = ring(y + h / 2 - b, 0),
      r2 = ring(y + h / 2, b);
    face(color, ...r0.slice().reverse());
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(color, r0[i], r0[j], r1[j], r1[i]);
      face(tint(color, 1.16), r1[i], r1[j], r2[j], r2[i]);
    }
    face(color, ...r2);
  }
  function finish(kind, variant) {
    const group = new T.Group();
    group.name = kind + "-" + variant;
    group.userData = { kind, variant };
    if (fruitSockets.length) group.userData.fruitSockets = fruitSockets;
    surfaces.forEach(({ p, c, finish }, i) => {
      if (!p.length) return;
      // Trim buried slivers where a sloped foot meets the ground plane.
      let keep = 0;
      for (let a = 0; a < p.length; a += 9) {
        const x = p[a + 3] - p[a],
          y = p[a + 4] - p[a + 1],
          z = p[a + 5] - p[a + 2];
        const u = p[a + 6] - p[a],
          v = p[a + 7] - p[a + 1],
          w = p[a + 8] - p[a + 2];
        if (
          (y * w - z * v) ** 2 + (z * u - x * w) ** 2 + (x * v - y * u) ** 2 <
          1e-18
        )
          continue;
        if (keep !== a) {
          for (let j = 0; j < 9; j++) {
            p[keep + j] = p[a + j];
            c[keep + j] = c[a + j];
          }
          for (let j = 0; j < 3; j++) finish[keep / 3 + j] = finish[a / 3 + j];
        }
        keep += 9;
      }
      p.length = c.length = keep;
      finish.length = keep / 3;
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
      if (!i && ["tree", "pumpkin", "pine"].includes(kind)) softenOrganic(g);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new T.Mesh(g, i ? lamp : lit);
      mesh.name = kind + (i ? ".light" : ".surface");
      mesh.castShadow = mesh.receiveShadow = !i;
      group.add(mesh);
    });
    if (leaves.p.length) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(leaves.p, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(leaves.c, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(leaves.uv, 2));
      g.computeVertexNormals();
      const normals = g.attributes.normal;
      // Smooth the broad roll of the crown without losing directional facets.
      for (let i = 0; i < normals.count; i++) {
        const dir = normals.getY(i) > 0 ? 1 : -1;
        const v = new T.Vector3(
          normals.getX(i),
          normals.getY(i) + dir * 0.59,
          normals.getZ(i),
        ).normalize();
        normals.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeBoundingBox();
      g.computeBoundingSphere();
      const mesh = new T.Mesh(g, kind === "tree" ? leaf : needles);
      mesh.name = kind + ".canopy";
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
  return {
    range,
    pick,
    at,
    face,
    box,
    plank,
    turn,
    beam,
    rod,
    sprig,
    finish,
    fruitSockets,
    controls,
  };
}

// Ten pruning forms × ten orchard histories. Radius, terminal height,
// the first split, arm count and supported training determine the growth.
const treeForms = [
  ["open vase", 5, 1.06, 1.74, 0.66, 0],
  ["central leader", 6, 0.8, 2.22, 0.67, 1],
  ["espalier", 6, 1.05, 1.95, 0.63, 2],
  ["fan", 5, 1.06, 2.03, 0.55, 3],
  ["cordon", 4, 1.12, 1.52, 0.78, 4],
  ["high standard", 5, 0.92, 2.15, 1.18, 0],
  ["weeping", 5, 0.92, 1.61, 1.05, 5],
  ["four-arm spindle", 4, 0.85, 2.05, 0.65, 1],
  ["low-topped bush", 6, 1.03, 1.58, 0.45, 0],
  ["grafted Y", 4, 1.01, 2.08, 0.82, 6],
];
const treeAges = [
  ["first crop", 0.72, 0, 2],
  ["mature", 1.04, 0, 3],
  ["hedged", 0.92, 0, 2],
  ["windward", 0.93, 0.24, 3],
  ["storm break", 1.29, -0.14, 2],
  ["renewal", 1.15, 0, 3],
  ["top-worked", 1.26, 0, 3],
  ["hollow veteran", 1.42, 0.19, 3],
  ["low graft", 1.13, -0.2, 2],
  ["old standard", 1.31, 0.13, 3],
];
const autumn = [
  [0x727532, 0x8f9034, 0x9fa043, 0xbfa741, 0xad7630],
  [0x6a6530, 0x984621, 0xbb6725, 0x9b5929, 0xcea344],
  [0x617033, 0x758438, 0x758636, 0x96a53c, 0xcabe58],
  [0x775022, 0xba771e, 0xc08826, 0xbb772e, 0xbf4f21],
  [0x526133, 0x676836, 0xac962e, 0x8f872c, 0xd0aa51],
];
function orchardTree(a, v) {
  const { rod, turn, at, range, pick, sprig } = a;
  const type = v % 10,
    age = Math.floor(v / 10) % 10;
  const [, arms, spread, H, fork, training] = treeForms[type];
  const R = spread * (a.controls.spread ?? 1);
  const split = fork * (a.controls.fork ?? 1);
  const [, thick, shear, divs] = treeAges[age];
  const palette = autumn[(type + 2 * age) % 5];
  const bend = range(-0.08, 0.07),
    sweep = range(-0.1, 0.09);
  const radius = thick * 0.119 * (a.controls.taper ?? 1);
  const trunk = (y) => [
    y * shear * 0.73 + sin(y * 6) * bend,
    y,
    sweep * y + 0.048 * sin(y * 4),
  ];
  const top = training === 1 || training === 2 ? H * 0.98 : split + 0.24;
  const folds = Array.from({ length: 10 }, () => range(0.74, 1.14));
  turn(
    (i, k) => tint(bark, folds[i] * (k === 0 ? 0.7 : 1.18)),
    10,
    [
      [0, radius * 1.48],
      [0.12, radius * 1.21],
      [0.32, radius],
      [split * 0.8, radius * 0.97],
      [split, radius * 1.14],
      [split + 0.12, radius * 0.92],
      [top, radius * (training === 1 || training === 2 ? 0.26 : 0.58)],
    ],
    (theta, w, y, i, j) => {
      const p = trunk(y),
        twist = theta + j * 0.133,
        rad = w * folds[i] * (j === 0 && i % 2 === 0 ? 1.2 : 1);
      return [p[0] + sin(twist) * rad, y, p[2] + cos(twist) * rad];
    },
  );
  // A knuckle of bark and moss at the old graft, on the sheltered face.
  const graftPoint = trunk(split * 0.67);
  at(graftPoint[0], graftPoint[1], graftPoint[2], v * 1.37, () => {
    const start = [0, 0, radius * 0.69],
      stop = [0.006, 0.039, radius * 1.18];
    rod(bark, start, stop, 0.063 * thick, 0.043 * thick, 7);
    rod(
      0x90704b,
      stop,
      [0.007, 0.042, radius * 1.2],
      0.039 * thick,
      0.039 * thick,
      7,
    );
    for (let i = 0; i <= 2; i++) {
      const az = 0.86 + i * 0.27;
      rod(
        0x565636,
        polar(az, radius * 0.85, -0.06),
        polar(az, radius * 1.06, 0.08),
        0.014,
        0.006,
        4,
      );
    }
  });
  for (let i = 0; i < 5; i++) {
    const angle = (i * TAU) / 5 + range(-0.37, 0.37);
    rod(
      tint(bark, 1.13),
      trunk(0.18),
      polar(angle, range(0.28, 0.46), 0.007),
      0.055 * thick,
      0.01,
      5,
    );
  }
  if (training === 2 || training === 4) {
    for (const s of [-1, 1]) {
      const high = training === 2 ? 1.95 : 1.36;
      rod(timber, [s * 1.12, 0, 0], [s * 1.12, high, 0], 0.041, 0.037, 5);
      for (const y of [split, high * 0.73, high - 0.12])
        rod(iron, [s * 1.12, y, 0.02], [0, y, 0.02], 0.007, 0.007, 3);
    }
  }
  const base = range(-0.16, 0.16);
  for (let j = 0; j < arms; j++) {
    const t = j / (arms - 1),
      pitch = range(-0.12, 0.12),
      side = j % 2 ? 1 : -1;
    let theta = base + j * 2.4,
      endH = H + pitch,
      r = R * range(0.83, 1.06),
      start = split + range(-0.065, 0.095);
    if (training === 1) {
      r *= 1.04 - 0.5 * t;
      endH = split + 0.56 + (H - split - 0.58) * t;
      start = split + (H - split - 0.41) * t;
    }
    if (training === 2) {
      theta = (side * Math.PI) / 2;
      start = split + 0.52 * Math.floor(j / 2);
      endH = start + 0.19 + pitch;
      r *= 1.01 - 0.22 * t;
    }
    if (training === 3) {
      theta = t < 0.5 ? -Math.PI / 2 : Math.PI / 2;
      r *= 0.15 + 0.95 * Math.abs(2 * t - 1);
      endH -= 0.64 * Math.abs(2 * t - 1);
    }
    if (training === 4) {
      theta = (side * Math.PI) / 2 + Math.floor(j / 2) * 0.58;
      endH = 1.05 + 0.22 * Math.floor(j / 2);
    }
    if (training === 6) {
      theta = (side * Math.PI) / 2 + 0.54 * (j >= 2 ? 1 : -1);
      r *= 0.88;
    }
    if (age === 2) endH = Math.min(endH, H - 0.08);
    if (age === 5 && j % 2 === 0) {
      r *= 0.67;
      endH += 0.25;
    }
    if (age === 8 && j === 0) start = 0.33;
    const startP = trunk(start);
    const path = (t, bias = 0) => {
      const d = theta + bias + sin(t * 5 + j) * 0.105;
      const rise =
        training === 5
          ? sin(t * Math.PI) * 0.54
          : training === 2
            ? 0
            : sin(t * Math.PI) * (0.08 + 0.08 * sin(j * 1.8));
      return [
        startP[0] + sin(d) * r * t + shear * t,
        start + rise + (endH - start) * t,
        startP[2] + cos(d) * r * t,
      ];
    };
    const elbow = path(0.44),
      knee = path(0.78),
      end = path(1);
    const wood = tint(bark, range(0.88, 1.34));
    const g = thick * (training === 2 ? 0.048 : 0.071) * (1 - 0.25 * t);
    rod(wood, startP, elbow, g * 1.28, g, 7);
    if ((age === 4 && j === 1) || (age === 7 && j === 3)) {
      rod(light, elbow, path(0.472), g * 0.92, g * 0.94, 6);
      continue;
    }
    rod(wood, elbow, knee, g * 1.04, 0.029, 6);
    rod(wood, knee, end, 0.032, 0.014, 5);
    if (age === 6 || age === 8)
      rod(0x998263, path(0.34), path(0.4), g * 1.14, g * 1.16, 6);
    // Fruiting wood is set above the lower branches so fruit and players
    // remain legible when the tree is viewed from behind.
    for (let n = 0; n < divs; n++) {
      const origin = n === 0 ? elbow : n === 1 ? knee : end;
      const heading =
        theta + (n === 2 ? 0.21 : (n ? 1 : -1) * range(0.81, 1.55));
      const climb = training === 5 ? range(-0.31, 0.13) : range(0.105, 0.36);
      const len = range(0.19, 0.38);
      const tip = [
        origin[0] + sin(heading) * len,
        origin[1] + climb,
        origin[2] + cos(heading) * len,
      ];
      rod(wood, origin, tip, 0.028, 0.012, 5);
      const number = age === 0 ? 5 : age === 7 ? 4 : 6;
      for (let k = 0; k < number; k++) {
        const dir = heading + range(-1.18, 1.18) + (k % 2 ? 1.3 : -1.3);
        const up = range(-0.21, 1.35) + (training === 5 ? -0.39 : 0);
        sprig(
          pick(palette),
          k === 0 ? origin : tip,
          dir,
          up,
          range(-1.35, 1.35),
          range(0.39, 0.65),
          range(0.41, 0.62),
        );
      }
      if (n === 1 && (j % 2 === 0 || age === 1)) {
        const x = tip[0],
          y = tip[1],
          z = tip[2],
          red = pick([0x8b2918, 0xb43722, 0xb13817, 0xba5d29]);
        a.fruitSockets.push([x, y - 0.115, z]);
        rod(timber, tip, [x, y - 0.073, z], 0.008, 0.004, 4);
        at(x, y - 0.115, z, theta, () => {
          turn(
            tint(red, 1.14),
            10,
            [
              [-0.061, 0],
              [-0.055, 0.028],
              [-0.038, 0.051],
              [-0.005, 0.064],
              [0.018, 0.065],
              [0.053, 0.041],
              [0.045, 0],
            ],
            (a, w, h) => polar(a, w * (1 + 0.043 * cos(5 * a)), h),
          );
        });
      }
    }
  }
}
function pine({ turn, rod, sprig, range, pick, at }, v) {
  const shape = v % 6,
    age = Math.floor(v / 6);
  const H = [4.62, 4.97, 4.55, 4.32, 4.9, 4.69][shape] + range(-0.13, 0.09);
  const layers = 5 + (age % 4),
    broad = [1.25, 0.84, 1.08, 1.24, 0.98, 1.01][shape];
  const y0 =
    [0.87, 1.14, 0.65, 0.92, 0.71, 1.27][shape] + 0.09 * Math.floor(age / 4);
  const bend = [0, 0.05, 0, -0.15, 0.09, 0.14][shape];
  const core = (y) => [(bend * y * y) / H, y, sin(y * 1.56) * 0.052];
  turn(
    tint(bark, 0.97),
    7,
    [
      [0, 0.22],
      [0.23, 0.158],
      [1.52, 0.119],
      [H * 0.61, 0.087],
      [H * 0.83, 0.042],
      [H, 0.008],
    ],
    (ang, w, y) => [core(y)[0] + sin(ang) * w, y, core(y)[2] + cos(ang) * w],
  );
  const palette = [0x3c5036, 0x44533e, 0x435e49, 0x335441, 0x3a5648];
  for (let n = 0; n < layers; n++) {
    const t = n / layers,
      base = core(y0 + (H - y0) * t),
      span = broad * (1 - 0.69 * t);
    const count = (age >= 8 ? 5 : 6) + ((n + age) % 2);
    for (let k = 0; k < count; k++) {
      const azi = (TAU * k) / count + n * 1.44 + range(-0.21, 0.21);
      if ((age === 6 && k === 2) || (age === 7 && n % 2 === 1 && k === 0))
        continue;
      const len = span * range(0.78, 1.22);
      const incline =
        shape === 2 ? 0.42 : shape === 3 ? -0.27 : range(-0.2, 0.2);
      const color = tint(pick(palette), 0.84 + t * 0.45);
      const elbow = [
        base[0] + sin(azi) * len * 0.54,
        base[1] + incline * 0.48,
        base[2] + cos(azi) * len * 0.54,
      ];
      if (n < 3) {
        rod(timber, base, elbow, 0.029, 0.012, 4);
        if (k === (v + n) % count)
          at(...elbow, azi, () => {
            turn(timber, 6, [
              [-0.146, 0],
              [-0.115, 0.038],
              [-0.067, 0.036],
              [-0.058, 0.045],
              [-0.025, 0.032],
              [0, 0.011],
            ]);
          });
      }
      sprig(color, base, azi, incline, range(-0.53, 0.53), len, len * 0.81);
      sprig(
        color,
        base,
        azi,
        incline + 0.42,
        range(-1.5, 1.5),
        len * 0.76,
        len * 0.61,
      );
      for (let s of [-1, 1])
        sprig(
          color,
          elbow,
          azi + s * 0.63,
          incline + range(-0.38, 0.26),
          s * 0.62,
          len * 0.62,
          len * 0.53,
        );
    }
  }
  // Coarse root fluting seats the trunk, cone whorls hang on low limbs.
  for (let i = 0; i < 6; i++) {
    const az = (TAU * i) / 6 + v * 0.773;
    rod(
      bark,
      core(0.285),
      polar(az, 0.36 + 0.067 * cos(v + i), 0.008),
      0.076,
      0.012,
      5,
    );
  }
  for (let i = 0; i < 7; i++)
    sprig(
      0x627442,
      core(H - 0.56),
      (TAU * i) / 7,
      1.13,
      range(-1, 1),
      0.72,
      0.34,
    );
}
// The local stock is all dimensional. Seating posts, pegs and rails share
// attachment coordinates with their host so a new width keeps its fastenings.
function pumpkins({ turn, at, range, rod, face }, v) {
  const cultivar = v % 10,
    arrange = Math.floor(v / 10);
  const [radius, height, lobes, taper, skin] = [
    [0.31, 0.45, 10, 1, 0xb95618],
    [0.275, 0.56, 9, 0.9, 0xd98b29],
    [0.33, 0.32, 12, 1.1, 0xb64015],
    [0.23, 0.6, 8, 0.55, 0xc68e45],
    [0.33, 0.42, 13, 1.2, 0xb0a272],
    [0.24, 0.53, 7, 1.31, 0x606739],
    [0.3, 0.41, 9, 0.64, 0xce7325],
    [0.315, 0.47, 11, 0.88, 0xc55519],
    [0.275, 0.52, 9, 1.17, 0xd09b3e],
    [0.325, 0.38, 8, 0.95, 0x945027],
  ][cultivar];
  const pods = [
    [0, 0, 1],
    [-0.43, 0.19, 0.46 + arrange * 0.034],
    [0.402, 0.26, 0.56 - arrange * 0.028],
  ];
  if (arrange === 1 || arrange === 4) pods.push([0.42, -0.19, 0.52]);
  if (arrange >= 2) pods.push([-0.32, -0.232, 0.42]);
  for (const [cx, cz, size] of pods) {
    at(cx, 0, cz, range(-Math.PI, Math.PI), () => {
      const w = radius * size,
        h = height * size;
      const shade = (i, k) =>
        tint(
          skin,
          (k === 0 ? 0.7 : 1) * (i % 3 === 0 ? 0.73 : 1) * range(0.91, 1.07),
        );
      turn(
        shade,
        lobes * 3,
        [
          [0, w * 0.42],
          [h * 0.14, w * 0.79],
          [h * 0.4, w],
          [h * 0.7, w * (0.67 + 0.3 * taper)],
          [h * 0.93, w * 0.63 * taper],
          [h, w * 0.38 * taper],
          [h * 0.89, 0],
        ],
        (a, r, y, i, k) =>
          !r
            ? [0, y, 0]
            : polar(
                a + 0.02 * k,
                r * (i % 3 === 0 ? 0.87 : 1),
                y * (1 + 0.022 * sin(a * lobes + 1.24)),
              ),
      );
      let tip = [0, 0.86 * h, 0];
      for (let j = 1; j <= 3; j++) {
        const end = [
          w * j * 0.09 + w * sin(j) * 0.16,
          h * (0.88 + 0.092 * j),
          w * j * 0.08,
        ];
        rod(
          j === 3 ? 0x8b7239 : 0x60532b,
          tip,
          end,
          w * (0.165 - 0.028 * j),
          w * (0.136 - 0.028 * j),
          6,
        );
        tip = end;
      }
      // The dry vine spirals out of the broken stalk and tapers to a curl.
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const end = [
          w * (0.29 + 0.21 * sin(t * TAU)),
          h * (1.157 + 0.074 * sin(t * Math.PI)),
          w * (0.24 + 0.19 * (1 - cos(t * TAU)) + 0.36 * t),
        ];
        rod(
          0x907232,
          tip,
          end,
          w * (0.027 - 0.015 * t),
          w * (0.026 - 0.016 * t),
          4,
        );
        tip = end;
      }
      const petiole = [0, h * 0.917, 0],
        p = [-0.14 * size, h * 1.14, 0.092 * size];
      rod(0x646333, petiole, p, 0.015, 0.008, 4);
      for (const s of [-1, 1]) {
        const end = [-0.29 * size, h * 0.78, 0.18 * size];
        const edge = [-0.194 * size, h * 0.9, (0.16 + 0.135 * s) * size];
        const mid = [-0.21 * size, h * 1.08, 0.152 * size];
        face(0x757633, p, mid, end, edge);
        face(0x555e34, p, edge, end, mid);
      }
    });
  }
}
function stone({ turn, pick, at, range }, v) {
  const form = v % 6,
    n = 6 + Math.floor(v / 6);
  const pieces = [
    [0, 0, 0.51, 0.57],
    [0.412, 0.23, 0.255, 0.33],
    [-0.375, 0.267, 0.186, 0.19],
  ];
  if (form % 2) pieces.push([-0.433, -0.14, 0.243, 0.24]);
  if (form > 2) pieces.push([0.494, -0.201, 0.178, 0.124]);
  for (const [x, z, w, h] of pieces)
    at(x, 0, z, range(-2, 2), () => {
      const base = pick([
        0x6f6c65, 0x766e68, 0x756e65, 0x595850, 0x857d72, 0x847960,
      ]);
      const y = h * [1, 0.89, 0.68, 0.84, 0.97, 0.72][form],
        moss = pick([0x505533, 0x687043, 0x616134, 0x787444]);
      const corners = Array.from({ length: n }, () => range(0.82, 1.11));
      const slope = range(-0.29, 0.29);
      const shapes = [
        [
          [0, 1],
          [0.45, 0.92],
          [0.8, 0.72],
          [1, 0.4],
          [1.04, 0],
        ],
        [
          [0, 0.93],
          [0.33, 1],
          [0.61, 0.87],
          [0.99, 0.79],
          [1, 0],
        ],
        [
          [0, 1],
          [0.66, 0.83],
          [0.71, 0.94],
          [0.9, 0.86],
          [1, 0.72],
          [1, 0],
        ],
        [
          [0, 0.94],
          [0.4, 1],
          [0.44, 0.85],
          [1, 0.59],
          [0.97, 0],
        ],
        [
          [0, 0.97],
          [0.3, 1],
          [0.68, 0.68],
          [0.98, 0.26],
          [1.03, 0],
        ],
        [
          [0, 1],
          [0.3, 0.97],
          [0.44, 0.79],
          [0.65, 0.86],
          [0.7, 0.6],
          [0.87, 0.63],
          [1, 0.41],
          [1, 0],
        ],
      ];
      const profile = shapes[form].map(([u, r]) => [y * u, w * r]);
      // Split the rock along its bedding plane with a shallow mineral seam.
      const q = profile[1],
        next = profile[2],
        dh = (next[0] - q[0]) * 0.19;
      profile.splice(
        2,
        0,
        [q[0] + dh, q[1] * 0.93],
        [q[0] + dh * 1.11, q[1] * 0.987],
      );
      turn(
        (i, k) =>
          tint(
            k === 2
              ? 0xafa68b
              : k > profile.length - 4 && sin(i) > 0.24
                ? moss
                : base,
            k === 0 ? 0.78 : range(0.86, 1.15),
          ),
        n,
        profile,
        (a, r, h, i, k) =>
          !r
            ? [slope * h, h, 0]
            : [
                sin(a) * r * corners[i] + slope * h,
                h * (1 + cos(a) * 0.11 + sin(i * 3) * 0.047),
                cos(a) * r * corners[i] * (0.78 + 0.13 * sin(k * 0.4)),
              ],
      );
    });
}
function fence({ box, beam, at, range, turn, rod }, v) {
  const type = v % 7,
    finish = Math.floor(v / 7),
    high = 1.02 + 0.029 * (finish % 5);
  for (const sign of [-1, 1]) {
    const x = 1.38 * sign;
    at(x, 0, 0, range(-0.036, 0.036), () => {
      const h = high + range(-0.04, 0.03);
      const round = finish % 3 === 1;
      const n = round ? 8 : 4;
      turn(
        (i, k) => (k === 3 ? light : tint(timber, i % 2 ? 0.93 : 1)),
        n,
        [
          [0, 0.158],
          [0.165, 0.155],
          [h - 0.14, 0.139],
          [h, 0.139],
          [h + (finish >= 5 ? 0.025 : 0.134), finish >= 5 ? 0.13 : 0.048],
        ],
        (a, w, y) => polar(a + 0.785, w * (round ? 0.75 : 1), y),
      );
      // Galvanized foot and fastener seated on both faces of the post.
      for (const d of [-1, 1]) {
        box(iron, 0, 0.158, 0.106 * d, 0.153, 0.154, 0.028);
        rod(
          brass,
          [0, 0.171, 0.11 * d],
          [0, 0.171, 0.135 * d],
          0.024,
          0.017,
          6,
        );
      }
      if (finish >= 5) box(iron, 0, h + 0.04, 0, 0.245, 0.04, 0.245);
      if (finish % 2 === 0) box(iron, 0, h - 0.095, 0, 0.22, 0.059, 0.21);
      if (finish === 3 || finish === 8)
        box(0x817363, 0, 0.135, 0, 0.25, 0.27, 0.26);
    });
  }
  const rails = type === 1 ? 3 : type === 3 ? 5 : 2;
  for (let i = 0; i < rails; i++) {
    const h = 0.278 + (i * (high - 0.478)) / (rails - 1),
      slope = range(-0.037, 0.037);
    const z = type === 6 ? 0.108 : 0.121;
    const p = [-1.475, h - slope, z],
      q = [1.475, h + slope, z];
    if (type === 0 || type === 5) rod(timber, p, q, 0.067, 0.054, 7);
    else if (type === 3) rod(iron, p, q, 0.009, 0.009, 4);
    else
      beam(i === 0 ? timber : light, p, q, type === 6 ? 0.096 : 0.127, 0.065);
    for (const x of [-1.38, 1.38]) {
      const y = h + (x * slope) / 1.475;
      rod(iron, [x, y, 0.139], [x, y, 0.189], 0.022, 0.022, 5);
    }
  }
  if (type === 2 || type === 4 || type === 6) {
    beam(
      timber,
      [-1.31, 0.19, -0.066],
      [1.31, high - 0.13, -0.066],
      0.116,
      0.074,
    );
    if (type === 2)
      beam(
        light,
        [1.31, 0.19, -0.13],
        [-1.31, high - 0.13, -0.13],
        0.113,
        0.058,
      );
  }
  if (type === 4 || type === 6) {
    const count = type === 6 ? 9 + finish : 6 + (finish % 4);
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1) - 0.5) * 2.4;
      const y =
        high -
        0.07 +
        0.14 * sin((i / (count - 1)) * Math.PI) +
        range(-0.06, 0.065);
      box(
        i % 2 ? timber : light,
        x,
        (y + 0.115) * 0.5,
        0.034,
        0.114,
        y - 0.115,
        0.073,
      );
      if (type === 6)
        at(x, y, 0.034, 0, () =>
          turn(
            light,
            4,
            [
              [0, 0.074],
              [0.09, 0.011],
            ],
            (a, w, h) => polar(a + 0.785, w, h),
          ),
        );
    }
  }
  if (type === 5) {
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.67;
      rod(
        timber,
        [x, 0.031, -0.02],
        [x, high - 0.124, -0.018],
        0.036,
        0.024,
        5,
      );
    }
    for (let i = 0; i < 4; i++) {
      const h = 0.366 + i * 0.103;
      let p = [-1.38, h - 0.047, 0];
      for (let j = 0; j <= 4; j++) {
        const q =
          j === 4
            ? [1.38, h - 0.047, 0]
            : [(j - 1.5) * 0.67, h, (i + j) % 2 ? 0.025 : -0.06];
        rod(i % 2 ? timber : light, p, q, 0.025, 0.021, 4);
        p = q;
      }
    }
  }
  if (finish % 5 === 1 || finish % 5 === 2) {
    const n = finish % 5 === 1 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i - 0.5) * 1.39;
      box(timber, x, 0.49, 0.016, 0.12, 0.98, 0.09);
      box(iron, x, 0.86, 0.077, 0.164, 0.075, 0.06);
    }
  }
}
function crate({ at, plank: box, beam, pick, turn }, v) {
  const type = v % 5,
    style = Math.floor(v / 5),
    m = 3 + (style % 5);
  const h = 0.575 + 0.036 * (style % 5);
  const boards = [0x8b6648, 0x927255, 0x997955, 0x7f6147];
  for (let i = 0; i < 4; i++)
    at(0, 0, 0, (i * TAU) / 4, () => {
      const z = 0.389;
      const side = i % 2 === 0;
      if (type === 2) {
        for (let j = 0; j < m + 1; j++)
          box(
            pick(boards),
            ((j + 0.5) / (m + 1) - 0.5) * 0.775,
            0.047 + h / 2,
            z,
            0.763 / (m + 1),
            h,
            0.045,
          );
      } else
        for (let j = 0; j < m; j++) {
          const y = 0.047 + (h * (j + 0.5)) / m;
          if (j === m - 1 && type === 1 && side) {
            for (const s of [-1, 1])
              box(pick(boards), s * 0.252, y, z, 0.271, (h / m) * 0.87, 0.044);
          } else
            box(
              pick(boards),
              0,
              y,
              z,
              0.78,
              (h / m) * (type === 4 ? 0.62 : 0.88),
              0.045,
            );
        }
      for (const s of [-1, 1]) {
        box(
          timber,
          0.354 * s,
          h * 0.5 + 0.037,
          z + 0.035,
          0.082,
          h + 0.075,
          0.052,
        );
        for (const y of [0.081, h + 0.03])
          box(iron, 0.355 * s, y, z + 0.085, 0.029, 0.032, 0.027);
      }
      for (const y of [0.055, h + 0.028])
        box(light, 0, y, z + 0.04, 0.84, 0.087, 0.077);
      if (type === 0 || type === 3)
        beam(
          light,
          [-0.32, 0.093, 0.435],
          [0.32, h - 0.023, 0.435],
          0.084,
          0.049,
        );
      if (type === 3 && !side)
        beam(
          timber,
          [0.317, 0.091, 0.381],
          [-0.317, h - 0.021, 0.381],
          0.077,
          0.047,
        );
      if (style >= 5)
        for (const x of [-0.254, 0.254])
          box(iron, x, h * 0.5 + 0.043, 0.474, 0.041, h + 0.079, 0.015);
    });
  for (let j = -2; j <= 2; j++) {
    box(bark, 0.159 * j, 0.025, 0, 0.155, 0.05, 0.782);
    if (type === 0 || type === 3)
      box(pick(boards), 0.159 * j, h + 0.039, 0, 0.155, 0.049, 0.777);
  }
  if (type === 1 || type === 4) {
    box(bark, 0, h - 0.122, 0, 0.704, 0.076, 0.704);
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++)
        at(j * 0.208, h - 0.107, k * 0.211, 0.19 * j, () =>
          turn(pick([0x90341f, 0x973b2b, 0xb68531]), 7, [
            [0, 0.051],
            [0.082, 0.097],
            [0.153, 0.078],
            [0.166, 0],
          ]),
        );
  }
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

function lantern(a, v) {
  const { beam, box, turn, at, rod } = a;
  const style = v % 5,
    n = Math.floor(v / 5),
    r = 0.128 + 0.008 * (n % 4),
    sides = 4 + (n % 5);
  const pole = n >= 5 ? 8 : 4;
  // Cast collar with fasteners and a chamfered stone base.
  turn(0x685f4c, 8, [
    [0, 0.197],
    [0.068, 0.195],
    [0.098, 0.159],
  ]);
  for (let j = 0; j < 4; j++) {
    const a = j * 1.57;
    rod(brass, polar(a, 0.123, 0.104), polar(a, 0.165, 0.104), 0.023, 0.018, 7);
  }
  turn(
    timber,
    pole,
    [
      [0, 0.144],
      [0.22, 0.15],
      [0.296, 0.111],
      [2.286, 0.09],
      [2.387, 0.105],
      [2.533, 0.011],
    ],
    (a, w, h) => polar(a + Math.PI / 4, w, h),
  );
  for (const y of [0.08, 0.302, 2.163, 2.35])
    turn(iron, 8, [
      [y, y < 0.25 ? 0.152 : 0.112],
      [y + 0.041, y < 0.25 ? 0.152 : 0.112],
    ]);
  for (const dir of style === 4 ? [-1, 1] : [1]) {
    const dx = style === 3 ? 0.624 : 0.517;
    const x = dx * dir;
    if (style === 0 || style === 4 || style === 1) {
      beam(
        timber,
        [-dir * 0.15, 2.277, 0.002],
        [dir * (dx + 0.095), 2.302, 0],
        0.102,
        0.085,
      );
      beam(light, [0, 1.764, 0], [dir * 0.382, 2.275, 0], 0.059, 0.055);
      if (style === 1) beam(iron, [0, 2.458, 0], [x, 2.307, 0], 0.035, 0.049);
    } else {
      let p = [0, 1.688, 0];
      for (let i = 0; i <= 8; i++) {
        const theta = (i * Math.PI) / 16;
        const q = [x * (1 - cos(theta)), 1.746 + 0.562 * sin(theta), 0];
        rod(iron, p, q, 0.033, 0.033, 6);
        p = q;
      }
      beam(iron, [0, 2.295, 0], [x, 2.308, 0], 0.051, 0.048);
      if (style === 3)
        rod(brass, [0, 2.42, 0], [x * 0.91, 2.312, 0], 0.018, 0.017, 6);
    }
    rod(iron, [x, 2.304, 0], [x, 2.168, 0], 0.017, 0.017, 5);
    at(x, 1.854, 0, 0.194 * n, () => {
      turn(iron, sides, [
        [0.159, r * 1.39],
        [0.207, r * 1.36],
        [0.273, r * 0.57],
        [0.335, r * 0.424],
        [0.358, r * 0.44],
      ]);
      turn(
        0xffce78,
        sides,
        [
          [-0.165, r * 0.75],
          [0.035, r],
          [0.156, r * 0.84],
        ],
        null,
        true,
      );
      turn(iron, sides, [
        [-0.276, 0.035],
        [-0.214, r],
        [-0.176, r * 1.29],
        [-0.14, r * 1.15],
      ]);
      for (let i = 0; i < sides; i++) {
        const theta = (i * TAU) / sides;
        rod(
          n % 2 ? iron : brass,
          polar(theta, r * 1.05, -0.156),
          polar(theta, r * 1.12, 0.179),
          0.011,
          0.014,
          4,
        );
      }
      if (n >= 5)
        for (const h of [-0.003, 0.092]) {
          turn(iron, sides, [
            [h, r * 1.12],
            [h + 0.012, r * 1.12],
          ]);
        }
    });
  }
}
function barricade({ plank: box, rod, at, beam, range, turn }, v) {
  const type = v % 7,
    pattern = Math.floor(v / 7),
    pegs = 4 + (pattern % 5);
  const back = type > 3;
  for (const side of [-1, 1]) {
    const x = 0.584 * side;
    box(iron, x, 0.077, 0, 0.165, 0.154, 0.938);
    beam(bark, [x, 0.072, -0.44], [x, 0.651, 0.137], 0.107, 0.155);
    beam(timber, [x, 0.072, 0.44], [x, 0.664, -0.15], 0.116, 0.165);
    if (type === 6) box(timber, x, 0.498, 0, 0.13, 0.981, 0.141);
  }
  for (const y of [0.268, 0.605]) {
    if (type === 0 || type === 3 || type === 6)
      rod(timber, [-0.786, y, 0.033], [0.786, y, 0.033], 0.097, 0.083, 8);
    else box(timber, 0, y, -0.017, 1.61, 0.171, 0.157);
    for (const x of [-0.58, 0.58]) box(iron, x, y, 0.092, 0.076, 0.09, 0.111);
  }
  if (type === 2 || type === 4)
    for (let j = 0; j < 2; j++)
      beam(
        light,
        [-0.722, 0.095 + 0.157 * j, -0.172],
        [0.744, 0.599 + 0.156 * j, -0.172],
        0.087,
        0.069,
      );
  for (let i = 0; i < pegs; i++) {
    const x = 1.27 * (i / (pegs - 1) - 0.5);
    const h = (pattern >= 5 ? 0.748 : 0.612) + range(0.062, 0.249);
    if (back)
      box(i % 2 ? timber : light, x, 0.454, -0.083, 0.964 / pegs, 0.827, 0.088);
    for (const s of back ? [1] : [-1, 1]) {
      const dz = s * (type === 5 ? 0.127 : type === 2 ? 0.331 : 0.416);
      const z = [0, 0.058, 0.094, 0, 0.038, 0.052, 0.033][type] * s;
      const tail = [x, 0.15, z],
        head = [x, h, dz],
        tip = [x, h + 0.221, dz * 1.28];
      rod(i % 2 ? 0x72492b : timber, tail, head, 0.081, 0.066, 6);
      rod(
        type === 1 || type === 4 ? iron : 0xc6a171,
        head,
        tip,
        0.069,
        0.003,
        6,
      );
      if (pattern >= 5)
        rod(
          iron,
          [x, h - 0.071, dz * 0.89],
          [x, h - 0.021, dz * 0.97],
          0.073,
          0.073,
          6,
        );
      if (type === 0 || type === 3) {
        const spur = [x + 0.069 * s, h - 0.047, dz * 1.38];
        rod(bark, [x, h - 0.184, dz * 0.72], spur, 0.031, 0.004, 5);
      }
    }
  }
  if (type === 6)
    for (const x of [-0.58, 0.58])
      at(x, 0.924, 0, 0, () =>
        turn(iron, 6, [
          [0, 0.113],
          [0.061, 0.11],
          [0.136, 0.017],
        ]),
      );
}
// Radial masonry has a recessed mortar core and individually chipped outer
// corners. Each course is staggered half a stone from the one below it.
function shrine(a, v) {
  const { turn, at, rod, box, face, range, pick } = a;
  const style = v % 5,
    n = Math.floor(v / 5),
    courses = n < 5 ? 3 : 4;
  const stone = [0x6c655b, 0x665e53, 0x858076, 0x827567, 0x615d58, 0x88837d];
  const height = 0.926;
  // Give the well a continuous weathered brass foot with a rolled lower lip.
  turn(
    brass,
    24,
    [
      [0.031, 0.92],
      [0.04, 0.945],
      [0.052, 0.945],
      [0.071, 0.92],
    ],
    null,
    false,
    false,
  );
  turn(
    0x403c35,
    24,
    [
      [0, 0.936],
      [0.087, 0.918],
      [0.138, 0.804],
      [height - 0.072, 0.809],
      [height - 0.072, 0.59],
      [0.33, 0.592],
    ],
    null,
    false,
    false,
  );
  turn(
    0x31423b,
    24,
    [
      [0.416, 0.607],
      [0.433, 0.608],
    ],
    null,
    true,
  );
  // Broken rings reflect the suspended apple down in the dark well.
  for (const [radius, shade] of [
    [0.095, 0xffb438],
    [0.228, 0xc6843c],
    [0.406, 0x916639],
  ]) {
    turn(
      shade,
      24,
      [
        [0.434, radius + 0.013],
        [0.437, radius],
      ],
      (a, r, h) =>
        polar(a, r * (1 + 0.045 * cos(a * 4 + n)), h + 0.005 * sin(a * 3 + n)),
      true,
      false,
    );
  }
  function block(t0, t1, y, h, r0, r1, c) {
    const bite = range(0.009, 0.024);
    const corner = (a, b, y, l, o) => [
      polar(a, l, y),
      polar(a, o, y),
      polar(b, o, y),
      polar(b, l, y),
    ];
    const rows = [
      corner(t0 + 0.01, t1 - 0.01, y, r0 + 0.018, r1 - 0.024),
      corner(t0, t1, y + bite, r0, r1),
      corner(t0, t1, y + h - bite, r0, r1),
      corner(t0 + 0.014, t1 - 0.014, y + h, r0 + 0.012, r1 - 0.019),
    ];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        face(
          tint(c, (i === 0 ? 0.63 : i === 2 ? 1.15 : 1) * (j === 3 ? 0.57 : 1)),
          rows[i][j],
          rows[i][k],
          rows[i + 1][k],
          rows[i + 1][j],
        );
      }
    face(c, ...rows[3]);
    face(c, ...rows[0].slice().reverse());
  }
  for (let k = 0; k <= courses; k++) {
    const last = k === courses;
    const y = last ? 0.762 : 0.069 + (0.691 * k) / courses;
    const count = last ? 12 + (n % 5) : 13 + (n % 5);
    const h = last ? 0.166 : 0.691 / courses;
    for (let i = 0; i < count; i++) {
      const arc = TAU / count,
        t = (i + (k % 2) * 0.5) * arc;
      block(
        t + 0.004,
        t + arc - 0.004,
        y,
        h - 0.009,
        0.583 + range(-0.016, 0.024),
        last ? 1.003 + range(-0.018, 0.028) : range(0.865, 0.925),
        pick(stone),
      );
    }
  }
  if (style === 1 || style === 4)
    turn(
      iron,
      24,
      [
        [0.412, 0.873],
        [0.42, 0.933],
        [0.466, 0.929],
        [0.474, 0.873],
      ],
      null,
      false,
      false,
    );
  if (style === 2 || style === 3)
    for (let i = 0; i < 4; i++)
      at(0, 0, 0, (i * TAU) / 4, () => {
        box(0x716154, 0, 0.371, 0.907, 0.216, 0.742, 0.167);
        box(iron, 0, 0.689, 0.907, 0.244, 0.086, 0.215);
      });
  const spokes = 3 + style;
  for (let i = 0; i < spokes; i++)
    at(0, 0, 0, (i * TAU) / spokes, () => {
      const s = [0, 0.875, 0.775],
        e = [0, 1.189, 0.191];
      rod(iron, s, e, 0.049, 0.034, 7);
      rod(brass, [0, 0.923, 0.731], [0, 0.987, 0.642], 0.055, 0.046, 6);
      box(iron, 0, 0.944, 0.788, 0.121, 0.113, 0.157);
      rod(brass, [0, 0.977, 0.785], [0, 1.032, 0.785], 0.028, 0.029);
      if (style === 4)
        rod(iron, [0, 0.937, 0.793], [0, 1.375, 0.721], 0.029, 0.022);
    });
  if (style === 4)
    turn(
      iron,
      20,
      [
        [1.373, 0.699],
        [1.373, 0.749],
        [1.403, 0.749],
        [1.403, 0.699],
        [1.373, 0.699],
      ],
      null,
      false,
      false,
    );
  turn(iron, 14, [
    [1.085, 0.208],
    [1.143, 0.244],
    [1.21, 0.36],
    [1.253, 0.372],
  ]);
  turn(brass, 16, [
    [1.212, 0.378],
    [1.245, 0.38],
    [1.281, 0.34],
  ]);
  // One five-lobed fruit held in an iron basket, recognisable in every style.
  const gold = [
    0xcf6415, 0xe68615, 0xffa32c, 0xffba35, 0xffc634, 0xffd450, 0xffdf6a,
    0xffe583, 0xffe18b, 0xffc14d, 0xdb8017,
  ];
  turn(
    (i, k) => {
      const a = (i * TAU) / 30;
      const glint =
        Math.exp(-((k - 6.2) ** 2) * 0.18) * Math.max(0, cos(a + 1.16)) ** 23;
      return tint(gold[k], 0.89 + 0.075 * cos(a * 5) + 0.11 * cos(a + 1)).lerp(
        new T.Color(0xfffce2),
        0.92 * glint,
      );
    },
    30,
    [
      [1.218, 0],
      [1.218, 0.163],
      [1.247, 0.218],
      [1.312, 0.267],
      [1.417, 0.313],
      [1.537, 0.343],
      [1.631, 0.338],
      [1.707, 0.298],
      [1.75, 0.237],
      [1.765, 0.178],
      [1.734, 0.079],
      [1.705, 0],
    ],
    (a, w, h) =>
      w
        ? polar(a, w * (1 + 0.034 * cos(a * 5)), h + 0.017 * cos(5 * a))
        : [0, h, 0],
    true,
  );
  rod(timber, [0, 1.688, 0], [0.063, 1.91, 0.017], 0.038, 0.021);
  for (const sign of [-1, 1]) {
    const root = [0.038, 1.816, 0.013],
      tip = [-0.287, 1.925, 0.129];
    const ridge = [-0.108, 1.969, 0.077],
      edge = [-0.143 + sign * 0.048, 1.91, 0.091 + sign * 0.106];
    face(0x8ca044, root, edge, tip, ridge);
    face(0x7c8f3a, root, ridge, tip, edge);
  }
}
function turret({ at, turn, plank: box, rod, beam }, v) {
  const carriage = v % 6,
    winch = Math.floor(v / 6);
  const reach = 0.686 + 0.048 * (winch % 5);
  const sides = [3, 4, 5, 6, 4, 4][carriage];
  const foot = carriage < 2 ? 0.496 : carriage === 5 ? 0.424 : 0.439;
  // Every base rail follows the polygon between this pair of posts.
  // A triangular stand and a hexagonal stand have different chord lengths.
  const bearing = (i) => -Math.PI / 4 + (i * TAU) / sides;
  const base = (i, h) => polar(bearing(i), foot * Math.SQRT2, h);
  const head = (i, h) => polar(bearing(i), 0.486, h);
  for (let i = 0; i < sides; i++) {
    const [x, , z] = base(i, 0),
      top = head(i, 1.212);
    at(x, 0, z, bearing(i), () => {
      box(0x635b51, 0, 0.068, 0, 0.238, 0.136, 0.241);
      box(iron, 0, 0.161, 0, 0.21, 0.077, 0.212);
      box(brass, 0, 0.164, 0.101, 0.047, 0.045, 0.02);
    });
    beam(timber, base(i, 0.118), top, 0.151, 0.159);
    beam(timber, base(i, 0.261), head(i + 1, 1.076), 0.1, 0.094);
    beam(bark, base(i, 0.223), base(i + 1, 0.223), 0.139);
    beam(light, head(i, 1.082), head(i + 1, 1.082), 0.178, 0.146);
    rod(
      brass,
      head(i, 1.097),
      polar(bearing(i), 0.595, 1.097),
      0.036,
      0.032,
      6,
    );
    if (carriage > 2) rod(timber, base(i, 0.389), [0, 1.184, 0], 0.044, 0.038);
  }
  if (carriage === 3 || carriage === 4)
    turn(bark, 9, [
      [0, 0.22],
      [0.16, 0.23],
      [1.19, 0.117],
    ]);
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
    const tip = [s * reach, 1.729, -0.21],
      elbow = [s * 0.459, 1.659, 0.145];
    beam(0xb86029, [0, 1.65, 0.265], elbow, 0.114);
    beam(light, elbow, tip, 0.095);
    rod(brass, tip, [s * (reach + 0.076), 1.769, -0.34], 0.081, 0.038);
    rod(cream, tip, [0, 1.766, -0.574], 0.014, 0.014, 4);
    box(0x862f22, s * 0.061, 1.771, -0.541, 0.09, 0.12, 0.244);
    if (winch >= 5) {
      rod(
        iron,
        [s * 0.12, 1.586, -0.27],
        [s * 0.36, 1.586, -0.27],
        0.047,
        0.047,
        7,
      );
      rod(
        brass,
        [s * 0.283, 1.586, -0.27],
        [s * 0.354, 1.586, -0.27],
        0.159,
        0.159,
        10,
      );
      beam(iron, [s * 0.364, 1.586, -0.27], [s * 0.364, 1.749, -0.38], 0.041);
      rod(timber, [s * 0.364, 1.749, -0.38], [s * 0.452, 1.749, -0.38], 0.035);
    } else {
      beam(iron, [s * 0.181, 1.531, -0.522], [s * 0.11, 1.724, -0.229], 0.033);
      box(timber, s * 0.137, 1.695, -0.287, 0.041, 0.185, 0.362);
    }
    if (carriage === 5) {
      box(timber, s * 0.493, 1.22, 0.059, 0.048, 0.42, 0.69);
      box(iron, s * 0.49, 1.425, 0.059, 0.065, 0.042, 0.731);
    }
  }
  rod(cream, [0, 1.778, -0.649], [0, 1.778, 0.651], 0.049);
  rod(iron, [0, 1.778, 0.634], [0, 1.778, 0.935], 0.132, 0, 5);
}

function shed(a, v) {
  const roof = v % 6,
    trim = Math.floor(v / 6);
  const { at, plank: box, beam, pick } = a;
  box(timber, 0, 0.528, 0, 1.52, 1.053, 1.31);
  box(0x665e53, 0, 0.063, 0, 1.66, 0.126, 1.421);
  if (roof === 1 || roof === 4) {
    for (const x of [-0.723, 0.723]) {
      box(timber, x, 0.54, 0.919, 0.068, 1.08, 0.07);
      beam(bark, [x, 0.691, 0.919], [x, 1.063, 0.639], 0.05);
    }
    for (let j = -4; j <= 4; j++) {
      beam(
        pick(slate),
        [j * 0.189, 1.177, 0.698],
        [j * 0.189, 1.065, 0.999],
        0.184,
        0.067,
      );
    }
  }
  if (roof === 3 || roof === 5) {
    for (const side of [-1, 1]) {
      at(side * 0.855, 0, -0.479, 0, () => {
        a.turn(timber, 10, [
          [0, 0.138],
          [0.215, 0.168],
          [0.445, 0.142],
        ]);
        for (const y of [0.086, 0.353])
          a.turn(iron, 10, [
            [y, 0.161],
            [y + 0.034, 0.161],
          ]);
        box(iron, 0, 0.474, 0, 0.091, 0.08, 0.098);
        a.rod(iron, [0, 0.497, 0], [0, 1.102, 0], 0.032, 0.031);
      });
    }
  }
  if (trim >= 5) {
    for (const x of [-0.62, 0.62]) {
      a.rod(iron, [x, 1.201, 0.031], [x, 1.49, 0.031], 0.026, 0.026);
      a.rod(iron, [x, 1.49, 0.031], [x, 1.49, 0.198], 0.036);
    }
    const ventX = roof % 2 ? -0.32 : 0.32;
    box(dark, ventX, 1.455, -0.482, 0.196, 0.202, 0.147);
    for (let j = 0; j < 3; j++)
      box(iron, ventX, 1.485 + 0.041 * j, -0.482, 0.24, 0.024, 0.18);
  }

  for (let i = 0; i < 4; i++)
    at(0, 0, 0, (i * TAU) / 4, () => {
      const span = i % 2 ? 1.31 : 1.54,
        z = i % 2 ? 0.778 : 0.672;
      for (let j = 0; j < 8 + roof; j++)
        box(
          pick(paint),
          span * ((j + 0.5) / (8 + roof) - 0.5),
          0.558,
          z,
          span / (8 + roof) - 0.005,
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
  const pitches = 3 + (trim % 5),
    pitch = 1.68 / (2 * pitches + 1);
  for (const s of [-1, 1])
    for (let j = -pitches; j <= pitches; j++) {
      beam(
        pick(slate),
        [0, 1.579, pitch * j],
        [s * 0.952, 1.054, pitch * j],
        0.107,
        pitch + 0.004,
      );
      beam(
        0x58717a,
        [0, 1.642, pitch * (j - 0.5)],
        [s * 0.975, 1.106, pitch * (j - 0.5)],
        0.027,
        0.027,
      );
    }
  box(iron, 0, 1.604, 0, 0.152, 0.106, 1.738);
  const chimneyX = roof % 2 ? 0.382 : -0.393,
    chimneyZ = ((roof % 3) - 1) * 0.46;
  box(0x874e35, chimneyX, 1.523, chimneyZ, 0.214, 0.588, 0.263);
  box(iron, chimneyX, 1.846, chimneyZ, 0.277, 0.091, 0.318);
  if (roof === 2 || roof === 4) {
    box(iron, 0, 1.626, 0.428, 0.283, 0.16, 0.257);
    box(timber, 0, 1.756, 0.428, 0.183, 0.182, 0.204);
    box(iron, 0, 1.847, 0.428, 0.247, 0.031, 0.244);
  }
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

function silo({ turn, at, box, beam, rod }, mirror = 1) {
  at(mirror * 5.151, 0, -1.444, 0, () => {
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

function barn(a, v) {
  const swingSpec=a.controls.light?.door;
  a.leaves=[];
  const style = v % 6,
    facade = Math.floor(v / 6);
  const { at, box, beam, rod, pick, range, face } = a;
  const profile = (x) =>
    Math.abs(x) < 2.427
      ? 5.813 - Math.abs(x) * 0.3885
      : 4.87 - (Math.abs(x) - 2.427) * 1.203;
  box(0x63594e, 0, 0.196, 0, 7.872, 0.392, 5.521);
  // Staggered fieldstone sill on the visible perimeter, flush door threshold.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      a.plank(
        i % 2 ? 0x81776a : 0x6e6356,
        s * 3.926,
        0.129,
        (i - 4) * 0.59,
        0.116,
        0.258,
        0.573,
      );
    }
  }
  const door = facade % 5;
  if (door === 1 || door === 4) {
    // Hayloft landing over the central door.
    for (const x of [-1.246, 1.246])
      beam(bark, [x, swingSpec?2.88:2.165, 2.803], [x, 3.214, 3.478], 0.127, 0.146);
    for (let k = -7; k <= 7; k++)
      box(light, k * 0.204, 3.209, 3.128, 0.194, 0.078, 0.841);
    for (const x of [-1.474, 1.474]) {
      box(timber, x, 3.646, 3.416, 0.099, 0.92, 0.097);
      box(timber, x, 3.967, 3.118, 0.104, 0.118, 0.789);
    }
    for (const y of [3.57, 3.97]) box(timber, 0, y, 3.412, 3.07, 0.121, 0.082);
  }
  if (door === 2 || door === 4) {
    for (const x of [-3.527, 3.527]) {
      box(timber, x, 1.526, 3.528, 0.127, 3.052, 0.125);
      beam(iron, [x, 2.443, 3.515], [x, 3.053, 2.823], 0.1, 0.118);
      box(0x685d51, x, 0.189, 3.527, 0.272, 0.378, 0.272);
    }
    for (let j = 0; j < 28; j++) {
      const x = (j - 13.5) * 0.268;
      beam(pick(slate), [x, 3.197, 2.748], [x, 3.013, 3.687], 0.267, 0.096);
    }
  }
  if (door === 3) {
    for (const x of [-2.216, 2.216])
      for (let j = 0; j <= 2; j++) {
        box(
          timber,
          x,
          0.064 + j * 0.107,
          3.321 - j * 0.192,
          1.348,
          0.122,
          0.385,
        );
        box(
          light,
          x,
          0.128 + j * 0.107,
          3.312 - j * 0.192,
          1.392,
          0.017,
          0.392,
        );
      }
  }
  if (facade >= 5) {
    for (const x of [-2.751, 2.751]) {
      for (const sign of [-1, 1])
        box(bark, x + 0.805 * sign, 1.769, 2.937, 0.323, 1.24, 0.122);
      for (let i = -3; i <= 3; i++)
        for (const sign of [-1, 1])
          box(
            light,
            x + 0.805 * sign,
            1.769 + 0.14 * i,
            3.009,
            0.29,
            0.091,
            0.043,
          );
    }
  }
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
      const swing=swingSpec && !side;
      box(swing?0x160f0d:0x722825, 0, 1.424, 2.832, 3.33, 2.85, 0.082);
      if(swing){
        // Deep umber interior with narrow chinks of light and jamb returns.
        for(let j=-6;j<=6;j++){
          box(j%2?0x26170f:0x1c110b,j*.222,1.4,2.875,.217,2.76,.006);
          if(j%3===0)
            box(0x6b4325,j*.222+.11,1.68,2.881,.009,1.51-.09*Math.abs(j),.004);
        }
        for(const sign of [-1,1]){
          box(0x423023,sign*1.251,.71,2.897,.39,1.35,.028);
          for(const h of [.19,.59,.98,1.34])
            box(0x624323,sign*1.251,h,2.917,.41,.044,.028);
        }
        for(let j=-7;j<=7;j++)
          a.plank(j%2?0x69452a:0x75573b,j*.205,.044,3.098,.201,.086,.43);
        box(0x935d32,0,.028,3.36,3.32,.056,.14);
        for(const sign of [-1,1]){
          box(0x40240e,sign*1.58,1.38,2.889,.09,2.74,.064);
          box(0x8c5023,sign*1.49,1.38,2.881,.032,2.71,.014);
        }
      }else box(0xffb23f, 0, 1.389, 2.879, 0.19, 2.764, 0.011, true);
      for (const s of [-1, 1]) {
        const x = s * 0.831;
        windowFrame(a, s * 2.774, 1.77, 2.773, 1.056, 0.905);
        function panel({box,face,beam,rod}){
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
        }
        if(!swing)panel(a);
        else{
          const leaf=atelier(v*43+s,"barn");
          panel(leaf);
          for(const h of [.627,2.212]){
            const pin=s*swingSpec.hinge;
            leaf.rod(iron,[pin,h-.099,3.052],[pin,h+.101,3.052],.038,.038,9);
            for(let j=0;j<3;j++)
              leaf.rod(brass,[s*(1.34+j*.082),h,3.073],[s*(1.34+j*.082),h,3.088],.015,.015,6);
          }
          const mesh=leaf.finish("barn",v).children[0];
          mesh.name="door"+s;
          mesh.position.set(s*swingSpec.hinge,0,3.052);
          mesh.geometry.translate(-mesh.position.x,0,-mesh.position.z);
          a.leaves.push(mesh);
        }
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
  if (style % 2 === 0) cupola(a);
  else
    for (const z of [-1.462, 1.421]) {
      box(timber, 0, 5.978, z, 0.666, 0.557, 0.792);
      for (let side of [-1, 1])
        for (let j = 0; j < 3; j++)
          box(iron, side * 0.334, 5.927 + 0.104 * j, z, 0.063, 0.068, 0.609);
      box(iron, 0, 6.301, z, 0.789, 0.112, 0.918);
    }
  if (style < 4) silo(a, style < 2 ? 1 : -1);
  if (style >= 2)
    at(style < 4 ? 5.038 : -5.038, 0, 0, style < 4 ? 0 : Math.PI, () => {
      // Open lean-to for loaded carts and timber.
      for (const x of [-0.879, 0.879]) {
        for (const z of [-2.081, 0, 2.081]) {
          box(timber, x, 1.186, z, 0.148, 2.372, 0.143);
          box(0x7d7467, x, 0.215, z, 0.226, 0.43, 0.222);
        }
        box(light, x, 2.254, 0, 0.198, 0.144, 4.407);
      }
      for (let j = -9; j <= 9; j++) {
        const z = j * 0.247;
        beam(pick(slate), [-1.214, 2.834, z], [1.221, 2.341, z], 0.125, 0.249);
      }
      for (const z of [-2.081, 0, 2.081])
        beam(timber, [-0.879, 2.31, z], [-0.879, 2.711, z], 0.139, 0.169);
      for (let j = -5; j <= 5; j++)
        rod(
          timber,
          [-0.924, 0.14, 0.339 * j],
          [0.926, 0.14, 0.339 * j],
          0.137,
          0.13,
          7,
        );
    });
  // The old brass apple is visible from the approach, above all four
  // porch configurations. Seat its fittings in the actual timber gable.
  box(timber, 0, 5.153, 2.816, 1.31, 0.46, 0.144);
  for (const x of [-0.54, 0.54])
    rod(brass, [x, 5.154, 2.87], [x, 5.154, 2.934], 0.042, 0.03, 6);
  const badge = [
    [0, -0.19], [0.13, -0.24], [0.23, -0.19], [0.31, 0.04],
    [0.27, 0.17], [0.16, 0.23], [0, 0.17], [-0.16, 0.23],
    [-0.27, 0.17], [-0.31, 0.04], [-0.23, -0.19], [-0.13, -0.24],
  ].map(([x, y]) => [x, y + 5.125, 2.91]);
  for (let i = 0; i < badge.length; i++) {
    const p = badge[i], q = badge[(i + 1) % badge.length];
    face(0xffb33e, [0, 5.156, 3.046], p, q, null, true);
    face(brass, p, [p[0], p[1], 2.88], [q[0], q[1], 2.88], q);
  }
  beam(brass, [0, 5.274, 2.94], [-0.071, 5.49, 2.94], 0.046, 0.068);
  face(0xa3b95e, [0, 5.34, 2.94], [0.19, 5.33, 2.94],
       [0.32, 5.47, 2.94], [0.14, 5.477, 2.94]);
  // Fieldstone blocks support the door jambs without raising the crossing.
  for (const side of [-1, 1]) {
    box(0x857869, side * 1.79, 0.152, 2.984, 0.41, 0.304, 0.469);
    box(0xb1a68a, side * 1.79, 0.332, 2.984, 0.437, 0.062, 0.48);
  }
}

const columns = {
  barn: 6,
  tree: 10,
  pine: 6,
  fence: 7,
  pumpkin: 10,
  stone: 6,
  crate: 5,
  lantern: 5,
  heart: 5,
  shed: 6,
  turret: 6,
  barricade: 7,
};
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
// Each crossing has permanent banks and water. The deck is erected in place.
// Run coordinates are rotated onto the east-west axis by the renderer.
function crossing(v) {
  const bank = atelier(4919 * (v + 1), "ford"),
    deck = atelier(1709 * (v + 1), "deck"),
    channel = atelier(3671 * (v + 1), "water");
  const row = [];
  for (let j = 0; j <= 32; j++) {
    const z = j * 0.2 - 3.2,
      r =
        (0.83 + bank.range(-0.06, 0.06)) *
        Math.min(1, 0.13 + Math.sin((j * Math.PI) / 32) * 2.7);
    const x = 0.11 * Math.sin(z * (1.35 + v * 0.051));
    const line = [x - r, x - r * 0.75, x + r * 0.75, x + r];
    row.push(line.map((q, i) => [q, 0.034 + 0.004 * Math.cos(4 * z + i), z]));
    if (j)
      for (let i = 0; i < 3; i++)
        channel.face(
          [0x76afa0, 0x346572, 0x699a96][i],
          row[j - 1][i],
          row[j][i],
          row[j][i + 1],
          row[j - 1][i + 1],
        );
    for (const side of [-1, 1]) {
      if (Math.abs(z) < 0.8) continue;
      const a = x + r * side,
        rad = bank.range(0.07, 0.21);
      bank.at(a, 0, z, bank.range(-0.45, 0.45), () =>
        bank.turn(bank.pick([0x746854, 0x545040, 0x645443]), 7, [
          [0, rad],
          [rad * 0.48, rad * 0.95],
          [rad * 0.77, rad * 0.6],
        ]),
      );
      if (j % 3 === v % 3)
        for (let i = -2; i <= 2; i++)
          bank.rod(
            0x737342,
            [a, 0, z],
            [a + 0.056 * i, bank.range(0.19, 0.45), z + i * 0.025],
            0.018,
            0.004,
            4,
          );
    }
  }
  const n = 8 + (v % 4),
    w = 2.6 / n;
  for (const s of [-1, 1]) {
    deck.box(bark, 0, 0.058, 0.47 * s, 2.56, 0.11, 0.12);
    for (const k of [-1, 1]) {
      const x = 1.08 * s,
        z = k * 0.71,
        h = 0.42 + 0.053 * (v % 5);
      deck.rod(timber, [x, 0, z], [x, h, z], 0.092, 0.072, 8);
      deck.rod(iron, [x, h - 0.08, z], [x, h - 0.03, z], 0.081, 0.081, 8);
    }
    deck.beam(timber, [-1.07, 0.33, 0.71 * s], [1.07, 0.33, 0.71 * s], 0.061);
  }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * w - 1.3;
    deck.at(x, 0, 0, deck.range(-0.018, 0.018), () => {
      deck.plank(
        deck.pick([light, timber, 0x926d4f]),
        0,
        0.139,
        0,
        w - 0.018,
        0.078,
        deck.range(1.27, 1.38),
      );
      for (const k of [-1, 1])
        deck.rod(
          iron,
          [0, 0.178, 0.47 * k],
          [0, 0.192, 0.47 * k],
          0.029,
          0.023,
          7,
        );
    });
  }
  // Flush wedge approaches. Geometry and path sampler use the same run/rise.
  for (const side of [-1, 1])
    deck.at(0, 0, 0, side === 1 ? 0 : Math.PI, () => {
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.24 - 0.118,
          b = i * 0.24 + 0.118;
        const p = [1.295, 0.178, a],
          q = [1.295, 0.178, b],
          r = [1.62, 0, b],
          t = [1.62, 0, a];
        const u = [1.295, 0, a],
          w = [1.295, 0, b];
        deck.face(i % 2 ? light : timber, p, q, r, t);
        deck.face(bark, p, t, u);
        deck.face(bark, w, r, q);
        deck.face(timber, p, u, w, q);
        deck.face(bark, u, t, r, w);
      }
    });
  const g = bank.finish("ford", v),
    water = channel.finish("water", v).children[0];
  water.material = streamWater;
  water.castShadow = false;
  g.add(water, deck.finish("deck", v).children[0]);
  g.userData.recipe = ["ford", n, v % 5];
  return g;
}

export function scenery(kind, variant = 0, controls = {}) {
  if (kind === "ford") return crossing(variant);
  if (!Object.hasOwn(producers, kind))
    throw new RangeError("Unknown orchard scenery: " + kind);
  const index = Math.abs(Math.trunc(Number(variant) || 0)) >>> 0;
  const a = atelier(Math.imul(index + 27, 3947), kind, controls);
  producers[kind](a, index);
  const group = a.finish(kind, index);
  if(a.leaves?.length)group.add(...a.leaves);
  group.userData.recipe =
    kind === "tree"
      ? [treeForms[index % 10][0], treeAges[Math.floor(index / 10) % 10][0]]
      : [kind, index % columns[kind], Math.floor(index / columns[kind])];
  return group;
}
