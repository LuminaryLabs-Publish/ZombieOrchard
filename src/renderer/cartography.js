import {explored} from "../orchard/shroud.js";
import {farm} from "../orchard/land.js";
import { target, opportunity, town, events } from "../orchard/valley.js";
import { supplies } from "../orchard/rules.js";

// Ink plates at the six named farms on the valley survey.
const plates = [
  '<path fill="currentColor" d="M20 27C10 33 5 26 8 21C1 16 7 8 13 9C13 1 25 2 26 8C34 6 40 14 35 21Q36 30 20 27Z"/><path stroke="#f8e8be" d="M20 27V12M20 22L12 16M20 19L29 13"/><path stroke-width="3" d="M20 27V34M15 34H26"/>',
  '<path d="M2 26Q18 5 38 16M1 21Q19 0 39 11M6 22L5 31M33 13L34 22"/><path fill="currentColor" d="M3 32Q12 25 20 29T38 25Q32 36 18 33T3 32Z"/>',
  '<path fill="currentColor" d="M4 29L12 16L8 18L15 7L19 15L25 3L32 14L28 13L35 21H31L39 29Z"/><path stroke-width="3" d="M15 29V35M26 29V35"/>',
  '<path fill="currentColor" d="M8 17L14 3L26 11L28 35H9Z"/><path stroke="#f4e3b4" d="M8 25H26M12 28V33M16 14V17"/><path stroke-width="4" d="M3 6L31 25M27 2L7 29"/><circle cx="17" cy="15" r="4" fill="#e4bc72"/>',
  '<path fill="currentColor" d="M1 27L11 6L17 17L23 2L36 26Z"/><path stroke="#f3d29b" d="M5 18L10 15L12 19L15 16M18 12L23 9L28 13"/><path d="M1 31H19L24 29H38M8 35H30"/>',
  '<path fill="currentColor" d="M1 29L6 16L14 14L17 8L29 7L31 18L36 19L39 29Z"/><path stroke="#f8e8be" d="M14 14L19 23L25 19L31 18M19 23L16 30M21 8L25 19"/><path d="M4 33H33"/>',
];
function plate(index) {
  return `<svg class="plate" aria-hidden="true" viewBox="0 0 40 38" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${plates[index]}</svg>`;
}

export function valleyMap(game, btn, select = true) {
  const v = game.valley,
    first = v.sites.indexOf(0),
    choice = target(v);
  return (
    '<div class="atlas fold">' +
    game.product.ledger.atlas.districts
      .map(
        (district, n) =>
          '<div class="district"><h3>' +
          district.title +
          '</h3><div class="stops">' +
          district.places
            .map(({ name, id, title }, x) => {
              const rank = v.sites[id],
                plague = v.outbreak.includes(id);
              const state = plague
                ? "Outbreak"
                : rank
                  ? ["", "Farm", "Trading post", "Watchpost"][rank]
                  : id === first
                    ? "Frontier"
                    : "Locked";
              const styles =
                "station " +
                (plague
                  ? "infected"
                  : rank
                    ? "settled"
                    : id === first
                      ? "frontier"
                      : "empty") +
                (id === choice ? " chosen" : "");
              const contents =
                plate(x) +
                "<span>" +
                name +
                "</span>" +
                (plague
                  ? "<b>!</b>"
                  : rank > 1
                    ? "<b>" + ["", "", "II", "III"][rank] + "</b>"
                    : "");
              if (!select||!rank&&id!==first)
                return '<div class="'+styles+(!rank&&id!==first?" locked":"")+'" aria-label="'+title+" · "+state+'">'+contents+"</div>";
              return btn(
                "route-" + id,
                contents,
                "",
                styles,
                'aria-label="' +
                  title +
                  " · " +
                  state +
                  '" title="' +
                  state +
                  '" aria-pressed="' +
                  (choice === id) +
                  '" ' +
                  (!rank && id !== first ? "disabled" : ""),
              );
            })
            .join("") +
          "</div></div>",
      )
      .join("") +
    "</div>"
  );
}

