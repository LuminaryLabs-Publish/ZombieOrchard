import { framePlay, focusOn } from "./camera.js";
import * as T from "../vendor/three.js";
import { pose } from "../art/figures.js";

import { sky } from "../art/field.js";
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
    estate = product.estate,
    rand = random(289),
    night = { value: 0 };
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.23;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    menuCam = new T.PerspectiveCamera(37, 1, 0.08, 155),
    cam = new T.OrthographicCamera(-16, 16, 12, -12, 0.1, 150);
  const horizon = sky(night);
  scene.add(horizon);
  scene.fog = new T.FogExp2(0xffba77, 0.037);
  const hemi = new T.HemisphereLight(0xfff1d0, 0xff9a64, 1.48),
    sun = new T.DirectionalLight(product.sun.color, product.sun.intensity),
    rim = new T.DirectionalLight(0xffce77, 1.1);
  rim.position.set(8, 5, -10);
  sun.position.fromArray(product.sun.position);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -29,
    right: 29,
    top: 26,
    bottom: -26,
    near: 0.2,
    far: 72,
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
  const actors = new Map(),
    rings = [],
    glows = [],
    trees = [],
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
  const batches = new Map();
  for (const p of estate.props) {
    const obj = model(p.kind, p.variant);
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.y = p.yaw;
    obj.scale.setScalar(p.scale);
    obj.updateMatrixWorld(true);
    if (["ground", "grass", "heart", "barn"].includes(p.kind)) {
      props.add(obj);
      continue;
    }
    if (p.kind === "lantern") {
      const flare = makeGlow(0xffac38, 2.7);
      flare.position.set(p.x, 1.86, p.z);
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
    m.castShadow = sample.castShadow;
    m.receiveShadow = sample.receiveShadow;
    list.forEach(({ mat, p }, i) => {
      m.setMatrixAt(i, mat);
      if (p.kind === "tree") trees.push({ m, i, mat, p, small: false });
    });
    props.add(m);
  }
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
  const hero = model("keeper"),
    foe = model("walker"),
    hound = model("runner"),
    fruit = model("apple", 1);
  title.add(hero, foe, hound, fruit);
  hero.rotation.y = -0.42;
  foe.rotation.y = -0.45;
  hound.rotation.y = 0.26;
  const actorLayer = new T.Group();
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
  const baskets = [0, 1].map((v) => {
    const apple = model("apple", v);
    apple.updateMatrixWorld(true);
    const parts = apple.children.map((c) => {
      const mesh = new T.InstancedMesh(c.geometry, c.material, 52);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      actorLayer.add(mesh);
      return { mesh, local: c.matrix.clone() };
    });
    return { parts, count: 0 };
  });
  const fruitMatrix = new T.Matrix4();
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
  for (const attr of ["position", "color"])
    glints.geometry.setAttribute(
      attr,
      new T.BufferAttribute(new Float32Array(52 * 3), 3),
    );
  glints.frustumCulled = false;
  actorLayer.add(glints);
  const flash = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    1024,
  );
  flash.frustumCulled = false;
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
  game.listen("hurt", () => (shake = 0.18));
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
    item.position.set(x, y, z);
    item.scale.setScalar(r);
    item.material.color.set(col);
    item.material.opacity = opacity;
    item.visible = true;
    item.geometry.setDrawRange(0, arc ? 144 : 288);
    return item;
  }
  function updateRun(s) {
    let shadowCount = 0;
    for (const v of [
      s.player,
      ...s.pests,
      ...s.hands,
      ...s.built,
      ...s.fruit,
    ]) {
      tmp.position.set(v.x, 0.01, v.z);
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
      if (!o || o.userData.family !== kind) {
        if (o) actorLayer.remove(o);
        o = model(kind, index);
        o.userData.family = kind;

        actorLayer.add(o);
        actors.set(key, o);
      }
      o.position.set(v.x, 0, v.z);
      o.rotation.y = v.yaw || 0;
      return o;
    }
    function body(key, kind, v, index) {
      const o = get(key, kind, v, index);
      pose(o, {
        time: t,
        moving: !!v.moving,
        attack: (v.swing || 0) / 0.33,
        hurt: Math.min(1, (v.hurt || 0) * 4),
        tool: v === p ? s.tool : "branch",
        dead: 0,
      });
      return o;
    }
    body("keeper", "keeper", p, 0);
    mark(p.x, p.z, 0.78, 0xffec9c, 0.055, 0.97);
    if (p.swing)
      mark(
        p.x,
        p.z,
        tools[s.tool].reach * (1 - 0.9 * p.swing),
        0xffffac,
        0.56,
        p.swing * 2.85,
        s.tool !== "scythe",
      ).rotation.z = -p.yaw - Math.PI;
    let glintCount = 0;
    for (const a of s.fruit) {
      const basket = baskets[+a.gold],
        tree = estate.trees[a.tree];
      const high = a.z < tree.z - 0.35 && Math.abs(a.x - tree.x) < 1.08;
      tmp.position.set(
        a.x,
        (high ? 1.34 : 0.23) + 0.07 * Math.sin(clock.value * 2 + a.id),
        a.z,
      );
      tmp.rotation.set(0, clock.value * 1.25 + a.id, 0);
      tmp.scale.setScalar(1);
      tmp.updateMatrix();
      for (const part of basket.parts)
        part.mesh.setMatrixAt(
          basket.count,
          fruitMatrix.multiplyMatrices(tmp.matrix, part.local),
        );
      basket.count++;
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
      mark(a.x, a.z, 0.42, a.gold ? 0xffec68 : 0xffbd91, 0.045, 0.74);
    }
    glints.geometry.setDrawRange(0, glintCount);
    for (const a of Object.values(glints.geometry.attributes))
      a.needsUpdate = true;
    for (const basket of baskets) {
      for (const { mesh } of basket.parts) {
        mesh.count = basket.count;
        mesh.instanceMatrix.needsUpdate = true;
      }
      basket.count = 0;
    }
    for (const b of s.built) get("b" + b.id, b.kind, b);
    for (const v of s.hands) body("h" + v.id, "hand", v, v.id);
    for (const v of s.pests) {
      body("e" + v.id, v.kind, v, v.id);
      if (v.mark) {
        mark(v.mark.x, v.mark.z, 2.1, 0xff3720, 0.08);
        mark(v.mark.x, v.mark.z, 2.1 * (1 - v.slam / 1.16), 0xffc350, 0.09);
      }
      mark(
        v.x,
        v.z,
        v.wind ? 1.6 : 0.61,
        v.wind ? 0xff4b34 : 0xcafb41,
        0.06,
        v.wind ? 0.9 : 0.65,
      );
    }
    s.bolts.forEach((v, i) => {
      get("bolt" + i, "bolt", v).position.y = 1.22;
    });
    for (const [key, o] of actors)
      if (!visible.has(key)) {
        actorLayer.remove(o);
        actors.delete(key);
      }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i],
        ratio = (t - f.time) / 0.44;
      if (ratio >= 1 || opts.reduced) {
        actorLayer.remove(f.model);
        fallen.splice(i, 1);
      } else {
        pose(f.model, {
          time: t,
          dead: ratio,
          moving: false,
          attack: 0,
          hurt: 0,
        });
        f.model.position.y = -ratio * ratio;
      }
    }
    for (let i = marks.userData.index; i < rings.length; i++)
      rings[i].visible = false;
    let count = 0;
    for (const pt of game.particles()) {
      tmp.position.fromArray(pt.position);
      tmp.scale.setScalar((1 - pt.ageTicks / pt.lifetimeTicks) * 0.125);
      tmp.rotation.set(t, pt.position[0], t * 2);
      tmp.updateMatrix();
      flash.setMatrixAt(count, tmp.matrix);
      flash.setColorAt(
        count++,
        new T.Color(
          { hurt: 0xff573a, kill: 0xc4fe51, pick: 0xff9f49 }[pt.emitterId] ||
            0xffea83,
        ),
      );
    }
    flash.count = count;
    flash.instanceMatrix.needsUpdate = true;
    if (flash.instanceColor) flash.instanceColor.needsUpdate = true;
    for (const tr of trees) {
      const { m, i, mat, p: v } = tr;
      const small = [p, ...s.pests].some(
        (a) =>
          Math.abs(v.x - a.x) < 1.26 && v.z - a.z > -0.55 && v.z - a.z < 2.1,
      );
      if (small !== tr.small) {
        tr.small = small;
        m.setMatrixAt(
          i,
          small ? mat.clone().scale(size.set(0.68, 0.48, 0.68)) : mat,
        );
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }
  function draw(dt) {
    const s = game.view(),
      p = s.player,
      isTitle =
        ["entry", "run-setup", "session-select"].includes(game.route) ||
        (game.route === "preferences" && lastTitle);
    const transition = lastTitle !== isTitle;
    if (!opts.reduced) t += dt;
    else if (game.route === "active-session") t = s.frame / 30;
    clock.value = opts.reduced ? 0 : t;
    frames++;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      aspect = w / h,
      compact = w < game.compact;
    if (w !== W || h !== H || quality !== opts.quality) {
      quality = opts.quality;
      W = w;
      H = h;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, product.quality[quality]),
      );
      renderer.setSize(W, H, false);
      renderer.shadowMap.enabled = quality === "high";
      game.host({ width: W, height: H, ratio: renderer.getPixelRatio() });
      menuCam.aspect = aspect;
      menuCam.updateProjectionMatrix();

      Object.assign(cam, framePlay(w, h, product.camera, compact));
      cam.updateProjectionMatrix();
    }
    if (transition) {
      title.visible = isTitle;
      actorLayer.visible = !isTitle;
      if (isTitle) {
        for (const tr of trees) {
          tr.m.setMatrixAt(
            tr.i,
            tr.p.z < 0 && tr.p.z > -12 && Math.abs(tr.p.x) < 6
              ? tr.mat.clone().scale(size.set(0, 0, 0))
              : tr.mat,
          );
          tr.m.instanceMatrix.needsUpdate = true;
          tr.small = null;
        }
      }
      focus.set(p.x, 0, p.z);
      lastTitle = isTitle;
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
    scene.fog.density = isTitle ? 0.041 : 0.014;
    scene.fog.color.copy(color(0xffbc77, 0x132254, n));
    hemi.color.copy(color(0xfff3d9, 0x789dff, n));
    hemi.groundColor.copy(color(0xffbc86, 0x715191, n));
    hemi.intensity = mix(1.38, 1.1, n);
    rim.color.copy(color(0xffc262, 0x65ceff, n));
    sun.color.copy(color(product.sun.color, 0x6d95ff, n));
    sun.intensity = mix(product.sun.intensity * 0.91, 1.55, n);
    beacon.intensity = 5 + 27 * n + Math.sin(5 * t) * 1.5;
    torch.intensity = isTitle ? 6 : 11 * n;
    torch.position.set(p.x, 2.35, p.z + 0.5);
    halo.scale.setScalar(3.5 + Math.sin(t * 3) * 0.21);
    dust.position.set(
      Math.sin(clock.value * 0.24) * 1.4,
      Math.sin(clock.value * 0.6) * 0.23,
      Math.sin(clock.value * 0.4) * 0.6,
    );
    dust.material.size = isTitle ? 0.12 : 0.21;
    if (isTitle) {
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
      hound.position.set(shift - (wide ? 1.56 : 1.1), 0, -11.76);
      fruit.position.set(shift - 0.91, -0.07, -8.67);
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
      updateRun(s);
      const angle = (product.camera.elevation * Math.PI) / 180;
      const [x, , z] = focusOn(p, cam);
      focus.lerp(
        vec.set(x, 0, z),
        transition || opts.reduced ? 1 : 1 - Math.exp(-dt * 10),
      );
      shake = Math.max(0, shake - dt);
      cam.position.set(
        focus.x + (opts.reduced ? 0 : shake * Math.sin(99 * t)),
        Math.sin(angle) * 36,
        focus.z + Math.cos(angle) * 36,
      );
      cam.lookAt(focus);
    }
    const active = isTitle ? menuCam : cam;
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
      const a = vec.set(x, y, z).project(cam);
      return [((1 + a.x) * W) / 2, ((1 - a.y) * H) / 2];
    },
    stats: () => ({ ...renderer.info.render }),
  };
}
