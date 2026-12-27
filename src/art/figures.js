import * as T from "../vendor/three.js";

// Orchard actors are authored in metres, feet at the origin, looking down +Z.
// Each moving piece is a single indexed surface, including its trim and stitches.
const { sin, cos, PI } = Math;
const tau = PI * 2;
const sides = [-1, 1];
const ink = 0x281b2a,
  bark = 0x603527,
  toast = 0xcf7737,
  brass = 0xfdb144;
const bone = 0xffe2a6,
  boot = 0x53322c,
  charcoal = 0x292139;
const prototypes = new Map();
const skinMaterial = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.81,
});
const wounded = skinMaterial.clone();
wounded.emissive.set(0xff5429);
wounded.emissiveIntensity = 0.86;
const fire = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

class Surface {
  pos = [];
  col = [];
  tri = [];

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
        this.pos.push(...evaluate(row, a));
        const k =
          (0.72 + (0.28 * row) / (count - 1)) * (1 + facet * sin(i * 12.1));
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
        return [
          x + w * bend(sin(a)),
          y + (warp?.(j, a) || 0),
          z + d * bend(cos(a)),
        ];
      },
      0.065,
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
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = mat !== fire;
    mesh.receiveShadow = mat !== fire;
    return mesh;
  }
}

function sprout(s, x, y, z, scale) {
  s.cord(
    bark,
    [
      [x, y, z],
      [x - 0.034 * scale, y + 0.13 * scale, z],
    ],
    0.019 * scale,
  );
  for (const side of sides) {
    s.oval(
      side > 0 ? 0x93c745 : 0x509338,
      x + side * 0.055 * scale,
      y + (0.128 + side * 0.028) * scale,
      z,
      0.115 * scale,
      0.043 * scale,
      0.037 * scale,
      side * 0.63,
      7,
      4,
    );
  }
}

function straw(s, hand) {
  const straw = hand ? 0xc57a41 : 0xf6b94c;
  // Rolled, pinched brim with an asymmetric curl, a woven band and an apple pin.
  const curl = (j, a) =>
    (0.023 * cos(a * 2 + 0.7) - 0.019 * cos(a) - 0.013 * sin(a * 4)) *
    (j > 0 && j < 4 ? 1 : 0.25);
  s.loft(
    0xb96b2f,
    [
      [0.452, 0.239, 0.23],
      [0.481, 0.452, 0.401],
      [0.523, 0.48, 0.42],
      [0.538, 0.45, 0.405],
      [0.515, 0.24, 0.221],
    ],
    24,
    1,
    curl,
  );
  s.loft(
    straw,
    [
      [0.481, 0.245, 0.232],
      [0.513, 0.487, 0.425],
      [0.537, 0.483, 0.423],
      [0.546, 0.445, 0.402],
      [0.543, 0.266, 0.246],
      [0.65, 0.237, 0.218, -0.021],
      [0.709, 0.186, 0.152, -0.033],
      [0.722, 0.118, 0.088, -0.025],
    ],
    24,
    0.93,
    curl,
  );
  s.loft(
    hand ? 0x2c674c : 0xb03a25,
    [
      [0.528, 0.273, 0.252],
      [0.592, 0.267, 0.244, -0.009],
    ],
    20,
    0.96,
  );
  // Braided stitching follows the curve of the brim. The top remains
  // legible when the gameplay camera looks down on the keeper.
  const edge = (a) => [
    Math.sign(sin(a)) * 0.417 * Math.pow(Math.abs(sin(a)), 0.93),
    0.549 + curl(3, a) * 0.89,
    Math.sign(cos(a)) * 0.377 * Math.pow(Math.abs(cos(a)), 0.93),
  ];
  for (let i = 0; i < 28; i++) {
    const a = (tau * i) / 28;
    s.cord(0xb3682e, [edge(a), edge(a + 0.15)], 0.006, 4);
  }
  for (const y of [0.615, 0.66]) {
    const k = (y - 0.615) / 0.045;
    s.loft(
      0xd08832,
      [
        [y, 0.251 - k * 0.016, 0.233 - k * 0.02, -0.014 - k * 0.007],
        [y + 0.009, 0.252 - k * 0.017, 0.234 - k * 0.021, -0.015 - k * 0.007],
      ],
      24,
      0.93,
    );
  }
  s.oval(
    hand ? 0x8c5027 : 0xe4a141,
    -0.024,
    0.72,
    0,
    0.101,
    0.011,
    0.075,
    0,
    11,
    3,
  );
  for (let i = 0; i < 3; i++) {
    s.cord(
      0xffdc75,
      [
        [0.196, 0.558, 0.155],
        [0.3 + i * 0.026, 0.693 - i * 0.031, 0.13],
        [0.33 + i * 0.031, 0.757 - i * 0.044, 0.145],
      ],
      0.008,
    );
    s.oval(
      bone,
      0.327 + i * 0.032,
      0.735 - i * 0.042,
      0.142,
      0.017,
      0.053,
      0.019,
      -0.65 - i * 0.18,
      6,
      3,
    );
  }
  s.oval(0xe94723, 0.204, 0.573, 0.17, 0.056, 0.055, 0.05);
  sprout(s, 0.202, 0.606, 0.176, 0.41);
}

