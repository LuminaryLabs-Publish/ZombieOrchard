import {watchSign} from "../orchard/night-signals.js";
import {farmLife} from "../orchard/farm-life.js";
import {pack} from "../orchard/cohesion.js";
import {bindBook} from "./binding.js";
import {explored,atHook} from "../orchard/shroud.js";
import {routeBack,rangeMap,pocket} from "./range-map.js";
import {plans,prices,record,complete} from "../orchard/homestead.js";
import {at,cell,sides} from "../orchard/frontier.js";
import { paper, seedPacket } from "./print.js";
import { margin, pursuer } from "./margins.js";
import { basketLabel, localMap, miniMap } from "./cartography.js";
import { depthMap, pocketDepth } from "./dive-map.js";
import { canBuyWard } from "../orchard/watch.js";
import { improvements } from "../orchard/clock.js";
import { canUseClock,clockHint } from "../orchard/descent.js";
import { isOutside } from "../orchard/gates.js";
import { departureNotes, journal } from "./journal.js";
import {
  opportunity,
  events,
  actions as choices,
  roles,
  town,
  mutations,
} from "../orchard/valley.js";
import {
  tools,
  offer,
  groups,
  available,
  nights,
  clamp,
} from "../orchard/rules.js";
const paths = {
  lantern: "M8 8V6Q12 -1 16 6V8M5 9H19L17 20H7L5 9M4 21H20M12 12V16",
  clock: "M9 2H15M12 2V5M20 13.5A8 8 0 1 1 4 13.5A8 8 0 1 1 20 13.5M12 9V14L15 16M18 7L20 5",
  stairs: "M2 5H7V10H12V15H17V20H22M15 4L21 10M21 4V10H15",
  ore: "M3 10L9 3L18 6L21 16L13 21L5 18ZM9 3L13 11L5 18M13 11L18 6M13 11L13 21",
  relic: "M12 2L21 10L12 22L3 10ZM12 7L16 11L12 16L8 11Z",
  map: "M2 5L9 3L15 5L22 3V19L15 21L9 19L2 21ZM9 3V19M15 5V21",
  house: "M2 12L12 3L22 12M5 10V21H19V10M10 21V14H14V21",
  ward: "M12 2Q16 5 21 5V11Q20 18 12 22Q4 18 3 11V5Q8 5 12 2Z",

  play: "M6 3L21 12L6 21Z",
  pause: "M7 4V20M17 4V20",
  settings: "M4 6H20M4 12H20M4 18H20M8 3V9M16 9V15M9 15V21",
  saves: "M4 3H17L21 7V21H3V3ZM8 3V9H16V3M8 21V14H16V21",
  build: "M3 21L14 10M8 6L13 2L22 11L18 15Z",
  shop: "M3 9L5 3H19L21 9Q19 14 15 10Q12 14 9 10Q5 14 3 9M5 12V21H19V12M10 21V15H14V21",
  hand: "M3 10H21M6 10L8 4H16L18 10M6 11Q6 21 12 21Q18 21 18 11M10 14V15M14 14V15",
  bag: "M5 8Q12 3 19 8L21 21H3ZM9 6V3H15V6M8 17V13H16V17Z",
  book: "M12 6Q8 2 2 4V19Q8 17 12 21Q16 17 22 19V4Q16 2 12 6V21",
  moon: "M21 15A10 10 0 0 1 9 3A9.5 9.5 0 1 0 21 15Z",
  coin: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 8V16",
  apple: "M12 8Q2 3 3 12Q5 23 12 20Q19 23 21 12Q22 3 12 8L10 3M14 5L17 3",
  wood: "M4 10L14 3Q21 2 21 10L11 20M4 10C-1 14 6 24 11 20C16 16 9 6 4 10ZM6 14L8 16",
  scrap: "M7 3H17L22 12L17 21H7L2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12",
  back: "M19 12H4M11 5L4 12L11 19",
  heart: "M12 21L3 12C-1 4 8 1 12 7C16 1 25 4 21 12Z",
  sword: "M7 17L9 13L19 3L21 3L21 7L11 17ZM4 12L13 21M3 21L7 17",
  plus: "M12 4V20M4 12H20",
  close: "M5 5L19 19M19 5L5 19",
  sun: "M12 2V4M12 20V22M2 12H4M20 12H22M6 6L5 5M18 6L19 5M6 18L5 19M18 18L19 19M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12",
};
const icon = (k) =>
  k
    ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      paths[k] +
      '"/></svg>'
    : "";
const btn = (a, label, k = "", cls = "", extra = "") =>
  '<button type="button" data-act="' +
  a +
  '" class="' +
  cls +
  '" ' +
  extra +
  ">" +
  icon(k) +
  label +
  "</button>";
const resources = (s) =>
  ["money", "apples", "wood", "scrap"]
    .map(
      (key, i) =>
        '<span title="' +
        (i === 0 ? "coins" : key) +
        '">' +
        icon(["coin", "apple", "wood", "scrap"][i]) +
        s[key] +
        "</span>",
    )
    .join("");
const slots = [1, 2, 3];
const season = (s) =>
  s.dive ? "Day " + s.day + " · Depth " + s.dive.floor.depth :
  s.ended === "won" ? "Victory · Stay or return" : s.phase + " " + s.day + (s.endless ? " · Endless" : " / 5");
const wardText = (s) =>
  "Ward · " + s.ward + (s.ward === 1 ? " night left" : " nights left");
