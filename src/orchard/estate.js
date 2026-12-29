import { survey, connect, lanes } from "./land.js";
import { lands } from "./valley.js";
export function mix(seed, v = 0) {
  let u = (seed ^ Math.imul(v + 19, 0x9e3779b1)) >>> 0;
  u = Math.imul(u ^ (u >>> 16), 0x7feb352d);
  u = Math.imul(u ^ (u >>> 15), 0x846ca68b);
  return (u ^ (u >>> 16)) >>> 0;
}
// Shared with the grid worker without importing a second engine runtime.
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function stream(s, k) {
  return random(mix(s,k));
}
const choose = (r, n) => Math.floor(r() * n);
export function shuffle(a, r) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = choose(r, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function schedule(seed, site) {
  const id = site % 6,
    r = stream(seed, 80 + id),
    pool = shuffle(["rescue", "ford", "rot", "frost", "press", "ruin"], r);
  if (!pool.slice(0, 4).includes("rescue")) {
    const a = pool.indexOf("rescue"),
      b = choose(r, 4);
    [pool[a], pool[b]] = [pool[b], pool[a]];
  }
  const seq = pool;
  const spots = shuffle(
    [
      [4, 0],
      [-4, 0],
      [0, -4],
      [0, 4],
    ],
    r,
  );
  return seq
    .slice(0, 4)
    .map((kind, i) => ({ kind, x: spots[i][0], z: spots[i][1] }));
}
export function fingerprint(seed, site) {
  const r = stream(seed, 18),
    o = schedule(seed, site);
  return [
    choose(r, 4),
    o[0].kind,
    o[1].kind,
    mix(seed, 14) % 4,
    mix(seed, 70) % 3,
  ].join("/");
}
export function freshSeed(input, site, history) {
  let seed = input >>> 0;
  for (let i = 0; i < 16; i++) {
    const key = fingerprint(seed, site),
      last = history[0]?.split("/");
    if (
      !history.includes(key) &&
      (!last || key.split("/").filter((v, j) => v !== last[j]).length >= 2)
    )
      break;
    seed = mix(seed, i + 80);
  }
  return seed;
}
// The central cross and two safe return lanes are reserved before planting.
// Variable curved, staggered and diagonal rows retain a minimum trunk gap.
export function safeRows(trees, routes = null) {
  if (routes) {
    const clear = lanes(routes);
    return (
      trees.length >= 26 &&
      trees.every(
        ({ x, z }, i) =>
          Number.isFinite(x + z) &&
          Math.abs(x) <= 16.5 &&
          Math.abs(z) <= 12.5 &&
          x * x + z * z >= 32 &&
          clear(x, z, 0.53) &&
          (i || (Math.abs(x) === 1.7 && z === 5.76)),
      )
    );
  }
  // A clear central cross leaves three continuous approaches. The south opening
  // contains one guaranteed fruit tree with space to step to either side.
  return (
    trees.length >= 26 &&
    trees[0].x === 0 &&
    trees[0].z === 5.75 &&
    trees.every(
      ({ x, z }, i) =>
        Number.isFinite(x + z) &&
        Math.abs(x) <= 16.5 &&
        Math.abs(z) <= 12.5 &&
        x * x + z * z >= 32 &&
        (!i || (Math.abs(x) >= 1.25 && Math.abs(z) >= 1.2)),
    ) &&
    // The furthest permitted detour, out and back along both axes on foot.
    (2 * (16.5 + 12.5 + 4)) / 5.25 < 40
  );
}
export function reserveRows(trees, routes = null) {
  if (routes) {
    if (safeRows(trees, routes)) return trees;
    const clear = lanes(routes),
      reserve = [{ x: 1.7, z: 5.76 }];
    for (let x = -16; x <= 16; x += 3.2)
      for (let z = -12; z <= 12; z += 3) {
        if (
          x * x + z * z < 32 ||
          !clear(x, z, 0.53) ||
          Math.hypot(x - 1.7, z - 5.76) < 2.8
        )
          continue;
        reserve.push({ x, z });
      }
    if (!safeRows(reserve, routes)) throw Error("Unreachable reserve parcel");
    return reserve;
  }
  if (safeRows(trees)) return trees;
  const reserve = [{ x: 0, z: 5.75 }];
  for (const x of [-15, -11, -7, -3, 3, 7, 11, 15])
    for (const z of [-11, -7, -3, 3, 7, 11])
      if (x * x + z * z >= 32) reserve.push({ x, z });
  if (!safeRows(reserve)) throw Error("Reserve grove unavailable");
  return reserve;
}
export function surveyFarm({ seed, site, generator = 4 }) {
  if (site == null) return { generator: 2 };
  const biome = lands[site % 6],
    layout = choose(stream(seed, 18), 4);
  return {
    seed,
    site,
    generator,
    biome,
    layout,
    itinerary: schedule(seed, site),
    gate: mix(seed, 14) % 4,
    pattern: mix(seed, 70) % 3,
    ...(generator >= 4 ? { land: survey(seed, site, biome) } : {}),
  };
}
export function routeFarm(surveyed) {
  if (!surveyed.land) return surveyed;
  return {
    ...surveyed,
    routes: connect(surveyed.land, surveyed.itinerary, surveyed.layout),
  };
}
export function grow(seed, site, generator = 4) {
  return plantRows(routeFarm(surveyFarm({ seed, site, generator })));
}
export function plantRows(lot) {
  if (lot.generator === 2) return lot;
  const { seed, site, land, routes } = lot;
  const lane = routes ? lanes(routes) : null;
  const opening = land
    ? { x: 1.7 * land.drainageSide, z: 5.76 }
    : { x: 0, z: 5.75 };

  const r = stream(seed, 18),
    biome = lands[site % 6],
    layout = choose(r, 4),
    trees = [];
  const orient = choose(r, 2) * 2 - 1,
    wave = r() * 6,
    spacing = 3.45 + r() * 0.44;
  for (let i = -4; i <= 4; i++)
    for (let j = -3; j <= 3; j++) {
      const bend =
        layout === 0
          ? 0.82 * Math.sin(j + wave)
          : layout === 1
            ? ((j + 4) % 2) * 1.25
            : layout === 2
              ? j * 0.48 * orient
              : 0;
      const x = i * spacing + bend + (r() - 0.5) * 0.84,
        z =
          j * 3.7 +
          (layout === 3
            ? 1.15 * Math.sin(i + wave)
            : 0.34 * Math.sin(i + wave)) +
          (r() - 0.5) * 0.7;
      const omission = r();
      if (
        Math.abs(x) > 16.5 ||
        Math.abs(z) > 12.5 ||
        x * x + z * z < 32 ||
        Math.abs(x) < 1.25 ||
        Math.abs(z) < 1.2 ||
        omission < 0.055
      )
        continue;
      if (lane) {
        // A candidate is moved a short distance along its own row before
        // omission. Reject full trunk discs, including the pickup tree.
        const fit = (u, v) =>
          Math.abs(u) <= 16.5 &&
          Math.abs(v) <= 12.5 &&
          u * u + v * v >= 32 &&
          lane(u, v, 0.53) &&
          (u - opening.x) ** 2 + (v - opening.z) ** 2 >= 2.7 ** 2 &&
          !trees.some((q) => (u - q.x) ** 2 + (v - q.z) ** 2 < 2.7 ** 2);

        for (const [a, b] of [
          [0, 0],
          [0.81, 0],
          [-0.81, 0],
          [0, 0.85],
          [0, -0.85],
        ]) {
          const u = x + a,
            v = z + b;
          if (!fit(u, v)) continue;
          trees.push({ x: u, z: v });
          break;
        }
        continue;
      }
      trees.push({ x, z });
    }
  trees.unshift(opening);
  const planted = reserveRows(trees, routes);
  if (!land)
    return {
      seed,
      site,
      biome,
      layout,
      trees: planted,
      itinerary: lot.itinerary,
      gate: lot.gate,
      pattern: lot.pattern,
    };
  return { ...lot, trees: planted, reserve: trees !== planted };
}
export function decorate(estate, models) {
  const r = stream(estate.seed, 90),
    budget = {
      tree: 8,
      pine: 4,
      stone: 4,
      lantern: 2,
      crate: 3,
      pumpkin: 3,
      fence: 4,
      hill: 3,
    },
    sets = {};
  for (const p of estate.props) {
    const n = models[p.kind].count;
    if (!sets[p.kind]) sets[p.kind] = { start: choose(r, n), step: 0 };
    const set = sets[p.kind],
      size = Math.min(n, budget[p.kind] || 1);
    p.variant = (set.start + (set.step++ % size) * 11) % n;
  }
  return estate;
}
