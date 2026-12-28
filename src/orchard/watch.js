// Compile the existing campaign wave policy into a continuation. Keep the
// campaign's exact pacing and reward path even if the extra watch is refused.
export const CAMPAIGN = 5;
export const ACTIVE = 32;
export const campaignCount = (day) => 4 + 3 * day;
export const campaignCadence = (day) => 1.78 - 0.17 * day;
export const standard = Object.freeze({
  last: CAMPAIGN,
  rewardThrough: CAMPAIGN,
  defend: "heart",
  live: 18,
  first: campaignCount(CAMPAIGN),
  growth: 0,
  interval: campaignCadence(CAMPAIGN),
  minimumInterval: campaignCadence(CAMPAIGN),
  surgeEvery: 5,
});
export function waveFor(watch, day) {
  const n = day - CAMPAIGN - 1;
  if (n < 0 || (watch.last && day > watch.last)) return null;
  const force = Math.log2(1 + n / 4);
  return {
    count: watch.first + watch.growth * n,
    live: Math.min(watch.live, 20 + n * 2),
    interval: Math.max(
      watch.minimumInterval,
      watch.interval / (1 + force * 0.56),
    ),
    speed: 1 + Math.min(0.62, force * 0.19),
    damage: 1 + force * 0.18,
    health: Math.floor(force * 1.8),
    surge: (n + 1) % watch.surgeEvery === 0,
  };
}
export function inspectWatch(goal, plan) {
  const gaps = [];
  if (plan.last !== 0) gaps.push("terminal");
  if (plan.defend !== "porch") gaps.push("target");
  if (plan.first < goal.firstWave || plan.growth < goal.growth)
    gaps.push("pressure");
  if (plan.live > ACTIVE || plan.live !== goal.activeLimit)
    gaps.push("concurrency");
  if (plan.rewardThrough !== CAMPAIGN) gaps.push("duplicate payout");
  if (
    plan.interval !== goal.interval ||
    plan.minimumInterval !== goal.minimumInterval ||
    plan.surgeEvery !== goal.surgeEvery
  )
    gaps.push("cadence");
  return gaps;
}

export function resolveWatch({
  goal,
  plan,
  remaining = goal.attempts,
  history = [],
}) {
  const before = inspectWatch(goal, plan);
  const prior = plan.receipt;
  if (prior && prior.revision === goal.revision) {
    remaining = Math.min(remaining, prior.remaining);
    history = prior.attempts;
    if (!before.length) return plan;
  }
  const attempts = history.slice();
  const refuse = (why) => {
    throw Object.assign(new Error("Watch refused: " + why), {
      before,
      attempts,
      remaining,
    });
  };
  if (
    goal.revision !== "mountain-1" ||
    !Number.isInteger(remaining) ||
    !Number.isInteger(goal.attempts) ||
    remaining > goal.attempts ||
    remaining < 0 ||
    goal.attempts > 2 ||
    !Number.isSafeInteger(goal.firstWave) ||
    goal.firstWave <= standard.first ||
    !Number.isSafeInteger(goal.growth) ||
    goal.growth < 1 ||
    !(
      goal.interval > 0 &&
      goal.minimumInterval > 0 &&
      goal.minimumInterval <= goal.interval &&
      Number.isFinite(goal.interval)
    ) ||
    !Number.isInteger(goal.surgeEvery) ||
    goal.surgeEvery < 2 ||
    !Number.isInteger(goal.activeLimit) ||
    goal.activeLimit < 20 ||
    goal.activeLimit > ACTIVE
  )
    refuse("invalid or stale goal");
  if (before.includes("duplicate payout"))
    refuse("campaign settlement is protected");
  if (before.length && goal.locked) refuse("protected author override");
  let accepted = plan;
  if (before.length) {
    // First evaluate one crowd. If that exceeds the actor pool, retain the
    // entire wave but meter admissions as combatants leave the field.
    for (const operation of ["single crowd", "queue reinforcements"]) {
      if (attempts.some((a) => a.operation === operation)) continue;
      if (!remaining) refuse("attempt limit");
      --remaining;
      const record = { operation, remaining };
      attempts.push(record);
      const candidate = {
        ...plan,
        last: 0,
        defend: "porch",
        first: goal.firstWave,
        growth: goal.growth,
        interval: goal.interval,
        minimumInterval: goal.minimumInterval,
        surgeEvery: goal.surgeEvery,
        live:
          operation === "single crowd"
            ? Math.max(goal.activeLimit, goal.firstWave + 9 * goal.growth)
            : goal.activeLimit,
      };
      // Stress the tenth watch here, without expanding a live actor pool.
      // Review the total demand separately from the bounded simultaneous count.
      record.demand = waveFor(candidate, CAMPAIGN + 10).count;
      record.requestedSlots = candidate.live;
      const review = inspectWatch(goal, candidate);
      record.gaps = review;
      if (!review.length) {
        accepted = candidate;
        break;
      }
    }
  }
  const after = inspectWatch(goal, accepted);
  if (after.length) refuse("no safe correction");
  for (const day of [6, 7, 10, 15, 100, 10000]) {
    const w = waveFor(accepted, day),
      next = waveFor(accepted, day + 1);
    if (!w || !(next.count > w.count) || w.live > ACTIVE || w.interval <= 0)
      refuse("invalid replay on night " + day);
  }
  return {
    ...accepted,
    receipt: { revision: goal.revision, before, attempts, remaining, after },
  };
}