function crown(s) {
  // Gnarled antlers with fruit blight, growing through a split brass crown.
  for (const a of sides) {
    s.cord(bark, [
      [0.14 * a, 0.42, 0, 0.08],
      [0.278 * a, 0.562, -0.046, 0.063],
      [0.349 * a, 0.615, -0.096, 0.039],
      [0.365 * a, 0.775, -0.063, 0.008],
    ]);
    s.cord(0x87532b, [
      [0.333 * a, 0.603, -0.085, 0.044],
      [0.437 * a, 0.639, -0.055, 0.025],
      [0.499 * a, 0.744, -0.048, 0.003],
    ]);
    s.cord(0x67412a, [
      [0.365 * a, 0.676, -0.08, 0.022],
      [0.308 * a, 0.732, -0.05, 0.004],
    ]);
    s.oval(0xd54525, 0.444 * a, 0.609, -0.051, 0.043, 0.048, 0.045);
  }
  s.loft(
    0xbf6723,
    [
      [0.467, 0.234, 0.218],
      [0.5, 0.26, 0.241],
      [0.54, 0.254, 0.236],
    ],
    12,
  );
  s.loft(
    brass,
    [
      [0.487, 0.252, 0.249],
      [0.542, 0.26, 0.246],
      [0.567, 0.274, 0.259],
      [0.58, 0.284, 0.268],
      [0.58, 0.258, 0.242],
      [0.546, 0.229, 0.208],
    ],
    12,
    1,
    (j, a) => (j === 3 || j === 4 ? 0.16 * Math.pow(cos(3 * a), 2) : 0),
  );
  s.oval(0x8c213a, 0, 0.6, 0, 0.205, 0.115, 0.191, 0, 12, 5);
  sprout(s, 0, 0.69, 0, 0.49);
  for (const a of [-1.045, 0, 1.045, 2.09, -2.09, PI]) {
    s.oval(
      0x8e2a23,
      sin(a) * 0.269,
      0.555,
      cos(a) * 0.253,
      0.038,
      0.065,
      0.038,
    );
    s.oval(
      bone,
      sin(a) * 0.284,
      0.741,
      cos(a) * 0.268,
      0.025,
      0.026,
      0.026,
      0,
      6,
      3,
    );
  }
}