function transform(p) {
  return "translate(" + p.x * 10 + " " + p.z * 10 + ")";
}
function routePath(points) {
  return (
    "M" +
    points
      .map(([x, z]) => (10 * x).toFixed(2) + " " + (10 * z).toFixed(2))
      .join(" L")
  );
}
function activeGates(s) {
  // Endless waves only come through the three exposed approaches. The
  // mountains shelter the northern gate where the keeper defends the porch.
  if (s.endless) return [0, 1, 2];
  return s.voyage
    ? [(s.gate + s.day - 1) % 4, ...(s.bridge ? [(s.gate + s.day) % 4] : [])]
    : [];
}
// Fit the same playable landmarks to both the paper map and the pocket map.
// Older farms keep their original framing and don't acquire new destinations.
function surveyBounds(estate) {
  const house = estate.homestead;
  if (!house) return [216, 176];
  let x = 216, z = 176;
  for (const p of house.forage) {
    x = Math.max(x, Math.abs(p.x) * 10 + 30);
    z = Math.max(z, Math.abs(p.z) * 10 + 30);
  }
  return [x, Math.max(z, Math.abs(house.porch.z) * 10 + 54)];
}
function supplyAvailable(s, i) {
  return s.phase === "day" && !((s.gathered ?? 0) & (1 << i));
}
export function basketLabel(i) {
  const [resource, amount] = supplies[i];
  return amount + " " + resource;
}
function landmarks(house, s) {
  if (!house) return "";
  const baskets = house.forage.map((p, i) => supplyAvailable(s, i)
    ? `<g data-forage="${i}" transform="${transform(p)}" stroke="#4d311c" stroke-width="2">
        <title>${basketLabel(i)}</title>
        <path d="M-8 -2Q-7 -17 0 -16Q7 -15 8 -2" fill="none"/>
        <path fill="#ffc445" d="M-13 -5L13 -5L9 10L-9 10Z"/>
        <path d="M-10 0H10M-5 -4L-4 8M5 -4L4 8" fill="none" stroke-width="1.4"/>
        <text x="${p.x ? -6 * Math.sign(p.x) : 0}" y="25" text-anchor="middle" fill="#4d311c" stroke="none" font-size="14">${basketLabel(i)}</text>
      </g>`
    : "").join("");
  return `<g transform="${transform(house.porch)}" data-farmhouse="true" stroke="#503321" stroke-width="2">
      <path d="M-87 -10L-57 -37L-44 -26L-22 -48L2 -23L24 -41L53 -17L64 -30L88 -10" fill="#91855c" stroke="#79613c"/>
      <path d="M-78 -13L-57 -32L-61 -19M19 -31L24 -36L43 -20" fill="none" stroke="#edd59b"/>
      <path d="M-22 0V-21L0 -34L22 -21V0Z" fill="#9b3725"/>
      <path d="M-27 -18L0 -37L27 -18H21L0 -30L-21 -18Z" fill="#3e4939"/>
      <path d="M-5 0V-14H5V0M-16 -7V-14H-11V-7ZM16 -7V-14H11V-7Z" fill="#ffdd70"/>
      ${s.endless ? '<path d="M-29 -2H29" stroke="#ffc336" stroke-width="5"/>' : ""}
    </g>${baskets}`;
}
function crossing(s) {
  const f = s.itinerary?.find((e) => e.kind === "ford");
  return f && (s.bridge || opportunity(s)?.kind === "ford") ? f : null;
}
// Split the survey cells at the actual rails. A two-metre square can
// straddle the fence, the loading yard or the back wall of the barn.
const edges=(size,...splits)=>[...new Set([
  ...Array.from({length:size+1},(_,i)=>i*2-size),...splits
])].sort((a,b)=>a-b);
const cols=edges(28,...[farm.railX,farm.loadingHalfWidth,farm.barnHalfWidth].flatMap(x=>[-x,x]));
const rows=edges(26,-farm.railZ,farm.railZ,farm.barnBack,farm.loadingBack);
function uncharted(s,paint){
  if(s.generator!==4)return;
  for(let j=1;j<rows.length;j++){
    const z=rows[j-1],h=rows[j]-z;
    let start=null;
    for(let i=0;i<cols.length;i++){
      const x=cols[i];
      if(i+1<cols.length&&!explored(s,(x+cols[i+1])/2,z+h/2))start??=x;
      else if(start!==null){paint(start,z,x-start,h);start=null}
    }
  }
}
function shadowPlate(s){
  let path="";
  uncharted(s,(x,z,w,h)=>{path+="M"+x*10+" "+z*10+"h"+w*10+"v"+h*10+"h-"+w*10+"z"});
  return path?'<path data-unexplored="true" d="'+path+'" fill="#20201c"/>':""
}
function estateMap(estate, s, atlas) {
  const gates = activeGates(s),
    f = crossing(s),
    task = opportunity(s),
    [mx, mz] = surveyBounds(estate);
  const routes = estate.routes ?? [];
  const lines = routes
    .map(
      ({ id, points, width }) =>
        '<path data-route="' +
        id +
        '" d="' +
        routePath(points) +
        '" stroke-width="' +
        10 * width +
        '"/>',
    )
    .join("");
  return `<svg class="survey" role="img" aria-label="Farm survey. North is up." viewBox="${-mx} ${-mz} ${2*mx} ${2*mz}" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse"><path stroke="#826331" d="M0 4L4 0" opacity=".2"/></pattern>
      <g id="tree"><ellipse rx="9" ry="8" cy="2" fill="#754520" opacity=".22"/><path d="M0-7C5-10 11-2 7 2Q10 6 2 7Q-2 11-6 5C-12-2-6-9 0-7Z" stroke="#485834" fill="#829052"/><path d="M-5-2L-2-5M-3-1L0-4" stroke="#d3c385" stroke-width="1.5"/></g>
    </defs>
    <rect x="${2-mx}" y="${3-mz}" width="${2*mx-4}" height="${2*mz-6}" fill="url(#hatch)"/>
    <path fill="#cdb374" fill-opacity=".7" stroke="#755732" stroke-dasharray="5 3" stroke-width="2" d="M-180 -140H180V140H-180Z"/>
    ${estate.land?.swale ? `<path d="${routePath(estate.land.swale)}" fill="none" stroke="#486649" stroke-width="19" opacity=".17"/>` : ""}
    <g fill="none" stroke="#f7dfa8">${lines}</g>
    <g fill="none" stroke="#82562e" stroke-width="1.1" stroke-dasharray="4 4">${routes.map((r) => '<path d="' + routePath(r.points) + '"/>').join("")}</g>
    <g transform="translate(${mx-26} ${29-mz})"><path d="M0 -10L-6 10L0 6L6 10Z" fill="#382516"/><text y="-13" text-anchor="middle" font-size="12" fill="#382516">N</text></g>
    ${landmarks(estate.homestead, s)}
    ${estate.trees.map((t) => '<use href="#tree" transform="' + transform(t) + '"/>').join("")}
    ${s.built.map((t) => '<g transform="' + transform(t) + '" fill="#7e4f2d" stroke="#442f18"><path d="M-8 7V-3L0 -9L8-3V7Z"/><path d="M-3 7V0H3V7" fill="#efe0ad"/></g>').join("")}
    ${atlas.gates
      .map(
        (
          [x, z],
          i,
        ) => `<g data-gate="${i}" transform="translate(${x * 10} ${z * 10}) rotate(${90 * i})" stroke="${gates.includes(i) ? "#9b2713" : "#55462c"}" stroke-width="4">
      <path d="M0-10V10 M-3-11H3 M-3 11H3"/>${gates.includes(i) ? '<path d="M20-6L9 0L20 6Z" fill="#962e16"/>' : ""}</g>`,
      )
      .join("")}
    ${
      f
        ? `<g transform="${transform(f)} rotate(${f.z ? 90 : 0})" data-crossing="${s.bridge ? "open" : "flooded"}">
      <path d="M-2-32 Q5-10 0 0T1 32" stroke="#467274" stroke-width="13" fill="none"/><path d="M-3-24L-1-18M3-22L4-15M-1 15L-2 24" stroke="#e1ead7" fill="none"/>
      ${s.bridge ? '<path fill="#bb8751" stroke="#422f19" stroke-width="1.5" d="M-16-7H16V7H-16Z M-7-7V7M0-7V7M7-7V7"/>' : ""}
    </g>`
        : ""
    }
    ${s.fruit.map((p) => `<circle transform="${transform(p)}" r="3" fill="${p.gold ? atlas.pin : atlas.apple}" stroke="#ffe2a8" stroke-width=".7"/>`).join("")}
    ${s.pests.map((p) => `<path transform="${transform(p)}" d="M-4-4L4 4 M-4 4L4-4" stroke="#912315" stroke-width="4"/>`).join("")}
    ${!s.endless ? `<path transform="${transform(s.heart)}" d="M0 10L-9 0C-15-11-5-14 0-7C6-15 15-10 9 0Z" fill="#ffd64d" stroke="#7b3d17" stroke-width="2"/>` : ""}
    ${task && !task.done ? `<circle transform="${transform(task)}" r="13" stroke-dasharray="3 4" fill="none" stroke="#9a3a15" stroke-width="3"/>` : ""}
    ${shadowPlate(s)}
    <g transform="${transform(s.player)}" data-keeper="true">
      <circle r="10" stroke="#fff1ce" stroke-width="2" fill="#254737"/><path d="M0 6L-5-5L0-3L5-5Z" transform="rotate(${(-s.player.yaw * 180) / Math.PI})" fill="#fff1ce"/>
    </g></svg>`;
}

