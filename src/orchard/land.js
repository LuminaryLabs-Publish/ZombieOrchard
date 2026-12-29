// Coordinates in metres. The same functions grade roads, fit the props and
// position the feet of actors. Only the portable survey goes in the receipt.
const { abs, min, max, sin, cos } = Math;
// The crop bed is 18 × 14 m on either side of the origin. The rails
// and the protected loading yard extend beyond that planting boundary.
export const farm = Object.freeze({
  railX: 19.5, railZ: 15, porchZ: -16.66, barnScale: 1.22,
  barnHalfWidth: 9, barnBack: -25, loadingHalfWidth: 13.5, loadingBack: -18.5,
});
function smooth(v) {
  const t = max(0, min(1, v));
  return t * t * (3 - 2 * t);
}

export function survey(seed, site, biome) {
  const region = site % 6,
    tier = Math.floor(site / 6);
  return {
    biome,
    region,
    tier,
    phase: ((seed % 271) / 271) * 2 * Math.PI,
    relief: [0.155, 0.12, 0.185, 0.13, 0.38, 0.26][region] * (1 + tier * 0.08),
    saturation: [0.23, 0.76, 0.44, 0.52, 0.24, 0.19][region],
    drainageSide: seed & 1 ? 1 : -1,
    apron: [0, farm.porchZ],
    swale: Array.from({ length: 15 }, (_, i) => {
      const z = 2 * i - 14;
      return [
        (seed & 1 ? 1 : -1) *
          (12 + 2.4 * sin(z * 0.32 + ((seed % 271) / 271) * 2 * Math.PI)),
        z,
      ];
    }),
    perimeter: [18, 14],
  };
}

// A shallow swale drains toward the farm boundary. It biases routing, leaf
// litter and wetness independently of the cosmetic ground texture selected.
export function drainage(land, x, z) {
  const dx = x * land.drainageSide - 12 - 2.4 * sin(z * 0.32 + land.phase);
  return 1 - smooth(abs(dx) / (land.biome === "river" ? 3.2 : 1.85));
}

export function elevation(land, x, z) {
  if (!land) return 0;
  const fringe = max(abs(x) - 18, abs(z) - 18);
  if (fringe > 5) {
    const far = smooth((fringe - 5) / 21);
    return land.biome === "terrace"
      ? far * 2.64
      : far * (2.7 + sin(0.33 * x + land.phase) + cos(z * 0.48));
  }
  // Construction and ford pads stay flat under posts, rails and the whole deck.
  const edge = max(abs(x) - 14.8, abs(z) - 11.4);
  if (edge >= 1.5) return 0;
  const radius2 = x * x + z * z;
  if (radius2 <= 30) return 0;
  const phase = land.phase,
    w = drainage(land, x, z);
  let wave =
    0.56 * sin(0.29 * x + phase) * cos(0.31 * z - phase) +
    0.27 * cos(x * 0.51 + z * 0.27 + phase);
  if (land.biome === "terrace")
    wave = 0.53 * Math.tanh(2 * sin(z * 0.29 + phase)) + 0.25 * wave;
  if (land.biome === "quarry")
    wave = 0.67 * wave + 0.26 * cos(x * 0.53 - z * 0.4);
  const grade = smooth((radius2 - 30) / 32) * (1 - smooth(edge / 1.5));
  return grade * (land.relief * wave - w * land.saturation * 0.115);
}

// The event coordinate belongs to the player's approach. Seat its visible
// prop on a shoulder, facing the ring, including after the fire is lit.
// The inside bank lies clear of the widest channel, rocks and bridge ramp.
export function eventAnchor({ kind, x, z }) {
  const length = Math.hypot(x, z) || 1;
  const inward = kind === "ford" ? 1.49 : 0.32;
  const shoulder = kind === "press" ? 1.94 : 1.52;
  const dx = (-x * inward - z * shoulder) / length;
  const dz = (-z * inward + x * shoulder) / length;
  return { x: x + dx, z: z + dz, yaw: Math.atan2(-dx, -dz) };
}