function makeHead(p) {
  const { enemy, hand, runner, brute, king, skin, hair } = p;
  const s = new Surface(),
    eyes = new Surface();
  s.loft(
    skin,
    [
      [0.008, 0.102, 0.105, 0, 0.027],
      [0.062, 0.199, 0.178, 0, 0.036],
      [0.17, 0.25, 0.215, 0, 0.026],
      [0.335, 0.265, 0.225, 0, 0.009],
      [0.451, 0.24, 0.212],
      [0.54, 0.188, 0.18],
      [0.578, 0.076, 0.09],
    ],
    14,
    0.83,
  );
  for (const a of sides) {
    s.oval(skin, 0.25 * a, 0.205, -0.003, 0.069, 0.091, 0.051, -a * 0.2);
    s.oval(
      enemy ? 0x37533c : 0xc46748,
      0.269 * a,
      0.205,
      0.034,
      0.034,
      0.051,
      0.02,
      -a * 0.2,
      6,
      4,
    );
    if (!enemy || a === 1) {
      s.oval(hair, 0.209 * a, 0.335, -0.056, 0.074, 0.165, 0.141, -0.05 * a);
      s.oval(hair, 0.167 * a, 0.256, -0.157, 0.104, 0.127, 0.101, -0.61 * a);
    }
    const ex = a * 0.113,
      ey = 0.273 + (enemy ? a * 0.015 : 0);
    s.oval(
      enemy ? 0x243238 : 0x6f3227,
      ex,
      ey,
      0.217,
      enemy ? 0.086 : 0.047,
      enemy ? 0.082 : 0.064,
      0.027,
      -a * 0.28,
    );
    if (enemy) {
      eyes.oval(
        king ? 0xffbd25 : 0xbeff3b,
        ex,
        ey,
        0.243,
        0.051,
        0.045,
        0.021,
        a * 0.35,
      );
      eyes.oval(0xffffac, ex, ey + 0.011, 0.261, 0.023, 0.024, 0.007, 0, 6, 3);
    } else {
      eyes.oval(ink, ex, ey, 0.237, 0.033, 0.05, 0.013);
      eyes.oval(
        0xfff9dc,
        ex - 0.012,
        ey + 0.019,
        0.251,
        0.011,
        0.015,
        0.006,
        0,
        6,
        3,
      );
      s.oval(
        0xe77955,
        0.158 * a,
        0.204,
        0.203,
        0.047,
        0.022,
        0.013,
        -a * 0.2,
        7,
        4,
      );
    }
    s.cord(enemy ? 0x394637 : hair, [
      [a * 0.047, ey + (enemy ? 0.035 : 0.07), 0.235, 0.026],
      [a * 0.137, ey + 0.086, 0.215, 0.031],
      [a * 0.194, ey + 0.086, 0.18, 0.008],
    ]);
  }
  s.oval(enemy ? 0x3b573c : 0xff9965, 0, 0.196, 0.247, 0.051, 0.044, 0.046);
  s.oval(ink, 0, 0.111, 0.213, 0.111, 0.052, 0.03, enemy ? -0.105 : 0.06);
  if (enemy) {
    for (let i = -2; i <= 2; i++) {
      if (i === 1) continue;
      s.oval(
        0xe9da91,
        i * 0.038,
        0.119 - i * 0.003 + (i === 0 ? -0.04 : 0.005),
        0.24,
        0.017,
        0.025,
        0.01,
        i * 0.13,
        6,
        3,
      );
    }
    s.cord(
      0x475b40,
      [
        [0.085, 0.446, 0.19],
        [0.145, 0.399, 0.183],
        [0.192, 0.35, 0.157],
      ],
      0.009,
    );
    for (let i = 0; i < 3; i++)
      s.cord(
        bone,
        [
          [0.093 + i * 0.03, 0.408 - i * 0.021, 0.211 - i * 0.008],
          [0.124 + i * 0.03, 0.449 - i * 0.021, 0.189 - i * 0.008],
        ],
        0.006,
      );
    if (king) crown(s);
    else if (runner) {
      for (let i = -2; i <= 2; i++)
        s.oval(
          i % 2 ? 0xb8391f : 0xff7924,
          0,
          0.58 - 0.017 * i * i,
          i * 0.081,
          0.059,
          0.125,
          0.053,
          -0.2 * i,
          7,
          4,
        );
    } else {
      s.loft(
        brute ? 0x923229 : 0x604337,
        [
          [0.417, 0.266, 0.244],
          [0.473, 0.263, 0.24],
          [0.536, 0.244, 0.233],
          [0.588, 0.176, 0.17, -0.016],
          [0.612, 0.086, 0.083, -0.031],
        ],
        12,
        0.9,
        (j, a) => 0.031 * sin(a),
      );
      s.oval(
        brute ? 0xd95c27 : 0x975531,
        -0.064,
        0.496,
        0.135,
        0.259,
        0.03,
        0.203,
        0.115,
        12,
        4,
      );
      s.loft(
        brute ? 0x752824 : 0x402f2c,
        [
          [0.433, 0.269, 0.247],
          [0.472, 0.268, 0.246],
        ],
        12,
        0.9,
        (j, a) => 0.031 * sin(a),
      );
      for (const a of sides) {
        s.cord(
          0xc8834b,
          [
            [0.21 * a, 0.492, 0.131],
            [0.166 * a, 0.549, 0.141],
            [0.124 * a, 0.579, 0.124],
            [0.04 * a, 0.613, 0.064],
          ],
          0.008,
          4,
        );
        s.cord(
          0xc8834b,
          [
            [0.21 * a, 0.492, -0.131],
            [0.166 * a, 0.549, -0.141],
            [0.124 * a, 0.579, -0.124],
            [0.04 * a, 0.613, -0.064],
          ],
          0.008,
          4,
        );
      }
      s.oval(
        brute ? 0xd95c27 : 0xaa7143,
        -0.031,
        0.611,
        0,
        0.052,
        0.023,
        0.047,
        0,
        6,
        3,
      );
      sprout(s, -0.032, 0.602, 0, brute ? 0.65 : 0.88);
    }
  } else {
    s.oval(hair, 0, 0.324, -0.135, 0.226, 0.177, 0.123);
    for (let i = -2; i <= 2; i++) {
      s.oval(
        hair,
        i * 0.073,
        0.207 + 0.008 * Math.abs(i),
        -0.202 + 0.011 * i * i,
        0.068,
        0.104,
        0.049,
        0.28,
        7,
        4,
      );
    }
    s.oval(hair, -0.115, 0.443, 0.177, 0.142, 0.063, 0.059, 0.25);
    s.oval(bone, 0.002, 0.118, 0.242, 0.07, 0.017, 0.006, 0.065);
    if (!hand) {
      for (const a of sides)
        s.oval(hair, 0.068 * a, 0.15, 0.249, 0.084, 0.033, 0.027, -a * 0.255);
      s.oval(hair, 0, 0.035, 0.18, 0.073, 0.045, 0.032);
    } else {
      for (let i = 0; i < 3; i++)
        s.oval(
          hair,
          i % 2 ? 0.065 : 0.103,
          0.23 - i * 0.1,
          -0.238,
          0.086,
          0.099,
          0.08,
        );
    }
    straw(s, hand);
  }
  const head = s.finish("head");
  const glow = eyes.finish("eyes", fire);
  head.add(glow);
  head.position.y = 0.534;
  if (brute) head.scale.setScalar(0.94);
  return head;
}