export function localMap(game, s, valley, btn, frontier="") {
  const map = game.product.ledger.atlas,
    house = game.product.estate.homestead,
    task = opportunity(s),
    f = crossing(s);
  const label = s.voyage ? town(s.voyage.site) : "Old Orchard";
  const gates = activeGates(s);
  const warning = gates
    .map((i) => map.names[i])
    .join(gates.length > 2 ? ", " : " & ");
  const nav =
    '<div class="map-tabs">' +
    btn("fold-farm", "Orchard", "", "", 'aria-pressed="' + (!valley&&!frontier) + '"') +
    (s.range?btn("fold-range","Trails","","",'aria-pressed="'+!!frontier+'"'):"") +
    btn("fold-valley", "Valley", "", "", 'aria-pressed="' + valley + '"') +
    "</div>";
  if (frontier)return nav+frontier;
  if (valley)
    return (
      nav +
      valleyMap(game, btn, false) +
      "<p>Green farms are settled. Red farms need defending. Choose your next farm in the valley journal between expeditions.</p>"
    );
  return (
    nav +
    '<div class="survey-page"><div class="fold">' +
    estateMap(game.product.estate, s, map) +
    '</div><div class="legend"><h3>' +
    label +
    "</h3>" +
    "<div><b>◆</b> Keeper &emsp; " +
    (s.endless ? "<strong>⌂</strong> Home" : "<strong>♥</strong> Heart") +
    "</div><div><em>●</em> Fruit &emsp; <em>×</em> Undead</div>" +
    (house
      ? "<p>Farmhouse north · " +
        (s.phase === "day"
          ? "Baskets " + house.forage.filter((_, i) => supplyAvailable(s, i)).length +
            "/" + house.forage.length
          : s.ward ? "Clear the wave" : "Danger outside") + "</p>"
      : "") +
    (warning
      ? "<p><em>▲</em> " + warning + " gate" + (gates.length > 1 ? "s" : "") + "</p>"
      : "") +
    (f
      ? "<p>" +
        (s.bridge
          ? "Bridge open · fast crossing"
          : "Flooded ford · slow footing") +
        "</p>"
      : "") +
    (task && !task.done && task.kind !== "ford"
      ? "<p><em>◌</em> " + events[task.kind][0] + "</p>"
      : "") +
    (s.phase === "day" ? "<p>Day " : "<p>Night ") +
    s.day +
    (s.endless ? " · Endless" : " of 5 · " + Math.round(s.pressure) + "% pressure") +
    (s.ward ? " · Ward ×" + s.ward : "") +
    "</p></div></div>"
  );
}

