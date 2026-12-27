import { valleyMap } from "./cartography.js";
import { margin } from "./margins.js";
import {
  facilities,
  target,
  town,
  depart,
  caravan,
  roles,
  jobs,
  strains,
  mutations,
} from "../orchard/valley.js";
const escape = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const cultivars = [
  "Orchard seed stock",
  "More golden apples",
  "Double yield every fourth pick",
  "Extra melee damage while holding two apples",
];
const marks = [
  "M7 9L11 5L20 14L16 18ZM10 14L3 21L1 19L8 12 M7 4L10 1",
  "M4 20L2 17L14 5L20 11L17 12L15 15L13 15L10 18L9 17ZM16 3L19 1L23 5L21 9",
  "M11 9Q1 4 3 13Q5 23 12 20Q19 23 21 12Q22 4 12 9L10 3M14 5L18 2",
  "M9 3H15V9H21V15H15V21H9V15H3V9H9Z",
  "M12 3V20M5 6H19M5 6L1 15Q5 20 9 15L5 6M19 6L15 15Q19 20 23 15L19 6M8 21H16",
  "M5 20L20 4M13 6L21 3L19 10L13 6M4 16L2 22L9 20M3 2Q22 4 22 21Z",
];
function register(v) {
  return (
    '<div class="locals">' +
    roles
      .map(
        (name, i) =>
          '<div class="' +
          (v.roles.includes(i) ? "found" : "") +
          '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
          marks[i] +
          '"/></svg>' +
          "<span><b>" +
          name +
          "</b><br>" +
          jobs[i] +
          "</span></div>",
      )
      .join("") +
    "</div>"
  );
}
export function departureNotes(s, r) {
  if (!s.voyage) return "";
  if (r === "roster")
    return (
      "<h3>Specialists at departure</h3>" +
      register(s.voyage) +
      (s.rescued >= 0
        ? "<p>" +
          roles[s.rescued] +
          " rescued. Their work starts next expedition.</p>"
        : "<p>Follow a lantern after the first night to rescue a specialist.</p>")
    );
  if (r === "inventory") {
    const crop = s.voyage.crop;
    return (
      '<h3>Seed stock</h3><div class="seed-stock">' +
      strains
        .map(
          (name, i) =>
            '<span class="' +
            (crop === i ? "found" : "") +
            '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
            marks[2] +
            '"/></svg><b>' +
            name +
            "</b></span>",
        )
        .join("") +
      "</div><p><b>" +
      strains[crop] +
      "</b> · " +
      cultivars[crop] +
      ". Choose your seeds in the valley journal before setting out.</p>"
    );
  }
  return "";
}

export function journal(game, tab, btn, back) {
  const v = game.valley,
    count = v.sites.filter(Boolean).length,
    id = target(v),
    home = v.sites.indexOf(0);
  const item = (id, title, info, price, disabled = false) =>
    btn(
      id,
      "<span>" + title + "<em>" + info + "</em></span><b>" + price + "</b>",
      "",
      "item",
      disabled ? "disabled" : "",
    );
  const nav = game.product.ledger.valley
    .map((label, i) =>
      btn(
        "tab-" + i,
        label,
        "",
        tab === i ? "selected" : "",
        'aria-pressed="' + (tab === i) + '"',
      ),
    )
    .join("");
  let body = "";
  if (tab === 0) {
    body =
      valleyMap(game, btn) +
      "<p><b>Next · " +
      town(id) +
      "</b> &nbsp; " +
      (v.outbreak.includes(id)
        ? "Outbreak · " + mutations[(v.year + id + v.won) % 3]
        : ["Unclaimed", "Farm", "Trading post", "Watchpost"][v.sites[id]]) +
      "</p>" +
      (v.sites[id] > 0 && v.sites[id] < 3
        ? item(
            "town-" + id,
            v.sites[id] === 1 ? "Open trading post" : "Build watchpost",
            v.sites[id] === 1
              ? "Extra wood and caravan income."
              : "Protect this site from new outbreaks.",
            3 * v.sites[id] + " timber",
            v.bank < 3 * v.sites[id],
          )
        : "") +
      '<p class="dim">Choose a green farm to defend it again. Defeat a red farm’s king for 2 extra timber.</p>' +
      (v.works.includes(3)
        ? "<p>Caravan · +" +
          caravan(depart(v), true) +
          " coins on arrival, +" +
          caravan(depart(v)) +
          " at dawn. Each outbreak interrupts one trade route.</p>"
        : "") +
      (home < 0
        ? "<p>All farms restored. Winter " +
          (v.year - 1) +
          " brings new mutations.</p>"
        : "<p>Win five nights to reclaim the next farm.</p>");
  } else if (tab === 1) {
    body =
      "<p>Spend timber earned on expeditions. Improvements apply on your next departure.</p>" +
      facilities
        .map(([name, n, note], i) =>
          item(
            "works-" + i,
            name,
            note,
            v.works.includes(i) ? "Built" : n + " timber",
            v.works.includes(i) || v.bank < n,
          ),
        )
        .join("");
  } else if (tab === 2) {
    body =
      "<p>Follow a lantern after the first night. A rescue lasts even if this orchard falls.</p>" +
      register(v);
  } else {
    body =
      "<p>Gather five apples for one cutting. Rescue the orchardist and rebuild the nursery to breed new stock.</p>" +
      strains
        .map((s, i) => {
          const known = !i || v.mastery.includes(i),
            active = v.crop === i;
          return item(
            (known ? "crop-" : "graft-") + i,
            s,
            cultivars[i],
            active ? "Planted" : known ? "Plant" : i * 2 + " cuttings",
            active ||
              (!known &&
                (!v.roles.includes(2) ||
                  !v.works.includes(2) ||
                  v.stock < i * 2)),
          );
        })
        .join("");
  }
  return (
    '<section class="panel book valley"><header><div><small>' +
    count +
    " / 18 farms · Year " +
    v.year +
    "</small><h2>The valley</h2></div>" +
    back() +
    '</header><div class="tally">' +
    v.bank +
    " timber &nbsp; · &nbsp; " +
    v.stock +
    " cuttings &nbsp; · &nbsp; " +
    v.renown +
    ' pts</div><div class="tabs" role="group" aria-label="Valley pages">' +
    nav +
    '</div><article class="page" tabindex="0" aria-label="Valley journal">' +
    body +
    '<small role="status">' +
    escape(game.status || v.logs[0] || "Your first harvest awaits") +
    "</small></article>" +
    margin +
    "</section>"
  );
}
