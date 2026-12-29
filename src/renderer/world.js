import {detailBand} from "../art/relief.js";
import {blocking} from "../orchard/first-light.js";
import {setGarmentWeather} from "../art/actorSurface.js";
import {dawnCamera,chaff} from "./dawn.js";
import {preserveSilhouette, rollingShroud} from "./shroud.js";
import {trailScene} from "./frontier.js";
import {patchWindow, splitPasses, counts, partition} from "./visibility.js";
import {rise,keyOf,stage} from "../orchard/frontier.js";
import { cavern, makePorchClock } from "./cavern.js";
import { eventAnchor, groundHeight } from "../orchard/land.js";
import { footing } from "../orchard/rules.js";
import { veil, fadeLeaves, mistLighting } from "./atmosphere.js";
import { setFarmAtmosphere } from "../art/scenery.js";
import { opportunity } from "../orchard/valley.js";
import { mix as seedMix } from "../orchard/estate.js";
import { framePlay, focusOn, travelCamera, resolutionBudget } from "./camera.js";
import {watchSign} from "../orchard/night-signals.js";
import {porchProps} from "./life.js";
import {bindYard} from "./terrain-grid.js";
import {pack,district} from "../orchard/cohesion.js";
import {explored} from "../orchard/shroud.js";
import * as T from "../vendor/three.js";
import { pose } from "../art/figures.js";

