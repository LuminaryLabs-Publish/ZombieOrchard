// Sandbox workbench. Run from a local HTTP server at the repository root.
import * as T from "../src/vendor/three.js";
import { createOrchardGame } from "../src/game.js";
import { pose } from "../src/art/figures.js";
import { setFarmAtmosphere } from "../src/art/scenery.js";
import { workshop } from "../src/art/workshop.js";
import { offsets } from "../src/art/surfaces.js";
import { town } from "../src/orchard/valley.js";
import { groundHeight } from "../src/orchard/land.js";
const $ = (id) => document.getElementById(id);
function options(id, values) {
  $(id).replaceChildren(...values.map((v) => new Option(v, v)));
}
const clock = { value: 0, wet: { value: 0 } },
  studio = workshop(clock);
const game = await createOrchardGame({ studio, fx: false, verify: true }),
  P = game.product;
const cameras = {
  "Three-quarter": [1, 0.75, 1],
  Front: [0, 0, 1],
  Rear: [0, 0, -1],
  Left: [-1, 0, 0],
  Right: [1, 0, 0],
  Top: [0, 1, 0],
  Underside: [0, -1, 0],
  Play: [0, Math.sin((52 * Math.PI) / 180), Math.cos((52 * Math.PI) / 180)],
};
options("family", Object.keys(P.models));
$("family").value = "tree";
options(
  "site",
  Array.from({ length: 18 }, (_, i) => town(i)),
);
options("camera", Object.keys(cameras));
options("pass", [
  "Final",
  "Clay",
  "Wireframe",
  "Section",
  "Shadow",
  "Occlusion",
  "Albedo",
  "Normals",
  "Roughness",
  "Metalness",
  "Emissive",
  "UV checker",
]);
options("pose", [
  "Rest",
  "Walk",
  "Sprint",
  "Harvest",
  "Repair",
  "Wade",
  "Attack",
  "Injury",
  "Collapse",
]);
options("tool", ["branch", "axe", "scythe"]);
options("weather", ["Day", "Rain", "Dusk", "Moonlight"]);
const scene = new T.Scene(),
  renderer = new T.WebGLRenderer({
    canvas: $("stage"),
    antialias: true,
    preserveDrawingBuffer: true,
  }),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 1000),
  sun = new T.DirectionalLight(P.sun.color, P.sun.intensity),
  hemi = new T.HemisphereLight(0xfff1d0, 0xff9a64, 1.48),
  rim = new T.DirectionalLight(0xffce77, 1.1);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
rim.position.set(8, 5, -10);
sun.castShadow = true;
sun.position.fromArray(P.sun.position);
Object.assign(sun.shadow.camera, {
  near: 0.2,
  far: 64,
  left: -7,
  right: 7,
  top: 7,
  bottom: -7,
});
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.007;
scene.add(sun, hemi, rim);
const mount = new T.Group();
scene.add(mount);
let view,
  reference,
  estate,
  prior,
  meta,
  selected,
  pending = 0;
let parts = [],
  temporary = [],
  live = false,
  seconds = 0;
