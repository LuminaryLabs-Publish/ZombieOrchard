// The valley is shared across plots. A run carries an immutable departure snapshot.
// Only the outcome settles it. Replaying a seed is practice and never pays twice.
export const lands = ["old", "river", "hedge", "mill", "terrace", "quarry"];
export const places = [
  "Old Orchard",
  "Riverbend",
  "Briar Hollow",
  "Cider Mill",
  "High Terrace",
  "Slate Quarry",
];
export const roles = [
  "Smith",
  "Carpenter",
  "Orchardist",
  "Medic",
  "Trader",
  "Ranger",
];
export const jobs = [
  "Forge a tempered edge",
  "Stronger wooden walls",
  "Graft frost and honey apples",
  "Extra healing at dawn",
  "Better basket prices",
  "Faster tower reload",
];
export const facilities = [
  ["Sawmill", 3, "Cut planks every dawn. Unlock millworks and linked towers."],
  ["Forge", 4, "Rescue a smith to temper your axe at the market."],
  ["Nursery", 4, "Rescue an orchardist to cross two apple varieties."],
  ["Caravan", 5, "Connect settled farms to the market and buy provisions."],
  ["Bell tower", 6, "Send wardens to hold back one outbreak per victory."],
];
export const strains = ["Wild", "Honeycrisp", "Wintergold", "Ember"];
export const events = {
  rescue: ["Lantern in the dark", "Free the stranded worker", "lantern"],
  ford: ["Flooded ford", "Bridge · faster route, extra attackers", "fence"],
  press: ["Cider press", "Two heals · attracts runners", "shed"],
  rot: ["Black leaves", "Treat for cuttings or cut for wood", "tree"],
  frost: ["First frost", "Light a fire to slow the horde", "lantern"],
  ruin: ["Abandoned mill", "Salvage wood and valley timber", "crate"],
};
export const actions = {
  rescue: [{ wood: 3 }, "Rescue"],
  ford: [{ wood: 4 }, "Bridge"],
  press: [{ apples: 3 }, "Crush"],
  rot: [{ apples: 2 }, "Treat"],
  cut: [{}, "Cut down"],
  frost: [{ wood: 3 }, "Light"],
  ruin: [{ scrap: 2 }, "Rebuild"],
};
export const mutations = ["Briar hide", "Gale feet", "Ash teeth"];
export const town = (id) =>
  places[id % 6] + ["", " · West", " · Ridge"][Math.floor(id / 6)];
export const TOTAL = 18;
export const groupName = (n) =>
  ["Homestead", "West farms", "Ridge villages"][Math.floor(n / 6)];
export function newValley() {
  return {
    version: 1,
    sites: Array(TOTAL).fill(0),
    roles: [],
    works: [],
    outbreak: [],
    logs: [],
    won: 0,
    tried: 0,
    renown: 0,
    bank: 0,
    stock: 0,
    year: 1,
    hero: -1,
    crop: 0,
    route: -1,
    recent: [],
    mastery: [],
    paid: [0, 0, 0],
    serial: 0,
  };
}
const int = (n, max = 1e8) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const validSet = (a, n) =>
  Array.isArray(a) &&
  a.length <= n &&
  a.every((i) => int(i, n - 1)) &&
  new Set(a).size === a.length;