function makeBody(p) {
  const { enemy, king, brute, shirt, cloth, trim } = p;
  const s = new Surface();
  s.oval(p.skin, 0, 0.55, -0.015, 0.116, 0.121, 0.114);
  s.loft(
    shirt,
    [
      [0.153, 0.206, 0.142],
      [0.207, 0.249, 0.167],
      [0.368, 0.243, 0.142],
      [0.449, 0.257, 0.139],
      [0.505, 0.16, 0.118],
      [0.56, 0.112, 0.102],
    ],
    12,
    0.82,
  );
  s.loft(
    cloth,
    [
      [-0.042, 0.191, 0.127],
      [0.059, 0.228, 0.151],
      [0.186, 0.259, 0.176],
      [0.212, 0.259, 0.176],
    ],
    14,
    0.82,
  );
  s.loft(
    boot,
    [
      [0.112, 0.262, 0.181],
      [0.172, 0.264, 0.184],
    ],
    14,
    0.82,
  );
  s.oval(brass, 0, 0.145, 0.191, 0.061, 0.037, 0.019);
  s.oval(boot, 0.213, 0.121, 0.096, 0.078, 0.084, 0.074);
  s.oval(toast, 0.214, 0.151, 0.111, 0.078, 0.047, 0.069);
  s.oval(brass, 0.224, 0.132, 0.177, 0.018, 0.018, 0.012, 0, 6, 3);
  if (enemy) {
    // Patched coat tails and an off-centre leather harness.
    for (let i = -2; i <= 2; i++) {
      s.cord(shirt, [
        [i * 0.066, 0.243, -0.104, 0.084],
        [i * 0.078, 0.05, -0.149, 0.074],
        [i * 0.091, -0.091 - (i % 2) * 0.049, -0.206, 0.008],
      ]);
    }
    s.cord(
      boot,
      [
        [-0.208, 0.455, 0.091],
        [-0.104, 0.366, 0.155],
        [0.007, 0.296, 0.17],
        [0.145, 0.209, 0.144],
        [0.226, 0.188, 0.083],
      ],
      0.046,
      7,
    );
    s.oval(brass, -0.03, 0.33, 0.2, 0.037, 0.034, 0.02, 0, 7, 4);
    for (let i = 0; i < 3; i++)
      s.cord(0x54252f, [
        [0.083 + i * 0.035, 0.365, 0.152 - i * 0.012, 0.007],
        [0.051 + i * 0.035, 0.296, 0.17 - i * 0.009, 0.014],
      ]);
  } else {
    s.loft(
      cloth,
      [
        [0.182, 0.184, 0.041, 0, 0.134],
        [0.338, 0.164, 0.029, 0, 0.132],
        [0.373, 0.156, 0.032, 0, 0.127],
      ],
      10,
      0.39,
    );
    s.loft(
      0x557793,
      [
        [0.208, 0.074, 0.019, 0, 0.168],
        [0.281, 0.088, 0.02, 0, 0.168],
        [0.304, 0.09, 0.021, 0, 0.17],
      ],
      8,
      0.45,
    );
    for (const a of sides) {
      s.cord(
        cloth,
        [
          [a * 0.113, 0.195, -0.129],
          [a * 0.158, 0.423, -0.109],
          [a * 0.149, 0.483, -0.032],
          [a * 0.151, 0.467, 0.09],
          [a * 0.122, 0.334, 0.145],
        ],
        0.04,
        7,
      );
      s.oval(brass, a * 0.122, 0.343, 0.18, 0.026, 0.027, 0.013, 0, 7, 4);
    }
    s.oval(0xe94529, 0, 0.25, 0.186, 0.032, 0.032, 0.014, 0, 6, 4);
    s.oval(0xb7db4d, 0.019, 0.284, 0.191, 0.026, 0.011, 0.008, 0.47, 6, 3);
  }
  if (king) {
    s.loft(
      0x6e2047,
      [
        [-0.32, 0.394, 0.075, 0, -0.312],
        [0.005, 0.334, 0.103, 0, -0.239],
        [0.376, 0.297, 0.119, 0, -0.16],
        [0.513, 0.226, 0.116, 0, -0.117],
      ],
      14,
      0.75,
      (j, a) => (j === 0 ? 0.057 * cos(a * 6) : 0),
    );
    for (const a of sides)
      s.cord(
        brass,
        [
          [0.225 * a, 0.461, -0.073],
          [0.18 * a, 0.406, 0.109],
          [0.101 * a, 0.367, 0.147],
          [0, 0.348, 0.176],
        ],
        0.02,
      );
    s.oval(0xde391f, 0, 0.344, 0.194, 0.042, 0.062, 0.029);
    // A matching harvest crest on the back identifies the king from either lane.
    for (const a of sides) {
      s.cord(
        brass,
        [
          [0, 0.209, -0.315],
          [a * 0.089, 0.237, -0.302],
          [a * 0.153, 0.165, -0.307],
          [a * 0.091, 0.011, -0.34],
          [0, 0.038, -0.344],
        ],
        0.018,
      );
      s.cord(
        0xb34c44,
        [
          [a * 0.17, 0.406, -0.251],
          [a * 0.214, 0.151, -0.298],
          [a * 0.27, -0.26, -0.365],
        ],
        0.013,
      );
    }
    s.cord(
      brass,
      [
        [0, 0.21, -0.312],
        [-0.019, 0.293, -0.294],
        [-0.061, 0.334, -0.286],
      ],
      0.013,
    );
    s.oval(brass, 0.054, 0.297, -0.294, 0.073, 0.026, 0.018, 0.49);
  }
  if (!enemy || king) {
    s.loft(
      trim,
      [
        [0.407, 0.157, 0.162],
        [0.464, 0.219, 0.183],
        [0.51, 0.215, 0.18],
        [0.561, 0.184, 0.141],
      ],
      14,
      0.89,
      (j, a) => 0.027 * sin(a + 0.31 * j) - 0.034 * cos(a),
    );
    s.oval(trim, 0.202, 0.467, -0.066, 0.079, 0.082, 0.068);
    s.cord(trim, [
      [0.228, 0.461, -0.098, 0.068],
      [0.247, 0.393, -0.201, 0.073],
      [0.276, 0.246, -0.295, 0.061],
      [0.348, 0.21, -0.32, 0.009],
    ]);
    s.cord(trim, [
      [0.21, 0.49, -0.082, 0.056],
      [0.323, 0.441, -0.207, 0.051],
      [0.405, 0.395, -0.277, 0.014],
    ]);
  }
  if (brute)
    s.loft(
      boot,
      [
        [0.457, 0.179, 0.15],
        [0.511, 0.191, 0.15],
      ],
      12,
    );
  return s.finish("body");
}

