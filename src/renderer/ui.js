import { paper, seedPacket } from "./print.js";
import { margin, pursuer } from "./margins.js";
import { localMap, miniMap } from "./cartography.js";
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
  catalog,
  groups,
  available,
  nights,
  clamp,
} from "../orchard/rules.js";
const paths = {
  map: "M2 5L9 3L15 5L22 3V19L15 21L9 19L2 21ZM9 3V19M15 5V21",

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
const toggleNames = {
  auto: "Pick up nearby fruit",
  assist: "Auto-swing in reach",
  music: "Music",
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
  let folded = false,
    priorStock = "",
    stockUntil = 0,
    mapFrame = -1,
    lastFlags = "",
    lastWarning = "",
    lastContext = "";
  let prev = "",
    mode = "standard",
    plot = 1,
    tab = 0,
    confirm = false,
    keys = new Set(),
    stick = null,
    joy = [0, 0],
    held = new Set(),
    live = "",
    dirty = true;
  function clear() {
    keys.clear();
    held.clear();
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
    const leaf = (body) => {
      const menu = pages
        .map(({ route, title, icon, key }) =>
          btn(
            route,
            "<span>" + title + "</span><kbd>" + key + "</kbd>",
            icon,
            r === route ? "selected" : "",
            'title="' +
              title +
              " (" +
              key +
              ')" aria-label="' +
              title +
              '" aria-keyshortcuts="' +
              key +
              '" aria-pressed="' +
              (r === route) +
              '"',
          ),
        )
        .join("");
      return (
        '<section class="panel book"><header><h2>Orchard ledger</h2>' +
        btn("back", "Close", "close", "plain") +
        '</header><nav class="tabs" aria-label="Ledger pages">' +
        menu +
        '</nav><article class="page" tabindex="0" aria-label="' +
        pages.find((p) => p.route === r).title +
        '">' +
        body +
        "</article>" +
        margin +
        "</section>"
      );
    };
    if (r === "ledger") return leaf(localMap(game, s, folded, btn));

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
      const saved = game.read(plot);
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
              saved.phase +
              " " +
              saved.day +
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
            const a = game.read(i);
            return btn(
              a ? "load-" + i : "empty-" + i,
              "Plot " +
                i +
                " · " +
                (a
                  ? a.phase + " " + a.day + " / 5 · " + a.mode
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
          Object.entries(toggleNames)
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
          '<small>Next orchard</small><div class="row">' +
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
          "</div>" +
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
          btn("journal", "The valley", "book") +
          btn("settings", "Settings", "settings") +
          btn("title", "Return to title", "back"),
        (s.voyage ? town(s.voyage.site) + " · " : "") +
          "Plot " +
          game.slot +
          " · " +
          s.phase +
          " " +
          s.day,
      );
    if (r === "outcome")
      return panel(
        s.ended === "won" ? "Curse broken" : "Orchard lost",
        "<p>" +
          (s.ended === "won"
            ? "The king has fallen. The orchard will bloom again."
            : s.ended === "heart"
              ? "The heart fell. Try placing a bolt tower near the well."
              : "The keeper fell. Drink cider before the next strike.") +
          '</p><div class="summary"><b>' +
          s.picked +
          " apples</b><b>" +
          s.kills +
          " slain</b><b>" +
          s.score +
          " points</b></div>" +
          (game.best
            ? "<small>Personal best · " + game.best + "</small>"
            : "") +
          (game.report ? "<p>" + game.report + "</p>" : "") +
          btn("instant", "New orchard", "play", "primary") +
          btn("journal", "The valley", "book") +
          btn("retry", "Retry seed · practice", "back") +
          btn("title", "Title", "back"),
        (s.voyage ? town(s.voyage.site) + " · " : "") +
          s.mode +
          " · " +
          s.phase +
          " " +
          s.day,
      );
    if (r === "knowledge")
      return leaf(
        '<h3 class="section-title">Field guide</h3>' +
          "<p>" +
          icon("map") +
          " <b>Find your way</b> Press L for the map. Open a tab to pause. Escape closes the ledger.</p>" +
          "<p>" +
          icon("apple") +
          " <b>Harvest</b> Walk with WASD, arrows or the touch stick. Shift sprints. Gather fruit nearby or hold E. Gold pays more. Picking raises pressure and invites larger waves.</p><p>" +
          icon("build") +
          " <b>Prepare</b> Trade five apples for coins. Build at your feet in a clear spot. Pickers harvest by day and shoot at night. A shed gives extra healing and coins at dawn.</p><p>" +
          icon("heart") +
          " <b>Survive</b> Return to the glowing heart by dusk. The red gate on the map marks the first attack. Swing with Space or auto-swing. Dodge the red warning rings. H drinks cider for three apples. Repair the shrine in Farm. Call dusk with N when ready.</p><p>" +
          icon("sword") +
          " <b>Win</b> Defend both health bars through five nights. Runners chase you, brutes hit hard, and the king resists bolts. Dodge his ground strikes and use your blade.</p><p>" +
          icon("sun") +
          " <b>Explore</b> After the first night, seek the golden marker. Tap the action or press F. Every detour is optional. Rescue six specialists and rebuild the valley with timber earned at the end of each expedition.</p>",
      );
    if (groups[r]) {
      const intro = {
        construction:
          "Place at your feet on clear ground. " +
          s.built.length +
          " / 10 built.",
        exchange: "Sell fruit, buy supplies and upgrade your weapon.",
        roster:
          s.hands.length +
          " / 3 pickers hired. " +
          s.hands.map((v, i) => ["Ada", "Finn", "Mae"][i]).join(" · "),
        inventory: "Equipped · " + tools[s.tool].name,
      }[r];
      const shop = available(s, r)
        .map((id) => {
          const [label, desc, cost] = catalog[id],
            owned = s.owned.includes(id),
            can = Object.entries(cost).every(([k, v]) => s[k] >= v);
          return btn(
            "trade-" + id,
            "<span>" +
              label +
              "<em>" +
              desc +
              "</em></span><b>" +
              (owned
                ? "Owned"
                : id === "heal" && s.cider
                  ? "Free cider"
                  : Object.entries(cost)
                      .map(([k, v]) => v + " " + (k === "money" ? "coins" : k))
                      .join(" · ")) +
              "</b>",
            "",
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
          "</div><p>" +
          intro +
          "</p>" +
          gear +
          shop +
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
        'aria-label="Orchard ledger" aria-keyshortcuts="L"',
      ) +
      btn("interrupt", "", "pause", "square", 'aria-label="Pause"') +
      '</div></div><div id="prompt"></div><div id="context"></div><div id="stock" class="resources" hidden></div>' +
      (opts.miniMap
        ? '<canvas id="map" width="260" height="202" aria-label="Orchard map"></canvas>'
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
      [
        ["collect", "apple"],
        ["run", "play"],
        ["attack", "sword"],
      ]
        .map(([a, i]) => btn("hold-" + a, "", i, "", 'aria-label="' + a + '"'))
        .join("") +
      btn("heal", "", "heart", "", 'aria-label="Drink cider"') +
      "</div>"
    );
  }
  const el = (id) => document.getElementById(id);
  const stock = (s) => [s.money, s.apples, s.wood, s.scrap].join("|");
  function redraw() {
    const r = game.route,
      s = game.view(),
      active = r === "active-session";
    if (r !== prev || dirty) {
      const focus = document.activeElement?.dataset?.act,
        scroll =
          (root.querySelector(".page") || root.querySelector(".panel"))
            ?.scrollTop || 0;
      document.body.className =
        r +
        (opts.reduced ? " reduced" : "") +
        (opts.contrast ? " contrast" : "");
      root.innerHTML = active ? hud() : menu(s, r);
      notice.textContent = "";
      live = "";
      if (prev !== r) clear();
      maps.open();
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
    const o = opportunity(s),
      open = o && !o.done,
      near = open && Math.hypot(o.x - p.x, o.z - p.z) <= 2.6;
    const key = [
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
          ["Heart", s.heart.hp],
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
      el("phase").innerHTML =
        icon(day ? "sun" : "moon") +
        "<div>" +
        (day ? "Day " : "Night ") +
        s.day +
        " / 5<small>" +
        (day ? secs + "s to dusk" : count + " remaining") +
        "</small></div>";
      if (priorStock !== stock(s)) {
        priorStock = stock(s);
        stockUntil = s.frame + 45;
        el("stock").hidden = false;
        el("stock").innerHTML = resources(s);
      }
      el("rush").hidden = !day;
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
      const context = near
        ? eventBtn(o.kind) + (o.kind === "rot" ? eventBtn("cut") : "")
        : "";
      if (context !== lastContext) {
        el("context").innerHTML = context;
        lastContext = context;
      }
      el("context").hidden = !near;
      el("prompt").textContent = s.note
        ? s.message
        : day
          ? s.day === 1 && s.voyage?.site > 0 && secs >= 48 && !s.picked
            ? town(s.voyage.site) + " · Daybreak"
            : s.day === 1 && s.picked < 1 && secs >= 10
              ? opts.auto
                ? "Walk toward red apples"
                : "Hold E or tap the apple near fruit"
              : s.day === 1 &&
                  s.tool === "branch" &&
                  !s.built.length &&
                  s.money >= 28 &&
                  s.scrap &&
                  secs > 10
                ? "Ledger → Market · Buy an axe"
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
                : "");
      notice.textContent = s.note ? s.message : "";
    }
    if (opts.miniMap && mapFrame !== s.frame) {
      miniMap(el("map"), game.product.estate, s, roster.atlas);
      mapFrame = s.frame;
    }
    // Project danger through the same camera as the scene. Keep a single bearing
    // outside the center so a swarm never fills the screen with indicators.
    let danger = null,
      nearest = Infinity;
    for (const foe of s.pests) {
      const d = Math.hypot(foe.x - p.x, foe.z - p.z);
      if (d >= nearest) continue;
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
    for (const v of [...s.built, ...s.pests]) {
      if (v.hp >= v.max && v.kind !== "king") continue;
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
    if (k === "fold") {
      folded = arg === "valley";
    } else if (
      pages.some((p) => p.route === k) &&
      pages.some((p) => p.route === game.route)
    ) {
      if (k === "ledger" && game.route === "ledger") folded = false;
      game.act("page", k);
    } else if (k === "ledger") {
      folded = false;
      game.act("ledger");
    } else if (k === "instant") {
      plot = slots.find((i) => !game.read(i)) || 0;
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
      plot = slots.find((i) => !game.read(i)) || 1;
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
      if (game.read(plot) && !confirm) confirm = true;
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
      held.add(a.slice(5));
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
    KeyH: "heal",
    KeyP: "interrupt",
    KeyN: "dusk",
  };
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
    if (e.code === "KeyF" && !e.repeat) {
      dispatch("event-use");
      return;
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (!e.repeat && ["Space", "KeyE"].includes(e.code))
      game.step(0, { [e.code === "Space" ? "attack" : "collect"]: true });
    mix.unlock();
    if (binds[e.code] && !e.repeat) dispatch(binds[e.code]);
    else keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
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
      run: key("ShiftLeft", "ShiftRight") || held.has("run"),
      attack: key("Space") || held.has("attack"),
      collect: key("KeyE") || held.has("collect"),
    }),
  };
}