export function miniMap(canvas, estate, s, atlas) {
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, 260, 202);
  c.save();
  c.translate(130, 101);
  const [mx, mz] = surveyBounds(estate);
  const scale = estate.homestead ? Math.min(1300 / mx, 1010 / mz) : 6.5;
  c.scale(scale, scale);
  c.lineCap = "round";
  c.strokeStyle = "#d8b77c";
  for (const r of estate.routes || []) {
    c.lineWidth = r.width * 0.6;
    c.beginPath();
    for (const [x, z] of r.points) c.lineTo(x, z);
    c.stroke();
  }
  function dot(a, color, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(a.x, a.z, r, 0, Math.PI * 2);
    c.fill();
  }
  const f = crossing(s);
  if (f) dot(f, s.bridge ? "#d69344" : "#7fd7e2", 1.3);
  if (estate.homestead) {
    const { porch, forage } = estate.homestead;
    c.fillStyle = s.endless ? atlas.pin : "#ffbb87";
    c.fillRect(porch.x - 2.2, porch.z - 2.7, 4.4, 2.7);
    forage.forEach((p, i) => {
      if (supplyAvailable(s, i)) dot(p, atlas.pin, 1.05);
    });
  }
  for (const a of s.fruit) dot(a, a.gold ? atlas.pin : "#ff8174", 0.4);
  for (const b of s.built) dot(b, "#edbb7d", 0.85);
  for (const i of activeGates(s)) {
    const [x, z] = atlas.gates[i];
    dot({ x, z }, "#ff5a44", 1.25);
  }
  dot(s.heart, atlas.pin, 1.3);
  for (const a of s.pests) dot(a, "#b8ec76", 0.85);
  const task = opportunity(s);
  if (task && !task.done) dot(task, "#fce391", 1.05);
  c.fillStyle="#131a1f";
  uncharted(s,(x,z,w,h)=>c.fillRect(x,z,w+.05,h+.05));
  dot(s.player, "#fff", 1);
  c.restore();
}