function makeLeg(p, a) {
  const s = new Surface();
  s.loft(
    p.cloth,
    [
      [-0.399, 0.081, 0.084],
      [-0.295, 0.099, 0.096, 0, 0.024],
      [-0.24, 0.097, 0.103, 0, 0.016],
      [-0.139, 0.104, 0.108],
      [0.019, 0.112, 0.112],
    ],
    9,
    0.8,
  );
  if (a > 0) {
    s.oval(
      p.enemy ? 0x67473d : 0x62799a,
      0.022,
      -0.249,
      0.103,
      0.066,
      0.066,
      0.023,
      -0.21,
    );
    for (let i = 0; i < 3; i++)
      s.cord(
        bone,
        [
          [-0.009 + i * 0.027, -0.287, 0.12],
          [0.001 + i * 0.027, -0.272, 0.128],
        ],
        0.005,
        4,
      );
  }
  s.loft(
    boot,
    [
      [-0.517, 0.114, 0.156, 0, 0.039],
      [-0.458, 0.118, 0.157, 0, 0.039],
      [-0.414, 0.1, 0.112, 0, 0.015],
      [-0.35, 0.098, 0.088],
      [-0.32, 0.108, 0.09],
    ],
    10,
    0.64,
  );
  s.loft(
    ink,
    [
      [-0.571, 0.116, 0.158, 0, 0.039],
      [-0.512, 0.122, 0.167, 0, 0.039],
    ],
    10,
    0.58,
  );
  s.loft(
    p.enemy ? 0x6d4136 : toast,
    [
      [-0.364, 0.105, 0.096],
      [-0.326, 0.114, 0.1],
      [-0.301, 0.106, 0.101],
    ],
    10,
    0.71,
  );
  for (let i = 0; i < 2; i++)
    s.cord(
      0xad6d42,
      [
        [-0.053, -0.438 + i * 0.043, 0.139 - i * 0.037],
        [0, -0.431 + i * 0.043, 0.153 - i * 0.043],
        [0.053, -0.441 + i * 0.043, 0.137 - i * 0.037],
      ],
      0.009,
    );
  const leg = s.finish("leg" + a);
  leg.position.x = a * 0.12;
  return leg;
}