import { sky } from "../art/field.js";
import { flankingPines } from "../art/landscape.js";
import { random } from "../orchard/factory.js";
import { clamp, dist, tools } from "../orchard/rules.js";
const mix = (a, b, t) => a + (b - a) * t;
const color = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);
function soft() {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.24, "#ffffff96");
  g.addColorStop(0.56, "#ffffff40");
  g.addColorStop(1, "#ffffff00");
  x.fillStyle = g;
  x.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
}
export function createWorld(canvas, game, studio, clock) {
  const product = game.product,
    opts = game.settings,
    rand = random(289),
    night = { value: 0 };
  let estate = product.estate;
  // Inspection can attach after a saved game has already been mounted.
  // Match the initial workshop cache to the active estate in that case.
  if (estate.homestead) studio.reset(estate);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: opts.quality==="high",
    alpha: false,
    stencil: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    menuCam = new T.PerspectiveCamera(37, 1, 0.08, 155),
    cam = new T.OrthographicCamera(-16, 16, 12, -12, 0.1, 150);
  const mist = mistLighting(product.light.fog),
    atmosphere = veil(scene, product.climate, clock, mist, product.light.release),
    follow = travelCamera(product.focus),
    budget = resolutionBudget(product.light.release);
  const coarse = globalThis.matchMedia?.("(pointer: coarse)");
  let signal = { zoom: 1, grain: 0 },
    sample = null,
    lastRoute = "",
    action = "",
    until = 0;
  const tint = new T.Color();
  let vault, porchClock;
  const height = (x, z) => sample?.dive ? 0 : sample?.generator===4&&Math.max(Math.abs(x),Math.abs(z))>18 ? rise(keyOf(sample),x,z):groundHeight(estate, x, z, sample);
  const horizon = sky(night, clock);
  // Let opaque depth reject expensive sky and soil fragments under the barn.
  horizon.renderOrder = 20;
  scene.add(horizon);
  scene.fog = new T.FogExp2(0xffba77, 0.037);
  const hemi = new T.HemisphereLight(0xfff1d0, 0xff9a64, 1.48),
    sun = new T.DirectionalLight(product.sun.color, product.sun.intensity),
    rim = new T.DirectionalLight(0xffce77, 1.1);
  rim.position.set(8, 5, -10);
  // Preserve the sun angle but lift the caster beyond the west approach.
  sun.position.fromArray(product.sun.position).multiplyScalar(1.78);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 33,
    bottom: -33,
    near: 0.2,
    far: 84,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00027;
  sun.shadow.normalBias = 0.032;
  scene.add(hemi, sun, rim);
  const beacon = new T.PointLight(0xff922e, 13, 8, 1.55),
    torch = new T.PointLight(0xffba6b, 0, 7, 1.45);
  beacon.position.set(0, 2, 0);
  scene.add(beacon, torch);
  const lamp=new T.Group();
  for(const [r,y,h,lit] of [[.089,0,.18,true],[.111,-.109,.035],[.117,.11,.043],[.058,.153,.047]]){
    const piece=new T.Mesh(new T.CylinderGeometry(r*.85,r,h,8),new T.MeshStandardMaterial({
      color:lit?"#fff2ac":pack.craft.wax,metalness:lit?.05:.65,roughness:.37,
      emissive:lit?"#ff9a32":"#000000",emissiveIntensity:1.9
    }));
    piece.position.y=y;lamp.add(piece);
  }
  const actors = new Map(),
    rings = [],
    glows = [],
    trees = [],
    chunks = [],
    patches = [],
    clip = new T.Frustum(),
    view = new T.Frustum(),
    cameraTransform = new T.Matrix4(),
    props = new T.Group(),
    softMap = soft();
  scene.add(props);
  function model(kind, index = 0) {
    const key = kind + (index % product.models[kind].count);
    if (!product.manifest[key]) throw Error("Unknown variant " + key);
    return studio.copy(key);
  }
  const makeGlow = (color, size) => {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: softMap,
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    o.scale.set(size, size, 1);
    return o;
  };
  const halo = makeGlow(0xffac38, 4);
  halo.position.set(0, 1.8, 0);
  scene.add(halo);
  const shroud=rollingShroud(scene,clock,mist,product.light.fog,product.climate.wind);
  const frontier=trailScene(scene,game,model,clock);
  const houseLamps = [],doors=[],frame=dawnCamera(product.light);
  const dustInLight=chaff(scene,product.light,softMap,product.climate.wind);
  let beat=null,warmed=null,band=1,visibleFruit=0;
  function dress() {
    const batches = new Map();
    for (const p of [...estate.props, ...flankingPines(estate)]) {
      if(estate.homestead&&["pine","hill","stone"].includes(p.kind)&&(stage!=="east"||p.x>18))continue;
      const obj = model(p.kind, p.variant);
      if(p.kind==="ground"&&estate.homestead)obj.traverse(o=>{
        const v=o.geometry?.attributes.position;
        if(!v||!o.geometry.attributes.soil)return;
        for(let i=0;i<v.count;i++){
          const x=v.getX(i),z=v.getZ(i);
          if(x>18||stage!=="east"&&Math.max(Math.abs(x),Math.abs(z))>18)
            v.setXYZ(i,stage==="east"?18:clamp(x,-18,18),0,stage==="east"?z:clamp(z,-18,18))
        }
        bindYard(o.geometry);
        v.needsUpdate=true
      });
      obj.position.set(p.x, p.y, p.z);
      obj.rotation.y = p.yaw;
      obj.scale.setScalar(p.scale);
      obj.updateMatrixWorld(true);
      if (p.kind === "ground" || p.kind === "grass") obj.traverse(m => {
        const attributes = m.geometry?.attributes;
        if (!attributes?.soil && !attributes?.sway) return;
        if (attributes.soil) m.renderOrder = 10;
        patches.push(patchWindow(m, product.light.release.patchMetres));
      });
      if (p.kind === "barn" && estate.homestead) {
        obj.traverse(preserveSilhouette);
        for(const sign of [-1,1]){
          const leaf=obj.getObjectByName("door"+sign);
          if(leaf)doors.push({sign,leaf});
        }
        for (const sign of [-1, 1]) {
          const glow = makeGlow(0xffb037, 2.8);
          glow.position.set(sign * 1.758, 2.27, 3.18).applyMatrix4(obj.matrixWorld);
          houseLamps.push(glow);
          props.add(glow);
        }
      }
      if (["ground", "grass", "heart", "barn"].includes(p.kind)) {
        props.add(obj);
        continue;
      }
      if (p.kind === "lantern") {
        const flare = makeGlow(0xffac38, 2.7);
        flare.position.set(p.x, p.y + 1.86, p.z);
        glows.push(flare);
        props.add(flare);
      }
      obj.traverse((m) => {
        if (!m.isMesh) return;
        const id = m.geometry.uuid;
        if (!batches.has(id)) batches.set(id, { sample: m, list: [] });
        batches.get(id).list.push({ p, mat: m.matrixWorld.clone() });
      });
    }
    for (const { sample, list } of batches.values()) {
      const m = new T.InstancedMesh(
        sample.geometry,
        sample.material,
        list.length,
      );
      if (sample.name === "tree.canopy") {
        m.material = fadeLeaves(sample.material);
        m.userData.canopy = true;
        for (let i = 0; i < list.length; i++)
          m.setColorAt(i, tint.setScalar(0));
      }
      if (estate.homestead && ["fence","lantern","crate"].includes(list[0].p.kind))
        preserveSilhouette(m);
      m.castShadow = sample.castShadow;
      if (sample.customDepthMaterial)
        m.customDepthMaterial = sample.customDepthMaterial;
      m.receiveShadow = sample.receiveShadow;
      m.frustumCulled = false;
      if (!sample.geometry.boundingSphere)
        sample.geometry.computeBoundingSphere();
      for (const item of list) {
        item.sphere = sample.geometry.boundingSphere
          .clone()
          .applyMatrix4(item.mat);
        if (m.userData.canopy) {
          item.fade = 0;
          trees.push(item);
        }
      }
      splitPasses(m);
      chunks.push({ m, list, order: [] });
      props.add(m);
    }
  }
  dress();
  const stars = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 380; i++)
    points.push(rand() * 42 - 21, rand() * 6, rand() * 39 - 19);
  stars.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const dust = new T.Points(
    stars,
    new T.PointsMaterial({
      size: 0.14,
      map: softMap,
      transparent: true,
      color: 0xffdf74,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  const title = new T.Group();
  scene.add(title);
  let hero = model("keeper");
  const foe = model("walker"),
    hound = model("runner"),
    fruit = model("apple", 1);
  title.add(hero, foe, hound, fruit);
  hero.rotation.y = -0.42;
  foe.rotation.y = -0.45;
  hound.rotation.y = 0.26;
  const actorLayer = new T.Group();
  actorLayer.add(lamp);
  const dressPorch=porchProps(actorLayer);
  scene.add(actorLayer);
  const marks = new T.Group();
  actorLayer.add(marks);
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: softMap,
      transparent: true,
      opacity: 0.68,
      color: 0x210e19,
      depthWrite: false,
    }),
    128,
  );
  shadows.frustumCulled = false;
  actorLayer.add(shadows);
  const capacity = () => Math.max(1, estate.trees.length);
  const makeBaskets = () =>
    [0, 1].map((v) => {
      const apple = model("apple", 2 * (seedMix(estate.seed, 56) % 30) + v);
      apple.updateMatrixWorld(true);
      const parts = apple.children.map((c) => {
        const mesh = new T.InstancedMesh(c.geometry, c.material, capacity());
        splitPasses(mesh);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        actorLayer.add(mesh);
        return { mesh, local: c.matrix.clone() };
      });
      return { parts, count: 0, casters: 0 };
    });
  let baskets = makeBaskets();
  const fruitMatrix = new T.Matrix4();
  const fruitBounds = new T.Sphere(new T.Vector3(), 1.64);
  const bodyBounds = new T.Sphere(new T.Vector3(), 4.5);
  const glints = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      size: 1.35,
      map: softMap,
      blending: T.AdditiveBlending,
      opacity: 0.63,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
  );
  function resetGlints() {
    for (const attr of ["position", "color"])
      glints.geometry.setAttribute(
        attr,
        new T.BufferAttribute(new Float32Array(capacity() * 3), 3),
      );
  }
  resetGlints();
  glints.frustumCulled = false;
  actorLayer.add(glints);
  const flash = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    1024,
  );
  flash.frustumCulled = false;
  flash.count = 0;
  actorLayer.add(flash);
  const tmp = new T.Object3D(),
    size = new T.Vector3(),
    vec = new T.Vector3();
  let W = 0,
    H = 0,
    quality = "",
    lastTitle = null,
    focus = new T.Vector3(),
    t = 0,
    shake = 0,
    frames = 0;
  const fallen = [];
  const weatherData = new Float32Array(650 * 3);
  for (let i = 0; i < weatherData.length; i += 3) {
    weatherData[i] = rand() * 44 - 22;
    weatherData[i + 1] = rand() * 9;
    weatherData[i + 2] = rand() * 36 - 18;
  }
  const shower = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(weatherData, 3),
    ),
    new T.PointsMaterial({
      color: 0xaad4dc,
      transparent: true,
      opacity: 0.54,
      size: 0.065,
      depthWrite: false,
    }),
  );
  shower.frustumCulled = false;
  actorLayer.add(shower);
  const eventLight = new T.PointLight(0xffb953, 0, 5, 1.5);
  actorLayer.add(eventLight);
  const remove = (o) => {
    actorLayer.remove(o);
    o.getObjectByName("actor-surface")?.skeleton?.dispose();
  };
  function refresh() {
    for (const o of actors.values()) remove(o);
    actors.clear();
    for (const f of fallen) remove(f.model);
    fallen.length = 0;
    props.traverse((o) => {
      if (o.userData.canopy) o.material.dispose();
      o.isInstancedMesh && o.dispose();
      if (o.isSprite || o.material?.userData?.orchardLocal) o.material?.dispose();
    });
    props.clear();
    patches.length = 0;
    doors.length = chunks.length = trees.length = glows.length = houseLamps.length = 0;
    for (const b of baskets)
      for (const { mesh } of b.parts) {
        actorLayer.remove(mesh);
        mesh.dispose();
      }
    glints.geometry.dispose();
    glints.geometry = new T.BufferGeometry();
    resetGlints();
    studio.reset(estate);
    dress();
    baskets = makeBaskets();
    lastTitle = null;
    quality = "";
  }
  let touchPoint=null;
  const plucked=new T.Mesh(new T.SphereGeometry(.125,10,7),new T.MeshStandardMaterial({color:pack.craft.fruit,roughness:.5}));
  plucked.visible=false;actorLayer.add(plucked);
  for (const [name, motion] of [
    ["pick", "harvest"],
    ["gold", "harvest"],
    ["build", "repair"],
  ]) {
    game.listen(name, ({ payload }) => {
      const p=game.view().player;
      if(!opts.reduced&&payload.verb==="harvest"&&payload.collector!=null){
        touchPoint={...payload,start:t};
        plucked.material.color.set(name==="gold"?pack.craft.heart:pack.craft.fruit);
        const tree=estate.trees[payload.branch];
        if(tree)for(const item of trees)
          if(Math.hypot(item.p.x-tree.x,item.p.z-tree.z)<.2)item.bent=t;
      }
      if(payload.collector!=null&&payload.collector!=="keeper")return;
      if (Math.hypot(p.x - payload.x, p.z - payload.z) < 2.7) {
        action = motion;
        until = t + product.strides[motion]*(payload.contact?.42:1);
      }
    });
  }
  game.listen("hurt", () => (shake = opts.reduced?0:0.095));
  game.listen("kill", (evt) => {
    const old = actors.get("e" + evt.payload.actor);
    if (old) {
      fallen.push({ model: old, time: t });
      actors.delete("e" + evt.payload.actor);
    }
  });
  function mark(x, z, r, col, y = 0.04, opacity = 0.9, arc = false) {
    const i = marks.userData.index++;
    let item = rings[i];
    if (!item) {
      item = new T.Mesh(
        new T.RingGeometry(0.91, 1, 48),
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      item.rotation.x = -Math.PI / 2;
      rings.push(item);
      marks.add(item);
    }
    item.position.set(x, y + height(x, z), z);
    item.scale.setScalar(r);
    item.material.color.set(col);
    item.material.opacity = opacity;
    item.visible = true;
    item.geometry.setDrawRange(0, arc ? 144 : 288);
    return item;
  }
  function updateRun(s, dt, reset) {
    // Keep surface props and crew in the saved Run. Only actors participating
    // in the active room are projected into its local coordinate system.
    if (s.dive)
      s = { ...s, hands: [], built: [], fruit: [], bolts: [], itinerary: [], fire: false };
    let shadowCount = 0;
    for (const v of [
      s.player,
      ...s.pests,
      ...s.hands,
      ...s.built,
      ...s.fruit,
    ]) {
      if(v===s.player&&beat&&!beat.visible)continue;
      if(v!==s.player&&!explored(s,v.x,v.z))continue;
      tmp.position.set(v.x, height(v.x, v.z) + 0.024, v.z);
      tmp.rotation.set(-Math.PI / 2, 0, 0);
      tmp.scale.setScalar(v.tree != null ? 1.27 : v.max ? 2.1 : 1.72);
      tmp.updateMatrix();
      shadows.setMatrixAt(shadowCount++, tmp.matrix);
    }
    shadows.count = shadowCount;
    shadows.instanceMatrix.needsUpdate = true;
    marks.userData.index = 0;
    const visible = new Set(),
      p = s.player;
    function get(key, kind, v, index = 0) {
      visible.add(key);
      let o = actors.get(key);
      if (!o || o.userData.family !== kind || o.userData.selection !== index) {
        if (o) remove(o);
        o = model(kind, index);
        o.userData.family = kind;
        o.userData.selection = index;

        actorLayer.add(o);
        actors.set(key, o);
      }
      o.position.set(
        v.x,
        key === "stream" ? groundHeight(estate, v.x, v.z) : height(v.x, v.z),
        v.z,
      );
      o.rotation.y = v.yaw || 0;
      return o;
    }
    function body(key, kind, v, index) {
      if (v !== p && !s.dive) {
        // Include the whole posed figure, tools and off-screen caster band.
        // Combat, warning markers and movement still run in the Nexus tick.
        bodyBounds.center.set(v.x, height(v.x,v.z)+1.3, v.z);
        if (!clip.intersectsSphere(bodyBounds)) return;
      }
      const o = get(key, kind, v, index);
      if(o.userData.detail!==band){
        const g=o.getObjectByName("actor-surface").geometry;
        if(g.userData.base)g.setDrawRange(0,[g.userData.base,g.userData.trimmed,Infinity][band]);
        o.userData.detail=band;
      }
      const walk = (o.userData.stride ??= {
        x: v.x,
        z: v.z,
        distance: 0,
        blend: 0,
      });
      const d = reset ? 0 : Math.hypot(v.x - walk.x, v.z - walk.z);
      const moved = d > 0.00001 && d < product.strides.resetMetres;
      if (moved) walk.distance += d;
      walk.x = v.x;
      walk.z = v.z;
      walk.blend = mix(
        walk.blend,
        moved ? 1 : 0,
        1 - Math.exp(-product.strides.blendRate * dt),
      );
      const front=game.product.front;
      const held=v===p && !s.dive && front.progress>0;
      const focus=held?game.preview():null;
      const work=focus?.id;
      if(focus&&!opts.reduced){
        const angle=Math.atan2(focus.x-p.x,focus.z-p.z)-o.rotation.y;
        o.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,front.progress*4);
      }
      const task=held ? work==="harvest"?"harvest":
          (work==="clear"||work==="wood"?"clear":"build")
        : v===p&&t<until ? action
        : footing(s,v)<1 ? "wade"
        : (v===p&&front.work)||(kind==="hand"&&v.cool>0&&s.phase==="day") ? "carry" : "";
      if(v===p){
        o.visible=!beat||beat.visible;
        if(beat){
          o.position.y+=beat.step;
          o.rotation.y+=.24*beat.touch;
        }
      }
      pose(o, {
        time: t,
        touch: v===p && beat ? beat.touch : 0,
        distance: walk.distance,
        speed: dt && moved ? d / dt : 0,
        blend: walk.blend,
        ground: height,
        action: task,
        actionT: held ? front.progress*(o.userData.work?.[task==="harvest"?"pick":task]??.5) :
          task && task !== "wade" && task!=="carry"
            ? clamp(1 - (until - t) / product.strides[task], 0, 1)
            : 0,
        moving: moved || walk.blend > 0.03,
        attack: held ? 0 : (v.swing || 0) / 0.33,
        hurt: Math.min(1, (v.hurt || 0) * 4),
        tool: v === p ? s.tool : "branch",
        dead: 0,
      });
      return o;
    }
    body("keeper", "keeper", p, s.hero ?? 0);
    lamp.visible=!!s.lantern&&!s.dive&&!beat;
    if(lamp.visible){
      lamp.position.set(p.x+.38*Math.cos(p.yaw),height(p.x,p.z)+.86,p.z-.38*Math.sin(p.yaw));
      lamp.rotation.z=opts.reduced?0:Math.sin(t*(p.moving?9:3))*(p.moving?.22:.04);
    }
    if(reset||opts.reduced||s.dive)touchPoint=null;
    plucked.visible=false;
    if(touchPoint){
      const q=touchPoint,f=(t-q.start)/pack.work.harvest.duration;
      const owner=q.collector==="keeper"?p:s.hands.find(h=>h.id===q.collector);
      if(!owner||f>=1||f<0)touchPoint=null;
      else{
        plucked.visible=true;
        const x=mix(q.x,owner.x,f),z=mix(q.z,owner.z,f);
        plucked.position.set(x,height(x,z)+.23+.64*f+.48*Math.sin(f*Math.PI),z);
        plucked.scale.setScalar(Math.min(1,(1-f)*4));
      }
    }
    const task = s.dive ? null : opportunity(s);
    eventLight.intensity = 0;
    if (estate.homestead && !s.dive) {
      // A basket changes from full to empty when the keeper takes the
      // supplies. Keep the same position at dusk and after save recovery.
      for (const [i, site] of estate.homestead.forage.entries()) {
        if(!explored(s,site.standX,site.standZ))continue;
        const ready = !(s.gathered & (1 << i));
        const stand = {
          x: site.standX,
          z: site.standZ,
          yaw: i * 0.14 - 0.1,
        };
        const basket = get("cache" + i, "crate", stand, 5 * i + (ready ? 1 : 2));
        basket.scale.setScalar(1.14);
      }
      const door = estate.homestead.porch;
    }

    dressPorch(s,estate,height,t,opts.reduced,product.watch);
    const bridgeSite = s.itinerary?.find((v) => v.kind === "ford");
    if (bridgeSite && (s.bridge || task?.kind === "ford")) {
      const water = get("stream", "ford", bridgeSite, estate.seed % 10);
      water.rotation.y = bridgeSite.z !== 0 ? Math.PI * 0.5 : 0;
      const planks=water.getObjectByName("deck.surface");
      planks.visible=!!s.bridge;
      if(planks.userData.sill===undefined)planks.userData.sill=planks.position.y;
      planks.position.y=planks.userData.sill+.135*district(s.voyage?.site).wet;
    }
    if (task && !task.done) {
      const id = task.kind,
        kind = {
          rescue: "hand",
          press: "shed",
          rot: "tree",
          ruin: "crate",
          frost: "lantern",
          ford: "lantern",
        }[id];
      const vv = eventAnchor(task);
      const o = get(
        "site",
        kind,
        vv,
        (estate.seed + 17) % product.models[kind].count,
      );
      if (id === "rescue") pose(o, { time: t });
      o.scale.setScalar(id === "rot" ? 0.68 : id === "press" ? 0.76 : 1);
      eventLight.position.set(vv.x, 1.5, vv.z);
      eventLight.intensity = 5 + Math.cos(4 * t);
      eventLight.intensity+=.7*Math.sin(t*2);
    }
    if (s.fire) {
      const a = eventAnchor(s.itinerary.find((o) => o.kind === "frost"));
      eventLight.position.set(a.x, 1.2, a.z);
      eventLight.intensity = 17 + Math.sin(t * 7);
      get("brazier", "lantern", a, 1);
    }

    let glintCount = 0;
    for (const a of s.fruit) {
      if(!explored(s,a.x,a.z))continue;
      // Use this frame's camera. The sphere encloses the elevated apple
      // and glint. High quality also admits the full shadow-caster margin.
      const floor = height(a.x, a.z);
      fruitBounds.center.set(a.x, floor + 0.84, a.z);
      if (!clip.intersectsSphere(fruitBounds)) continue;
      const basket = baskets[+a.gold],
        tree = estate.trees[a.tree];
      const opening = s.voyage && s.day === 1 && a.tree === 0 && !s.picked;
      const high =
        !opening && a.z < tree.z - 0.35 && Math.abs(a.x - tree.x) < 1.08;
      const far=beat?.rest??1;
      tmp.position.set(
        a.x,
        floor + mix(.085,(high ? 1.34 : 0.23) +
          0.07 * Math.sin(clock.value * 2 + a.id),far),
        a.z,
      );
      tmp.rotation.set(0, clock.value * 1.25 * far + a.id, 0);
      tmp.scale.setScalar(mix(.39,1,far));
      tmp.updateMatrix();
      const direct = view.intersectsSphere(fruitBounds);
      const slot = direct ? basket.count++ : capacity() - 1 - basket.casters++;
      for (const part of basket.parts)
        part.mesh.setMatrixAt(slot,fruitMatrix.multiplyMatrices(tmp.matrix, part.local));
      if (!direct) continue;
      glints.geometry.attributes.position.setXYZ(
        glintCount,
        a.x,
        tmp.position.y + 0.36,
        a.z,
      );
      glints.geometry.attributes.color.setXYZ(
        glintCount++,
        1,
        a.gold ? 0.87 : 0.26,
        a.gold ? 0.05 : 0.1,
      );
    }
    visibleFruit=glintCount;
    glints.geometry.setDrawRange(0, beat&&beat.rest<.65?0:glintCount);
    for (const a of Object.values(glints.geometry.attributes))
      a.needsUpdate = true;
    for (const basket of baskets) {
      for (const { mesh } of basket.parts) {
        const total = basket.count + basket.casters;
        if (basket.casters) mesh.instanceMatrix.array.copyWithin(
          basket.count * 16, (capacity() - basket.casters) * 16,
        );
        counts(mesh, basket.count, total);
        mesh.instanceMatrix.needsUpdate = true;
      }
      basket.count = 0;
      basket.casters = 0;
    }
    for (const b of s.built)
      get(
        "b" + b.id,
        b.kind,
        b,
        (estate.seed + b.id) % product.models[b.kind].count,
      );
    for (const v of s.hands)
      body("h" + v.id, "hand", v, (estate.seed + v.id) % 80);
    for (const v of s.pests) {
      if(!explored(s,v.x,v.z))continue;
      body(
        "e" + v.id,
        v.kind,
        v,
        (estate.seed + v.id) % product.models[v.kind].count,
      );
      if (v.mark) {
        mark(v.mark.x, v.mark.z, 2.1, 0xff3720, 0.08);
        mark(v.mark.x, v.mark.z, 2.1 * (1 - v.slam / 1.16), 0xffc350, 0.09);
      }
      mark(
        v.x,
        v.z,
        v.wind ? 1.6 : 0.61,
        v.wind
          ? 0xff4b34
          : v.mutant
            ? [0xd98bfc, 0x6cf6ff, 0xffb45a][s.voyage.mutation]
            : 0xcafb41,
        0.06,
        v.wind ? 0.9 : 0.65,
      );
    }
    s.bolts.forEach((v, i) => {
      get("bolt" + i, "bolt", v, (estate.seed + i) % 50).position.y = 1.22;
    });
    for (const [key, o] of actors)
      if (!visible.has(key)) {
        remove(o);
        actors.delete(key);
      }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i],
        ratio = (t - f.time) / 0.44;
      if (ratio >= 1 || opts.reduced) {
        remove(f.model);
        fallen.splice(i, 1);
      } else {
        pose(f.model, {
          time: t,
          dead: ratio,
          moving: false,
          attack: 0,
          hurt: 0,
        });
        f.model.position.y =
          height(f.model.position.x, f.model.position.z) - ratio * ratio;
      }
    }
    for (let i = marks.userData.index; i < rings.length; i++)
      rings[i].visible = false;
    let count = 0;
    for (const pt of game.particles()) {
      tmp.position.fromArray(pt.position);
      const effect = product.effects[pt.emitterId];
      tmp.position.y += height(tmp.position.x, tmp.position.z);
      tmp.scale.setScalar(
        (1 - pt.ageTicks / pt.lifetimeTicks) * (effect?.size ?? 0.108),
      );
      if (["build","cut","clear","wood","gate","fence"].includes(pt.emitterId))
        tmp.scale.x *= 2.3;
      if (pt.emitterId === "splash") tmp.scale.y *= 2;
      tmp.rotation.set(t, pt.position[0], t * 2);
      tmp.updateMatrix();
      flash.setMatrixAt(count, tmp.matrix);
      flash.setColorAt(count++, tint.set(effect?.color ?? 0xffea83));
    }
    flash.count = count;
    flash.instanceMatrix.needsUpdate = true;
    if (flash.instanceColor) flash.instanceColor.needsUpdate = true;
    if (s.dive) return;
    const decay = 1 - Math.exp(-product.focus.canopyFade * dt);
    for (const tr of trees) {
      const v = tr.p,
        margin = tr.obscured ? 0.22 : 0;
      const over = (a, depth) =>
        Math.abs(v.x - a.x) < 1.42 + margin &&
        v.z - a.z > -0.68 - margin &&
        v.z - a.z < depth + margin;
      const player = over(p, 3.18);
      tr.obscured =
        player ||
        s.pests.some((a) => over(a, 2.36));
      const end = player ? 0.83 : tr.obscured ? 0.48 : 0;
      tr.fade =
        reset || opts.reduced || Math.abs(tr.fade - end) < 0.003
          ? end
          : mix(tr.fade, end, decay);
    }
  }
  // Compact visible instances in their original material batches. Include
  // nearby shadow casters and never shrink the conservative full-size bounds.
  function updateFrustum(camera) {
    camera.updateMatrixWorld();
    clip.setFromProjectionMatrix(
      cameraTransform.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    view.copy(clip);
    if (quality === "high")
      for (const plane of clip.planes) plane.constant += product.light.release.casterMetres;
  }
  function clearTitle({p}) {
    return p.kind !== "tree" || p.z >= 0 || p.z <= -12 || Math.abs(p.x) >= 6;
  }
  function selectScenery(isTitle) {
    for (const { m, list, order } of chunks) {
      const drawn = partition(list, order, clip, view, isTitle ? clearTitle : undefined);
      let count = 0,
        changed = false;
      for (const item of order) {
        if (m.userData.canopy) {
          const alpha = isTitle ? 0 : item.fade;
          if (item.slot !== count || item.previousAlpha !== alpha) {
            m.setColorAt(count, tint.setScalar(alpha));
            m.instanceColor.needsUpdate = true;
            item.previousAlpha = alpha;
          }
        }
        let transform=item.mat;
        if(item.bent!=null){
          const age=(t-item.bent)/.51;
          if(age>=1||age<0||opts.reduced||isTitle)delete item.bent;
          else{
            transform=item.mat.clone();
            transform.elements[12]+=.115*Math.sin(4*Math.PI*age)*(1-age);
          }
        }
        if (item.slot !== count || item.last !== transform) {
          item.slot = count;
          item.last = transform;
          m.setMatrixAt(count, transform);
          changed = true;
        }
        count++;
      }
      counts(m, drawn, count);
      if (changed) m.instanceMatrix.needsUpdate = true;
    }
  }
  function draw(dt) {
    if (estate !== product.estate) {
      estate = product.estate;
      refresh();
    }
    const run=game.presentation(),open=game.opening;
    beat=open ? blocking(open,product.light,run):null;
    const s = (sample = beat ? {...run,player:beat.player} : run),
      p = s.player,
      isTitle =
        ["entry", "run-setup", "session-select"].includes(game.route) ||
        (["preferences", "journal"].includes(game.route) && lastTitle);
    const below = !isTitle && !!s.dive;
    const transition = lastTitle !== isTitle || below !== !!vault;
    const changedRoute = game.route !== lastRoute;
    lastRoute = game.route;
    if (transition) {
      until = 0;
      action = "";
    }
    // The surface clock is suspended in the mountain. Animate combat from
    // elapsed play time even with environmental motion switched off.
    if (below) {
      if (game.route === "active-session") t += dt;
    } else if (open) t=open.elapsed;
    else if (!opts.reduced) t += dt;
    else if (game.route === "active-session") t = s.frame / 30;
    clock.value = opts.reduced ? 0 : t;
    frames++;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      aspect = w / h,
      compact = w < game.compact;
    const resized = w !== W || h !== H || quality !== opts.quality;
    signal = follow(run.player, dt, opts, {
      reset: transition || changedRoute || resized,
      play: game.route === "active-session",
      danger:
        s.pests.some((a) => dist(p, a) < 4.6) ||
        Math.abs(p.x) > 16 ||
        Math.abs(p.z) > 12,
    });
    const dpr=Math.min(devicePixelRatio,product.quality[opts.quality]);
    const mobile=!!coarse?.matches && Math.min(w,h)<=1024;
    const ratio=dpr*budget(dt,opts.quality==="low",
      !open&&!isTitle&&game.route==="active-session",resized||transition,mobile,dpr);
    if(!resized&&renderer.getPixelRatio()!==ratio){
      renderer.setPixelRatio(ratio);
      game.host({width:W,height:H,ratio});
    }
    if (resized) {
      quality = opts.quality;
      W = w;
      H = h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      renderer.shadowMap.enabled = quality === "high";
      game.host({ width: W, height: H, ratio: renderer.getPixelRatio() });
      menuCam.aspect = aspect;
      menuCam.updateProjectionMatrix();

      Object.assign(cam, framePlay(w, h, product.camera, compact));
      cam.updateProjectionMatrix();
    }
    if (cam.zoom !== signal.zoom) {
      cam.zoom = signal.zoom;
      cam.updateProjectionMatrix();
    }
    if (transition) {
      title.visible = isTitle;
      actorLayer.visible = !isTitle;
      focus.set(p.x, 0, p.z);
      lastTitle = isTitle;
    }
    if (below) {
      if (!vault) {
        vault = cavern(softMap);
        vault.scene.add(actorLayer);
      }
      const reset = transition || changedRoute || resized;
      const entered = vault.draw(s, dt, opts, w, h, reset, signal.zoom, t);
      if (entered) {
        until = 0;
        for (const f of fallen) remove(f.model);
        fallen.length = 0;
      }
      focus.copy(vault.focus);
      shower.visible = false;
      updateRun(s, dt, reset || entered);
      renderer.render(vault.scene, vault.camera);
      if (frames % 180 === 0)
        game.metrics({ frames, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
      return;
    }
    if (vault) {
      scene.add(actorLayer);
      vault.dispose();
      vault = null;
      for (const f of fallen) remove(f.model);
      fallen.length = 0;
    }
    const dark = isTitle
      ? 0.22
      : s.phase === "night"
        ? 1
        : clamp((9 - s.left) / 18, 0, 0.5);
    night.value = mix(
      night.value,
      dark,
      transition || opts.reduced ? 1 : 1 - Math.exp(-dt * 2.3),
    );
    const n = night.value;
    const weather = isTitle ? null : s.itinerary?.[s.day - 2]?.kind;
    const rain =
      weather === "ford" || (!isTitle && estate.biome === "river" && s.day > 1);
    const snow = weather === "frost";
    clock.wet.value = rain ? 0.95 : snow ? 0.65 : Math.max(district(s.voyage?.site).wet*.74,.18+n*.22);
    setFarmAtmosphere(clock.value, clock.wet.value);
    setGarmentWeather(clock.wet.value);
    shower.visible = (rain || snow) && !opts.reduced;
    // Preserve world-locked precipitation and windfall out to each trail.
    const reach = estate.homestead?.ends;
    const scaleX = reach ? (reach.east[0] + 6) / 21 : 1;
    const scaleZ = reach ? (reach.south[1] + 6) / 18 : 1;
    dust.scale.set(scaleX, 1, scaleZ);
    shower.scale.set(scaleX, 1, scaleZ);
    if (shower.visible) {
      shower.material.size = snow ? 0.1 : 0.052;
      const a = shower.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - (snow ? 0.95 : 7.4) * dt;
        a.setY(i, y < 0 ? y + 9 : y);
      }
      a.needsUpdate = true;
      shower.position.x = Math.sin(t * 0.85) * product.climate.wind[0];
    }
    scene.fog.density = isTitle ? 0.032 :
      mix(0.008,product.light.fog.nightDensity,n)+(rain ? 0.005 : 0);
    scene.fog.color.copy(color(0xa1a8a7, 0x172841, n));
    hemi.color.copy(color(0xcdd9df, 0x9bb6ea, n));
    hemi.groundColor.copy(color(0x514739, 0x654d5b, n));
    hemi.intensity = mix(1.55, 1.05, n);
    rim.color.copy(color(0xffc262, 0x65ceff, n));
    sun.color.copy(color(product.sun.color, 0x6d95ff, n));
    sun.intensity = mix(product.sun.intensity * (rain ? 0.62 : 0.95), 1.55, n);
    beacon.intensity = 5 + 27 * n + Math.sin(5 * t) * 1.5;
    // The home inherits the shrine's light when defense moves to the door.
    // Avoid extra point lights for the threshold or paid watch.
    const protect = !isTitle && estate.homestead && s.endless;
    const home = protect ? estate.homestead.porch : null;
    if (porchClock) porchClock.body.visible = false;
    if (home && s.clock) {
      if (!porchClock) {
        porchClock = makePorchClock();
        scene.add(porchClock.body);
      }
      porchClock.body.visible = true;
      porchClock.update(s, home.x, height(home.x,home.z), home.z);
    }
    const lampColor = !home?pack.craft.heart:
      s.ward||s.phase==="night"||s.left<pack.watch.warning?
      watchSign(s,estate,product.watch).tint:pack.craft.heart;
    for (const light of houseLamps) {
      light.material.color.set(lampColor);
      light.material.opacity = (protect ? 0.4 : 0.21) + 0.32 * n;
    }
    // Raise the watch light above a keeper at the sill. The carried torch
    // and house light would otherwise overexpose the same face and boards.
    const atDoor = home ? clamp((4 - dist(p, home)) / 3, 0, 1) : 0;
    if (home) beacon.intensity *= 0.5;
    beacon.position.set(home?.x ?? 0, home ? 3.65 : 2, home ? home.z + 1.55 : 0);
    beacon.color.set(home ? lampColor : s.ward > 0 ? 0x78f9de : 0xff922e);
    halo.position.set(home?.x ?? 0, home ? 2.98 : 1.8, home ? home.z + 0.28 : 0);
    halo.material.opacity = home ? 0.25 : 0.68;
    halo.material.color.set(home?lampColor:s.ward>0?pack.watch.sealed:lampColor);
    torch.color.set(0xffba6b);torch.distance=7;
    torch.intensity = isTitle ? 6 : (11 - 2.5 * atDoor) * n;
    if(!isTitle&&s.lantern&&!beat){torch.distance=pack.light.range;torch.intensity+=4.7;}
    torch.position.set(p.x, 2.35 + 0.66 * atDoor, p.z + 0.5 + 1.04 * atDoor);
    halo.scale.setScalar(3.5 + Math.sin(t * 3) * 0.21);
    dust.position.set(
      Math.sin(clock.value * 0.24) * 1.4,
      Math.sin(clock.value * 0.6) * 0.23,
      Math.sin(clock.value * 0.4) * 0.6,
    );
    dust.material.size = isTitle ? 0.12 : 0.21;
    if (isTitle) {
      const look = Math.max(0, game.valley.hero);
      if (hero.userData.variant !== look) {
        title.remove(hero);
        hero.getObjectByName("actor-surface")?.skeleton?.dispose();
        hero = model("keeper", look);
        hero.rotation.y = -0.42;
        title.add(hero);
      }
      const wide = aspect > 1.04,
        shift = wide ? Math.min(3.8, aspect * 0.83) : 0;
      menuCam.position.set(
        Math.sin(t * 0.19) * 0.16,
        1.51,
        wide ? -4.02 : -2.01,
      );
      menuCam.lookAt(0, wide ? 1.25 : 1.04, -11);
      hero.position.set(shift, 0.01, -9.35);
      foe.position.set(shift + (wide ? 1.64 : 1.1), 0, -11.3);
      hound.position.set(shift - (wide ? 1.35 : 1.1), 0, -11.76);
      fruit.position.set(shift - (wide ? 0.91 : 0.63), -0.005, -8.67);
      torch.position.set(shift, 2, -7.8);
      hero.scale.setScalar(1.21);
      for (const o of [hero, foe, hound])
        pose(o, {
          time: t,
          moving: false,
          attack: 0,
          hurt: 0,
          dead: 0,
          tool: "axe",
        });
    } else {
      const angle = (product.camera.elevation * Math.PI) / 180;
      const [x, , z] = estate.homestead?[run.player.x,0,run.player.z]:focusOn(p, cam, estate.homestead);
      focus.lerp(
        vec.set(x, height(p.x, p.z), z),
        transition || changedRoute || resized || opts.reduced
          ? 1
          : 1 - Math.exp(-dt * product.focus.follow),
      );
      shake = Math.max(0, shake - dt);
      cam.position.set(
        focus.x + (opts.reduced ? 0 : shake * Math.sin(99 * t)),
        focus.y + Math.sin(angle) * 36,
        focus.z + Math.cos(angle) * 36,
      );
      cam.lookAt(focus);
    }
    shroud(run,!isTitle,isTitle?0:height(p.x,p.z),beat?.fog??1,dt,opts.reduced,transition);
    if(!isTitle&&estate.homestead){
      sun.target.position.set(p.x,0,p.z);sun.target.updateMatrixWorld();
      sun.position.fromArray(product.sun.position).multiplyScalar(1.78).add(sun.target.position);
      dust.position.set(p.x,0,p.z);shower.position.set(p.x,0,p.z);
    }
    dustInLight(open,beat);
    for(const {leaf,sign} of doors)leaf.rotation.y=sign*(beat?.leaf??0);
    if(beat){
      const light=product.light.yard, f=1-beat.rest;
      torch.position.set(p.x+1.14,2.28,p.z+1.71);
      torch.color.set(light.dawn);
      torch.intensity+=light.lamp*f;
      torch.distance=light.range;
      halo.material.opacity*=1-f;
      sun.intensity*=1-.42*f;
      hemi.intensity*=1-.27*f;
      scene.fog.density+=f*(.03+.084*(1-beat.progress));
      scene.fog.color.lerp(tint.set(0x5a6260),f);
      dust.material.size*=1-.76*f;
    }
    mist.update(n,sun,torch,beacon,rain,snow);
    const active = isTitle ? menuCam : beat ?
      frame(open,beat,cam,focus,aspect,height(p.x,p.z)) : cam;
    if(!isTitle){
      const pixels=H*renderer.getPixelRatio()*active.zoom/active.top;
      band=detailBand(band,pixels,product.light.lod);
    }
    updateFrustum(active);
    for (const select of patches) select(view, quality === "high");
    frontier(s,isTitle,estate,clip,view);
    atmosphere(estate,p,n,rain,snow,opts,signal.grain,isTitle,view);
    if (!isTitle) updateRun(s, dt, transition || changedRoute || resized);
    if(open&&warmed!==open){
      // Vertex buffers, shader permutations and survey texture are resident
      // before the blackout is lifted. Compile both frusta without ticking.
      const keeper=actors.get("keeper"),show=keeper.visible;
      keeper.visible=true;
      updateFrustum(cam);
      selectScenery(false);
      try{
        for(const id of product.light.warmup.warm){
          if(id==="play")renderer.compile(scene,cam);
          if(id==="door")renderer.compile(scene,active);
        }
        warmed=open;
      }catch(error){
        // A failed optional camera must never strand a new save before play.
        console.warn("First Light warm-up",error);
        if(game.bypassIntro())return draw(0);
        throw error;
      }finally{
        if(game.opening===open)keeper.visible=show;
      }
      updateFrustum(active);
    }
    selectScenery(isTitle);
    horizon.position.copy(active.position);
    renderer.render(scene, active);
    if (frames % 180 === 0)
      game.metrics({
        frames,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      });
  }
  return {
    draw,
    project(x, y, z) {
      const a = vec.set(x, y, z).project(vault?.camera ?? cam);
      return [((1 + a.x) * W) / 2, ((1 - a.y) * H) / 2];
    },
    stats: () => ({
      ...renderer.info.render,
      detail:band,ratio:renderer.getPixelRatio(),
      resources:{...renderer.info.memory},
      shot:beat?{warm:warmed===game.opening,doors:doors.length,
        angle:beat.leaf,touch:beat.touch,visible:beat.visible,rest:beat.rest,
        lens:frame?product.light.lens.span:null}:null,
      travel: {
        ...signal,
        x: sample?.player.x,
        z: sample?.player.z,
        y: actors.get("keeper")?.position.y,
        focusX: focus.x,
        focusZ: focus.z,
        clock: t,
        canopies: vault ? 0 : trees.filter((v) => v.fade > 0.1).length,
        particles: actorLayer.visible ? flash.count : 0,
        visibleFruit: actorLayer.visible ? visibleFruit : 0,
      },
      models: studio.size(),
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
  };
}
