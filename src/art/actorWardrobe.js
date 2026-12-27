// Cuts and carried loads form independent silhouette axes. The same subparts
// must fit every bind pose, so values are in local metres before role scaling.
const { sin, cos, PI } = Math,
  sides = [-1, 1];
const brass = 0xb19654,
  steel = 0x92908a,
  boot = 0x46352b,
  dark = 0x252421,
  iron = 0x555a57;
const palettes = {
  keeper: [0xba7830, 0xc08b3d, 0xa66e30, 0xaa592c, 0xb68445, 0xb5672a],
  hand: [
    0x598078, 0x678882, 0x829467, 0x668594, 0x728e71, 0x648185, 0x5a6e54,
    0x476e75,
  ],
  walker: [
    0x684841, 0x6e614e, 0x4a5556, 0x625854, 0x56544e, 0x796552, 0x544746,
    0x634f3d, 0x554444, 0x5e5440,
  ],
  runner: [
    0x714334, 0x633537, 0x6a463b, 0x765c3d, 0x6f4b36, 0x763e34, 0x7c3a30,
    0x734337,
  ],
  brute: [0x464c54, 0x534648, 0x425153, 0x454145, 0x624534, 0x644a42, 0x384146],
  king: [0x6b2931, 0x673034, 0x5b2738, 0x543039, 0x672235],
};
const cuts = [
  "field",
  "hunting",
  "duster",
  "poncho",
  "brewer",
  "padded",
  "picker",
  "wrap",
  "watch",
  "miller",
];
const loads = [
  "belt",
  "satchel",
  "pack",
  "bushel",
  "pick",
  "bedroll",
  "yoke",
  "spade",
  "storm-lamp",
  "slats",
];
const crowns = ["winter", "redwood", "hollow", "vigil", "stag"];
// Chest, gut, shoulder pivot, coat hem, shoulder height and ragged edge.
const specs = [
  [0.196, 0.166, 0.197, 0.86, 1.415, 0.009],
  [0.184, 0.161, 0.19, 0.967, 1.411, 0.012],
  [0.18, 0.147, 0.183, 0.698, 1.435, 0.021],
  [0.209, 0.174, 0.204, 0.785, 1.397, 0.032],
  [0.192, 0.186, 0.194, 0.858, 1.411, 0.011],
  [0.209, 0.189, 0.21, 0.899, 1.419, 0.013],
  [0.172, 0.151, 0.18, 0.968, 1.4, 0.008],
  [0.178, 0.163, 0.187, 0.805, 1.399, 0.019],
  [0.205, 0.166, 0.209, 0.952, 1.43, 0.011],
  [0.183, 0.156, 0.192, 0.901, 1.425, 0.033],
];
const hair = [
  0x4b3526, 0x30261f, 0x72604b, 0x362f2b, 0x826749, 0x2f211d, 0x6a5541,
  0x71432c, 0x312723, 0x635542,
];
export function pattern(kind, variant) {
  const cut = variant % 10,
    set = Math.floor(variant / 10);
  const hand = kind === "hand",
    keeper = kind === "keeper",
    enemy = !(hand || keeper),
    king = kind === "king",
    brute = kind === "brute",
    runner = kind === "runner";
  const [chest, waist, shoulder, hem, height, fray] = specs[cut];
  return {
    kind,
    variant,
    cut,
    set,
    hand,
    keeper,
    enemy,
    king,
    brute,
    runner,
    style: cuts[cut],
    load: king ? crowns[set] : loads[set],
    chest,
    waist,
    shoulder,
    hem,
    height,
    fray,
    skin: enemy
      ? [0x868675, 0x918171, 0x7b7967, 0x80806a, 0x716b60][(cut + set) % 5]
      : [0xc18661, 0xb37b56, 0x8c5e45, 0xd3a073, 0x7f4f39, 0xb3754e][
          (cut + set) % 6
        ],
    hair: hair[(cut + set * 3) % 10],
    shirt: palettes[kind][set],
    trim: king
      ? 0xcc9435
      : brute
        ? 0x8c4f35
        : runner
          ? 0xb43c22
          : enemy
            ? 0x6c4935
            : keeper
              ? 0x8e3022
              : 0xb29247,
    cloth: (enemy
      ? [0x383435, 0x453d3a, 0x484441, 0x3b4241]
      : [0x354554, 0x45463e, 0x3b484c, 0x494038])[cut % 4],
  };
}
function cord(s, c, points, r = 0.008) {
  s.cord(c, points, r, 5);
}
function pouch(s, x, y, z, w, h, clr = boot) {
  s.finishType = "hide";
  s.loft(
    clr,
    [
      [y - h, w * 0.87, 0.028, x, z],
      [y - h + 0.014, w, 0.046, x, z],
      [y + h - 0.012, w, 0.043, x, z],
      [y + h, w * 0.94, 0.029, x, z],
    ],
    8,
    0.44,
  );
  s.loft(
    0x805534,
    [
      [y - 0.019, w * 0.75, 0.012, x, z + 0.045],
      [y + 0.016, w, 0.013, x, z + 0.04],
      [y + h, w, 0.016, x, z + 0.028],
    ],
    8,
    0.45,
  );
  s.finishType = "iron";
  s.oval(brass, x, y - 0.008, z + 0.057, 0.008, 0.008, 0.004, 0, 6, 3);
}
function neckwear(s, p) {
  s.finishType = "cloth";
  const { enemy, cut, hand, trim, king, shirt } = p;
  const roll = (j, a) => 0.012 * sin(a + cut * 0.48) - 0.029 * cos(a);
  s.loft(
    king ? 0x752e30 : cut % 4 === 0 && enemy ? shirt : trim,
    [
      [1.412, 0.109, 0.116],
      [1.455, 0.137, 0.132],
      [1.491, 0.117, 0.114],
      [1.517, 0.101, 0.081],
      [1.521, 0.075, 0.076],
    ],
    14,
    0.91,
    roll,
  );
  if (cut % 3 === 0 || p.runner || hand) {
    const end = 1.203 - 0.017 * cut;
    cord(s, trim, [
      [0.077, 1.479, -0.051, 0.041],
      [0.101, 1.47, -0.091, 0.051],
      [0.137, 1.363, -0.152, 0.038],
      [0.19, end, -0.164, 0.009],
    ]);
    cord(s, trim, [
      [0.081, 1.478, -0.063, 0.027],
      [0.13, 1.437, -0.117, 0.03],
      [0.21, 1.385, -0.13, 0.006],
    ]);
  }
}
function luggage(s, p) {
  const { set, hand, king, enemy } = p;
  const leather = enemy ? 0x44332a : 0x6f4d31;
  if (king) {
    // Hooded mantle, solid breastplate and separate overlapping lames.
    s.finishType = "cloth";
    s.loft(
      0x59212b,
      [
        [0.35 - 0.031 * set, 0.285 + 0.01 * set, 0.044, 0, -0.272],
        [0.74, 0.269, 0.073, 0, -0.217],
        [1.28, 0.25, 0.083, 0, -0.175],
        [1.443, 0.192, 0.092, 0, -0.11],
        [1.482, 0.122, 0.066, 0, -0.083],
      ],
      16,
      0.76,
      (j, a) => (j === 0 ? 0.066 * sin((3 + set) * a) : 0),
    );
    s.finishType = "iron";
    for (let j = 0; j < 3 + set; j++) {
      const y = 1.057 + (0.24 * j) / (2 + set),
        w = 0.142 + 0.008 * j;
      s.loft(
        j % 2 ? 0x76654a : 0x625337,
        [
          [y, w, 0.066, 0, 0.095],
          [y + 0.032, w + 0.01, 0.079, 0, 0.095],
          [y + 0.108, w - 0.008, 0.073, 0, 0.087],
        ],
        12,
        0.85,
        (k, a) => 0.059 * (1 - cos(a)),
      );
    }
    for (const a of sides) {
      cord(
        s,
        brass,
        [
          [a * 0.202, 1.422, 0.049],
          [a * 0.127, 1.373, 0.139],
          [0, 1.285, 0.179],
        ],
        0.013,
      );
      cord(
        s,
        brass,
        [
          [0, 1.344, -0.253],
          [0.075 * a, 1.249, -0.263],
          [a * 0.124, 1.092, -0.268],
          [0, 1.025, -0.271],
        ],
        0.008,
      );
      cord(
        s,
        brass,
        [
          [0.185 * a, 1.397, -0.16],
          [0.211 * a, 0.987, -0.269],
          [0.249 * a, 0.529, -0.309],
        ],
        0.007,
      );
    }
    // Pierced gold apple and branching seams read from behind as well as from the front.
    for (const a of sides) {
      s.oval(
        brass,
        0.022 * a,
        1.175,
        -0.272,
        0.04,
        0.052,
        0.011,
        -a * 0.28,
        8,
        4,
      );
      cord(
        s,
        brass,
        [
          [0.042 * a, 1.245, -0.273],
          [0.031 * a, 1.217, -0.274],
          [0, 1.202, -0.274],
        ],
        0.005,
      );
      cord(
        s,
        brass,
        [
          [a * 0.124, 1.092, -0.268],
          [a * 0.094, 0.851, -0.291],
          [a * 0.062, 0.542, -0.313],
        ],
        0.005,
      );
    }
    s.finishType = "eye";
    s.oval(0xb13e16, 0, 1.285, 0.184, 0.033, 0.049, 0.014);
    return;
  }
  if (set === 0) {
    if (!enemy) {
      s.finishType = "iron";
      s.oval(steel, 0.193, 0.943, -0.044, 0.033, 0.109, 0.029, -0.22);
      cord(
        s,
        leather,
        [
          [0.179, 0.947, -0.041],
          [0.183, 1.069, -0.043],
        ],
        0.022,
      );
    }
    return;
  }
  s.finishType = "hide";
  const diagonal = set === 1 || set >= 7;
  if (diagonal) {
    cord(
      s,
      leather,
      [
        [0.179, 0.922, -0.116],
        [0.019, 1.218, -0.156],
        [-0.133, 1.422, -0.107],
        [-0.133, 1.482, -0.014],
        [-0.133, 1.448, 0.077],
        [-0.089, 1.35, 0.134],
        [0.056, 1.172, 0.136],
        [0.161, 1.014, 0.097],
      ],
      0.022,
    );
  } else {
    for (const a of sides)
      cord(
        s,
        leather,
        [
          [a * 0.131, 1.063, -0.112],
          [a * 0.151, 1.402, -0.109],
          [a * 0.119, 1.478, -0.02],
          [a * 0.129, 1.442, 0.077],
          [a * 0.127, 1.327, 0.126],
          [a * 0.16, 1.237, 0.057],
          [a * 0.159, 1.21, -0.064],
        ],
        0.017,
      );
  }
  if (set === 1) pouch(s, 0.143, 0.93, -0.114, 0.094, 0.122, leather);
  if (set === 2 || set === 5 || set === 6) {
    const bag = hand ? 0x675f39 : enemy ? 0x4e4134 : 0x876c42;
    s.finishType = "cloth";
    s.loft(
      bag,
      [
        [1.024, 0.115, 0.066, 0, -0.168],
        [1.086, 0.154, 0.09, 0, -0.161],
        [1.334, 0.155, 0.111, 0, -0.171],
        [1.401, 0.15, 0.098, 0, -0.172],
        [1.431, 0.121, 0.068, 0, -0.167],
      ],
      12,
      0.55,
    );
    s.finishType = "hide";
    for (const a of sides) {
      cord(
        s,
        leather,
        [
          [a * 0.096, 1.052, -0.235],
          [a * 0.096, 1.267, -0.282],
          [a * 0.096, 1.39, -0.26],
          [a * 0.09, 1.412, -0.191],
        ],
        0.011,
      );
      s.oval(brass, a * 0.096, 1.297, -0.29, 0.015, 0.018, 0.008);
    }
    if (set === 5) {
      s.finishType = "cloth";
      cord(
        s,
        p.trim,
        [
          [-0.226, 1.422, -0.169],
          [0, 1.426, -0.172],
          [0.226, 1.422, -0.169],
        ],
        0.063,
      );
      for (const a of sides)
        cord(
          s,
          leather,
          [
            [a * 0.126, 1.422, -0.169],
            [a * 0.143, 1.422, -0.169],
          ],
          0.068,
        );
    }
  }
  if (set === 3) {
    s.finishType = "wood";
    s.loft(
      0x785032,
      [
        [0.979, 0.092, 0.079, 0, -0.16],
        [1.005, 0.123, 0.091, 0, -0.17],
        [1.385, 0.195, 0.133, 0, -0.203],
        [1.405, 0.187, 0.132, 0, -0.199],
      ],
      16,
      0.89,
    );
    for (let i = 1; i < 6; i++) {
      const y = 1.004 + i * 0.066,
        w = 0.13 + 0.011 * i,
        d = 0.094 + 0.008 * i,
        z = -0.168 - i * 0.006;
      s.loft(
        0xb18a52,
        [
          [y, w, d, 0, z],
          [y + 0.013, w, d, 0, z],
        ],
        16,
        0.87,
      );
    }
    for (const a of sides)
      s.oval(0x8e2f20, a * 0.09, 1.406, -0.192, 0.041, 0.037, 0.039);
    s.oval(0xa95a26, 0, 1.425, -0.201, 0.052, 0.046, 0.05);
  }
  if (set === 4 || set === 7) {
    s.finishType = "wood";
    cord(
      s,
      0x805430,
      [
        [-0.253, 0.891, -0.187],
        [0.253, 1.553, -0.147],
      ],
      0.017,
    );
    s.finishType = "iron";
    if (set === 4)
      cord(s, iron, [
        [0.166, 1.75, -0.15, 0.005],
        [0.175, 1.623, -0.15, 0.018],
        [0.24, 1.532, -0.15, 0.034],
        [0.353, 1.466, -0.15, 0.027],
        [0.402, 1.46, -0.15, 0.003],
      ]);
    else
      s.loft(
        iron,
        [
          [1.516, 0.035, 0.019, 0.213, -0.14],
          [1.58, 0.099, 0.028, 0.28, -0.136],
          [1.691, 0.101, 0.026, 0.341, -0.136],
          [1.744, 0.035, 0.017, 0.399, -0.136],
        ],
        9,
        0.7,
        (_, a) => -0.044 * sin(a),
      );
  }
  if (set === 6 || set === 9) {
    s.finishType = "wood";
    for (let i = -1; i <= 1; i++)
      cord(
        s,
        i ? 0x5b402f : 0x745340,
        [
          [0.092 * i, 0.822, -0.193],
          [0.123 * i, 1.612 + i * 0.083, -0.196],
        ],
        0.062,
      );
    for (const y of [1.137, 1.298])
      cord(
        s,
        leather,
        [
          [-0.165, y, -0.196],
          [0, y, -0.259],
          [0.165, y, -0.196],
        ],
        0.014,
      );
  }
  if (set === 8) {
    s.finishType = "iron";
    s.loft(
      iron,
      [
        [0.803, 0.071, 0.063, 0.172, -0.135],
        [0.841, 0.065, 0.061, 0.172, -0.135],
        [1.011, 0.063, 0.062, 0.172, -0.135],
        [1.031, 0.043, 0.041, 0.172, -0.135],
      ],
      8,
    );
    cord(
      s,
      iron,
      [
        [0.152, 1.0, -0.118],
        [0.172, 1.075, -0.1],
        [0.154, 1.076, -0.156],
        [0.155, 1.008, -0.153],
      ],
      0.008,
    );
    s.finishType = "eye";
    s.oval(0xbd7733, 0.172, 0.917, -0.135, 0.077, 0.074, 0.076);
  }
}
export function coat(s, p, b) {
  const { chest: w, waist: c, height: H, shirt, cut, enemy, cloth, hem } = p;
  s.bind(b.hips);
  s.loft(
    cloth,
    [
      [0.818, 0.125, 0.097],
      [0.89, 0.17, 0.122],
      [0.997, 0.16, 0.113],
      [1.052, 0.145, 0.109],
    ],
    14,
    0.92,
  );
  s.bind(b.body, b.hips, (y) => (1.176 - y) * 5);
  s.finishType = "skin";
  s.loft(
    p.skin,
    [
      [1.412, 0.082, 0.069],
      [1.493, 0.058, 0.062],
      [1.585, 0.054, 0.049],
    ],
    12,
  );
  s.finishType = "cloth";
  s.loft(
    shirt,
    [
      [0.99, c, 0.116],
      [1.035, c + 0.014, 0.124],
      [1.061, c, 0.11],
      [1.11, c + 0.008, 0.124],
      [1.15, c - 0.006, 0.108],
      [1.218, w * 0.93, 0.127],
      [1.327, w, 0.137],
      [H - 0.02, w + 0.004, 0.116],
      [H + 0.039, w - 0.033, 0.088],
      [1.49, 0.075, 0.064],
    ],
    16,
    0.84,
    (j, a) => 0.01 * sin(3 * a + 0.7 * j) + 0.004 * sin(7 * a + 0.4 * j),
  );
  if (cut !== 6) {
    // The coat skirt follows the nearest thigh. The belt stays on the pelvis.
    s.bind(
      b.hips,
      (t) => b["leg" + t],
      (y, t) => Math.max(0, 0.94 - y) * 3.2 * Math.abs(sin(t)),
    );
    s.loft(
      cut === 4 ? 0x68492e : shirt,
      [
        [hem, 0.197 + 0.12 * (0.97 - hem), 0.132],
        [0.942, 0.193, 0.132],
        [1.023, c + 0.018, 0.124],
        [1.059, c + 0.005, 0.111],
      ].filter((v, i) => i !== 1 || hem < 0.911),
      16,
      0.87,
      (j, a) =>
        j === 0
          ? p.fray * sin(5 * a) +
            0.03 * cos(a - 0.45) +
            (enemy ? 0.06 * sin(8 * a + 1) : 0)
          : 0.006 * sin(3 * a),
    );
  }
  s.bind(b.body, b.hips, (y) => (1.176 - y) * 5);
  // Contour-following placket, stitched hems and waist hardware.
  if (cut !== 3 && cut !== 5 && cut !== 6 && cut !== 4) {
    s.loft(
      shirt,
      [
        [1.026, 0.014, 0.012, 0.007, 0.127],
        [1.107, 0.015, 0.012, 0.007, 0.125],
        [1.15, 0.016, 0.009, 0.007, 0.108],
        [1.23, 0.016, 0.012, 0.007, 0.13],
        [1.338, 0.017, 0.013, 0.007, 0.133],
      ],
      6,
      0.43,
    );
    for (const a of sides) {
      const xp = 0.107 * a;
      cord(
        s,
        shirt,
        [
          [xp, 0.963, 0.102, 0.004],
          [xp, 1.05, 0.102, 0.007],
          [xp, 1.135, 0.099, 0.003],
        ],
        0.006,
      );
      s.loft(
        shirt,
        [
          [1.082, 0.04, 0.012, xp, 0.101],
          [1.099, 0.053, 0.014, xp, 0.106],
          [1.115, 0.051, 0.011, xp, 0.107],
        ],
        8,
        0.35,
        (_, a) => 0.008 * sin(a),
      );
      cord(s, shirt, [
        [a * 0.061, 1.191, 0.12, 0.002],
        [a * 0.095, 1.17, 0.108, 0.007],
        [a * 0.115, 1.165, 0.089, 0.002],
      ]);
    }
  }
  for (const a of sides) {
    cord(
      s,
      cut === 9 ? p.trim : shirt,
      [
        [a * 0.098, 1.466, 0.078],
        [a * 0.079, 1.368, 0.126],
        [a * 0.019, 1.276, 0.132],
      ],
      0.024,
    );
    if (cut === 1 || cut === 7 || cut === 9 || cut === 0) {
      s.loft(
        cut === 7 ? cloth : shirt,
        [
          [1.227, 0.038, 0.008, a * 0.102, 0.113],
          [1.247, 0.05, 0.012, a * 0.102, 0.117],
          [1.314, 0.051, 0.012, a * 0.099, 0.122],
          [1.329, 0.046, 0.011, a * 0.098, 0.125],
        ],
        8,
        0.48,
      );
      s.oval(boot, a * 0.101, 1.314, 0.136, 0.007, 0.007, 0.004, 0, 5, 3);
    }
  }
  if (cut === 3 || cut === 7) {
    s.loft(
      cut === 3 ? shirt : p.trim,
      [
        [cut === 3 ? 1.136 : 1.335, 0.304, 0.186],
        [1.408, 0.274, 0.147],
        [1.457, 0.194, 0.124],
        [1.493, 0.088, 0.076],
      ],
      16,
      0.92,
      (j, a) => (j === 0 ? 0.039 * sin(4 * a + 0.21) : 0.007 * cos(5 * a)),
    );
  }
  if (cut === 5)
    for (let i = 0; i < 5; i++) {
      const w1 = c + ((w - c) * i) / 4,
        y = 1.084 + 0.063 * i;
      s.loft(
        shirt,
        [
          [y, w1, 0.126],
          [y + 0.029, w1 + 0.019, 0.15],
          [y + 0.063, w1, 0.127],
        ],
        14,
        0.83,
        (_, a) => 0.009 * sin(a * 2),
      );
    }
  if (cut === 4 || cut === 6) {
    s.loft(
      cut === 4 ? 0x745036 : cloth,
      [
        [hem, 0.149, 0.024, 0, 0.119],
        [1.082, 0.144, 0.023, 0, 0.112],
        [1.193, 0.125, 0.017, 0, 0.12],
        [1.347, 0.099, 0.014, 0, 0.13],
      ],
      12,
      0.61,
    );
    for (const a of sides)
      cord(
        s,
        boot,
        [
          [a * 0.089, 1.332, 0.138],
          [a * 0.133, 1.439, 0.083],
          [a * 0.128, 1.468, -0.034],
          [a * 0.092, 1.274, -0.141],
        ],
        0.018,
      );
  } else {
    s.finishType = "iron";
    for (let i = 0; i < 5; i++) {
      const y = 1.111 + i * 0.061,
        z = [0.127, 0.114, 0.131, 0.142, 0.143][i] + (cut === 5 ? 0.014 : 0);
      s.oval(brass, cut === 8 ? 0.051 : 0, y, z, 0.008, 0.008, 0.006, 0, 6, 3);
      if (cut === 8) s.oval(brass, -0.051, y, z, 0.008, 0.008, 0.006, 0, 6, 3);
    }
  }
  s.finishType = "hide";
  s.loft(
    boot,
    [
      [0.994, c + 0.022, 0.134],
      [1.043, c + 0.017, 0.13],
    ],
    16,
    0.83,
  );
  s.finishType = "iron";
  s.loft(
    brass,
    [
      [0.994, 0.042, 0.013, 0, 0.135],
      [1.042, 0.041, 0.013, 0, 0.135],
    ],
    8,
    0.34,
  );
  pouch(s, -0.143, 0.995, 0.082, 0.05, 0.054);
  if (!enemy && p.keeper) {
    s.finishType = "hide";
    // Quilted shoulder reinforcement joins the lapel and the sleeves.
    for (const a of sides) {
      cord(
        s,
        0x886036,
        [
          [0.081 * a, 1.461, 0.054, 0.009],
          [0.127 * a, 1.454, 0.078, 0.016],
          [0.174 * a, 1.437, 0.058, 0.009],
        ],
        0.015,
      );
      for (let i = 0; i < 4; i++)
        cord(
          s,
          0xcb9b66,
          [
            [a * (0.075 + 0.013 * i), 1.33, 0.134],
            [a * (0.082 + 0.013 * i), 1.33, 0.134],
          ],
          0.0015,
        );
    }
  } else if (enemy && !p.king) {
    s.finishType = "hide";
    // Torn coat closures with visible linen backing.
    for (let i = 0; i < 3; i++) {
      const x = 0.049 + i * 0.023,
        y = 1.296 + i * 0.012,
        z = 0.125 - 0.01 * i;
      cord(s, 0x382c23, [
        [x, y, z, 0.002],
        [x + 0.014, y - 0.033, z + 0.001, 0.007],
        [x + 0.018, y - 0.054, z - 0.002, 0.001],
      ]);
      if (i === 0)
        cord(
          s,
          0x96866f,
          [
            [x + 0.003, y - 0.022, z + 0.006],
            [x + 0.023, y - 0.016, z - 0.001],
          ],
          0.003,
        );
    }
  }
  neckwear(s, p);
  luggage(s, p);
}
export function arm(s, p, b, a) {
  const {
    shoulder: x0,
    shirt,
    height: H,
    skin,
    enemy,
    brute,
    king,
    cut,
    set,
  } = p;
  const x = a * x0;
  const glove = enemy ? skin : 0x83512b;
  const elbow = H - 0.311,
    wrist = elbow - 0.269;
  s.finishType = "cloth";
  // Two blended rings at the shoulder and elbow keep the fabric continuous.
  s.bind(b["arm" + a], b.body, (y, t) =>
    y > H - 0.063 ? 0.06 - 0.43 * a * sin(t) : 0.0,
  );
  s.loft(
    shirt,
    [
      [elbow - 0.049, 0.057, 0.063, x],
      [elbow - 0.009, 0.065, 0.071, x],
      [elbow + 0.031, 0.061, 0.059, x],
      [H - 0.201, 0.066, 0.074, x],
      [H - 0.184, 0.073, 0.076, x],
      [H - 0.162, 0.068, 0.077, x],
      [H - 0.111, 0.073, 0.081, x],
      [H - 0.045, 0.074, 0.089, x],
      [H + 0.018, 0.069, 0.079, x - a * 0.015],
      [H + 0.043, 0.051, 0.06, x - a * 0.022],
      [H + 0.051, 0.032, 0.035, x - a * 0.033],
    ],
    11,
    0.95,
    (i, t) => (i < 4 ? 0.008 * sin(3 * t + i) : 0.004 * sin(t)),
  );
  cord(
    s,
    shirt,
    [
      [x + a * 0.051, H + 0.013, 0.011],
      [x + a * 0.074, H - 0.062, 0.012],
      [x + a * 0.071, H - 0.152, 0.009],
      [x + a * 0.067, H - 0.218, 0.014],
      [x + a * 0.057, elbow - 0.009, 0.021],
    ],
    0.003,
  );
  if (!brute && !king && a === 1) {
    const patchColor = p.keeper ? 0x905935 : enemy ? 0x493c35 : 0x795c34;
    s.oval(
      patchColor,
      x + 0.069,
      H - 0.112,
      0.0,
      0.012,
      0.046,
      0.048,
      0.025,
      10,
      5,
    );
    s.oval(
      enemy ? 0x6d5941 : p.trim,
      x + 0.078,
      H - 0.11,
      0.006,
      0.006,
      0.031,
      0.026,
      0.04,
      8,
      4,
    );
  }
  s.bind(b["elbow" + a], b["arm" + a], (y) => (y - elbow + 0.067) * 8);
  const rolled = cut % 3 === 1 || p.runner || (enemy && a === 1 && cut % 2);
  s.finishType = rolled ? "skin" : "cloth";
  s.loft(
    rolled ? skin : shirt,
    [
      [wrist - 0.02, 0.036, 0.035, x],
      [wrist + 0.042, 0.044, 0.041, x],
      [wrist + 0.084, 0.05, 0.05, x],
      [wrist + 0.101, 0.046, 0.045, x],
      [wrist + 0.116, 0.057, 0.052, x],
      [wrist + 0.124, 0.051, 0.05, x],
      [elbow - 0.118, 0.059, 0.059, x],
      [elbow - 0.071, 0.06, 0.058, x],
      [elbow + 0.004, 0.057, 0.055, x],
      [elbow + 0.047, 0.049, 0.046, x],
    ],
    10,
    0.91,
    (_, a) => 0.009 * sin(3 * a),
  );
  const cuff = rolled ? elbow - 0.074 : wrist + 0.019;
  s.finishType = "cloth";
  s.loft(
    rolled ? shirt : boot,
    [
      [cuff - 0.022, 0.063, 0.061, x],
      [cuff + 0.018, 0.069, 0.071, x],
      [cuff + 0.044, 0.061, 0.064, x],
    ],
    10,
    0.85,
    (j, t) => (j === 0 && enemy ? 0.021 * sin(t * 4) : 0),
  );
  s.bind(b["elbow" + a]);
  s.finishType = enemy ? "skin" : "hide";
  const y = wrist - 0.062;
  s.oval(glove, x, y, 0.012, 0.037, 0.067, 0.048);
  s.oval(
    glove,
    x - a * 0.032,
    y + 0.013,
    0.048,
    0.021,
    0.042,
    0.024,
    -a * 0.39,
    7,
    4,
  );
  for (let i = -1; i <= 2; i++) {
    const z = 0.012 + (i - 0.5) * 0.021;
    const x1 = x - 0.003 * i * a;
    const bent = enemy ? 0.089 + 0.015 * cos(i * 2) : 0.041;
    cord(
      s,
      glove,
      [
        [x1 + a * 0.019, y - 0.01, z, 0.015],
        [x1 + a * 0.025, y - 0.041, z, 0.014],
        [x1 + a * 0.006, y - 0.042 - bent * 0.45, z + 0.008, 0.012],
        [x1 - a * 0.018, y - 0.04 - bent * 0.56, z + 0.015, 0.007],
      ],
      0.013,
    );
  }
  if (brute || king) {
    s.bind(b["arm" + a]);
    s.finishType = "iron";
    const t = king ? brass : iron;
    s.loft(
      t,
      [
        [H - 0.132, 0.099, 0.107, x],
        [H - 0.067, 0.114, 0.122, x],
        [H + 0.004, 0.119, 0.119, x],
        [H + 0.061, 0.077, 0.076, x],
        [H + 0.086, 0.046, 0.037, x],
      ],
      10,
      0.78,
    );
    s.loft(
      0x574431,
      [
        [H - 0.087, 0.118, 0.12, x],
        [H - 0.047, 0.121, 0.132, x],
      ],
      10,
      0.76,
    );
    for (let k = 0; k < 2 + (set % 3); k++) {
      const z = (k - (1 + (set % 3)) * 0.5) * 0.041;
      cord(s, k % 2 ? 0x836349 : t, [
        [x + 0.035 * a, H + 0.013, z, 0.036],
        [x + 0.096 * a, H + 0.108 + 0.015 * set - 0.012 * k, z * 1.57, 0.004],
      ]);
    }
    s.bind(b["elbow" + a]);
    s.loft(
      t,
      [
        [wrist - 0.012, 0.055, 0.055, x],
        [wrist + 0.052, 0.067, 0.065, x],
        [wrist + 0.145, 0.079, 0.078, x],
      ],
      10,
      0.8,
    );
  }
}
export function leg(s, p, b, a) {
  const x = a * 0.092;
  const { cloth, enemy, cut, set } = p;
  s.bind(b["leg" + a], b["knee" + a], (y) => (0.565 - y) / 0.132);
  const shaft = 0.235 + 0.032 * (cut % 4);
  s.finishType = "cloth";
  s.loft(
    cloth,
    [
      [shaft - 0.034, 0.062, 0.063, x],
      [shaft + 0.047, 0.072, 0.078, x],
      [0.422, 0.069, 0.072, x],
      [0.459, 0.068, 0.063, x],
      [0.491, 0.07, 0.079, x, 0.008],
      [0.516, 0.08, 0.082, x, 0.012],
      [0.554, 0.076, 0.084, x, 0.009],
      [0.586, 0.081, 0.091, x],
      [0.617, 0.079, 0.094, x],
      [0.646, 0.084, 0.098, x],
      [0.663, 0.08, 0.094, x],
      [0.716, 0.089, 0.107, x],
      [0.825, 0.096, 0.107, x],
      [0.902, 0.094, 0.102, x],
      [0.979, 0.081, 0.097, x],
    ],
    11,
    0.88,
    (j, a) => 0.011 * cos(3 * a - j * 0.87),
  );
  if (a === 1 || enemy) {
    // The patch sits over a leather band. Use the same thigh/shin weights
    // as the trouser cloth so the upper edge stays attached at full flexion.
    s.finishType = "hide";
    s.loft(
      0x574733,
      [
        [0.476, 0.074, 0.077, x, 0.006],
        [0.495, 0.076, 0.081, x, 0.007],
        [0.521, 0.081, 0.084, x, 0.009],
        [0.531, 0.081, 0.085, x, 0.009],
      ],
      10,
      0.85,
    );

    s.oval(
      enemy ? 0x65523f : 0x585952,
      x,
      0.502,
      0.083,
      0.048,
      0.062,
      0.013,
      0.18 * a,
      8,
      4,
    );
    for (let k = 0; k < 3; k++)
      cord(
        s,
        0xb59464,
        [
          [x - 0.028 + k * 0.02, 0.523, 0.094],
          [x - 0.017 + k * 0.02, 0.538, 0.094],
        ],
        0.002,
        4,
      );
  }
  s.bind(b["knee" + a]);
  s.finishType = "hide";
  s.loft(
    boot,
    [
      [0.074, 0.067, 0.085, x, 0.014],
      [0.143, 0.061, 0.068, x],
      [0.164, 0.069, 0.069, x],
      [shaft - 0.031, 0.071, 0.078, x],
      [shaft, 0.074, 0.079, x],
    ],
    10,
    0.81,
  );
  s.loft(
    0x69533e,
    [
      [shaft - 0.028, 0.076, 0.081, x],
      [shaft + 0.005, 0.077, 0.084, x],
    ],
    10,
    0.88,
  );
  s.bind(b["ankle" + a]);
  // Stitched toe welt and heel counter follow the ankle, distinct from the
  // shaft which follows the shin. The sole remains flat on its contact plane.
  for (const side of [-1, 1]) {
    const edge = x + side * 0.073;
    s.cord(
      enemy ? 0x64503a : 0x9f7048,
      [
        [edge, 0.035, 0.048],
        [edge, 0.036, 0.118],
        [x + side * 0.063, 0.037, 0.162],
        [x + side * 0.046, 0.037, 0.187],
        [x, 0.036, 0.204],
      ],
      0.0034,
      4,
    );
    s.cord(
      0x604736,
      [
        [x + side * 0.059, 0.04, -0.039, 0.005],
        [x + side * 0.053, 0.087, -0.043, 0.006],
        [x + side * 0.044, 0.106, -0.039, 0.004],
      ],
      0.004,
      4,
    );
  }
  s.loft(
    boot,
    [
      [0.028, 0.071, 0.139, x, 0.059],
      [0.061, 0.075, 0.143, x, 0.059],
      [0.094, 0.071, 0.119, x, 0.042],
      [0.118, 0.065, 0.089, x, 0.028],
      [0.142, 0.062, 0.076, x, 0.015],
    ],
    12,
    0.71,
  );
  s.loft(
    dark,
    [
      [0, 0.071, 0.143, x, 0.059],
      [0.011, 0.073, 0.148, x, 0.059],
      [0.036, 0.074, 0.149, x, 0.059],
    ],
    12,
    0.65,
  );
  for (let i = 0; i < 3; i++)
    cord(
      s,
      set % 2 ? 0x967355 : 0x735c41,
      [
        [x - 0.039, 0.094 + i * 0.017, 0.143 - i * 0.019],
        [x, 0.099 + i * 0.017, 0.158 - i * 0.021],
        [x + 0.039, 0.093 + i * 0.017, 0.145 - i * 0.019],
      ],
      0.004,
    );
}