function makeTool(type) {
  const s = new Surface();
  if (type === "branch") {
    s.cord(
      0x965224,
      [
        [0, -0.207, 0, 0.046],
        [0.009, 0.118, 0, 0.038],
        [-0.022, 0.283, 0, 0.048],
        [0.019, 0.523, 0, 0.074],
        [-0.01, 0.697, 0, 0.097],
        [-0.035, 0.754, 0, 0.066],
      ],
      9,
    );
    s.cord(
      0xf1c275,
      [
        [-0.035, 0.754, 0, 0.065],
        [-0.041, 0.762, 0, 0.063],
      ],
      0.06,
      9,
    );
    s.cord(0x88502c, [
      [0.01, 0.436, 0, 0.05],
      [0.1, 0.536, 0, 0.045],
      [0.136, 0.633, 0, 0.026],
    ]);
    s.oval(0x85b230, 0.169, 0.62, 0, 0.071, 0.031, 0.036, 0.58);
    s.cord(
      0xd89247,
      [
        [-0.057, 0.439, 0.021],
        [-0.035, 0.549, 0.053],
        [-0.042, 0.626, 0.071],
        [-0.071, 0.69, 0.073],
      ],
      0.009,
      4,
    );
  } else {
    s.cord(
      0x95502b,
      [
        [0, -0.228, 0, 0.05],
        [0, 0.229, 0, 0.039],
        [-0.009, 0.592, 0, 0.035],
        [0, 0.818, 0, 0.043],
      ],
      0.043,
      9,
    );
    s.loft(
      0x485163,
      [
        [0.575, 0.062, 0.062],
        [0.717, 0.071, 0.068],
        [0.803, 0.063, 0.066],
      ],
      8,
      0.64,
    );
    if (type === "axe") {
      s.loft(
        0x68758a,
        [
          [0.522, 0.053, 0.022, -0.237],
          [0.61, 0.142, 0.044, -0.141],
          [0.676, 0.216, 0.065, -0.091],
          [0.779, 0.215, 0.058, -0.086],
          [0.843, 0.109, 0.031, -0.216],
        ],
        8,
        0.41,
      );
      s.loft(
        0xd4e5d7,
        [
          [0.515, 0.031, 0.012, -0.267],
          [0.6, 0.038, 0.021, -0.302],
          [0.76, 0.029, 0.018, -0.303],
          [0.846, 0.017, 0.009, -0.316],
        ],
        8,
        0.33,
      );
    } else {
      // A crescent forged as a narrow double-bevel strip.
      const curve = [
        [0.062, 0.776, 0.044],
        [-0.132, 0.804, 0.063],
        [-0.324, 0.752, 0.069],
        [-0.482, 0.639, 0.052],
        [-0.609, 0.489, 0.032],
        [-0.701, 0.291, 0.001],
      ];
      for (const [color, shift] of [
        [0x7387a3, false],
        [0xe3ecdc, true],
      ]) {
        s.rings(color, 6, curve.length, (j, a) => {
          const [x, y, w] = curve[j],
            phi = j * 0.248;
          const h = shift ? w * (0.35 * cos(a) - 0.9) : w * cos(a);
          return [
            x - sin(phi) * h,
            y + cos(phi) * h,
            -w * (shift ? 0.23 : 0.4) * sin(a),
          ];
        });
      }
    }
    for (let i = 0; i < 2; i++)
      s.loft(
        brass,
        [
          [0.59 + i * 0.147, 0.072, 0.069],
          [0.623 + i * 0.147, 0.072, 0.069],
        ],
        8,
      );
  }
  for (let i = 0; i < 4; i++)
    s.loft(
      i % 2 ? 0x6b3025 : 0xbf6738,
      [
        [-0.16 + i * 0.049, 0.048, 0.05],
        [-0.116 + i * 0.049, 0.05, 0.051],
      ],
      8,
    );
  return s.finish(type);
}

