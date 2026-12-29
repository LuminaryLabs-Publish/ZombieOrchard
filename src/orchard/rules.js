import {farmLife} from "./farm-life.js";
import {pack} from "./cohesion.js";
import { checkDescent, underground } from "./descent.js";
import {at,cell} from "./frontier.js";
import {chart,validateMist} from "./shroud.js";
import {checkLand,roam,work,remote} from "./homestead.js";
import { mountainOffer, mountainStock, isMountainItem, forge } from "./clock.js";
import { isOutside, constrainPlayer, legalPlayer, pursuitAim } from "./gates.js";
import {
  ACTIVE,
  CAMPAIGN,
  MAX_WARD,
  canBuyWard,
  finishWardNight,
  campaignCount,
  campaignCadence,
  invasion,
  nextWaypoint,
  waveFor,
} from "./watch.js";
import { blocksRoute } from "./land.js";
import { validExpedition, caravan } from "./valley.js";
import { mix } from "./estate.js";
// Metres and seconds. All random choices advance the run's own saved stream.
export const STEP = 1 / 30,
  DAYS = CAMPAIGN;
export const supplies = [
  ["wood", 5],
  ["apples", 6],
  ["scrap", 3],
];
export const tools = {
  branch: { name: "Old branch", damage: 2, reach: 2.6, delay: 0.57 },
  axe: { name: "Woodsman’s axe", damage: 5, reach: 3, delay: 0.56 },
  scythe: { name: "Moon scythe", damage: 4, reach: 4.1, delay: 0.38 },
};
export function offer(id, watch) {
  if (isMountainItem(id)) return mountainOffer(id,watch);
  return id === "ward"
    ? [
        "Three-night ward",
        "Shield yourself and the objective. Endless nights require one unprotected night before renewal.",
        { money: watch.ward.price },
      ]
    : catalog[id];
}
export const catalog = {
  temper: [
    "Temper axe",
    "Smith · forge an edge for +3 axe damage.",
    { scrap: 5, money: 20 },
  ],
  freight: [
    "Trade caravan",
    "Exchange a basket for timber and iron.",
    { apples: 5 },
  ],
  mill: [
    "Millworks",
    "Saw wood into bolts, powering linked towers.",
    { wood: 5, scrap: 2 },
  ],
  turret: [
    "Bolt tower",
    "Fires at the closest foe within 9 m.",
    { money: 24, wood: 4, scrap: 1 },
  ],
  barricade: [
    "Thorn wall",
    "Stops the dead and hurts attackers.",
    { wood: 3, money: 5 },
  ],
  shed: [
    "Cider shed",
    "Earn 16 coins and heal 15 at dawn.",
    { wood: 4, money: 8 },
  ],
  sell: ["Sell "+pack.life.basket+" apples", "Trade a full basket.", { apples: pack.life.basket }],
  timber: ["Buy 5 wood", "Construction timber.", { money: 10 }],
  scrap: ["Buy 2 scrap", "For towers and forged tools.", { money: 12 }],
  hire: [
    "Hire a picker",
    "Gathers apples by day and shoots by night.",
    { money: 25 },
  ],
  axe: ["Woodsman’s axe", "5 damage · 3 m reach", { money: 28, scrap: 1 }],
  scythe: [
    "Moon scythe",
    "4 damage · wide, fast sweep",
    { money: 64, scrap: 4 },
  ],
  heal: ["Drink cider", "Recover 35 health.", { apples: 3 }],
  repair: [
    "Tend the heart",
    "Recover 30 shrine health.",
    { apples: 4, wood: 2 },
  ],
  mend: [
    "Mend the defenses",
    "Repair all standing structures by 40.",
    { wood: 3, money: 8 },
  ],
};
export const groups = {
  construction: ["turret", "barricade", "shed", "repair", "mend"],
  exchange: ["sell", "timber", "scrap", "axe", "scythe"],
  roster: ["hire"],
  inventory: ["heal"],
};
export const nights = [
  "The trespassers",
  "A quicker hunger",
  "The heavy harvest",
  "A bitter frost",
  "The fallen king",
];
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const rand = (s) =>
  (s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0) / 4294967296;