function mountainAction(s, watch) {
  if (!s.clock) return "";
  if (!s.dive) return canUseClock(s, "descend", watch) ? "descend" : "";
  if (canUseClock(s, "deeper", watch)) return "deeper";
  return canUseClock(s, "extract", watch) ? "extract" : "";
}
function findRow(ore, relics) {
  return '<span class="finds">' + icon("ore") + ore + " ore " +
    icon("relic") + relics + (relics === 1 ? " relic" : " relics") + "</span>";
}
function caveCue(s, king, action) {
  const d = s.dive, room = d.floor.rooms[d.room];
  if (king) return "King · " + Math.ceil(king.hp) + " HP · Dodge the slam";
  if (s.pests.length) return s.pests.length + " left · Clear the room";
  if (action === "deeper") return "Bank your finds or risk another floor";
  return room.name + " · Walk through a door";
}
function fieldCue(s, estate, secs, king, watch, action) {
  const house = estate.homestead;
  if (!house) return "";
  const p = s.player,
    porch = Math.hypot(p.x - house.porch.x, p.z - house.porch.z) <= 3,
    outside = isOutside(p, estate);
  if (s.phase === "night") {
    if (outside && !s.ward) return "Frenzy outside · Run back through the gate";
    if (king) return "";
    if (s.endless && s.heart.hurt > 0) return "The farmhouse is under attack";
    if (s.endless) {
      const sign=watchSign(s,estate,watch);
      return (sign.name?sign.name+" approach · ":"")+
        (s.ward===1?"Last ward night":s.ward?"Ward active":porch?"Hold the porch":"Defend the farmhouse");
    }

    return "";
  }
  if (action === "descend") return "Mountain Clock · One trip today";
  if (secs < 10) {
    if (outside) return "Get inside before dusk";
    if(s.endless){
      const q=watchSign(s,estate,watch);
      return (q.name?q.name+" approach · ":"")+(porch?"Hold the porch":"Return to the farmhouse");
    }
    return "";
  }
  if (s.wardRest && secs > 25) return "Ward faded · Guard the farmhouse tonight";
  if (s.endless && secs > 15) {
    if (s.clock && s.clockDay !== s.day) return "Clock · "+clockHint(s);
    if (!s.clock && s.money >= watch.clock.price) return "Market · Mountain Clock available";
  }
  if (s.day===1 && !s.picked && !s.practice)return "";
  if (porch) {
    if (!s.endless) return s.practice ? "" : "Farmhouse · Stay after night five";
    return s.heart.hp < 100
      ? "Work → Repair the house"
      : "Hold this porch at dusk";
  }
  const near = house.forage.findIndex((b) => Math.hypot(b.x - p.x, b.z - p.z) < 8);
  if (near >= 0)
    return (s.gathered ?? 0) & (1 << near)
      ? "Gathered · Back at dawn"
      : "Basket ahead · " + basketLabel(near);
  if (s.endless && secs > 20 && canBuyWard(s) && s.money >= watch.ward.price)
    return "Satchel → Market · Buy a ward";
  if (
    (s.endless || (s.day === 1 && s.picked && s.tool !== "branch")) &&
    secs > 18 && (s.gathered ?? 0) !== (1 << house.forage.length) - 1
  )
    return "Explore beyond the gates · Fog clears as you walk";
  return "";
}
const toggleNames = {
  latch: "Tap to finish building",
  auto: "Pick up nearby fruit",
  assist: "Auto-swing in reach",
  music: "Music",
  intro: "First Light on next new farm",
  reduced: "Reduce motion",
  contrast: "High contrast",
  miniMap: "Show pocket map",
  zoom: "Zoom at rest",
  grain: "Grain while moving",
};
export function createUI(game, world, mix) {
  const root = document.querySelector("#ui-root"),
    notice = document.querySelector("#notice"),
    opts = game.settings;
  const roster = game.product.ledger,
    pages = roster.pages,
    maps = pursuer(root, roster);
  paper(root, roster.sheet);
  const touch=()=>matchMedia("(pointer:coarse)").matches||navigator.maxTouchPoints>0&&innerWidth<700;
  let folded = false, trails=false,more=false,adjust="",
    priorStock = "",
    stockUntil = 0,
    mapFrame = -1,
    lastFlags = "",
    lastWarning = "",
    lastContext = "";
  const inhibited=new Set();
  let prev = "",
    underground = false,
    mode = "standard",
    plot = 1,
    tab = 0,
    confirm = false,
    keys = new Set(),
    stick = null,
    joy = [0, 0],
    latch=false,
    held = new Set(),
    live = "",
    dirty = true;
  function clear() {
    keys.clear();
    held.clear();latch=false;
    stick = null;
    joy = [0, 0];
  }
  function panel(title, body, sub = "", extra = "") {
    return (
      '<section class="panel ' +
      extra +
      '">' +
      (sub ? "<small>" + sub + "</small>" : "") +
      "<h2>" +
      title +
      "</h2>" +
      body +
      "</section>"
    );
  }
  const back = () => btn("back", "Back", "back", "plain");
  function menu(s, r) {
    if (r === "journal") return journal(game, tab, btn, back);
    if (s.dive && r === "ledger")
      return '<section class="panel book"><header><h2>Mountain ledger</h2>' +
        btn("back", "Close", "close", "plain") +
        '</header><article class="page" tabindex="0" aria-label="Underground map">' +
        depthMap(s) + "</article>" + margin + "</section>";
    const leaf = (body) => {
      const leaves=pack.book.leaves;
      const current=leaves.find(a=>a.includes(r));
      const menu=leaves.map(([name,route,...rest])=>{
        const {icon,key}=pages.find(p=>p.route===route);
        return btn(route,"<span>"+name+"</span><kbd>"+key+"</kbd>",icon,
          current[1]===route?"selected":"",'aria-label="'+name+'" aria-keyshortcuts="'+key+
          '" aria-pressed="'+current.includes(route)+'"');
      }).join("");
      const sub=current.length>2?'<nav class="ribbon" aria-label="'+current[0]+'">'+
        current.slice(1).map(route=>{
          const p=pages.find(p=>p.route===route);
          return btn(route,route==="inventory"?"Gear":route==="construction"?"Build":p.title,"",
            route===r?"selected":"plain",'aria-pressed="'+(route===r)+'"');
        }).join("")+"</nav>":"";
      return (
        '<section class="panel book"><header><h2>Orchard ledger</h2>' +
        btn("back", "Close", "close", "plain") +
        '</header><nav class="tabs" aria-label="Ledger pages">' +
        menu +
        '</nav><article class="page" tabindex="0" aria-label="' +
        pages.find((p) => p.route === r).title +
        '">' + sub +
        body +
        "</article>" +
        margin +
        "</section>"
      );
    };
    if (r === "ledger") return leaf(localMap(game,s,folded,btn,trails&&s.range?rangeMap(game,s):""));

    if (r === "entry") {
      let saved = game.latest;
      return (
        '<section class="title"><div class="logo">' +
        seedPacket() +
        '</div><div class="start">' +
        (saved
          ? btn("load-" + saved, "Continue", "play", "primary") +
            btn("instant", "New orchard", "plus")
          : btn("instant", "Play", "play", "primary")) +
        '<div class="pair">' +
        btn("saves", "Saves", "saves") +
        btn("settings", "Settings", "settings") +
        "</div>" +
        (game.valley.tried
          ? btn("journal", "The valley", "book", "plain")
          : "") +
        "</div>" +
        margin +
        "</section>"
      );
    }
    if (r === "run-setup") {
      const saved = game.resumable(plot);
      return panel(
        "New orchard",
        '<p>Harvest by day. Guard the golden heart for five nights. Move with WASD, arrows or the touch stick. Swing with Space or let the keeper attack nearby foes.</p><h3>Difficulty</h3><div class="row">' +
          ["gentle", "standard", "blight"]
            .map((k) => btn("mode-" + k, k, "", mode === k ? "selected" : ""))
            .join("") +
          '</div><p class="dim">' +
          {
            gentle: "Slower foes and lighter hits.",
            standard: "A balanced harvest and siege.",
            blight: "Faster, stronger and larger waves.",
          }[mode] +
          '</p><h3>Save plot</h3><div class="row">' +
          slots
            .map((i) =>
              btn("plot-" + i, "Plot " + i, "", plot === i ? "selected" : ""),
            )
            .join("") +
          '</div><p class="dim">' +
          (saved
            ? "Replaces " +
              season(saved) +
              " on plot " +
              plot +
              "."
            : "Autosaves here every ten seconds.") +
          "</p>" +
          btn(
            "start",
            confirm ? "Replace save & start" : "Start harvest",
            "play",
            "primary",
          ) +
          back(),
      );
    }
    if (r === "session-select")
      return panel(
        "Saved orchards",
        slots
          .map((i) => {
            const a = game.resumable(i);
            return btn(
              a ? "load-" + i : "empty-" + i,
              "Plot " +
                i +
                " · " +
                (a
                  ? season(a) + " · " + a.mode
                  : "New orchard"),
              a ? "play" : "plus",
            );
          })
          .join("") +
          btn("new", "Choose a plot", "plus") +
          back(),
      );
    if (r === "preferences")
      return panel(
        "Settings",
        '<label>Volume <input type="range" id="volume" min="0" max="100" value="' +
          Math.round(opts.volume * 100) +
          '"></label>' +
          '<div class="options">'+[["play","Play"],["sight","Display"],["next","Next farm"]].map(([id,label])=>
            btn("options-"+id,label,"",adjust===id?"selected":"plain",'aria-expanded="'+(adjust===id)+'"')).join("")+"</div>"+
          Object.entries(toggleNames)
            .filter(([k])=>({play:["assist","auto","latch","music"],sight:["miniMap","zoom","grain","contrast","reduced"],next:["intro"],"":["music","contrast","reduced"]})[adjust].includes(k))
            .map(([k, v]) =>
              btn(
                "toggle-" + k,
                v + "<b>" + (opts[k] ? "On" : "Off") + "</b>",
                "",
                "toggle",
                'aria-pressed="' + opts[k] + '"',
              ),
            )
            .join("") +
          btn(
            "quality",
            "Graphics <b>" +
              (opts.quality === "high" ? "Detailed" : "Light") +
              "</b>",
            "",
            "toggle",
          ) +
          (adjust==="next"?'<div class="row">' +
          ["gentle", "standard", "blight"]
            .map((m) =>
              btn("level-" + m, m, "", m === opts.difficulty ? "selected" : ""),
            )
            .join("") +
          "</div>" +
          '<div class="row">' +
          btn("skin-prev", "‹", "", "", 'aria-label="Previous keeper"') +
          btn(
            "skin-random",
            game.valley.hero < 0
              ? "Random keeper"
              : "Keeper " + (game.valley.hero + 1),
          ) +
          btn("skin-next", "›", "", "", 'aria-label="Next keeper"') +
          "</div>":"") +
          back(),
      );
    if (r === "interrupt")
      return panel(
        "Paused",
        "<p>" +
          game.status +
          "</p>" +
          btn("back", "Resume", "play", "primary") +
          btn("save", "Save game", "saves") +
          (s.dive ? "" : btn("journal", "The valley", "book")) +
          btn("settings", "Settings", "settings") +
          btn("title", "Return to title", "back"),
        (s.voyage ? town(s.voyage.site) + " · " : "") +
          "Plot " +
          game.slot +
          " · " +
          season(s) +
          (s.ward ? " · " + wardText(s) : ""),
      );
    if (r === "outcome") {
      const stay = s.ended === "won" && s.generator === 4 && !s.practice;
      return panel(
        s.endless
          ? "The long watch ends"
          : s.ended === "won" ? "Curse broken" : "Orchard lost",
        "<p>" +
          (s.endless
            ? s.ended === "heart"
              ? "The farmhouse fell. Next time, place a bolt tower beside the north path."
              : "The keeper fell. Carry cider for a hasty retreat through the gate."
            : s.ended === "won"
              ? "The king has fallen. The orchard will bloom again."
              : s.ended === "heart"
                ? "The heart fell. Try placing a bolt tower near the well."
                : "The keeper fell. Drink cider before the next strike.") +
          '</p><div class="summary"><b>' +
          s.picked +
          (s.picked === 1 ? " apple" : " apples") + "</b><b>" +
          s.kills +
          " slain</b><b>" +
          s.score +
          " points</b></div>" +
          (game.best
            ? "<small>Personal best · " + game.best + "</small>"
            : "") +
          (game.report ? "<p>" + game.report + "</p>" : "") +
          (stay
            ? "<p>Stay to defend the farmhouse against bigger waves each night. Your valley reward is safe.</p>" +
              btn("stay", "Stay · Endless nights", "house", "primary")
            : "") +
          btn("instant", "New orchard", "play", stay ? "" : "primary") +
          btn("journal", "The valley", "book") +
          btn("retry", s.endless ? "Practice from day one" : "Retry seed · practice", "back") +
          btn("title", "Title", "back"),
        (s.voyage ? town(s.voyage.site) + " · " : "") +
          s.mode +
          " · " +
          season(s),
      );
    }
    if (r === "knowledge")
      return leaf(
        '<h3 class="section-title">Field guide</h3>' +
          (s.endless ? '<p>' + icon("clock") +
            " <b>Mountain Clock</b> Buy it once for " + game.product.watch.clock.price +
            " coins in the Market. Use the Clock by daylight at a discovered mine. Until then, the porch opens the way. Time above stops. Your ward stays on the farm.</p><p>" +
            icon("stairs") +
            " <b>Below the orchard</b> Fight to open doors. L shows the paths. Clear a room and extract with X to bank your finds, or defeat the king and take the stairs down with F. If you fall, you lose everything from this trip.</p><p>" +
            icon("ore") +
            " <b>At the forge</b> Spend ore on your blade or the porch and relics on your towers in the Market. Each has three levels. Survive the night to wind the clock again.</p>" : "") +
          "<p>" +
          icon("map") +
          " <b>Find your way</b> Open the ledger to pause and check the map. Work holds plans and crew. Find the market in Satchel.</p>" +
          "<p>" +
          icon("apple") +
          " <b>Harvest</b> Walk with WASD, arrows or the touch stick. Fog lifts as you walk. Explored ground stays visible. Take a lantern by a gate to part fog faster. Q toggles it too. Sprint with Shift or the run control. Gather fruit nearby or hold E. Gold pays more. Picking raises pressure and invites larger waves.</p><p>" +
          icon("build") +
          " <b>Prepare</b> Trade five apples for coins. Choose Work, walk with the preview, then hold to place it. Pickers harvest by day and shoot at night. A shed gives extra healing and coins at dawn.</p><p>" +
          icon("heart") +
          " <b>Survive</b> Defend the " +
          (s.endless ? "north farmhouse" : "glowing heart for five nights") +
          ". Red gates mark attack routes. Swing with Space or auto-swing. Dodge the red warning rings. H drinks cider for three apples. Repair in Work. Call dusk with N when ready.</p><p>" +
          (s.generator === 4 ? icon("bag") +
            " <b>Forage</b> Follow the east, west and south trails to gather baskets by day. Supplies return at dawn. Zombies are fiercer outside at night.</p><p>" +
            icon("ward") +
            " <b>Ward</b> Buy three nights of protection in Market by day. It shields you and the " +
            (s.endless ? "farmhouse" : "heart") +
            ". Clear each wave. In endless play, survive one night without protection before buying another ward.</p><p>" +
            (s.practice ? "" : icon("house") +
            " <b>Endless nights</b> After winning the fifth night, stay to guard the farmhouse through growing waves. Your valley reward is safe.</p><p>") : "") +
          icon("sword") +
          " <b>Fight</b> Runners chase you, brutes hit hard, and the king resists bolts. Dodge his ground strikes and use your blade.</p><p>" +
          icon("sun") +
          " <b>Explore</b> Between nights one and five, seek the golden marker. Tap the action or press F. Every detour is optional. Rescue six specialists and rebuild the valley with timber earned at the end of each expedition.</p>",
      );
    if (groups[r]) {
      const intro = {
        construction:
          (s.generator===4?"Pick a plan and walk to position it. Rotate, then hold to build. ":"Place at your feet. ") +
          s.built.length +
          " built · 10 per plot.",
        exchange: s.wardRest
          ? "Survive one unprotected night to renew your ward."
          : s.ward
          ? wardText(s) + ". Clear the waves to reach dawn."
          : s.generator === 4 && s.phase === "night"
            ? "Wards are sold by daylight. Come back at dawn."
            : "Five apples fetch "+farmLife(s).trade+" coins · "+farmLife(s).baskets+" full baskets on hand.",
        roster:
          s.hands.length +
          " / 3 pickers hired. " +
          s.hands.map((v, i) => ["Ada", "Finn", "Mae"][i]).join(" · "),
        inventory: "Equipped · " + tools[s.tool].name,
      }[r];
      const stock=available(s,r);
      if(r==="construction"&&s.generator===4)stock.unshift("fence","gate","sapling");
      const priority=r==="construction"&&at(s.player)!=="0,0"?
        [...(s.range?.cells[at(s.player)]?.owned?["sapling","turret","barricade"]:["gate","fence","turret"])]:
        r==="construction"?["turret","barricade","shed",...(s.heart.hp<100?["repair"]:[])]:
        ["sell","ward","clock","axe","heal","hire"];
      stock.sort((a,b)=>Number(priority.includes(b))-Number(priority.includes(a)));
      const limit=Math.max(3,stock.filter(id=>priority.includes(id)).length);
      const shop = stock.slice(0,more?stock.length:limit)
        .map((id) => {
          const [label, desc, cost] = prices[id]?[{gate:"Gate & rails",fence:"Fence run",sapling:"Apple sapling"}[id],id==="sapling"?"Fruit each dawn on claimed soil.":"One side of a wild plot.",prices[id]]:offer(id, game.product.watch),
            repair = s.endless && id === "repair",
            owned = s.owned.includes(id),
            upgrade = improvements[id],
            can = Object.entries(cost).every(([k, v]) => s[k] >= v);
          return btn(
            (s.generator===4&&plans.includes(id)?"preview-":"trade-") + id,
            "<span>" +
              (repair ? "Repair the farmhouse" : label) +
              (upgrade ? " · " + s[upgrade] + "/3" : "") +
              "<em>" +
              (repair ? "Recover 30 farmhouse health." : id==="sell"?"A full basket pays "+farmLife(s).trade+" coins.":desc) +
              "</em></span><b>" +
              (owned
                ? "Owned"
                : id === "heal" && s.cider
                  ? "Free cider"
                  : Object.entries(cost)
                      .map(([k, v]) => v + " " + (k==="apples"&&v===1?"apple":k === "money" ? "coins" : k === "relics" && v === 1 ? "relic" : k))
                      .join(" · ")) +
              "</b>",
            id === "clock" ? "clock" : "",
            "item",
            owned || (!can && !(id === "heal" && s.cider)) ? "disabled" : "",
          );
        })
        .join("");
      const gear =
        r === "inventory"
          ? s.owned
              .map((k) =>
                btn(
                  "equip-" + k,
                  tools[k].name,
                  "sword",
                  s.tool === k ? "selected" : "",
                ),
              )
              .join("")
          : "";
      return leaf(
        '<div class="resources">' +
          resources(s) +
          "</div>" +
          (s.clock && (r === "exchange" || r === "inventory")
            ? '<div class="mine-stock">' + findRow(s.ore, s.relics) +
              '<span>' + (s.clockDay === s.day || s.phase === "night" ? "Winds at dawn" : "Clock · "+clockHint(s)) +
              "</span></div>"
            : "") +
          "<p>" +
          intro +
          "</p>" +
          (s.clock && r === "inventory"
            ? "<p><b>Mountain Clock</b> · Best depth " + s.bestDepth +
              "<br>Blade +" + s.blade + " · Porch +" + s.brace + " · Towers +" + s.rune + "</p>"
            : "") +
          gear +
          shop + (stock.length>limit?btn("more",more?"Show less":"More · "+(stock.length-limit),"","plain"): "") +
          '<div class="feedback" role="status">' +
          (s.note
            ? s.message
                .replaceAll("&", "&amp;")
                .replaceAll("<", "&lt;")
                .replaceAll(">", "&gt;")
            : "") +
          "</div>" +
          departureNotes(s, r),
      );
    }
  }
  function hud() {
    return (
      '<div class="hud"><div id="health"></div><div id="phase"></div><div class="handbook">' +
      btn(
        "ledger",
        "<span>Ledger</span><kbd>L</kbd>",
        "book",
        "",
        'aria-label="' + (underground ? "Mountain" : "Orchard") + ' ledger" aria-keyshortcuts="L"',
      ) +
      btn("interrupt", "", "pause", "square", 'aria-label="Pause"') +
      '</div></div><div id="prompt"></div><div id="context"></div><div id="stock" class="resources" hidden></div>' +
      (opts.miniMap
        ? '<canvas id="map" width="260" height="202" aria-label="' +
          (underground ? "Chamber map" : "Orchard map") + '"></canvas>'
        : "") +
      '<div id="flags"></div><div id="warning" aria-hidden="true"></div><div id="rush">' +
      btn(
        "dusk",
        "<span>Call dusk</span>",
        "moon",
        "",
        'aria-label="Call dusk" title="Call dusk (N)"',
      ) +
      '</div><div id="stick"><i></i></div><div id="touch">' +
      (underground ? [
        ["run", "play"],
        ["attack", "sword"],
      ] : [
        ["collect", "apple"],
        ["run", "play"],
        ["attack", "sword"],
      ])
        .map(([a, i]) => btn("hold-" + a, "", i, "", 'aria-label="' + a + '"'))
        .join("") +
      btn("heal", "", "heart", "", 'aria-label="Drink cider"') +
      "</div>"
    );
  }
  const el = (id) => document.getElementById(id);
  const stock = (s) => [s.money, s.apples, s.wood, s.scrap].join("|");
  function redraw() {
    if(game.opening){
      if(prev!=="opening"){
        clear(); prev="opening"; notice.textContent="";
        document.body.className="opening";
        root.innerHTML='<div class="sunrise" aria-hidden="true"></div><button class="skip" data-act="skip">Skip intro</button>';
        maps.open();
        root.querySelector(".skip").focus({preventScroll:true});
      }
      root.firstElementChild.style.opacity=Math.max(0,1-game.opening.elapsed/1.55);
      return;
    }
    const r = game.route,
      s = game.view(),
      active = r === "active-session";
    const transition = underground !== !!s.dive;
    if (r !== prev || dirty || transition) {
      underground = !!s.dive;
      const focus = document.activeElement?.dataset?.act,
        scroll =
          (root.querySelector(".page") || root.querySelector(".panel"))
            ?.scrollTop || 0;
      document.body.className =
        r +
        (underground ? " underground" : "") +
        (opts.reduced ? " reduced" : "") +
        (opts.contrast ? " contrast" : "");
      root.innerHTML = active ? hud() : menu(s, r);
      notice.textContent = "";
      live = "";
      if (prev !== r || transition) clear();
      maps.open();
      bindBook(root.querySelector(".book"),opts);
      if (active) {
        mapFrame = -1;
        lastFlags = lastWarning = lastContext = "";
        priorStock = stock(s);
        stockUntil = 0;
        if (prev === "interrupt" || pages.some((p) => p.route === prev))
          root
            .querySelector(
              prev === "interrupt"
                ? '[data-act="interrupt"]'
                : '[data-act="ledger"]',
            )
            .focus({ preventScroll: true });
      }
      if (!active) {
        const next =
          prev === r && focus
            ? root.querySelector('[data-act="' + focus + '"]')
            : null;
        if (next && !next.disabled) next.focus({ preventScroll: true });
        else if (prev)
          (
            root.querySelector(".tabs .selected") ||
            root.querySelector("button:enabled")
          )?.focus({ preventScroll: true });
        const page =
          root.querySelector(".page") || root.querySelector(".panel");
        if (prev === r && page) page.scrollTop = scroll;
        if (page)page.querySelector("button:focus")?.scrollIntoView({block:"nearest"});
      }
      prev = r;
      dirty = false;
    }
    if (!active) {
      maps.draw(opts.reduced);
      return;
    }
    if (stockUntil && s.frame >= stockUntil) {
      el("stock").hidden = true;
      stockUntil = 0;
    }
    const day = s.phase === "day",
      p = s.player,
      secs = Math.ceil(s.left),
      count = s.remaining + s.pests.length,
      king = s.pests.find((a) => a.kind === "king");
    const dive = s.dive,
      action = mountainAction(s, game.product.watch),
      deeper = action === "deeper",
      hazard = dive && (king?.mark ? "Slam · Dodge the circle" :
        dive.floor.rooms[dive.room].traps.length && dive.ticks % 90 >= 36 ? "Traps · Step clear" : ""),
      cue = dive ? caveCue(s, king, action) : fieldCue(s, game.product.estate, secs, king, game.product.watch, action),
      o = !dive && opportunity(s),
      open = o && !o.done,
      near = open && Math.hypot(o.x - p.x, o.z - p.z) <= 2.6;
    const hook=atHook(s);
    const front=game.product.front,h=game.preview(),plot=s.generator===4&&!dive?front.get(s,cell(p.x),cell(p.z)):null;
    const district=plot&&!plot.home?record(s,plot):null;
    const key = [
      hook,s.lantern,plot?.key,h?.id,h?.reason,h?.rot,Math.floor(20*front.progress),s.range?.revision,
      dive?.room,
      dive?.floor.depth,
      dive?.ore,
      dive?.relics,
      action,
      hazard,
      near,
      open,
      s.cider,
      opts.auto,
      s.tool,
      s.built.length,
      Math.ceil(p.hp),
      Math.ceil(s.heart.hp),
      s.money,
      s.apples,
      s.wood,
      s.scrap,
      Math.round(p.stamina / 4),
      s.phase,
      s.day,
      s.endless,
      s.ward,
      cue,
      secs,
      count,
      s.note > 0 ? s.message : "",
      s.picked,
      s.pressure,
      king ? Math.ceil(king.hp) : 0,
    ].join("|");
    if (live !== key) {
      live = key;
      el("health").innerHTML =
        [
          ["Keeper", p.hp],
          ...(dive ? [] : [[s.endless ? "Home" : "Heart", s.heart.hp]]),
        ]
          .map(
            ([label, val]) =>
              "<div>" +
              label +
              "<b>" +
              Math.ceil(val) +
              '</b></div><meter min="0" max="100" value="' +
              val +
              '" aria-label="' +
              label +
              '"></meter>',
          )
          .join("") +
        '<meter aria-label="Stamina" min="0" max="100" value="' +
        p.stamina +
        '"></meter>';
      el("phase").innerHTML = dive
        ? icon("clock") + "<div>Depth " + dive.floor.depth +
          "<small>" + secs + "s frozen</small></div>"
        : icon(day ? "sun" : "moon") +
        "<div>" +
        (day ? "Day " : "Night ") +
        s.day +
        (s.endless ? "" : " / 5") +
        (s.ward
          ? '<span class="ward" role="img" aria-label="' + wardText(s) +
            '" title="' + wardText(s) + '">' + icon("ward") + "<b>" + s.ward + "</b></span>"
          : "") +
        "<small>" +
        (day ? secs + "s to dusk" : count + " remaining") +
        "</small></div>";
      if (dive) {
        el("stock").hidden = false;
        el("stock").innerHTML = findRow(dive.ore, dive.relics);
      } else if (priorStock !== stock(s)) {
        priorStock = stock(s);
        stockUntil = s.frame + 45;
        el("stock").hidden = false;
        el("stock").innerHTML = resources(s);
      }
      el("rush").hidden = !day || !!dive;
      const eventBtn = (k) => {
        const [cost, name] = choices[k];
        const req = Object.entries(cost)
          .map(([a, n]) => n + " " + a)
          .join(" ");
        return btn(
          "event-" + k,
          name + (req ? " · " + req : ""),
          "",
          "task",
          Object.entries(cost).some(([a, n]) => s[a] < n) ? "disabled" : "",
        );
      };
      const task = (action, label, glyph, shortcut, extra = "") =>
        btn(action, label + "<kbd>" + shortcut + "</kbd>", glyph, "task",
          'aria-keyshortcuts="' + shortcut + extra + '"');
      if(front.latched||!h||h.reason||p.moving||p.hurt)latch=false;
      const context = h&&(front.work||!action)?
        (front.work?btn("rotate",touch()?"↻ Turn":"↻ R","","task",'aria-label="Rotate"'):"")+
        btn("hold-hold",(touch()?(opts.latch?"Tap":"Hold"):(opts.latch?"F":"Hold F"))+" · "+
          (h.side?sides[h.rot]+" ":"")+({turret:"tower",barricade:"wall",sapling:"plant"}[h.id]??h.id),"","task",
          'aria-disabled="'+!!h.reason+'"')+
        (front.work?btn("cancel","×","","task",'aria-label="Cancel placement"'):"")
       : action === "descend"
        ? task("descend", "Enter mountain", "clock", "F")
        : action
          ? (deeper ? task("deeper", "Deeper", "stairs", "F") : "") +
            task("extract", "Extract", "house", deeper ? "X" : "F", deeper ? "" : " X")
          : near
            ? eventBtn(o.kind) + (o.kind === "rot" ? eventBtn("cut") : "")
            : hook?task("lantern",s.lantern?"Stow lantern":"Take lantern","lantern","F"," Q"):"";
      if (context !== lastContext) {
        el("context").innerHTML = context;
        lastContext = context;
      }
      el("context").hidden = !context;
      el("context").style.setProperty("--done",Math.floor(100*front.progress)+"%");
      const home=routeBack(s);
      const fieldHint=district?(s.phase==="night"||s.left<home.seconds+5?"Return · "+home.text:
        plot.door&&Math.hypot(p.x-plot.door.x,p.z-plot.door.z)<2.6?(action?"Enter the mine":!s.clock?"Clock · Market after Night 5":"Clock rewinds at dawn"):
        ((district.owned?(complete(s,plot)?"Claimed":"Breach · Repair fence"):district.cut===7?(touch()?"Work · Build one gate and three sides":"B · Fence plot with one gate"):"Clear stumps "+[1,2,4].filter(n=>district.cut&n).length+"/3")+" · Home "+Math.ceil(Math.hypot(p.x,p.z))+"m")):"";
      const cost=front.work?Object.entries(front.cost(front.work.id))
        .map(([k,v])=>v+" "+(k==="money"?"coins":k==="apples"&&v===1?"apple":k)).join(" · "):"";
      el("prompt").textContent = h?.reason || (front.work?cost||"Walk to position":"") || (hazard || s.note
        ? hazard || s.message
        : fieldHint || cue || (day
          ? s.day === 1 && s.voyage?.site > 0 && secs >= 48 && !s.picked
            ? town(s.voyage.site) + " · Daybreak"
            : s.day === 1 && s.picked < 1 && secs >= 10
              ? opts.auto
                ? "Walk toward red apples"
                : (touch()?"Near fruit, tap the apple":"Hold E or tap the apple near fruit")
              : s.day === 1 &&
                  s.tool === "branch" &&
                  !s.built.length &&
                  s.money >= 28 &&
                  s.scrap &&
                  secs > 10
                ? "Satchel → Market · Buy an axe"
                : open && secs > 7
                  ? near
                    ? o.kind === "rescue"
                      ? "Rescue the " + roles[s.voyage.job]
                      : events[o.kind][1]
                    : events[o.kind][0] +
                      " · " +
                      (o.x > 0
                        ? "East"
                        : o.x < 0
                          ? "West"
                          : o.z < 0
                            ? "North"
                            : "South")
                  : secs < 10
                    ? s.day === 1 && s.voyage
                      ? ["East", "South", "West", "North"][s.gate] +
                        " gate · Guard the heart"
                      : "Return to the golden heart"
                    : ""
          : king
            ? "King · " + Math.ceil(king.hp) + " HP · Dodge the red circles"
            : (s.voyage?.infected ? mutations[s.voyage.mutation] + " · " : "") +
              nights[s.day - 1] +
              (s.day === 1 && s.voyage
                ? " · " + ["East", "South", "West", "North"][s.gate] + " gate"
                : "")));
      notice.textContent = hazard || (s.note ? s.message : "");
    }
    const mapKey = dive ? dive.floor.depth + "/" + dive.room : s.frame;
    if (opts.miniMap && mapFrame !== mapKey) {
      if (dive) pocketDepth(el("map"), dive);
      else if(s.range&&at(p)!=="0,0")pocket(el("map"),s);
      else miniMap(el("map"), game.product.estate, s, roster.atlas);
      mapFrame = mapKey;
    }
    // Project danger through the same camera as the scene. Keep a single bearing
    // outside the center so a swarm never fills the screen with indicators.
    let danger = null,
      nearest = Infinity;
    for (const foe of s.pests) {
      const d = Math.hypot(foe.x - p.x, foe.z - p.z);
      if (d >= nearest||!explored(s,foe.x,foe.z)) continue;
      const [x, y] = world.project(foe.x, 1, foe.z);
      if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) {
        danger = [x, y];
        nearest = d;
      }
    }
    const direction = danger
      ? Math.atan2(danger[1] - innerHeight / 2, danger[0] - innerWidth / 2)
      : 0;
    const signal = danger
      ? Math.round((direction * 180) / Math.PI) + "deg"
      : "";
    if (signal !== lastWarning) {
      lastWarning = signal;
      el("warning").style.transform = "rotate(" + (signal || "0deg") + ")";
      el("warning").textContent = signal ? "▸" : "";
    }
    let flags = "";
    for (const v of dive ? s.pests : [...s.built, ...s.pests]) {
      if (!explored(s,v.x,v.z)||v.hp >= v.max && v.kind !== "king") continue;
      const [x, y] = world.project(v.x, v.kind === "king" ? 3.2 : 2.35, v.z);
      flags +=
        '<i style="left:' +
        Math.round(x) +
        "px;top:" +
        Math.round(y) +
        'px"><b style="width:' +
        Math.ceil((100 * v.hp) / v.max) +
        '%"></b></i>';
    }
    if (lastFlags !== flags) {
      lastFlags = flags;
      el("flags").innerHTML = flags;
    }
  }
  function dispatch(action) {
    const [k, arg] = action.split("-");
    mix.unlock();
    mix.click();
    dirty = true;
    latch=false;
    if(k!=="more"&&k!=="trade")more=false;
    if(k==="settings")adjust="";
    if(k==="options"){adjust=adjust===arg?"":arg}
    else if(k==="more"){more=!more}
    else if (k === "fold") {
      trails=arg==="range";folded = arg === "valley";
    } else if (
      pages.some((p) => p.route === k) &&
      pages.some((p) => p.route === game.route)
    ) {
      if(k==="ledger"){folded=false;trails=at(game.view().player)!=="0,0"}
      game.act("page", k);
    } else if (k === "ledger") {
      folded=false;trails=at(game.view().player)!=="0,0";
      game.act("ledger");
    } else if (k === "instant") {
      plot = game.route === "outcome" && game.view().ended === "won"
        ? game.slot
        : slots.find((i) => !game.resumable(i)) || 0;
      if (plot)
        game.act("start", {
          plot,
          seed: crypto.getRandomValues(new Uint32Array(1))[0],
          autoSeed: true,
        });
      else {
        plot = 1;
        confirm = false;
        mode = opts.difficulty;
        game.act("new");
      }
    } else if (k === "event") game.act("event", arg);
    else if (k === "level") game.act("pref", { key: "difficulty", value: arg });
    else if (k === "skin")
      game.act(
        "look",
        arg === "random"
          ? -1
          : (game.valley.hero + (arg === "next" ? 1 : -1) + 60) % 60,
      );
    else if (k === "journal") {
      tab = 0;
      game.act(k);
    } else if (k === "tab") {
      tab = +arg;
      const p = root.querySelector(".page");
      if (p) p.scrollTop = 0;
    } else if (["town", "route", "works", "graft", "crop"].includes(k))
      game.act(k, +arg);
    else if (k === "new") {
      mode = opts.difficulty;
      plot = slots.find((i) => !game.resumable(i)) || 1;
      confirm = false;
      game.act("new");
    } else if (k === "empty") {
      plot = +arg;
      confirm = false;
      game.act("new");
    } else if (k === "mode") {
      mode = arg;
      confirm = false;
    } else if (k === "plot") {
      plot = +arg;
      confirm = false;
    } else if (k === "start") {
      if (game.resumable(plot) && !confirm) confirm = true;
      else
        game.act("start", {
          plot,
          mode,
          autoSeed: true,
          seed: crypto.getRandomValues(new Uint32Array(1))[0],
        });
    } else if (k === "retry")
      game.act("start", {
        retry: true,
        mode: game.view().mode,
        plot: game.slot,
        seed: game.view().seed,
      });
    else if (k === "load") game.act(k, +arg);
    else if (k === "toggle") {
      game.act("pref", { key: arg, value: !opts[arg] });
      mix.unlock();
    } else if (k === "quality")
      game.act("pref", {
        key: "quality",
        value: opts.quality === "high" ? "low" : "high",
      });
    else game.act(k, arg);
    if (game.route === "active-session" && prev === game.route) dirty = false;
    redraw();
  }
  root.addEventListener("click", (e) => {
    const a = e.target.closest("button")?.dataset.act;
    if (a && !a.startsWith("hold-")) dispatch(a);
  });
  root.addEventListener("input", (e) => {
    if (e.target.id === "volume")
      game.act("pref", { key: "volume", value: e.target.value / 100 });
  });
  function move(e) {
    const o = el("stick");
    if (!o || stick !== e.pointerId) return;
    const b = o.getBoundingClientRect(),
      dx = e.clientX - b.left - b.width / 2,
      dz = e.clientY - b.top - b.height / 2,
      d = Math.max(b.width * 0.36, Math.hypot(dx, dz));
    joy = [dx / d, dz / d];
    o.firstChild.style.transform =
      "translate(" + joy[0] * 26 + "px," + joy[1] * 26 + "px)";
  }
  root.addEventListener("pointerdown", (e) => {
    const a = e.target.closest("button")?.dataset.act;
    if (e.target.closest("#stick")) {
      stick = e.pointerId;
      el("stick").setPointerCapture(stick);
      move(e);
    }
    if (a?.startsWith("hold-")) {
      if (a !== "hold-run") game.step(0, { [a.slice(5)]: true });
      e.preventDefault();
      e.target.closest("button").setPointerCapture(e.pointerId);
      if(a==="hold-hold"&&opts.latch)latch=!latch;else held.add(a.slice(5));
    }
  });
  root.addEventListener("pointermove", move);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(type, (e) => {
      if (stick === e.pointerId) {
        stick = null;
        joy = [0, 0];
        if (el("stick")) el("stick").firstChild.style.transform = "";
      }
      const a = e.target.closest("button")?.dataset.act;
      if (a?.startsWith("hold-")) held.delete(a.slice(5));
    });
  const binds = {
    ...Object.fromEntries(pages.map((p) => ["Key" + p.key, p.route])),
    KeyQ:"lantern",
    KeyH: "heal",
    KeyP: "interrupt",
    KeyN: "dusk",
  };
  window.addEventListener("keydown", (e) => {
    if(inhibited.has(e.code)&&e.repeat){e.preventDefault();return}
    inhibited.delete(e.code);
    if(game.opening){
      inhibited.add(e.code);
      if(["Escape","Space","Enter"].includes(e.code)){
        e.preventDefault();
        if(!e.repeat)dispatch("skip");
      }
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if(game.route==="active-session"&&game.product.front.work&&["Escape","KeyR"].includes(e.code)){
      e.preventDefault();if(!e.repeat)dispatch(e.code==="KeyR"?"rotate":"cancel");return
    }
    if (e.code === "Escape") {
      e.preventDefault();
      if (!e.repeat && game.route !== "entry" && game.route !== "outcome")
        dispatch(game.route === "active-session" ? "interrupt" : "back");
      return;
    }
    if (e.code === "Tab") {
      const options = [
        ...root.querySelectorAll('button:enabled,input,[tabindex="0"]'),
      ].filter((x) => x.offsetWidth);
      const current = options.indexOf(document.activeElement);
      if (
        options.length &&
        (current < 0 ||
          (e.shiftKey ? current === 0 : current === options.length - 1))
      ) {
        e.preventDefault();
        options[e.shiftKey ? options.length - 1 : 0].focus();
      }
      return;
    }
    if (game.view().dive && (e.code === "KeyE" || (binds[e.code] &&
        !["ledger", "interrupt", "heal"].includes(binds[e.code])))) return;
    if (
      pages.some((p) => p.route === game.route) &&
      pages.some((p) => p.route === binds[e.code])
    ) {
      e.preventDefault();
      if (!e.repeat)
        dispatch(binds[e.code] === game.route ? "back" : binds[e.code]);
      return;
    }
    if (game.route !== "active-session") return;
    if (e.code === "KeyX" && !e.repeat && game.view().dive &&
        canUseClock(game.view(), "extract", game.product.watch)) {
      dispatch("extract");
      return;
    }
    if (e.code === "KeyF" && !e.repeat) {
      const s = game.view(), action = mountainAction(s, game.product.watch);
      if(game.product.front.work||!action&&game.preview()){if(opts.latch)latch=!latch;else keys.add("KeyF");return}
      if (action) dispatch(action);
      else if(atHook(s))dispatch("lantern");
      else if (!s.dive) dispatch("event-use");
      return;
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (!e.repeat && ["Space", "KeyE"].includes(e.code))
      game.step(0, { [e.code === "Space" ? "attack" : "collect"]: true });
    mix.unlock();
    if (binds[e.code] && !e.repeat) dispatch(binds[e.code]);
    else keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => {keys.delete(e.code);inhibited.delete(e.code)});
  function pause() {
    clear();
    if (game.route === "active-session") {
      game.act("interrupt");
      redraw();
    }
  }
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", pause);
  const key = (...names) => names.some((k) => keys.has(k));
  return {
    redraw,
    pause,
    controls: () => ({
      x: joy[0] + key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft"),
      z: joy[1] + key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp"),
      hold:latch||key("KeyF")||held.has("hold"),
      run: key("ShiftLeft", "ShiftRight") || held.has("run"),
      attack: key("Space") || held.has("attack"),
      collect: key("KeyE") || held.has("collect"),
    }),
  };
}
