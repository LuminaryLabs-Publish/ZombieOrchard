import { createOrchardGame } from "./game.js";
import { createWorld } from "./renderer/world.js";
import { createUI } from "./renderer/ui.js";
import { workshop } from "./art/workshop.js";
import { mixer } from "./audio/mixer.js";
function error(e) {
  console.error(e);
  document.getElementById("error-panel").hidden = false;
}
async function boot() {
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {}
  const clock = { value: 0, wet: { value: 0 } },
    studio = workshop(clock);
  const game = await createOrchardGame({ storage, studio, firstLight:true });
  const canvas = document.getElementById("world"),
    world = createWorld(canvas, game, studio, clock);
  const audio = mixer(game),
    ui = createUI(game, world, audio);
  const meter = new URLSearchParams(location.search).get("fps") === "1"
    ? (await import("./renderer/frame-meter.js")).frameMeter(canvas, game)
    : null;
  let last = performance.now(),
    dirty = true,
    rendered = "";
  window.addEventListener("resize", () => (dirty = true));
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    ui.pause();
    error("WebGL context lost");
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());
  function draw(now) {
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    const pausedShot=game.opening && (!document.hasFocus()||document.hidden);
    if(!document.hidden && !pausedShot)game.step(dt, ui.controls());
    audio.update(dt);
    let drawn = false;
    if (
      dirty ||
      game.route === "active-session" ||
      game.route === "entry" ||
      game.route !== rendered
    ) {
      if(!pausedShot||dirty||game.route!==rendered){
        world.draw(pausedShot?0:dt);
        drawn=true;
      }
      rendered = game.route;
      dirty = false;
    }
    meter?.(drawn && !pausedShot);
    ui.redraw();
    requestAnimationFrame(draw);
  }
  window.GameHost = Object.freeze({
    getState: game.snapshot,
    stats: world.stats,
    capabilities: game.capabilities,
  });
  draw(last);
}
boot().catch(error);