export function validValley(v) {
  return (
    v?.version === 1 &&
    ["won", "tried", "renown", "bank", "stock", "year", "serial"].every((k) =>
      int(v[k]),
    ) &&
    [v.paid, v.sites, v.recent, v.logs].every(Array.isArray) &&
    v.paid.length === 3 &&
    v.paid.every((i) => int(i)) &&
    v.sites.length === TOTAL &&
    v.sites.every((i) => int(i, 3)) &&
    validSet(v.roles, 6) &&
    validSet(v.works, 5) &&
    validSet(v.outbreak, TOTAL) &&
    validSet(v.mastery, 4) &&
    Number.isInteger(v.hero) &&
    Number.isInteger(v.route) &&
    int(v.hero + 1, 60) &&
    int(v.route + 1, TOTAL) &&
    int(v.crop, 3) &&
    v.recent.length <= 10 &&
    v.recent.every((i) => typeof i === "string" && i.length < 64) &&
    v.logs.length <= 6 &&
    v.logs.every((l) => typeof l === "string" && l.length < 180)
  );
}
export function target(v) {
  const next = v.sites.indexOf(0);
  if (v.route >= 0 && (v.route === next || v.sites[v.route])) return v.route;
  return next < 0 ? (v.outbreak[0] ?? v.won % TOTAL) : next;
}
export function depart(v, site = target(v)) {
  return {
    site,
    roles: [...v.roles],
    works: [...v.works],
    crop: v.crop,
    hero: v.hero,
    network: v.sites.reduce((a, b) => a + b, 0),
    losses: v.outbreak.length,
    year: v.year,
    infected: v.outbreak.includes(site),
    mutation: (v.year + site + v.won) % 3,
    rank: v.sites[site],
    job: [0, 1, 2, 3, 4, 5].find((i) => !v.roles.includes(i)) ?? site % 6,
  };
}
export function caravan(w, initial = false) {
  if (!w?.works.includes(3)) return 0;
  const sites = Math.max(
    0,
    Math.min(initial ? 9 : 8, w.network) - (w.losses || 0),
  );
  return initial ? 2 * sites : sites;
}
export function log(v, msg) {
  v.logs = [msg, ...v.logs].slice(0, 6);
}
export function develop(v, k, i) {
  if (!int(i, TOTAL - 1)) return false;
  if (k === "route" && (v.sites[i] || i === v.sites.indexOf(0))) {
    v.route = i;
    return true;
  }
  if (
    k === "works" &&
    facilities[i] &&
    !v.works.includes(i) &&
    v.bank >= facilities[i][1]
  ) {
    v.bank -= facilities[i][1];
    v.works.push(i);
    log(v, facilities[i][0] + " restored");
    return true;
  }
  if (
    k === "town" &&
    v.sites[i] &&
    v.sites[i] < 3 &&
    v.bank >= v.sites[i] * 3
  ) {
    v.bank -= v.sites[i] * 3;
    v.sites[i]++;
    log(v, town(i) + " · " + (v.sites[i] === 3 ? "Watchpost" : "Trading post"));
    return true;
  }
  if (k === "crop" && i < 4 && (i === 0 || v.mastery.includes(i))) {
    v.crop = i;
    return true;
  }
  if (
    k === "graft" &&
    i > 0 &&
    i <= 3 &&
    v.works.includes(2) &&
    v.roles.includes(2) &&
    !v.mastery.includes(i) &&
    v.stock >= i * 2
  ) {
    v.stock -= i * 2;
    v.mastery.push(i);
    v.crop = i;
    log(v, strains[i] + " grafted");
    return true;
  }
  return false;
}
export function settle(v, s, slot) {
  const w = s.voyage;
  if (!w || !s.ended || s.endless || s.practice || !s.ticket || v.paid[slot - 1] >= s.ticket)
    return "";
  v.paid[slot - 1] = s.ticket;
  v.tried++;
  const won = s.ended === "won",
    id = w.site;
  let gained =
      (won ? (w.infected && v.outbreak.includes(id) ? 6 : 4) : 1) +
      Math.floor(s.picked / 12) +
      (s.salvage || 0),
    rewards = [];
  v.bank += gained;
  v.renown += s.score;
  v.stock += Math.floor(s.picked / 5) + (won ? 1 : 0) + (s.pips || 0);
  if (s.rescued >= 0 && !v.roles.includes(s.rescued)) {
    v.roles.push(s.rescued);
    rewards.push(roles[s.rescued] + " saved");
  }
  if (won) {
    v.won++;
    if (!v.sites[id]) {
      v.sites[id] = 1;
      rewards.push(town(id) + " reclaimed");
    } else rewards.push(town(id) + " defended");
    v.outbreak = v.outbreak.filter((x) => x !== id);
    if (v.works.includes(4)) v.outbreak.shift();
    if (v.won % 3 === 0 || !v.sites.includes(0)) {
      const candidates = v.sites.flatMap((a, i) =>
        a && i !== id && !v.outbreak.includes(i) && a < 3 ? [i] : [],
      );
      if (candidates.length && v.outbreak.length < 3)
        v.outbreak.push(candidates[s.seed % candidates.length]);
    }
    if (!v.sites.includes(0)) {
      v.year++;
      rewards.push(v.year === 2 ? "Valley restored" : "Winter " + (v.year - 1));
    }
    if (v.route === id) v.route = -1;
  } else rewards.push("Salvage returned");
  rewards.push("+" + gained + " timber");
  const msg = rewards.join(" · ");
  log(v, msg);
  return msg;
}
export function opportunity(s) {
  if (!s.voyage || s.endless || s.day === 1 || s.phase !== "day") return null;
  const i = s.day - 2;
  return { ...s.itinerary[i], done: s.solved[i] || "" };
}
export function pay(s, cost) {
  if (!Object.entries(cost).every(([k, v]) => s[k] >= v)) return false;
  for (const [k, v] of Object.entries(cost)) s[k] -= v;
  return true;
}
export function interact(s, choice, emit) {
  const o = opportunity(s);
  if (!o || o.done || Math.hypot(o.x - s.player.x, o.z - s.player.z) > 2.6)
    return false;
  const k = choice === "cut" && o.kind === "rot" ? "cut" : o.kind;
  if (!pay(s, actions[k][0])) return false;
  s.solved[s.day - 2] = k;
  let msg;
  if (k === "ford") {
    s.money += 18;
    s.bridge = true;
    s.apples += 5;
    msg = "Bridge open · 5 apples · extra approach";
  }
  if (k === "rescue") {
    s.rescued = s.voyage.job;
    if (s.hands.length < 3)
      s.hands.push({
        id: ++s.serial,
        x: o.x,
        z: o.z,
        yaw: 0,
        moving: false,
        cool: 0,
      });
    else s.wood += 5;
    msg = roles[s.rescued] + " rescued · joins the valley";
  }
  if (k === "press") {
    s.cider += 2;
    s.lure = true;
    msg = "2 free heals · runners heard the press";
  }
  if (k === "rot") {
    s.pips += 3;
    s.heart.hp = Math.min(100, s.heart.hp + 25);
    s.apples += 4;
    msg = "Root saved · 3 grafts · 4 apples";
  }
  if (k === "cut") {
    s.wood += 6;
    s.cleared = true;
    msg = "Wood +6 · thinned the next wave";
  }
  if (k === "frost") {
    s.fire = true;
    msg = "Warm crossing · slows the horde";
  }
  if (k === "ruin") {
    s.salvage += 3;
    s.wood += 6;
    msg = "Mill restored · 6 wood · 3 valley timber";
  }
  s.message = msg;
  s.note = 3.4;
  s.score += 80;
  emit("build", o);
  return true;
}
export function validExpedition(s) {
  const w = s.voyage;
  return (
    w &&
    int(w.site, 17) &&
    validSet(w.roles, 6) &&
    validSet(w.works, 5) &&
    Number.isInteger(w.hero) &&
    int(w.hero + 1, 60) &&
    int(s.hero, 59) &&
    int(s.pattern, 2) &&
    int(s.gate, 3) &&
    s.ticket > 0 &&
    ["mill", "tempered", "bridge", "fire", "cleared", "lure"].every(
      (k) => s[k] === undefined || typeof s[k] === "boolean",
    ) &&
    int(w.job, 5) &&
    int(w.mutation, 2) &&
    int(w.year) &&
    int(w.network, 54) &&
    (w.losses === undefined || int(w.losses, 3)) &&
    int(w.rank, 3) &&
    int(w.crop, 3) &&
    typeof w.infected === "boolean" &&
    ["ticket", "salvage", "pips", "cider", "enemyRng"].every((k) =>
      int(s[k], 4294967295),
    ) &&
    int(s.rescued + 1, 6) &&
    typeof s.practice === "boolean" &&
    Array.isArray(s.itinerary) &&
    s.itinerary.length === 4 &&
    s.itinerary.every(
      (o) =>
        o &&
        Object.hasOwn(events, o.kind) &&
        Number.isFinite(o.x) &&
        Math.abs(o.x) <= 16 &&
        Number.isFinite(o.z) &&
        Math.abs(o.z) <= 12,
    ) &&
    Array.isArray(s.solved) &&
    s.solved.length === 4 &&
    s.solved.every(
      (k, i) =>
        k === "" ||
        (typeof k === "string" &&
          i <= s.day - 2 &&
          (k === s.itinerary[i].kind ||
            (k === "cut" && s.itinerary[i].kind === "rot"))),
    )
  );
}