function makeArm(p, a) {
  const s = new Surface();
  const { enemy, shirt, skin, brute, king } = p;
  const glove = enemy ? skin : 0xb96627;
  s.loft(
    shirt,
    [
      [-0.247, 0.08, 0.085],
      [-0.139, 0.104, 0.109],
      [-0.006, 0.12, 0.118],
      [0.064, 0.098, 0.094],
      [0.086, 0.061, 0.061],
    ],
    10,
  );
  s.loft(
    enemy ? p.cloth : 0xf5b960,
    [
      [-0.244, 0.099, 0.098],
      [-0.217, 0.112, 0.11],
      [-0.163, 0.106, 0.103],
    ],
    10,
    0.87,
    (j, b) => (enemy && j === 0 ? 0.035 * cos(4 * b) : 0),
  );
  if (brute || king) {
    s.loft(
      brute ? 0x7c4632 : 0xac5526,
      [
        [-0.122, 0.134, 0.144],
        [0.006, 0.173, 0.165],
        [0.105, 0.132, 0.127],
        [0.144, 0.073, 0.074],
      ],
      9,
      0.84,
    );
    s.loft(
      king ? brass : 0x667078,
      [
        [-0.073, 0.158, 0.163],
        [-0.025, 0.17, 0.173],
      ],
      9,
      0.84,
    );
    for (let i = -1; i <= 1; i++)
      s.cord(bone, [
        [a * 0.058, 0.083, i * 0.084, 0.046],
        [a * 0.138, 0.221 - 0.041 * Math.abs(i), i * 0.139, 0.004],
      ]);
  }
  s.cord(
    skin,
    [
      [0, -0.218, 0, 0.073],
      [0, -0.271, 0.02, 0.085],
      [0, -0.385, 0.068, 0.06],
    ],
    0.07,
    8,
  );
  if (!enemy || brute)
    s.loft(
      boot,
      [
        [-0.387, 0.089, 0.085, 0, 0.069],
        [-0.32, 0.093, 0.091, 0, 0.046],
      ],
      8,
    );
  s.oval(glove, 0, -0.43, 0.084, 0.087, 0.106, 0.087);
  s.oval(glove, -a * 0.068, -0.408, 0.124, 0.047, 0.06, 0.046, a * 0.47);
  for (let i = -1; i <= 1; i++) {
    const length = enemy ? 0.101 : 0.051;
    s.oval(
      glove,
      i * 0.043,
      enemy ? -0.508 : -0.447,
      0.123,
      0.031,
      length,
      0.047,
      -i * 0.088,
      6,
      4,
    );
    if (enemy)
      s.oval(0x4d5c35, i * 0.051, -0.579, 0.152, 0.019, 0.039, 0.015, 0, 5, 3);
  }
  const arm = s.finish("arm" + a);
  arm.position.set(a * 0.269, 0.398, 0);
  if (a === -1 && !enemy) {
    const grip = new T.Group();
    grip.name = "grip";
    grip.position.set(0, -0.432, 0.084);
    grip.add(makeTool("branch"), makeTool("axe"), makeTool("scythe"));
    arm.add(grip);
  }
  return arm;
}

const costumes = {
  keeper: [0xffb063, 0x6c3321, 0xe69439, 0x2d5370, 0xe13924],
  hand: [0xa96542, 0x361b25, 0xa3c951, 0x31555b, 0xffbe48],
  walker: [0x77ad69, 0x2b3931, 0x834351, 0x36405a, 0xb76f36],
  runner: [0xa5be54, 0x364329, 0xaa502f, 0x40374f, 0x78383c],
  brute: [0x638f55, 0x323843, 0x425978, 0x3d3651, 0xbc5c32],
  king: [0x6f9f73, 0x412639, 0x764073, 0x3b2d56, 0xe2a640],
};

function sculpt(kind, variant) {
  const [skin, hair, shirt, cloth, trim] = costumes[kind];
  const p = {
    kind,
    variant,
    skin,
    hair,
    shirt,
    cloth,
    trim,
    enemy: kind !== "keeper" && kind !== "hand",
    [kind]: true,
  };
  if (kind === "walker") p.shirt = [shirt, 0x7d6439, 0x446368][variant];
  if (kind === "hand") p.shirt = [shirt, 0xe69c36, 0xad787b][variant];
  const root = new T.Group(),
    hips = new T.Group();
  root.name = kind;
  root.userData.kind = kind;
  root.userData.variant = variant;
  hips.name = "hips";
  const body = makeBody(p);
  root.add(hips);
  hips.add(body);
  body.add(makeHead(p));
  for (const a of sides) {
    hips.add(makeLeg(p, a));
    body.add(makeArm(p, a));
  }
  return root;
}

