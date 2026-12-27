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
  groupName,
} from "../orchard/valley.js";
const escape = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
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
  const nav = ["Map", "Works", "People", "Seeds"]
    .map((label, i) => btn("tab-" + i, label, "", tab === i ? "selected" : ""))
    .join("");
  let body = "";
  if (tab === 0) {
    const which = (i) =>
      v.outbreak.includes(i)
        ? "infected"
        : v.sites[i]
          ? "settled"
          : i === home
            ? "frontier"
            : "empty";
    const grid = Array.from(
      { length: 3 },
      (_, y) =>
        '<div class="lineage"><small>' +
        groupName(6 * y) +
        '</small><div class="districts">' +
        v.sites
          .slice(y * 6, y * 6 + 6)
          .map((rank, x) => {
            const i = x + y * 6;
            return btn(
              "route-" + i,
              "<strong>" +
                (i + 1) +
                "</strong><em>" +
                (["", "I", "II", "III"][rank] || "·") +
                "</em>",
              "",
              which(i) + (id === i ? " chosen" : ""),
              'aria-label="' +
                town(i) +
                " " +
                which(i) +
                '" ' +
                (i > home && home !== -1 ? "disabled" : ""),
            );
          })
          .join("") +
        "</div></div>",
    ).join("");
    body =
      '<div class="atlas">' +
      grid +
      "</div><p><b>Next · " +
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
      '<p class="dim">Gold marks the next farm. Green farms can be defended again. Defeat a red farm’s king for 2 extra timber.</p>' +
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
      '<p>Follow a lantern after the first night. A rescue lasts even if this orchard falls.</p><div class="locals">' +
      roles
        .map(
          (r, i) =>
            '<div class="' +
            (v.roles.includes(i) ? "found" : "") +
            '"><b>' +
            r +
            "</b><br>" +
            jobs[i] +
            "</div>",
        )
        .join("") +
      "</div>";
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
            [
              "Orchard seed stock",
              "More golden apples",
              "Double yield every fourth pick",
              "Extra melee damage while holding two apples",
            ][i],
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
    '<section class="panel valley"><header><div><small>' +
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
    ' pts</div><div class="row">' +
    nav +
    "</div>" +
    body +
    '<small role="status">' +
    escape(game.status || v.logs[0] || "Your first harvest awaits") +
    "</small></section>"
  );
}