function setLight() {
  const k = $("weather").selectedIndex;
  clock.wet.value = [0.22, 0.95, 0.39, 0.29][k];
  scene.background = new T.Color([0x434d42, 0x47555b, 0x694843, 0x162430][k]);
  hemi.color.setHex([0xfff1d0, 0xb7ccd9, 0xeab18d, 0x9bb6ea][k]);
  hemi.groundColor.setHex(k === 3 ? 0x243353 : 0xb18653);
  sun.color.set(k === 0 ? P.sun.color : [0, 0xe6f0ff, 0xffbb62, 0x89acff][k]);
  sun.intensity = P.sun.intensity * [1, 0.74, 0.85, 0.33][k];
  hemi.intensity = [1.48, 1.35, 1.18, 0.93][k];
  rim.intensity = [1.1, 0.65, 1, 0.74][k];
  update();
}
function channel(m, mode) {
  if (mode === "Final") return;
  if (mode === "Wireframe")
    return new T.MeshBasicMaterial({ wireframe: true, color: 0xffdeb1 });
  if (mode === "Shadow")
    return new T.ShadowMaterial({ opacity: 1, color: 0x050505 });
  if (mode === "Clay" || mode === "Section")
    return new T.MeshStandardMaterial({
      color: 0xc4ac8b,
      roughness: 0.79,
      side: T.DoubleSide,
    });
  const standard = m.isMeshStandardMaterial;
  const expr = {
    Albedo: "diffuseColor.rgb",
    // White means no AO mask is bound. Vertex tint is visible in Albedo.
    Occlusion: m.aoMap ? "vec3(ambientOcclusion)" : "vec3(1.)",
    Normals: m.isMeshBasicMaterial ? "vec3(0.)" : "normal * .5 + .5",
    Roughness: standard ? "vec3(roughnessFactor)" : "vec3(0.)",
    Metalness: standard ? "vec3(metalnessFactor)" : "vec3(0.)",
    Emissive: m.isMeshBasicMaterial
      ? "diffuseColor.rgb"
      : "totalEmissiveRadiance",
    "UV checker":
      "vec3(.15+.7*mod(floor(inspectUV.x*16.)+floor(inspectUV.y*16.),2.))",
  }[mode];
  const copy = m.clone();
  copy.toneMapped = false;
  copy.onBeforeCompile = (s, r) => {
    m.onBeforeCompile(s, r);
    s.vertexShader =
      "varying vec2 inspectUV;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n inspectUV=uv;",
      );
    s.fragmentShader =
      "varying vec2 inspectUV;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight=" + expr + ";\n#include <opaque_fragment>",
      );
  };
  copy.customProgramCacheKey = () => m.customProgramCacheKey() + mode;
  return copy;
}
function frame() {
  const [x, y, z] = cameras[$("camera").value],
    c = $("stage");
  const w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h || !view) return;
  if (c.width !== w || c.height !== h) renderer.setSize(w, h, false);
  const aspect = w / h,
    reach = prior.radius / $("zoom").value,
    span = reach / Math.min(1, aspect);
  cam.left = -span * aspect;
  cam.right = span * aspect;
  cam.top = span;
  cam.bottom = -span;
  cam.up.set(0, Math.abs(y) === 1 ? 0 : 1, Math.abs(y) === 1 ? -y : 0);
  cam.position
    .copy(prior.center)
    .addScaledVector(new T.Vector3(x, y, z).normalize(), prior.radius * 3 + 4);
  cam.lookAt(prior.center);
  cam.updateProjectionMatrix();
  update();
}
function controls() {
  const out = $("controls");
  out.replaceChildren();
  for (const [key, value] of Object.entries(meta.controls)) {
    const label = document.createElement("label"),
      input = document.createElement("input");
    input.type = "range";
    input.min = offsets[key][0];
    input.max = offsets[key][1];
    input.step = 0.01;
    input.value = value;
    input.dataset.key = key;
    const title = document.createElement("span");
    const name = () =>
      (title.textContent = key + " × " + Number(input.value).toFixed(2));
    name();
    input.oninput = name;
    input.onchange = () => {
      meta = studio.edit(
        meta.id,
        meta.index,
        Object.fromEntries(
          [...out.querySelectorAll("input")].map((v) => [
            v.dataset.key,
            +v.value,
          ]),
        ),
      );
      draw();
    };
    label.append(title, input);
    out.append(label);
  }
}
function select() {
  const id = $("family").value;
  $("index").max = P.models[id].count - 1;
  const index = Math.max(
    0,
    Math.min(+$("index").max, Math.floor(+$("index").value)),
  );
  $("index").value = index;
  meta = studio.inspect(id, index);
  controls();
  draw();
}
function draw() {
  for (const obj of temporary) obj.dispose();
  temporary = [];
  mount.traverse((o) => o.skeleton?.dispose());
  mount.clear();
  parts = [];
  const { id, index } = meta;
  selected = id + index;
  view = studio.copy(selected);
  mount.add(view);
  if (id === "ford")
    view.getObjectByName("deck.surface").visible = !$("flood").checked;
  view.traverse((o) => {
    if (!o.isMesh) return;
    const shader = channel(o.material, $("pass").value);
    if (shader) {
      temporary.push(shader);
      parts.push([o, shader]);
    }
    if ($("lean").checked && o.geometry.userData.leanCount) {
      o.geometry = o.geometry.clone();
      temporary.push(o.geometry);
      o.geometry.setDrawRange(0, o.geometry.userData.leanCount);
    }
  });
  const neighbors = estate.props.filter((p) => p.kind === id);
  const crossing = estate.itinerary?.find((o) => o.kind === "ford");
  const fallback =
    id === "ford"
      ? {
          x: crossing?.x ?? -4,
          z: crossing?.z ?? 0,
          yaw: crossing?.z ? Math.PI / 2 : 0,
        }
      : { x: 0, z: 3 };
  const anchor =
    neighbors.find((p) => p.variant === index) ?? neighbors[0] ?? fallback;
  let [x, z] = [0, 0],
    y = 0;
  if ($("farm").checked) {
    x = anchor.x;
    z = anchor.z;
    y = anchor.y ?? groundHeight(estate, x, z);
    view.position.set(x, y, z);
    view.rotation.y = anchor.yaw ?? 0;
    view.scale.multiplyScalar(anchor.scale ?? 1);
    const props = estate.props.filter(
      (p) =>
        p !== anchor &&
        p.kind !== "grass" &&
        (p.kind === "ground" || Math.hypot(p.x - x, p.z - z) < 6.2),
    );
    for (const p of props) {
      if ((id === "ground" && p.kind === "ground") || p.kind === "hill")
        continue;
      const obj = studio.copy(p.kind + p.variant);
      obj.scale.multiplyScalar(p.scale);
      obj.rotation.y = p.yaw;
      obj.position.set(p.x, p.y, p.z);
      mount.add(obj);
    }
  }
  const box = new T.Box3().setFromObject(view, true);
  // Cut through the body pivot. A tool or scale reference can move the box center.
  const sliceX = meta.family === "actor" ? view.position.x : (box.min.x + box.max.x) * 0.5;
  if ($("scale").checked) {
    reference = studio.copy("keeper0");
    mount.add(reference);
    const px = box.max.x + 0.55;
    reference.position.set(
      px,
      $("farm").checked ? groundHeight(estate, px, z) : 0,
      z,
    );
    box.union(new T.Box3().setFromObject(reference, true));
  }
  prior = box.getBoundingSphere(new T.Sphere());
  prior.radius *= 1.11;
  renderer.clippingPlanes = $("pass").value === "Section"
    ? [new T.Plane(new T.Vector3(-1, 0, 0), sliceX)]
    : [];
  const size = meta.size.map((v) => v.toFixed(2)).join(" × ");
  $("stage").dataset.geometry = meta.geometry;
  $("stage").dataset.triangles = meta.triangles;
  $("signature").textContent = id + " · " + index;
  $("info").textContent = meta.profile + "  ·  " + meta.stamp;
  $("report").textContent = [
    size + " m",
    meta.triangles.toLocaleString() + " triangles",
    meta.sockets.length + " fruit sockets",
    meta.placements.length + " exact placements",
    ...meta.parts.map(
      (p) =>
        p.name +
        " · " +
        p.kind +
        (p.leanTriangles ? " / " + p.leanTriangles + " lean" : ""),
    ),
  ].join("\n");
  frame();
}
function update() {
  if (!view) return;
  const task = $("pose").value.toLowerCase();
  const speed =
    task === "walk"
      ? 5.25
      : task === "sprint"
        ? 8.7
        : task === "wade"
          ? 2.68
          : 0;
  clock.value = seconds;
  setFarmAtmosphere(seconds, clock.wet.value);
  if (meta.family === "actor")
    pose(view, {
      time: seconds,
      distance: seconds * speed,
      speed,
      moving: !!speed,
      tool: $("tool").value,
      action: task,
      actionT: seconds % 1,
      dead: task === "collapse" ? seconds % 1 : 0,
      hurt: task === "injury" ? 1 : 0,
      attack: task === "attack" ? 1 - (seconds % 1) : 0,
    });
  for (const [mesh, shader] of parts) {
    mesh.material = shader;
    if (shader.isShadowMaterial) mesh.receiveShadow = true;
  }
  renderer.render(scene, cam);
}
async function load() {
  const k = ++pending;
  const next = await P.verifyEstate(+$("seed").value, {
    site: $("site").selectedIndex,
  });
  if (k !== pending) return;
  estate = next;
  studio.reset(estate);
  select();
  $("stage").dataset.farm = estate.seed + "/" + estate.site;
}
for (const id of ["family", "index"]) $(id).onchange = select;
for (const id of ["seed", "site"]) $(id).onchange = load;
for (const id of ["pass", "scale", "farm", "lean", "flood"])
  $(id).onchange = draw;
