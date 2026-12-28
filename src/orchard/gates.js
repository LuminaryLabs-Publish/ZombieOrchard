// The orchard rectangle is still the construction and crop boundary. Add
// walkable arms at the gaps in the rails, without opening the solid panels.
// Projection onto the nearest valid rectangle lets a diagonal run slide along
// a post instead of snapping all the way back inside the orchard.
const { abs, min, max } = Math;
const clamp = (n, lo, hi) => min(hi, max(lo, n));

export function constrainPlayer(p, field) {
  const [X, Z] = field.extent;
  const x = p.x,
    z = p.z;
  if (abs(x) <= X && abs(z) <= Z) return p;
  let u = clamp(x, -X, X),
    v = clamp(z, -Z, Z);
  let d = (u - x) ** 2 + (v - z) ** 2;
  if (field.homestead) {
    for (const [left, right, back, front] of field.homestead.bounds) {
      const a = clamp(x, left, right),
        b = clamp(z, back, front);
      const dist = (a - x) ** 2 + (b - z) ** 2;
      if (dist < d) {
        u = a;
        v = b;
        d = dist;
        if (!d) break;
      }
    }
  }
  p.x = u;
  p.z = v;
  return p;
}

export function legalPlayer(p, field) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
  const q = constrainPlayer({ x: p.x, z: p.z }, field);
  return p.x === q.x && p.z === q.z;
}

// The north gate opens into the protected yard. Danger begins at the fence,
// not at the invisible line that originally limited harvesting and building.
export function isOutside(p, field) {
  return (
    !!field.homestead &&
    (abs(p.x) > field.extent[0] + 1.5 || p.z > field.extent[1] + 1 || p.z < -22)
  );
}

const throat = 0.83,
  shoulder = 1.42;

// Steer towards the opening only while the rail separates the two actors.
// Once through it, a wide shoulder is a valid destination. Steering back to
// the opening there strands pursuers in a loop at the edge of the throat.
export function pursuitAim(field, enemy, target) {
  const [X, Z] = field.extent;
  if (abs(enemy.x) > X && target.x * Math.sign(enemy.x) <= X &&
      abs(target.z) > throat)
    return { x: Math.sign(enemy.x) * (X - 1), z: 0 };
  if (abs(enemy.z) > Z && target.z * Math.sign(enemy.z) <= Z &&
      abs(target.x) > throat)
    return { x: 0, z: Math.sign(enemy.z) * (Z - 1) };
  if (abs(target.x) > X && enemy.x * Math.sign(target.x) < X &&
      abs(enemy.z) > throat)
    return { x: Math.sign(target.x) * X, z: 0 };
  if (abs(target.z) > Z && enemy.z * Math.sign(target.z) < Z &&
      abs(enemy.x) > throat)
    return { x: 0, z: Math.sign(target.z) * Z };
  return target;
}

function plan(field) {
  const [x, z] = field.land.apron,
    [X, Z] = field.extent;
  const edge = X + 7,
    south = Z + 7,
    step = z + 0.41;
  return {
    porch: { x, z },
    forage: [
      { x: edge - 1, z: 0, standX: edge - 1, standZ: -1.95 },
      { x: 0, z: south - 1, standX: 1.95, standZ: south - 1 },
      { x: 1 - edge, z: 0, standX: 1 - edge, standZ: -1.95 },
    ],
    bounds: [
      [-edge, edge, -throat, throat],
      [-throat, throat, step, south],
      [X + 2.5, edge, -throat, shoulder],
      [-edge, -X - 2.5, -throat, shoulder],
      [-shoulder, throat, Z + 2, south],
    ],
    ends: {
      north: [x, z],
      east: [edge, 0],
      west: [-edge, 0],
      south: [0, south],
    },
  };
}

function extend(field, goal) {
  const routes = field.routes.map((route) => {
    const end = goal.ends[route.id];
    if (!end) return route;
    const [x, z] = route.points.at(-1);
    if (x === end[0] && z === end[1]) return route;
    return { ...route, points: [...route.points, end] };
  });
  return { ...field, routes, homestead: goal };
}

// A pine can stand clear of the path at the roots but cover the keeper in
// the actual south-facing projection. Allow the entire crown at 52 degrees.
function occludes(p, goal) {
  const r = p.scale * 1.8,
    low = p.z - (p.scale * 5.08) / Math.tan((52 * Math.PI) / 180) - r;
  if (p.z + r < -shoulder - 0.5) return p.z > -26 && abs(p.x) < 9 + r;
  return (
    (abs(p.x) < shoulder + r + 0.5 && low < goal.ends.south[1] + 0.5) ||
    (abs(p.x) < goal.ends.east[0] + r + 0.5 && low < shoulder + 0.5)
  );
}

function coversStand(p, goal) {
  const r = p.scale * 0.88 + 0.73;
  return goal.forage.some(
    ({ standX, standZ }) => (p.x - standX) ** 2 + (p.z - standZ) ** 2 < r * r,
  );
}