export function groundHeight(estate, x, z, s) {
  let h = elevation(estate?.land, x, z);
  if (!s?.bridge) return h;
  const f = s.itinerary?.find((o) => o.kind === "ford");
  if (!f) return h;
  const across = abs(f.x ? x - f.x : z - f.z),
    along = abs(f.x ? z : x);
  // Deck plank tops are 178 mm above the bank. Blend the last 32 cm
  // at each end to give the feet a short step instead of a vertical jump.
  if (across < 1.62 && along < 0.77)
    h += 0.178 * smooth((1.62 - across) / 0.32) * smooth((0.77 - along) / 0.14);
  return h;
}

// Flood from the north gate with the same radial supports used by the
// simulation. Reserve the ford for its whole itinerary. Fortifications are
// allowed to divert traffic but cannot wall off all exits to the Heart.
export function blocksRoute(field, player, built = [], kind = "barricade") {
  if (!field?.land) return false;
  // Keep the last turn into each gate open even when a smaller obstacle
  // could technically leave a single reachable lattice point at the fence.
  if (field.homestead) {
    const [X, Z] = field.extent;
    if (
      (abs(player.x) > X - 2 && abs(player.z) < 1.9) ||
      (abs(player.z) > Z - 2 && abs(player.x) < 1.9)
    )
      return true;
  }
  const f = field.itinerary?.find((o) => o.kind === "ford");
  if (
    f &&
    abs(f.x ? player.x - f.x : player.z - f.z) < 2.25 &&
    abs(f.x ? player.z : player.x) < (kind === "shed" ? 4 : 3.86)
  )
    return true;
  return !reachable(field, [...built, player]);
}

export function reachable(field, structures = []) {
  // Half metre lattice. Block cells a further half step from each obstacle,
  // so every connecting segment clears its support at continuous coordinates.
  const cols = 73,
    rows = 57,
    total = cols * rows,
    mark = new Uint8Array(total),
    queue = new Uint16Array(total);
  function exclude(x, z, r) {
    const u = 2 * (x + 18),
      v = 2 * (z + 14),
      d = 2 * r + 0.5;
    for (let j = max(0, Math.ceil(v - d)); j <= min(rows - 1, v + d); j++)
      for (let i = max(0, Math.ceil(u - d)); i <= min(cols - 1, u + d); i++)
        if ((i - u) ** 2 + (j - v) ** 2 < d * d) mark[j * cols + i] = 1;
  }
  for (const t of field.trees) exclude(t.x, t.z, 0.53);
  exclude(0, 0, 1.25);
  for (const b of structures) exclude(b.x, b.z, 1.04);
  let end = 0;
  function visit(i) {
    if (!mark[i]) {
      mark[i] = 2;
      queue[end++] = i;
    }
  }
  visit(36);
  for (let k = 0; k < end; k++) {
    const i = queue[k];
    if (i >= cols) visit(i - cols);
    if (i < total - cols) visit(i + cols);
    if (i % cols > 0) visit(i - 1);
    if (i % cols < cols - 1) visit(i + 1);
  }
  const free = (x, z) => mark[(z + 14) * 2 * cols + (x + 18) * 2] === 2;
  return (
    free(0, 14) &&
    free(-18, 0) &&
    free(18, 0) &&
    (free(-2, 0) || free(2, 0) || free(0, -2) || free(0, 2)) &&
    field.itinerary.every(
      (o) =>
        free(o.x, o.z) ||
        free(o.x - 1.5, o.z) ||
        free(o.x + 1.5, o.z) ||
        free(o.x, o.z - 1.5) ||
        free(o.x, o.z + 1.5),
    )
  );
}

