// The map, collision system and rendering all consume the same integer-grid
// doors and local chamber coordinates. Each stage uses an independent stream
// so changing a torch or encounter can never reroute a stored expedition.
import { mix, shuffle } from "./estate.js";
import { TOTAL } from "./valley.js";

// Site families are ordered like the valley. The deeper galleries cross
// the neighboring seams, while each farm has its own starting formation.
const seams = [
  ["roots", "The Taproot", "Graft", "Briar", "Hollow", "Root Crown", "walker"],
  ["cistern", "Low Water", "Sluice", "Ferry", "Weir", "Drowned Court", "runner"],
  ["ossuary", "Thorn Graves", "Burial", "Thorn", "Barrow", "Bone Throne", "brute"],
  ["forge", "Cinder Mill", "Bellows", "Kiln", "Anvil", "Smelter", "brute"],
  ["frost", "Winter Steps", "Ice", "Rime", "Drift", "Frozen Court", "runner"],
  ["crystal", "Slate Veins", "Shard", "Flint", "Echo", "Prism Vault", "walker"],
];
const cardinal = [
  ["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0],
];
const choose = (random, count) => Math.floor(random() * count);
function stream({ seed, site, day, depth }, stage) {
  const fold = (v) => mix(v >>> 0, Math.floor(v / 4294967296));
  const key = mix(mix(mix(seed, site), fold(day)), fold(depth));
  let counter = 0;
  return () => mix(key ^ stage, counter++) / 4294967296;
}

function excavate({ seed, site, day, depth }) {
  if (
    ![seed, site, day, depth].every(Number.isSafeInteger) ||
    seed < 0 || seed > 0xffffffff || site < 0 || site >= TOTAL ||
    day < 6 || depth < 1
  ) throw Error("Invalid dungeon request");
  const request = { seed, site, day, depth };
  const random = stream(request, 101);
  const layer = (site + ((depth - 1) % seams.length)) % seams.length;
  const [theme, title] = seams[layer];
  const name = ["", "West ", "High "][Math.floor(site / 6)] + title;
  const rooms = [];
  function add([x, z], kind) {
    const room = { id: rooms.length, x, z, kind, doors: [] };
    rooms.push(room);
    return room;
  }
  function link(a, b) {
    const i = cardinal.findIndex(([, x, z]) =>
      a.x + x === b.x && a.z + z === b.z);
    if (i === -1) throw Error("Non-adjacent dungeon rooms");
    a.doors.push({ to: b.id, side: cardinal[i][0] });
    b.doors.push({ to: a.id, side: cardinal[(i + 2) % 4][0] });
  }

  // Every start offers a real choice between two distinct approaches.
  // A loop returns the keeper to the entrance without a one-way portal.
  const turn = choose(random, 4);
  const [, ax, az] = cardinal[turn];
  const [, bx, bz] = cardinal[(turn + (random() < 0.5 ? 1 : 3)) % 4];
  const grid = (x, z) => [ax * x + bx * z || 0, az * x + bz * z || 0];
  const entry = add([0, 0], "entry");
  const armed = add(grid(1, 0), "fight");
  // The introductory cellar rejoins after one chamber. Subsequent
  // descents can lead around a central vault or divide east from west.
  const plan = depth === 1 ? 0 : choose(stream(request, 106), 4);
  const trapped = add(plan === 1 ? grid(-1, 0) : grid(0, 1), "trap");
  link(entry, armed);
  link(entry, trapped);
  function branch(start, x, z) {
    const next = add(grid(x, z), random() < 0.5 ? "trap" : "fight");
    link(start, next);
    return next;
  }
  let last, end;
  if (plan === 0) {
    last = add(grid(1, 1), "fight");
    link(armed, last);
    link(trapped, last);
    end = random() < 0.5 ? grid(2, 1) : grid(1, 2);
    if (random() < 0.5) {
      const turn = add(end, random() < 0.5 ? "trap" : "fight");
      link(last, turn);
      last = turn;
      end = grid(2, 2);
    }
  } else if (plan === 1) {
    const left = branch(armed, 1, 1);
    const right = branch(trapped, -1, 1);
    last = add(grid(0, 1), "fight");
    link(left, last);
    link(right, last);
    end = grid(0, 2);
  } else {
    const outer = branch(armed, 2, 0);
    const inner = plan === 2 ? branch(trapped, 1, 1) :
      branch(branch(branch(trapped, 0, 2), 1, 2), 2, 2);
    last = add(grid(2, 1), "fight");
    link(outer, last);
    link(inner, last);
    if (plan === 2) {
      last = branch(last, 2, 2);
      end = grid(1, 2);
    } else end = grid(1, 1);
  }

  // Grow connected branches from actual frontier cells. The boss socket
  // remains reserved, so side rooms cannot unexpectedly open into it.
  const extras = ["spring", "treasure"];
  const extraCount = Math.min(4, 9 - rooms.length, choose(random, 3) + Math.floor(depth / 3));
  for (let i = 0; i < extraCount; i++)
    extras.push(["fight", "fight", "trap", "treasure"][choose(random, 4)]);
  for (const kind of shuffle(extras, random)) {
    const edges = [];
    for (const a of rooms) {
      if (a === entry) continue;
      for (const [, dx, dz] of cardinal) {
        const x = a.x + dx, z = a.z + dz;
        if (Math.abs(x) > 2 || Math.abs(z) > 2 ||
            (x === end[0] && z === end[1]) ||
            rooms.some((b) => b.x === x && b.z === z)) continue;
        edges.push({ a, x, z });
      }
    }
    const { a, x, z } = edges[choose(random, edges.length)];
    const room = add([x, z], kind);
    link(a, room);
    if (random() < 0.42) {
      const near = rooms.filter((b) => b !== a && b !== entry &&
        Math.abs(b.x - x) + Math.abs(b.z - z) === 1);
      if (near.length) link(near[choose(random, near.length)], room);
    }
  }
  const boss = add(end, "boss");
  link(last, boss);
  return { ...request, theme, name, rooms, boss: boss.id };
}

// Eight sockets around the clear central cross. The two rings leave
// clearance for dodging, changing lanes and entering from every door.
function sockets(room) {
  const result = [];
  for (let i = 0; i < 4; i++) {
    const x = i < 2 ? -1 : 1, z = i % 2 ? -1 : 1;
    const wide = (room.style + i) % 2;
    result.push({ x: x * 3, z: z * (wide ? 3.8 : 2.7) });
    result.push({ x: x * 5.9, z: z * (wide ? 2.7 : 3.8) });
  }
  return result;
}
function clear(p, items) {
  return Math.abs(p.x) + p.r <= 7.6 && Math.abs(p.z) + p.r <= 5.5 &&
    Math.abs(p.x) - p.r >= 1.4 && Math.abs(p.z) - p.r >= 1.4 &&
    !items.some((b) => (p.x - b.x) ** 2 + (p.z - b.z) ** 2 <
      (p.r + b.r + 0.35) ** 2);
}

// Check an artist's preferred socket first. A clash may move only the new
// piece, once, to an available socket. Never move the door or drop a hazard.
export function fitSocket(point, items, options, allowance = 1) {
  if (clear(point, items)) return point;
  if (allowance === 1) {
    for (const spot of options) {
      const moved = { ...spot, r: point.r };
      if (clear(moved, items)) return moved;
    }
  }
  throw Error("No safe chamber socket");
}
function fitVaults(layout) {
  const [, , a, b, c, throne] = seams.find(([key]) => key === layout.theme);
  const suffix = { entry: "Landing", treasure: "Cache", fight: "Hall",
    trap: "Gauntlet", spring: "Spring" };
  const used = new Map();
  let repairs = 0;
  const rooms = layout.rooms.map((room) => {
    const random = stream(layout, 201 + room.id);
    const style = choose(random, 6);
    const variant = used.get(room.kind) || 0;
    used.set(room.kind, variant + 1);
    const prefix = [a, b, c][variant % 3];
    const index = variant >= 3 ? " " + (1 + Math.floor(variant / 3)) : "";
    const name = room.kind === "boss" ? throne :
      prefix + " " + suffix[room.kind] + index;
    const options = shuffle(sockets({ style }), random);
    const obstacles = [], traps = [];
    const count = room.kind === "boss" ? 0 : 1 + choose(random, 2);
    const teeth = room.kind === "trap" ? 2 + choose(random, 2) :
      room.kind === "fight" && layout.depth >= 3 ? 1 :
      room.kind === "boss" ? Math.min(2, Math.floor(layout.depth / 2)) : 0;
    for (let i = 0; i < count; i++) {
      obstacles.push({ ...options[i], r: (7 + choose(random, 3)) / 10 });
    }
    for (let i = 0; i < teeth; i++) {
      // Favor the inner ring where short cuts carry more risk.
      const choice = { ...options.filter((s) => Math.abs(s.x) === 3)[i],
        r: (8 + choose(random, 4)) / 10 };
      const chosen = fitSocket(choice, obstacles.concat(traps), options);
      if (chosen !== choice) repairs++;
      traps.push(chosen);
    }
    return { ...room, style, name, obstacles, traps };
  });
  return { ...layout, rooms, repairs };
}

function postGuards(chambers) {
  const { depth, site } = chambers;
  const local = seams.find(([key]) => key === chambers.theme)[6];
  const tier = Math.min(3, Math.floor(depth / 3) + Math.floor(site / 6));
  const rooms = chambers.rooms.map((room) => {
    const random = stream(chambers, 301 + room.id);
    const count = {
      entry: 0, spring: 0, treasure: 1 + Math.min(tier, 2),
      fight: 2 + tier + choose(random, 2),
      trap: 1 + Math.min(tier, 2),
      boss: 1 + tier,
    }[room.kind];
    const fixtures = room.obstacles.concat(room.traps);
    const free = shuffle(sockets(room), random).filter((p) =>
      clear({ ...p, r: 0.8 }, fixtures));
    // More cover means fewer enemies at once. Never exceed six actors.
    const enemies = free.slice(0, count).map((p, i) => {
      const kind = i === 0 && room.kind === "boss" ? "king" :
        i === 0 ? local :
        ["walker", "runner", tier > 0 ? "brute" : "walker"][choose(random, 3)];
      return { ...p, kind };
    });
    const reward = {
      entry: 0, spring: 0, treasure: 3 + choose(random, 3),
      fight: 1 + Math.floor(enemies.length / 3), trap: 2 + choose(random, 2),
      boss: 6 + tier + choose(random, 2),
    }[room.kind];
    return { ...room, enemies, reward };
  });
  return { ...chambers, rooms };
}

function operation(id, input, output, run) {
  return {
    id: "orchard." + id, version: "1", pure: true,
    inputs: { [input]: "object" }, outputs: { [output]: "object" },
    execute: (args) => ({ [output]: run(args[input]) }),
  };
}
export const depthOperations = [
  operation("excavate", "request", "layout", excavate),
  operation("fit-vaults", "layout", "chambers", fitVaults),
  operation("post-guards", "chambers", "floor", postGuards),
];

// The same operations run synchronously in the simulation and asynchronously
// through dungeon.nexus, chambers.nexus and encounters.nexus for authoring.
export function buildFloor(request) {
  const [survey, fit, guard] = depthOperations;
  const layout = survey.execute({ request });
  const chambers = fit.execute(layout);
  return guard.execute(chambers).floor;
}