function inspect(field, goal) {
  const gaps = [],
    blocked = [],
    relocate = [];
  const [X, Z] = field.extent;
  const barn = field.props.find((p) => p.kind === "barn");
  if (
    !barn ||
    abs(barn.x - goal.porch.x) > 0.01 ||
    abs(barn.z + 3 * barn.scale - goal.porch.z) > 0.01
  )
    blocked.push("porch anchor");
  for (const [id, end] of Object.entries(goal.ends)) {
    const route = field.routes.find((r) => r.id === id);
    const dx = Math.sign(end[0]),
      dz = Math.sign(end[1]);
    if (!route?.points.some(([x, z]) => x === dx * X && z === dz * Z)) {
      blocked.push(id + " gate");
      continue;
    }
    const [x, z] = route.points.at(-1);
    const p = { x: end[0], z: id === "north" ? goal.bounds[1][2] : end[1] };
    const observed = constrainPlayer({ ...p }, field);
    if (
      x !== end[0] ||
      z !== end[1] ||
      p.x !== observed.x ||
      p.z !== observed.z ||
      !legalPlayer({ x: p.x - dx, z: p.z - dz }, field)
    ) {
      gaps.push({ id, expected: p, observed, routeEnd: [x, z] });
    }
  }
  for (const p of field.props) {
    if (p.kind === "pine" && occludes(p, goal)) relocate.push(p.id);
    if (p.kind === "hill" && p.z < 0 && p.z > -25 - 7.7 * p.scale)
      relocate.push(p.id);
    if ((p.kind === "stone" || p.kind === "pumpkin") && coversStand(p, goal))
      relocate.push(p.id);
    // A house, planted tree, fence or lamp is a protected input. Never
    // bulldoze one to make the new movement check turn green.
    if (
      !["tree", "stone", "pumpkin", "crate", "fence", "lantern"].includes(
        p.kind,
      )
    )
      continue;
    const radius =
      p.kind === "fence" ? 1.51 : p.kind === "lantern" ? 0.21 : p.scale * 0.88;
    const clearance = abs(p.x) > X + 2 || p.z > Z + 2 ? shoulder : throat;
    const width = radius + clearance + 0.34;
    if (
      (abs(p.x) >= X - 0.3 && abs(p.z) < width) ||
      (abs(p.z) >= Z - 0.3 && abs(p.x) < width)
    )
      blocked.push(p.id);
  }
  return { gaps, blocked, relocate };
}

function moveBackdrop(field, goal, ids, height) {
  const props = field.props.slice();
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!ids.includes(p.id)) continue;
    if (p.kind === "hill") {
      props[i] = { ...p, z: -25 - 7.7 * p.scale };
      continue;
    }
    // Preserve recipe, identity and tree indices. A stone occupying a basket
    // seat seeks the next clear berth beyond it. Pines recede into the forest.
    const pine = p.kind === "pine",
      lateral = !pine || abs(p.x) >= goal.ends.east[0];
    for (let j = 1; j <= 12; j++) {
      const x = lateral ? p.x + Math.sign(p.x) * j * 1.5 : p.x;
      const z = lateral ? p.z : p.z + Math.sign(p.z) * j * 1.5;
      if (max(abs(x), abs(z)) > 50) continue;
      if (
        pine
          ? occludes({ ...p, x, z }, goal)
          : coversStand({ ...p, x, z }, goal)
      )
        continue;
      const r = (pine ? 1.27 : 0.88) * p.scale;
      if (
        props.some((q) => {
          if (q === p || !["pine", "stone", "pumpkin"].includes(q.kind))
            return false;
          const n = (q.kind === "pine" ? 1.27 : 0.88) * q.scale;
          return (x - q.x) ** 2 + (z - q.z) ** 2 < (r + n) ** 2;
        })
      )
        continue;
      props[i] = { ...p, x, z, y: height(field, x, z) };
      break;
    }
  }
  const roots = props
    .filter((p) =>
      ["tree", "crate", "lantern", "stone", "pumpkin"].includes(p.kind),
    )
    .map((p) => [p.x, p.z, p.kind === "tree" ? 0.42 : p.scale * 0.68]);
  for (const site of goal.forage) roots.push([site.standX, site.standZ, 0.73]);
  return { ...field, props, habitat: { ...field.habitat, roots } };
}

// Sequence owner for the assembled approach. Inspect the actual clamp and
// rendered survey together. Each permitted transform gets one staged attempt.
// Never publish a partial route or mutate the previous accepted layout.
export function settleGates(field, height, allowance = 2) {
  if (field.generator !== 4 || !field.land) return field;
  const goal = plan(field);
  const prior = field.homestead?.receipt;
  const receipt = {
    owner: "orchard.gates",
    remaining: min(2, max(0, Math.floor(allowance)), prior?.remaining ?? 2),
    attempts: [...(prior?.attempts ?? [])],
  };
  let candidate = field;
  let review = inspect(candidate, goal);
  if (!review.gaps.length && !review.relocate.length && !review.blocked.length)
    return field;
  const refuse = (reason) => {
    throw Object.assign(new Error("Farm approach refused: " + reason), {
      receipt,
      review,
    });
  };
  while (
    review.gaps.length ||
    review.relocate.length ||
    review.blocked.length
  ) {
    if (review.blocked.length) refuse(review.blocked.join(", "));
    if (!(receipt.remaining > 0)) refuse("attempt budget");
    const repair = review.gaps.length ? "extend lanes" : "set back scenery";
    if (receipt.attempts.some((a) => a.repair === repair))
      refuse("repeated operation");
    receipt.remaining--;
    const attempt = { repair, before: review };
    receipt.attempts.push(attempt);
    const staged = review.gaps.length
      ? extend(candidate, goal)
      : moveBackdrop(candidate, goal, review.relocate, height);
    const next = inspect(staged, goal);
    if (
      next.blocked.length ||
      next.gaps.length + next.relocate.length >=
        review.gaps.length + review.relocate.length
    )
      refuse("no improvement");
    attempt.accepted = true;
    candidate = staged;
    review = next;
  }
  return {
    ...candidate,
    homestead: {
      ...candidate.homestead,
      receipt: { ...receipt, after: review },
    },
  };
}
