import { journal } from "./journal.js";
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
const actions = {
  construction: ["Build", "build", "B"],
  exchange: ["Market", "shop", "M"],
  roster: ["Crew", "hand", "R"],
  inventory: ["Gear", "bag", "I"],
  knowledge: ["Guide", "book", "G"],
};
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
};
export function createUI(game, world, mix) {
  const root = document.querySelector("#ui-root"),
    notice = document.querySelector("#notice"),
    opts = game.settings;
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
    if (r === "entry") {
      let saved = game.latest;
      return (
        '<section class="title"><div class="logo"><h1><span>Zombie</span><span>Orchard</span></h1></div><div class="start">' +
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
        "</div></section>"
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
      return panel(
        "Field guide",
        "<p><b>Harvest</b> Walk with WASD, arrows or the touch stick. Shift sprints. Gather fruit nearby or hold E. Gold pays more. Picking raises pressure and invites larger waves.</p><p><b>Prepare</b> Trade five apples for coins. Build at your feet in a clear spot. Pickers harvest by day and shoot at night. A shed gives extra healing and coins at dawn.</p><p><b>Survive</b> Return to the glowing heart by dusk. The red gate on the map marks the first attack. Swing with Space or auto-swing. Dodge the red warning rings. H drinks cider for three apples. Repair the shrine in Build.</p><p><b>Win</b> Defend both health bars through five nights. Runners chase you, brutes hit hard, and the king resists bolts. Dodge his ground strikes and use your blade.</p><p><b>Explore</b> After the first night, seek the golden marker. Tap the action or press F. Every detour is optional. Rescue six specialists and rebuild the valley with timber earned at the end of each expedition.</p>" +
          back(),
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
      return panel(
        actions[r][0],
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
          back(),
        "",
        "shop",
      );
    }
  }
  function hud() {
    return (
      '<div class="hud"><div id="health"></div><div id="phase"></div><div id="stock" class="resources"></div>' +
      btn("interrupt", "", "pause", "square", 'aria-label="Pause"') +
      '</div><div id="prompt"></div><div id="context"></div><canvas id="map" width="260" height="202" aria-label="Orchard map"></canvas><div id="flags"></div><div class="dock">' +
      Object.entries(actions)
        .map(([k, [l, i, key]]) =>
          btn(k, "<span>" + l + "</span><kbd>" + key + "</kbd>", i),
        )
        .join("") +
      '</div><div id="rush">' +
      btn("dusk", "Call dusk", "moon") +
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
  function redraw() {
    const r = game.route,
      s = game.view(),
      active = r === "active-session";
    if (r !== prev || dirty) {
      const focus = document.activeElement?.dataset?.act,
        scroll = root.querySelector(".panel")?.scrollTop || 0;
      document.body.className =
        r +
        (opts.reduced ? " reduced" : "") +
        (opts.contrast ? " contrast" : "");
      root.innerHTML = active ? hud() : menu(s, r);
      notice.textContent = "";
      live = "";
      if (prev !== r) clear();
      if (!active) {
        const next =
          prev === r && focus
            ? root.querySelector('[data-act="' + focus + '"]')
            : null;
        if (next) next.focus({ preventScroll: true });
        else if (prev && prev !== r)
          root.querySelector("button:enabled")?.focus({ preventScroll: true });
        if (prev === r && root.querySelector(".panel"))
          root.querySelector(".panel").scrollTop = scroll;
      }
      prev = r;
      dirty = false;
    }
    if (!active) return;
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
      el("stock").innerHTML = resources(s);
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
      el("context").innerHTML = near
        ? eventBtn(o.kind) + (o.kind === "rot" ? eventBtn("cut") : "")
        : "";
      el("context").hidden = !near;
      root
        .querySelector(".dock")
        .classList.toggle(
          "opening",
          day && s.day === 1 && !s.picked && secs > 44,
        );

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
                ? "Market · Buy an axe before dusk"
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
                    : "Pressure " +
                      Math.round(s.pressure) +
                      "% · Prepare for dusk"
          : king
            ? "King · " + Math.ceil(king.hp) + " HP · Dodge the red circles"
            : (s.voyage?.infected ? mutations[s.voyage.mutation] + " · " : "") +
              nights[s.day - 1] +
              (s.day === 1 && s.voyage
                ? " · " + ["East", "South", "West", "North"][s.gate] + " gate"
                : "");
      notice.textContent = s.note ? s.message : "";
    }
    const map = el("map"),
      c = map.getContext("2d");
    c.clearRect(0, 0, 260, 202);
    function dot(a, color, r) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(130 + a.x * 6.5, 101 + a.z * 6.5, r, 0, 7);
      c.fill();
    }
    for (const a of s.fruit) dot(a, a.gold ? "#ffdb3b" : "#e48a56", 2.6);
    for (const b of s.built) dot(b, "#dfab7b", 6);
    if (s.voyage && s.day === 1) {
      const gate = [
        { x: 18, z: 0 },
        { x: 0, z: 14 },
        { x: -18, z: 0 },
        { x: 0, z: -14 },
      ][s.gate];
      dot(gate, "#fff3c4", 10);
      dot(gate, "#d5391d", 7);
    }
    dot(s.heart, "#ffc83d", 9);
    for (const a of s.pests) dot(a, "#eaff70", 6);
    if (open) {
      dot(o, "#321b16", 12);
      dot(o, "#ffe396", 9);
    }
    dot(p, "#fff", 7);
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
    if (el("flags").innerHTML !== flags) el("flags").innerHTML = flags;
  }
  function dispatch(action) {
    const [k, arg] = action.split("-");
    mix.unlock();
    mix.click();
    dirty = true;
    if (k === "instant") {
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
      const p = root.querySelector(".panel");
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
    KeyB: "construction",
    KeyI: "inventory",
    KeyR: "roster",
    KeyM: "exchange",
    KeyG: "knowledge",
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