for (const id of ["pose", "tool"]) $(id).onchange = update;
$("weather").onchange = setLight;
$("zoom").oninput = frame;
$("camera").onchange = frame;
$("clock").oninput = () => {
  seconds = +$("clock").value;
  update();
};
$("freeze").onchange = () => {
  if ($("freeze").checked || live) return;
  let last = performance.now();
  live = true;
  function tick(now) {
    if ($("freeze").checked) {
      live = false;
      return;
    }
    seconds = (seconds + Math.min(0.1, (now - last) / 1000)) % 8;
    last = now;
    $("clock").value = seconds;
    update();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
};
$("reset").onclick = () => {
  studio.edit(meta.id, meta.index, {});
  select();
};
$("save").onclick = () => {
  const fields = ["site", "camera", "pass", "weather", "pose", "tool", "zoom"];
  const report = {
    ...meta,
    time: seconds,
    settings: Object.fromEntries(fields.map((id) => [id, $(id).value])),
    staging: Object.fromEntries(
      ["scale", "farm", "lean", "flood"].map((id) => [id, $(id).checked]),
    ),
    factory: P.modelReceipt,
  };
  const save = (file, url) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = file;
    a.click();
  };
  update();
  const name = selected + "-" + meta.stamp;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  save(name + ".json", url);
  save(name + ".png", $("stage").toDataURL("image/png"));
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
window.addEventListener("resize", frame);
setLight();
await load();
