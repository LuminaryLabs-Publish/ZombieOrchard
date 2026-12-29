// The survey and the pocket sketch read the chamber graph. Neither invents
// passages between adjacent grid cells, or reveals a room beyond a closed door.
import {pack} from "../orchard/cohesion.js";
const clockMarks=Array.from({length:pack.mine.teeth},(_,i)=>
  '<path d="M0 -26V-31" stroke="#883217" stroke-width="3.25" transform="rotate('+(360*i/pack.mine.teeth)+')"/>').join("");
const symbols = {
  entry: "M-9 8V-7H9V8M-5 8V-4H5V8M-11-7L0-12L11-7",
  spring: "M0-11Q-14 5 0 8Q14 5 0-11ZM-11 11Q-5 8 0 11T11 11",
  boss: "M-7 6L-11-6L-4-2L0-10L4-2L11-6L7 6ZM-7 9H7",
  trap: "M-11 7L-7-6L-3 7L1-9L5 7L9-5L11 7ZM-10 10H10",
  treasure: "M-10 7V-4Q-10-9-5-9H5Q10-9 10-4V7ZM-10-1H10M0-1V3",
  fight: "M-8 8L8-8L6-4M-8-8L8 8M-9 2L-3 8M3 8L9 2M-6-4L-8-8",
};
const directions = { N: "North", S: "South", E: "East", W: "West" };
const key = {
  entry: "Entrance", spring: "Spring", boss: "King",
  trap: "Traps", treasure: "Treasure", fight: "Undead",
};

function sketch(d) {
  const { rooms } = d.floor;
  const visited = new Set(d.visited), visible = new Set(visited), paths = [];
  for (const id of visited) {
    const room = rooms[id];
    for (const { to } of room.doors) {
      visible.add(to);
      if (id < to || !visited.has(to)) paths.push([room, rooms[to]]);
    }
  }
  const places = [...visible].map((id) => rooms[id]);
  const bounds = (axis) => {
    const values = places.map((v) => v[axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [left, right] = bounds("x"), [top, bottom] = bounds("z");
  return {
    places, paths, visited,
    width: Math.max(280, (right - left) * 70 + 110),
    height: Math.max(216, (bottom - top) * 70 + 98),
    x: (v) => 70 * (v.x - (left + right) / 2),
    y: (v) => 70 * (v.z - (top + bottom) / 2),
  };
}

function plate(d) {
  const { width, height, places, paths, visited, x, y } = sketch(d);
  const passages = paths.map(([a, b]) =>
    `M${x(a)} ${y(a)}L${x(b)} ${y(b)}`).join("");
  const rooms = places.map((v) => {
    const here = v.id === d.room, open = visited.has(v.id);
    const ink = here ? "#ffe8a0" : v.kind === "boss" ? "#882e1b" : "#4f3017";
    return `<g data-room="${v.id}" transform="translate(${x(v)} ${y(v)})">
      <title>${here ? "You are here · " : ""}${key[v.kind]}${open ? "" : " · Unexplored"}</title>
      <path d="M-17-19L14-20L21-10L19 18L-12 20L-21 12Z" fill="${here ? "#234434" : open ? "#dfbd83" : "#fff0c8"}"
        stroke="${here ? "#18351b" : "#70431e"}" stroke-width="2" ${open ? "" : 'stroke-dasharray="4 3"'}/>
      <path d="${symbols[v.kind]}" stroke="${ink}" stroke-width="2.5" fill="none"/>
      ${here ? '<circle r="29" fill="none" stroke="#9a351e" stroke-width="1.6"/>'+clockMarks : ""}
      ${d.cleared.includes(v.id) ? '<path d="M12 14L16 19L24 8" fill="none" stroke="#fff2c8" stroke-width="6"/><path d="M12 14L16 19L24 8" fill="none" stroke="#16432e" stroke-width="3"/>' : ""}
    </g>`;
  }).join("");
  return `<svg class="survey" role="img" aria-label="Chamber map. North is up. You are in the circled room." viewBox="${-width / 2} ${-height / 2} ${width} ${height}" stroke-linejoin="round" stroke-linecap="round">
    <defs><pattern id="veins" width="48" height="41" patternUnits="userSpaceOnUse"><path stroke="#714314" opacity=".23" d="M3 16L13 5M9 17L15 11M23 39L40 23M31 37L44 24M39 36L46 29"/></pattern></defs>
    <rect x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}" fill="url(#veins)"/>
    <g transform="translate(${width / 2 - 25} ${35 - height / 2})" fill="#594220">
      <circle r="14" fill="none" stroke="#65431c"/><path d="M0-18L-6 11L0 6L6 11ZM-19 0H19" stroke="#65431c"/>
      <text text-anchor="middle" y="-21" font-size="12">N</text>
    </g>
    <g fill="none"><path d="${passages}" stroke="#845525" stroke-width="13"/>
    <path d="${passages}" stroke="#fff3cc" stroke-width="10"/>
    <path d="${passages}" stroke="#91541e" stroke-dasharray="4 4" stroke-width="2"/></g>
    ${rooms}
  </svg>`;
}

export function depthMap(s) {
  const d = s.dive, room = d.floor.rooms[d.room];
  const paths = room.doors.map(({ side, to }) => {
    const next = d.floor.rooms[to];
    return `<span><b>${directions[side]}</b> · ${key[next.kind]}${d.cleared.includes(to) ? " ✓" : ""}</span>`;
  }).join("");
  const advice = s.pests.length
    ? "Clear the room to open the doors. Swing with Space or the sword."
    : room.kind === "boss"
      ? "Go deeper with F or extract with X. Falling costs everything you carry."
      : "Walk through an open door. Extract with X to keep your finds.";
  return `<div class="map-tabs depth-heading"><h3 class="section-title">${d.floor.name} · Depth ${d.floor.depth}</h3></div>
    <div class="survey-page depth-survey"><div class="fold">${plate(d)}</div>
    <div class="legend"><h3>${room.name}</h3>
      <p>Circle · You &nbsp; ✓ Cleared</p>
      <div class="passages">${paths}</div>
      <p><b>Carrying</b> · ${d.ore} ore · ${d.relics} relic${d.relics === 1 ? "" : "s"}</p>
      <p>${advice}</p>
    </div></div>
    <p class="depth-foot">Day ${s.day} paused · ${Math.ceil(s.left)}s to dusk. Wards only protect the farm.</p>`;
}

export function pocketDepth(canvas, d) {
  const { width, height, places, paths, visited, x, y } = sketch(d);
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.translate(canvas.width / 2, canvas.height / 2);
  const scale = Math.min(canvas.width / width, canvas.height / height);
  c.scale(scale, scale);
  c.lineWidth = 7;
  c.strokeStyle = "#d9b767";
  for (const [a, b] of paths) {
    c.beginPath();
    c.moveTo(x(a), y(a));
    c.lineTo(x(b), y(b));
    c.stroke();
  }
  for (const v of places) {
    c.fillStyle = v.kind === "boss" ? "#ff8564" : visited.has(v.id) ? "#c5d69e" : "#f9c970";
    c.fillRect(x(v) - 14, y(v) - 14, 28, 28);
    if (v.id !== d.room) continue;
    c.strokeStyle = "#ffffff";
    c.beginPath();
    c.arc(x(v), y(v), 24, 0, 2 * Math.PI);
    c.stroke();
  }
  c.restore();
}