const joints = new WeakMap();
function bind(root) {
  const ob = (name) => root.getObjectByName(name);
  const { kind, variant } = root.userData;
  const enemy = kind !== "keeper" && kind !== "hand";
  const parts = [];
  root.traverse((part) => {
    if (part.isMesh && part.name !== "eyes") parts.push(part);
  });
  const links = {
    kind,
    variant,
    enemy,
    parts,
    hips: ob("hips"),
    body: ob("body"),
    head: ob("head"),
    legs: [ob("leg-1"), ob("leg1")],
    arms: [ob("arm-1"), ob("arm1")],
    grip: ob("grip"),
  };
  joints.set(root, links);
  return links;
}

/** The renderer owns placement. Share immutable buffers across all actors. */
export function figure(kind, variant = 0) {
  if (!Object.hasOwn(costumes, kind))
    throw new RangeError("Unknown orchard actor " + kind);
  const v = Math.abs(Math.trunc(variant) || 0) % 3;
  const key = kind + "-" + v;
  if (!prototypes.has(key)) prototypes.set(key, sculpt(kind, v));
  const root = prototypes.get(key).clone(true);
  pose(root, {});
  return root;
}

/** Attack and hurt count down from one. Death grows from zero to one. */
export function pose(
  root,
  {
    time = 0,
    moving = false,
    attack = 0,
    hurt = 0,
    tool = "branch",
    dead = 0,
  } = {},
) {
  const { kind, variant, enemy, parts, hips, body, head, legs, arms, grip } =
    joints.get(root) || bind(root);
  const king = kind === "king",
    brute = kind === "brute",
    runner = kind === "runner";
  const scale = king
    ? 1.52
    : brute
      ? 1.34
      : runner
        ? 0.94
        : kind === "hand"
          ? 0.94
          : 1;
  const pace = runner ? 15 : brute ? 6.5 : king ? 7 : enemy ? 8 : 11;
  const stride = time * pace + variant * 2.08;
  const step = moving ? sin(stride) : 0;
  const breathe = sin(time * 3.4 + variant * 1.78);
  const flinch = Math.min(1, Math.max(0, hurt));
  const swing = sin(PI * Math.min(1, Math.max(0, attack)));
  const twist = swing * cos(PI * attack);
  const fall = Math.max(0, Math.min(1, dead));
  const flash = flinch > 0.64;
  for (const m of parts) m.material = flash ? wounded : skinMaterial;
  hips.scale.set(
    scale * (brute ? 1.42 : king ? 1.14 : runner ? 0.88 : 1),
    scale,
    scale * (brute ? 1.19 : 1),
  );
  // Keep the supporting sole planted at either end of the stride.
  const reach = Math.abs(step) * 0.47;
  const support = 0.575 * cos(reach) + 0.19 * sin(reach);
  hips.position.y = scale * (support - 0.359 * fall);
  hips.rotation.set(-1.49 * fall, 0, 0.023 * step + 0.13 * fall);
  body.rotation.set(
    (enemy ? 0.28 : 0.018) +
      (moving ? 0.085 : 0) +
      0.018 * breathe +
      0.17 * swing -
      flinch * 0.21,
    0.125 * step + 1.85 * twist + (enemy ? 0 : 0.44 * swing),
    0.026 * breathe - 0.112 * swing,
  );
  head.rotation.set(
    (enemy ? -0.455 : -0.17) + 0.037 * breathe - 0.031 * Math.abs(step),
    -0.075 * step - 0.66 * twist + sin(time * 1.59) * 0.074,
    (enemy ? 0.093 : 0) * cos(time * 2.45 + variant) + 0.041 * step,
  );
  for (let i = 0; i < 2; i++) {
    const a = sides[i];
    legs[i].rotation.set(
      step * a * 0.47 - 0.1 * fall,
      a * 0.1,
      a * (0.04 + 0.19 * fall),
    );
    const arm = arms[i];
    if (enemy) {
      arm.rotation.set(
        -(runner ? 1.03 : 1.46) +
          a * (0.18 + 0.29 * step) +
          0.096 * breathe +
          0.59 * twist,
        -a * 0.19,
        a * (0.19 + 0.22 * swing),
      );
    } else if (i === 0) {
      arm.rotation.set(
        -0.59 + 0.16 * step - 0.77 * swing,
        -0.19 + 0.31 * swing,
        -0.241 + 0.15 * swing,
      );
    } else {
      arm.rotation.set(
        -0.045 - 0.56 * step + 0.28 * swing + 0.045 * breathe,
        0.06,
        0.145 + 0.16 * swing,
      );
    }
  }
  if (grip) {
    grip.rotation.set(
      0.96 + 1.78 * swing,
      -0.24 + 2.32 * swing,
      0.6 - 0.11 * step - 0.89 * swing,
      "XZY",
    );
    const selected = tool === "scythe" || tool === "axe" ? tool : "branch";
    for (const m of grip.children) m.visible = m.name === selected;
  }
  return root;
}