const nearest = (items, pos, r = Infinity) => {
  let found = null;
  for (const v of items) {
    if (Math.abs(v.x - pos.x) > r || Math.abs(v.z - pos.z) > r) continue;
    const d = dist(v, pos);
    if (d <= r) {
      r = d;
      found = v;
    }
  }
  return found;
};
const face = (p, t) => Math.atan2(t.x - p.x, t.z - p.z);
export function replenish(s, field) {
  const left = Math.max(0, Math.min(26, field.trees.length) - s.fruit.length);
  const occupied = new Set(s.fruit.map((a) => a.tree));
  const open = field.trees.map((_, i) => i).filter((i) => !occupied.has(i));
  for (let i = 0; i < left && open.length; i++) fruit(s, field, open);
}
function fruit(s, field, free) {
  free ??= field.trees
    .map((_, i) => i)
    .filter((i) => !s.fruit.some((a) => a.tree === i));
  if (!free.length) return;
  const t = field.trees[free.splice(Math.floor(rand(s) * free.length), 1)[0]],
    a = rand(s) * 6.28;
  s.fruit.push({
    id: ++s.serial,
    x: t.x + Math.sin(a) * 1.28,
    z: t.z + Math.cos(a) * 1.28,
    tree: field.trees.indexOf(t),
    gold: rand(s) < (s.voyage?.crop === 1 ? 0.34 : 0.18),
  });
}
export function fresh(
  field,
  seed = 9182,
  mode = "standard",
  voyage = null,
  ticket = 0,
  practice = false,
) {
  const s = {
    version: 2,
    seed,
    rng: seed,
    serial: 0,
    mode,
    frame: 0,
    day: 1,
    phase: "day",
    left: 50,
    age: 0,
    spawn: 0,
    remaining: 0,
    pressure: 0,
    curse: 4,
    score: 0,
    kills: 0,
    picked: 0,
    player: {
      x: 0,
      z: 3,
      yaw: 0,
      hp: 100,
      stamina: 100,
      hurt: 0,
      swing: 0,
      cool: 0,
      moving: false,
    },
    heart: { x: 0, z: 0, hp: 100, hurt: 0 },
    money: 40,
    wood: 12,
    scrap: 3,
    apples: 0,
    owned: ["branch"],
    tool: "branch",
    fruit: [],
    pests: [],
    built: [],
    hands: [],
    bolts: [],
    ended: "",
    message: "",
    note: 0,
  };
  if (voyage) {
    Object.assign(s, {
      version: 3,
      ...(field.land ? { generator: 4,landVersion:pack.land.revision } : {}),
      ...(field.homestead ? { ward: 0, wardRest: 0, gathered: 0 } : {}),
      voyage,
      ticket,
      practice,
      enemyRng: mix(seed, 301),
      itinerary: field.itinerary,
      solved: ["", "", "", ""],
      salvage: 0,
      pips: 0,
      cider: 0,
      rescued: -1,
      gate: field.gate,
      pattern: field.pattern,
      supply: 0,
      hero: voyage.hero < 0 ? mix(seed, 111) % 60 : voyage.hero,
    });
    s.wood += Math.min(4, voyage.rank);
    s.money += caravan(voyage, true);
    s.fruit.push({ id: ++s.serial, x: 0, z: 4.45, tree: 0, gold: false });
  }
  replenish(s, field);
  return s;
}
export function validateSave(v, field, watch) {
  const modern = v?.version === 3 && v.generator === 4 && !!field.homestead;
  const extended = modern && v.endless === true && !v.practice;
  if (
    v &&
    ((v.endless !== undefined && !extended) ||
      (extended && (v.lure || v.fire || v.cleared)) ||
      (v.wardRest !== undefined &&
        (!modern || (v.wardRest !== 0 &&
          (v.wardRest !== 1 || !extended || v.ward !== 0)))) ||
      ["ward", "gathered"].some(
        (k) =>
          v[k] !== undefined &&
          (!modern ||
            !Number.isInteger(v[k]) ||
            v[k] < 0 ||
            v[k] > (k === "ward" ? MAX_WARD : 7)),
      ))
  )
    throw Error("Invalid homestead state");
  if (
    !v ||
    (v.version !== 2 && (v.version !== 3 || !validExpedition(v))) ||
    !["gentle", "standard", "blight"].includes(v.mode) ||
    !["day", "night"].includes(v.phase) ||
    v.ended ||
    !Number.isSafeInteger(v.day) ||
    v.day < 1 ||
    (extended ? v.day <= DAYS : v.day > DAYS)
  )
    throw Error("Invalid season");
  if (
    v.version === 2 &&
    [
      "generator",
      "voyage",
      "hero",
      "itinerary",
      "ticket",
      "bridge",
      "fire",
      "pattern",
      "gate",
    ].some((k) => k in v)
  )
    throw Error("Unexpected expedition fields");
  if (
    v.version === 3 &&
    ((v.generator !== undefined && v.generator !== 4) ||
      !!field.land !== (v.generator === 4) ||
      v.voyage.site !== field.site ||
      v.seed !== field.seed ||
      v.pattern !== field.pattern ||
      v.gate !== field.gate ||
      v.itinerary.some((o, i) =>
        ["kind", "x", "z"].some((k) => o[k] !== field.itinerary[i][k]),
      ))
  )
    throw Error("Departure differs from generated farm");
  const template = fresh(field);
  const wave = extended && watch && waveFor(watch, v.day);
  if (extended && (!wave || !Number.isSafeInteger(wave.count)))
    throw Error("Invalid watch");
  function check(o, shape) {
    for (const [k, val] of Object.entries(shape)) {
      if (
        Array.isArray(val)
          ? !Array.isArray(o[k])
          : typeof val === "number"
            ? !Number.isFinite(o[k])
            : typeof val === "object"
              ? !o[k] || typeof o[k] !== "object"
              : typeof val !== typeof o[k]
      )
        throw Error("Invalid save data");
    }
  }
  check(v, template);
  check(v.player, template.player);
  check(v.heart, template.heart);
  if (
    !v.owned.includes(v.tool) ||
    v.owned.some((t) => !Object.hasOwn(tools, t)) ||
    v.player.hp <= 0 ||
    v.heart.hp <= 0 ||
    v.remaining < 0 ||
    v.remaining > (wave ? wave.count + 12 : 50) ||
    v.fruit.length > field.trees.length ||
    v.hands.length > 3 ||
    v.built.length > (v.range?10*(1+Object.keys(v.range.cells).length):10) ||
    v.pests.length > (wave ? wave.live : 18) ||
    v.bolts.length > 32
  )
    throw Error("Invalid inventory");
  for (const p of [
    v.player,
    ...v.fruit,
    ...v.pests,
    ...v.built,
    ...v.hands,
    ...v.bolts,
  ])
    if (!(
      Number.isFinite(p.x) &&
      Number.isFinite(p.z) &&
      (v.range&&(p===v.player||v.built.includes(p)||v.bolts.includes(p)||v.pests.includes(p)&&p.scout)&&Math.max(Math.abs(p.x),Math.abs(p.z))<1e9||
      Math.abs(p.x) <= (modern ? 28 : 24) &&
      Math.abs(p.z) <= (modern ? 24 : 21))
    ))
      throw Error("Invalid coordinates");
  for (const p of v.pests)
    if (
      !Object.hasOwn(enemies, p.kind) ||
      !(p.hp > 0) ||
      (extended && !v.dive
        ? !Number.isInteger(p.lane) ||
          p.lane < 0 ||
          p.lane > 2 ||
          !Number.isInteger(p.node) ||
          p.node < 1 ||
          p.node >= invasion(field, p.lane).length
        : p.lane !== undefined || p.node !== undefined)
    )
      throw Error("Invalid wave");
  for (const b of v.built)
    if (!["shed", "turret", "barricade"].includes(b.kind))
      throw Error("Invalid structure");
  if (
    v.frame < 0 ||
    !Number.isSafeInteger(v.frame) ||
    v.left < 0 ||
    v.left > 50 ||
    ![
      v.serial,
      v.rng,
      v.seed,
      v.money,
      v.wood,
      v.scrap,
      v.apples,
      v.remaining,
      v.kills,
      v.score,
      v.picked,
    ].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
    throw Error("Invalid counter");
  if (
    v.heart.x !== (extended ? field.homestead.porch.x : 0) ||
    v.heart.z !== (extended ? field.homestead.porch.z : 0) ||
    v.heart.hp > 100 ||
    v.player.hp > 100 ||
    !v.owned.includes("branch") ||
    v.player.stamina < 0 ||
    v.player.stamina > 100 ||
    !(v.range&&remote(v.player))&&!legalPlayer(v.player, field)
  )
    throw Error("Invalid keeper");
  checkLand(v);validateMist(v);
  checkDescent(v,field,watch);
  if (v.dive && !v.dive.portal && !legalPlayer(v.dive.porch,field)) throw Error("Invalid return point");
  const ids = new Set();
  for (const a of [...v.fruit, ...v.pests, ...v.hands, ...v.built]) {
    if (
      !Number.isSafeInteger(a.id) ||
      a.id < 1 ||
      a.id > v.serial ||
      ids.has(a.id)
    )
      throw Error("Invalid object identity");
    ids.add(a.id);
  }
  for (const a of v.fruit)
    if (
      !Number.isInteger(a.tree) ||
      !field.trees[a.tree] ||
      typeof a.gold !== "boolean"
    )
      throw Error("Invalid fruit");
  for (const e of v.pests)
    check(e, {
      damage: 0,
      speed: 0,
      wind: 0,
      stun: 0,
      cool: 0,
      swing: 0,
      hurt: 0,
      yaw: 0,
      max: 0,
      hp: 0,
    });
  for (const e of v.pests)
    if (e.mutant && !v.voyage) throw Error("Invalid mutant");
    else if (e.kind === "king") {
      check(e, { slam: 0 });
      if (e.mark) check(e.mark, { x: 0, z: 0 });
    }
  for (const b of v.built) check(b, { hp: 0, max: 0, cool: 0, yaw: 0 });
  for (const b of v.bolts) check(b, { damage: 0, target: 0, yaw: 0 });
  for (const a of v.hands) check(a, { cool: 0, moving: false, yaw: 0 });
  return structuredClone(v);
}
export function notice(s, message) {
  s.message = message;
  s.note = 2.6;
}
export function available(s, r) {
  if (s.dive) return [];
  const a = [...(groups[r] || [])],
    w = s.voyage;
  if (!w) return a;
  if (r === "exchange") {
    a.unshift(...mountainStock(s));
    if (canBuyWard(s)) {
      if (s.endless) a.unshift("ward");
      else a.push("ward");
    }
    if (
      w.works.includes(1) &&
      w.roles.includes(0) &&
      s.owned.includes("axe") &&
      !s.tempered
    )
      a.push("temper");
    if (w.works.includes(3)) a.push("freight");
  }
  if (
    r === "construction" &&
    w.works.includes(0) &&
    s.built.some((b) => b.kind === "turret") &&
    !s.mill
  )
    a.push("mill");
  return a;
}
export function trade(s, id, limits, field, emit, watch) {
  const fail = (msg) => {
    notice(s, msg);
    return false;
  };
  if (id==="hire"&&s.range&&remote(s.player))return fail("Hire crew at home");
  if (s.dive && id !== "heal") return false;
  if (isMountainItem(id)) {
    if (!watch?.clock || !watch.forge || !mountainStock(s).includes(id)) return false;
  } else if (id !== "ward" && !Object.hasOwn(catalog, id)) return false;
  if (
    id === "ward" &&
    (!field.homestead || !watch?.ward || !available(s, "exchange").includes(id))
  )
    return fail(s.wardRest ? "Survive one unprotected night to renew your ward." : "Buy a ward by day once the old one expires.");
  if (id === "heal" && s.cider > 0 && s.player.hp < 100) {
    s.cider--;
    s.player.hp = Math.min(s.player.hp + 45, 100);
    notice(s, "Pressed cider · restored health");
    emit("heal", s.player);
    return true;
  }
  const [name, , cost] = offer(id, watch);
  if (Object.entries(cost).some(([k, v]) => s[k] < v))
    return fail("Missing supplies");
  const build = ["turret", "barricade", "shed"].includes(id);
  if (build) {
    if (s.built.length >= limits.structures)
      return fail("All ten plots in use");
    if (id === "shed" && s.built.some((b) => b.kind === "shed"))
      return fail("One cider shed per farm");
    if (
      Math.abs(s.player.x) > field.extent[0] - 1 ||
      Math.abs(s.player.z) > field.extent[1] - 1 ||
      Math.hypot(s.player.x, s.player.z) < 2.35 ||
      nearest(field.trees, s.player, 1.6) ||
      nearest(s.built, s.player, 2) ||
      nearest(s.pests, s.player, 1.3) ||
      blocksRoute(field, s.player, s.built, id)
    )
      return fail("Find a clear plot away from the heart, trees and walls");
  }
  if (id === "hire" && s.hands.length >= limits.hands)
    return fail("All three pickers hired");
  if (s.owned.includes(id)) return fail("Already owned");
  if (
    (id === "heal" && s.player.hp >= 100) ||
    (id === "repair" && s.heart.hp >= 100) ||
    (id === "mend" && !s.built.some((b) => b.hp < b.max))
  )
    return fail("Already at full strength");
  for (const [k, v] of Object.entries(cost)) s[k] -= v;
  if (build) {
    const hp =
      id === "barricade" ? (s.voyage?.roles.includes(1) ? 165 : 125) : 75;
    s.built.push({
      id: ++s.serial,
      kind: id,
      x: s.player.x,
      z: s.player.z,
      hp,
      max: hp,
      cool: 0,
      yaw: 0,
    });
    emit("build", s.player);
  } else if (id === "hire")
    s.hands.push({
      id: ++s.serial,
      x: s.player.x,
      z: s.player.z,
      cool: 0,
      yaw: 0,
      moving: false,
    });
  else if (isMountainItem(id)) forge(s,id);
  else if (id === "ward") s.ward = watch.ward.nights;
  else if (id === "sell") s.money += farmLife(s).trade;
  else if (id === "temper") s.tempered = true;
  else if (id === "freight") {
    s.wood += 6;
    s.scrap += 3;
  } else if (id === "mill") s.mill = true;
  else if (id === "timber") s.wood += 5;
  else if (id === "scrap") s.scrap += 2;
  else if (id === "heal") s.player.hp = Math.min(100, s.player.hp + 35);
  else if (id === "repair") s.heart.hp = Math.min(100, s.heart.hp + 30);
  else if (id === "mend")
    s.built.forEach((b) => (b.hp = Math.min(b.max, b.hp + 40)));
  else {
    s.owned.push(id);
    s.tool = id;
  }
  notice(
    s,
    id === "repair" && s.endless
      ? "Farmhouse repaired"
      : build
        ? name + " built"
        : name + " ✓",
  );
  emit(id === "heal" ? "heal" : "trade", {...s.player,verb:id,tick:s.frame});
  return true;
}
function pick(s, p, emit, radius) {
  const a = nearest(s.fruit, p, radius);
  if (!a) return false;
  s.fruit.splice(s.fruit.indexOf(a), 1);
  s.apples += s.voyage?.crop === 2 && (s.picked + 1) % 4 === 0 ? 2 : 1;
  s.picked++;
  s.money += a.gold ? 8 : 3;
  s.score += a.gold ? 40 : 10;
  s.pressure = Math.min(100, s.pressure + (a.gold ? 5 : 2));
  emit(a.gold ? "gold" : "pick", {...a,verb:"harvest",target:"apple/"+a.id,
    collector:p===s.player?"keeper":p.id,surface:"fruit",tick:s.frame,completion:s.frame+"/apple/"+a.id,
    branch:a.tree});
  return true;
}
const enemies = {
  walker: [4, 1.42, 6],
  runner: [3, 2.85, 5],
  brute: [12, 1.07, 12],
  king: [68, 0.93, 17],
};
function spawn(s, emit, field, wave, front) {
  const w = s.voyage;
  const u = w
    ? (s.enemyRng = (Math.imul(1664525, s.enemyRng) + 1013904223) >>> 0) /
      4294967296
    : rand(s);
  const a = w
      ? ((s.gate + s.day - 1 + (s.bridge && s.remaining % 2 ? 1 : 0)) % 4) *
          Math.PI *
          0.5 +
        (u - 0.5) * (s.day === 1 ? 0.55 : s.pattern === 1 ? 2.2 : 4.6) +
        (s.pattern === 2 && s.day >= 2 && s.remaining % 2 ? Math.PI : 0)
      : u * 2 * Math.PI,
    i = s.remaining--;
  const outside = isOutside(s.player, field);
  const hunt = outside && (s.age < 0.15 || i % 3 === 0);
  const kind =
    (s.day === 5 || wave?.surge) && i === 6
      ? "king"
      : hunt || (w && s.lure && i % 4 === 1)
        ? "runner"
        : s.day >= 3 && (i + (s.pattern || 0)) % 5 === 0
          ? "brute"
          : s.day >= 2 && i % 3 === 0
            ? "runner"
            : "walker";
  const [hp, speed, damage] = enemies[kind],
    mult = s.mode === "gentle" ? 0.69 : s.mode === "blight" ? 1.28 : 1;
  const k = Math.min(
    18 / Math.max(0.001, Math.abs(Math.cos(a))),
    14 / Math.max(0.001, Math.abs(Math.sin(a))),
  );
  const e = {
    id: ++s.serial,
    kind,
    hp,
    max: hp,
    speed: speed * mult * (1 + s.curse * 0.004),
    damage: damage * mult,
    x: k * Math.cos(a),
    z: k * Math.sin(a),
    cool: 0.48,
    hurt: 0,
    swing: 0,
    yaw: 0,
    wind: 0,
    stun: 0,
  };
  if (w) {
    if (kind === "king")
      e.hp = e.max = s.mode === "gentle" ? 48 : s.mode === "blight" ? 82 : 68;
    if (s.mode === "blight" && s.day > 1 && kind === "brute") {
      e.hp += 4;
      e.max += 4;
    }
    if (s.day === 1) e.speed *= 0.82;
    if (s.fire) e.speed *= 0.72;
    if (s.day > 1 && s.itinerary[s.day - 2]?.kind === "frost" && !s.fire)
      e.speed *= 1.08;
    if (w.infected || w.year > 1 || w.site >= 6) {
      if (w.mutation === 0) {
        e.hp += 1;
        e.max++;
      }
      if (w.mutation === 1) e.speed *= 1.09;
      if (w.mutation === 2) e.damage += 2;
      e.mutant = true;
    }
    if (s.lure && kind === "runner") {
      const o = s.itinerary[s.day - 2];
      e.x = o.x * 3.9;
      e.z = o.z * 3.1;
    }
  }
  if (wave || hunt) {
    const lane = hunt
      ? s.player.x > 18
        ? 0
        : s.player.x < -18
          ? 2
          : 1
      : (s.gate + s.day + i) % 3;
    const start = invasion(field, lane)[0];
    e.x = start.x;
    e.z = start.z;
    if (wave) {
      e.lane = lane;
      e.node = 1;
      e.speed *= wave.speed;
      e.damage *= wave.damage;
      e.max += wave.health;
      e.hp = e.max;
    }
  }
  if(hunt&&kind==="runner"&&s.range&&Math.hypot(s.player.x,s.player.z)>28){
    e.scout=true;
    e.x=s.player.x+(s.player.x<0?-8:8);
    e.z=s.player.z+(i%5-2);
    const plot=front?.get(s,cell(s.player.x),cell(s.player.z));
    if(plot&&!plot.home&&plot.rails.some(edge=>s.range.rails[edge.id])){
      const dx=s.player.x-plot.x,dz=s.player.z-plot.z;
      if(Math.abs(dx)>=Math.abs(dz)){
        e.x=plot.x+Math.sign(dx||1)*18.8;e.z=s.player.z
      }else{
        e.x=s.player.x;e.z=plot.z+Math.sign(dz)*18.8
      }
    }
  }
  s.pests.push(e);
  if (kind === "king") {
    e.slam = 1.8;
    notice(s, "Armored king · dodge red circles, attack up close");
    emit("king", e);
  }
}
// Only a settled campaign may enter the long watch. Keep the same seed,
// buildings, equipment and ticket, so ending a watch cannot pay twice.
export function stay(s, field, watch, emit) {
  if (
    s.ended !== "won" ||
    s.practice ||
    s.day !== DAYS ||
    !s.voyage ||
    !field.homestead ||
    watch.defend !== "porch" ||
    !waveFor(watch, DAYS + 1)
  )
    return false;
  s.endless = true;
  s.ended = "";
  Object.assign(s.heart, field.homestead.porch, { hp: 100, hurt: 0 });
  dawn(s, field, emit, watch);
  notice(s, "Defend the farmhouse · Follow the north road");
  return true;
}

function dawn(s, field, emit, watch) {
  const shed = s.built.some((b) => b.kind === "shed");
  s.day++;
  s.phase = "day";
  s.left = 40;
  s.age = 0;
  if (field.homestead) {
    s.gathered = 0;
    finishWardNight(s, watch);
  }
  const woodGain = s.voyage?.works.includes(0) ? 7 : 4,
    pay = 10 + (shed ? 16 : 0) + caravan(s.voyage);
  s.wood += woodGain;
  s.money += pay;
  s.player.hp = Math.min(100, s.player.hp + 15 + (shed ? 15 : 0));
  s.score += 100;
  s.pressure = 0;
  replenish(s, field);
  if (s.voyage) {
    s.lure = s.fire = s.cleared = false;
    if (s.voyage.roles.includes(3))
      s.player.hp = Math.min(100, s.player.hp + 12);
  }
  notice(s, s.wardRest
    ? "Ward faded · Defend the farmhouse tonight"
    : (s.voyage?farmLife(s).mark+" · Baskets filled":"Dawn")+" · +" + woodGain + " wood · +" + pay + " coins");
  emit("day", s.itinerary?.[s.day - 2] ?? s.heart);
}

export function dusk(s, emit, watch) {
  if (s.dive || s.phase !== "day") return false;
  s.phase = "night";
  s.age = 0;
  s.left = 0;
  s.spawn = 0;
  s.curse = Math.min(100, 4 + 9 * (s.day - 1) + s.pressure * 0.45);
  s.remaining =
    campaignCount(s.day) +
    Math.floor(s.pressure / 24) +
    (s.mode === "blight" ? 3 : 0);
  if (s.voyage) {
    if (s.day === 1) s.remaining = s.mode === "blight" ? 8 : 5;
    if (s.day > 1 && s.mode === "gentle") s.remaining -= 2;
    if (s.cleared) s.remaining -= 2;
    s.remaining +=
      Math.min(
        6,
        Math.floor(s.voyage.site / 6) + Math.floor((s.voyage.year - 1) / 2),
      ) + (s.voyage.infected ? 2 : 0);
  }
  if (s.endless) {
    const wave = waveFor(watch, s.day);
    s.remaining =
      wave.count +
      Math.min(watch.growth - 1, Math.floor(s.pressure / 24)) +
      (s.mode === "blight" ? 5 : s.mode === "gentle" ? -3 : 0);
    notice(
      s,
      "Night " +
        s.day +
        (wave.surge ? " · King at the gates" : " · Guard the porch"),
    );
  } else notice(s, "Night " + s.day + " · " + nights[s.day - 1]);
  emit("night", s.heart);
  return true;
}
function slide(v, o, r) {
  if (Math.abs(v.x - o.x) > r || Math.abs(v.z - o.z) > r) return;
  let d = dist(v, o);
  if (d >= r) return;
  if (d < 1e-5) {
    v.z += r;
    return;
  }
  v.x += ((v.x - o.x) * (r - d)) / d;
  v.z += ((v.z - o.z) * (r - d)) / d;
}
function walk(v, t, step) {
  v.yaw = face(v, t);
  v.x += Math.sin(v.yaw) * step;
  v.z += Math.cos(v.yaw) * step;
  v.moving = true;
}
function resolve(s, p, field, radii,front,old) {
  slide(p, s.endless ? { x: 0, z: 0 } : s.heart, radii.shrine);
  for (const t of field.trees) slide(p, t, radii.trunk);
  for (const b of s.built) slide(p, b, radii.structure);
  if(front&&field.homestead)roam(s,field,front,old);else constrainPlayer(p, field);
}
export function footing(s, p) {
  if (s.dive) return 1;
  const f = s.itinerary?.find((o) => o.kind === "ford");
  if (!f || (!s.bridge && (s.phase !== "day" || s.itinerary[s.day - 2] !== f)))
    return 1;
  const across = Math.abs(f.x ? p.x - f.x : p.z - f.z),
    along = Math.abs(f.x ? p.z : p.x);
  if (s.bridge && along < 0.66 && across < 1.3) return 1.23;
  return across < 0.76 && along < 2.98 ? 0.51 : 1;
}
export function advance(s, input, ctx) {
  const { field, radii, limits, emit } = ctx,
    p = s.player,
    h = s.heart,
    dt = STEP;
  if (s.ended) return;
  const weapon = tools[s.tool];
  const power = weapon.damage + (s.blade ?? 0) +
    (s.tool === "axe" && s.tempered ? 3 : 0) +
    (s.voyage?.crop === 3 && s.apples >= 2 ? 1 : 0);
  if (s.dive) return underground(s,input,ctx,weapon,power);
  s.frame++;
  s.age += dt;
  s.note = Math.max(0, s.note - dt);
  for (const v of [p, h, ...s.pests, ...s.built, ...s.hands])
    for (const k of ["cool", "hurt", "swing", "stun"])
      if (v[k] > 0) v[k] = Math.max(0, v[k] - dt);
  const old={x:p.x,z:p.z};
  const len = Math.hypot(input.x, input.z);
  p.moving = len > 0.05;
  const run = input.run && p.moving && p.stamina > 0 && !p.exhausted;
  if (run) {
    p.stamina = Math.max(0, p.stamina - 24 * dt);
    if (p.stamina === 0) p.exhausted = true;
  } else {
    p.stamina = Math.min(100, p.stamina + 16 * dt);
    if (p.stamina > 24) p.exhausted = false;
  }
  if (p.moving)
    walk(
      p,
      { x: p.x + input.x, z: p.z + input.z },
      dt * (run ? 8.7 : 5.25) * Math.min(len, 1) * footing(s, p),
    );
  resolve(s, p, field, radii,ctx.front,old);
  chart(s);
  work(s,input,ctx);
  if (input.collect || input.auto) pick(s, p, emit, input.collect ? 2.1 : 1.4);
  if (s.phase === "day") {
    if (field.homestead) {
      for (const [index, basket] of field.homestead.forage.entries()) {
        if (s.gathered & (1 << index) || dist(p, basket) > 1.3) continue;
        s.gathered |= 1 << index;
        const [resource, amount] = supplies[index];
        s[resource] += amount;
        notice(s, "Trail basket · +" + amount + " " + resource);
        emit("pick", basket);
      }
    }
    s.left = Math.max(0, s.left - dt);
    if (s.frame % 53 === 0 && s.fruit.length < 26) fruit(s, field);
    if (!s.left) dusk(s, emit, ctx.watch);
  } else {
    s.spawn -= dt;
    const wave = s.endless && waveFor(ctx.watch, s.day);
    if (
      s.spawn <= 0 &&
      s.remaining > 0 &&
      s.pests.length <
        (wave ? Math.min(limits.watch ?? ACTIVE, wave.live) : limits.live)
    ) {
      spawn(s, emit, field, wave,ctx.front);
      s.spawn = wave ? wave.interval : campaignCadence(s.day);
    }
  }
  function hit(e, damage) {
    if (e.hp <= 0) return;
    e.hp -= damage;
    e.hurt = 0.25;
    e.stun = e.kind === "king" ? 0.04 : 0.15;
    if (e.hp <= 0) {
      s.kills++;
      s.score += e.kind === "king" ? 500 : 25;
      s.scrap++;
      s.money += 2;
      emit("kill", e);
    } else emit("hit", e);
  }
  const target = nearest(s.pests, p, weapon.reach);
  if (!p.cool && (input.attack || (input.assist && target))) {
    p.cool = weapon.delay;
    p.swing = 0.33;
    if (target) p.yaw = face(p, target);
    emit("swing", p);
    for (const e of s.pests)
      if (
        dist(e, p) <= weapon.reach &&
        (s.tool === "scythe" || Math.cos(face(p, e) - p.yaw) > -0.25)
      ) {
        hit(e, power);
        if (e.kind !== "king") {
          e.x += Math.sin(p.yaw) * 0.36;
          e.z += Math.cos(p.yaw) * 0.36;
        }
      }
  }
  function shoot(b, reach, damage, cool) {
    const t = nearest(
      s.pests.filter((e) => e.hp > 0),
      b,
      reach,
    );
    if (t && !b.cool) {
      b.cool = cool;
      b.yaw = face(b, t);
      s.bolts.push({ x: b.x, z: b.z, target: t.id, damage, yaw: b.yaw });
      emit("bolt", b);
    }
  }
  for (const b of s.built)
    if (b.kind === "turret") {
      const linked = s.mill && s.built.some((o) => o !== b && dist(o, b) < 5);
      shoot(
        b,
        linked ? 11 : 9,
        (linked ? 5 : 3) + (s.rune ?? 0),
        s.voyage?.roles.includes(5) ? 0.8 : 1,
      );
    }
  for (const [i, v] of s.hands.entries()) {
    v.moving = false;
    const a =
      s.phase === "day"
        ? nearest(s.fruit, v)
        : { x: i * 2 - 2, z: s.endless ? -12 : 2 };
    if (a && dist(v, a) > 0.8) {
      walk(v, field.homestead ? pursuitAim(field, v, a) : a, dt * 2.85);
      if (field.homestead) constrainPlayer(v, field);
    }
    if (s.phase === "day" && !v.cool && pick(s, v, emit, 1.1)) v.cool = 3;
    else if (s.phase === "night") shoot(v, 8, 2, 1.6);
  }
  s.bolts = s.bolts.filter((b) => {
    const t = s.pests.find((e) => e.id === b.target && e.hp > 0);
    if (!t) return false;
    if (dist(t, b) < 0.74) {
      hit(t, t.kind === "king" ? b.damage * 0.15 : b.damage);
      return false;
    }
    walk(b, t, dt * 20);
    return true;
  });
  for (const e of s.pests) {
    // Knockback and crowd separation must respect the same gates as pursuit.
    if (e.hp <= 0 || e.stun) {
      if (field.homestead&&!e.scout) constrainPlayer(e, field);
      continue;
    }
    e.moving = false;
    if (e.kind === "king") {
      e.slam -= dt;
      if (!e.mark && e.slam <= 1.15)
        e.mark = s.pattern === 1 ? { x: e.x, z: e.z } : { x: p.x, z: p.z };
      if (e.slam <= 0) {
        if (!s.ward && dist(p, e.mark) < 2.1) {
          p.hp = Math.max(
            0,
            p.hp - (s.mode === "gentle" ? 11 : s.mode === "blight" ? 29 : 22),
          );
          p.hurt = 0.4;
          emit("hurt", p);
        }
        emit("smash", e.mark);
        e.mark = null;
        e.slam = s.pattern === 2 ? 3.15 : 3.6;
      }
    }
    for (const other of s.pests) if (other !== e) slide(e, other, 0.73);
    if(e.scout&&dist(e,p)>22){
      const gate=invasion(field,e.lane??0)[0];
      e.x=gate.x;e.z=gate.z;delete e.scout;
    }
    const hunting = e.scout || (isOutside(p, field) && dist(e, p) < 10);
    const b = nearest(s.built, e, 1.75),
      t =
        b ||
        (hunting ||
        (dist(e, p) < (e.kind === "runner" ? 7 : 3.4) &&
          dist(e, p) < dist(e, h) + 1)
          ? p
          : h);
    const range = t === p ? 1.16 : 1.65;
    if (e.wind > 0) {
      e.wind -= dt;
      if (e.wind <= 0) {
        e.swing = 0.33;
        e.cool = 1.17;
        const victim =
          e.victim === "player"
            ? p
            : e.victim === "heart"
              ? h
              : s.built.find((b) => b.id === e.victim);
        if (
          victim &&
          !(s.ward && (victim === h || victim === p)) &&
          dist(e, victim) < (victim === p ? 1.65 : 2.2)
        ) {
          const bite =
            victim === p && isOutside(p, field) ? e.damage * 2 : e.damage;
          const armor = victim === h && s.endless ? (s.brace ?? 0) * .1 : 0;
          victim.hp = Math.max(0, victim.hp - bite * (1 - armor));
          victim.hurt = 0.4;
          if (victim.kind === "barricade") hit(e, 4);
          emit("hurt", victim);
        }
      }
    } else if (dist(e, t) > range) {
      let aim = s.endless && t === h ? nextWaypoint(field, e, h) : t;
      // When someone crosses the rail, steer through the opening first.
      // The porch and the three trails are the only navigable outer arms.
      if (field.homestead && t === p && !e.scout) aim = pursuitAim(field, e, p);
      const prevX=e.x,prevZ=e.z;
      walk(e, aim, e.speed * dt * (hunting ? 1.65 : 1));
      if(e.scout&&ctx.front&&at(e)!==at({x:prevX,z:prevZ})){
        const q=ctx.front.get(s,cell(prevX),cell(prevZ));
        const side=cell(prevX)!==cell(e.x)?(e.x>prevX?1:3):(e.z>prevZ?2:0);
        const edge=q.rails[side].id;
        if(s.range.rails[edge]){
          e.x=prevX;e.z=prevZ;
          e.batter=(e.batter??0)+1;
          if(e.batter>=(s.range.rails[edge]==="gate"?45:90)){
            delete s.range.rails[edge];s.range.revision++;ctx.front.dirty=true;
            emit("smash",e);notice(s,"Fence breached · Rebuild the missing run")
          }
        }
      }
      for (const tree of field.trees)
        if (
          Math.abs(e.x - tree.x) < 0.51 &&
          Math.abs(e.z - tree.z) < 0.51 &&
          dist(e, tree) < 0.51
        ) {
          slide(e, tree, 0.51);
          e.x += Math.cos(e.yaw) * dt * 1.25;
          e.z -= Math.sin(e.yaw) * dt * 1.25;
        }
    } else if (!e.cool) {
      e.wind = e.kind === "king" ? 0.85 : 0.48;
      e.yaw = face(e, t);
      e.victim = t === p ? "player" : t === h ? "heart" : t.id;
    }
    if (field.homestead&&!e.scout) constrainPlayer(e, field);
  }
  s.pests = s.pests.filter((e) => e.hp > 0);
  s.built = s.built.filter((b) => b.hp > 0);
  if (!p.hp || !h.hp) s.ended = !p.hp ? "keeper" : "heart";
  else if (s.phase === "night" && !s.remaining && !s.pests.length) {
    if (s.day === DAYS) s.ended = "won";
    else dawn(s, field, emit, ctx.watch);
  }
  if (s.ended) emit(s.ended === "won" ? "won" : "lost", p);
}