// Each gate connects through a graded neck to a circular bypass around the
// Heart. The necks remain straight across event sockets and ford landings.
// Select bends by comparing side slope, drainage and the original row line.
export function connect(land, itinerary, layout) {
  const gates = [
    ["east", 1, 0],
    ["south", 0, 1],
    ["west", -1, 0],
    ["north", 0, -1],
  ];
  const routes = [],
    phase = land.phase;
  for (let i = 0; i < 4; i++) {
    const [id, u, v] = gates[i],
      reach = u ? 18 : 14;
    const width = land.region === 3 || land.region === 5 ? 1.88 : 1.66;
    const point = (r, b = 0) => [u * r + v * b, v * r + u * b];
    const points = [point(2.25), point(4), point(6.5)];
    const crossing = itinerary.find(
      (o) => o.kind === "ford" && o.x === 4 * u && o.z === 4 * v,
    );
    let last = 0;
    for (let k = 1; k <= 3; k++) {
      const reachStep = 6.5 + ((reach - 7.8) * k) / 4;
      const bias =
        Math.sin(phase + i * 1.96 + layout + k * 0.56) * (u ? 1.75 : 1.18);
      let best = Infinity,
        bend = 0;
      for (let offset = -3; offset <= 3; offset++) {
        const b = offset * (u ? 0.5 : 0.34),
          [x, z] = point(reachStep, b);
        const grade =
          abs(elevation(land, x + 0.45, z) - elevation(land, x - 0.45, z)) +
          abs(elevation(land, x, z + 0.45) - elevation(land, x, z - 0.45));
        const score =
          abs(b - bias) * 0.42 +
          abs(b - last) * 0.27 +
          grade * 2 +
          drainage(land, x, z) * land.saturation;
        if (score < best) {
          best = score;
          bend = b;
        }
      }
      last = bend;
      points.push(point(reachStep, bend));
    }
    points.push(point(reach - 1.3), point(reach), point(reach + 2));
    routes.push({
      id,
      width,
      points,
      ...(crossing ? { crossing: "ford", bank: 4 } : {}),
    });
  }
  const ring = [];
  for (let j = 0; j <= 16; j++) {
    const a = (j * Math.PI) / 8;
    ring.push([
      Math.round(Math.cos(a) * 225) / 100,
      Math.round(Math.sin(a) * 225) / 100,
    ]);
  }
  routes.push({ id: "ring", width: 1.35, points: ring });
  // A quieter return trail links two cart roads through the selected parcel.
  const a = land.drainageSide,
    b = layout & 2 ? 1 : -1;
  const first = routes[a > 0 ? 0 : 2].points[3],
    last = routes[b > 0 ? 1 : 3].points[4];
  const radius = land.tier * 1.13;
  routes.push({
    id: "spur",
    width: 1.04,
    points: [
      first,
      [a * (9.2 + radius), b * 3.4],
      [a * (8.8 + radius), b * (7.4 + radius * 0.63)],
      [a * 4.8, b * 8.7],
      last,
    ],
  });
  return routes;
}

// Segment projection in actual world metres. Cache outside the portable
// description, keeping replay and storage independent of mesh resolution.
const cache = new WeakMap();
export function lanes(routes) {
  if (cache.has(routes)) return cache.get(routes);
  const segments = [];
  for (const { id, points, width } of routes) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z;
      const length2 = dx * dx + dz * dz;
      if (!length2) continue;
      segments.push({
        x,
        z,
        dx,
        dz,
        length2,
        scale: 4 / (width * width),
        width,
        id,
        left: min(x, x + dx) - 2.5,
        right: max(x, x + dx) + 2.5,
        low: min(z, z + dz) - 2.5,
        high: max(z, z + dz) + 2.5,
      });
    }
  }
  const result = (x, z, clearance = 0) => {
    let d = 9;
    for (let k = 0; k < segments.length; k++) {
      const s = segments[k];
      if (x < s.left || x > s.right || z < s.low || z > s.high) continue;
      const u = x - s.x,
        v = z - s.z,
        t = max(0, min(1, (u * s.dx + v * s.dz) / s.length2));
      const sq = (u - s.dx * t) ** 2 + (v - s.dz * t) ** 2;
      if (clearance) {
        if (sq < (s.width / 2 + clearance) ** 2) return 0;
      } else d = min(d, sq * s.scale);
    }
    return clearance ? 1 : Math.sqrt(d);
  };
  cache.set(routes, result);
  return result;
}