// One policy feeds the shop, state transitions and restored saves. A renewal
// waits for the next exposed wave. It cannot be bought by pausing or reloading.
export const MAX_WARD = 3;
export function canBuyWard(s) {
  return s.generator === 4 && s.phase === "day" && !s.ward && !s.wardRest;
}
export function finishWardNight(s, watch) {
  if (s.endless)
    s.wardRest = s.ward === 1 ? watch.ward.unprotectedNights : 0;
  s.ward = Math.max(0, (s.ward ?? 0) - 1);
}

export const watchOperations = [
  {
    id: "orchard.ward",
    version: "1",
    pure: true,
    inputs: { brief: "object", watch: "object" },
    outputs: { watch: "object" },
    execute({ brief, watch }) {
      const { price, nights, unprotectedNights } = brief.ward;
      if (
        !Number.isSafeInteger(price) || price <= 0 ||
        nights !== MAX_WARD || unprotectedNights !== 1 ||
        watch.defend !== "porch" || watch.rewardThrough !== CAMPAIGN
      ) throw Error("Invalid ward terms or unsettled campaign");
      const ward = { price, nights, unprotectedNights };
      return { watch: { ...watch, ward } };
    },
  },
  {
    id: "orchard.inspect-watch",
    version: "1",
    pure: true,
    inputs: { brief: "object" },
    outputs: { inspection: "object" },
    execute({ brief }) {
      const goal = brief.watch;
      const plan = { ...standard };
      return { inspection: { goal, plan, gaps: inspectWatch(goal, plan) } };
    },
  },
  {
    id: "orchard.resolve-watch",
    version: "1",
    pure: true,
    inputs: { inspection: "object" },
    outputs: { watch: "object" },
    execute({ inspection }) {
      return { watch: resolveWatch(inspection) };
    },
  },
];

// Follow the surveyed lanes through the central ring, then up to the apron.
// A saved actor only needs its entrance and next waypoint, never a copied path.
const routes = new WeakMap();
export function invasion(field, gate) {
  let paths = routes.get(field);
  if (!paths) {
    const road = (name) => field.routes.find((r) => r.id === name).points;
    const ring = road("ring"),
      exit = road("north");
    paths = ["east", "south", "west"].map((name, i) => {
      const turn =
        i === 0 ? ring.slice(12, 16).reverse() : ring.slice(i * 4 + 1, 13);
      const points = [
        ...road(name).slice().reverse(),
        ...turn,
        ...exit.slice(1),
      ];
      return points.map(([x, z]) => ({ x, z }));
    });
    routes.set(field, paths);
  }
  return paths[gate];
}
export function nextWaypoint(field, e, home) {
  const path = invasion(field, e.lane);
  // The last stretch is a direct attack on the door. Do not wait for an
  // exact point inside the house or wobble between a crowd and a waypoint.
  while (e.node < path.length - 2) {
    const a = path[e.node - 1],
      b = path[e.node];
    const dx = b.x - e.x,
      dz = b.z - e.z;
    if (dx * dx + dz * dz > 0.65 && dx * (b.x - a.x) + dz * (b.z - a.z) > 0)
      return b;
    e.node++;
  }
  return home;
}
