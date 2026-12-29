"""Measure real browser draws, with a final GPU fence to account for queued frames.
Run from a built checkout. Use HARDWARE=1 to allow the native GPU. No game time
override and no externally hosted dependencies. A phone viewport emulates layout.
"""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from math import ceil
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Drain only at the ends of a sample window. Synchronizing every frame would
# incorrectly serialize GPU and CPU. Keep the tail separate in the raw data.
probe = """async ({n,seed}) => {
  const canvas = document.getElementById('world'), gl = canvas.getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  const pixel = new Uint8Array(4);
  const drain = () => {
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    if(gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error("WebGL context failed");
    return performance.now();
  };
  const next = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())));
  const input = type => window.dispatchEvent(new KeyboardEvent(type,{code:"KeyS",key:"s",bubbles:true}));
  await document.fonts.ready;
  await next();
  const started = drain();
  document.querySelector("[data-act=instant]").click();
  await next();
  const first = drain() - started;
  const stages = [];
  for (const name of ["idle","walk","night"]) {
    if (name === "walk") input("keydown");
    if (name === "night") {
      input("keyup");
      document.querySelector("[data-act=dusk]").click();
    }
    for (let i=0; i<4; i++) await next();
    let stats=GameHost.stats(), from=[stats.travel.x,stats.travel.z];
    const rows=[], start=drain();
    let last=start;
    for (let i=0; i<n; i++) {
      const t=await next(), s=GameHost.stats();
      rows.push([+(t-last).toFixed(2), s.frame-stats.frame, s.calls, s.triangles, +s.ratio.toFixed(3)]);
      last=t;
      stats=s;
    }
    const end=drain(), state=GameHost.getState()['active-session'];
    if (state.seed !== seed || document.hidden) throw Error("Uncontrolled session");
    stages.push({name,from,to:[stats.travel.x,stats.travel.z],phase:state.phase,
      pixels:[canvas.width,canvas.height],tailMs:+(end-last).toFixed(2),
      elapsedMs:+(end-start).toFixed(2),rows});
  }
  window.dispatchEvent(new Event('blur'));
  if(GameHost.getState()['interface-composition'].active!=="interrupt") throw Error("Blur failed");
  return {renderer,firstPlayMs:+first.toFixed(2),stages};
}"""


def measure(stage, target):
    rows = stage["rows"]
    assert all(delta == 1 and triangles > 0 for _, delta, _, triangles, _ in rows)
    assert stage["phase"] == ("night" if stage["name"] == "night" else "day")
    if stage["name"] == "walk":
        assert stage["to"][1] > stage["from"][1]
    times = sorted(r[0] for r in rows)
    n = len(times)
    stage.update(
        fps=round(n * 1000 / stage["elapsedMs"], 2),
        p50=times[ceil(.5 * n) - 1],
        p95=times[ceil(.95 * n) - 1],
        p99=times[ceil(.99 * n) - 1],
        over50ms=sum(t > 50 for t in times),
        meanCalls=round(sum(r[2] for r in rows) / n, 1),
        meanTriangles=round(sum(r[3] for r in rows) / n),
        withinBudget=sum(t <= 1000 / target + .5 for t in times),
    )


seed = 9182
samples = int(os.getenv("SAMPLES", "120"))
assert samples > 0
dest = Path(os.environ["EVIDENCE"])
dest.mkdir(parents=True, exist_ok=True)
profiles = os.getenv("PROFILES", "desktop phone light").split()
flags = ["--disable-dev-shm-usage", "--disable-gpu-watchdog", "--no-sandbox"]
if os.getenv("HARDWARE") != "1":
    flags += ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
source = Path(os.getenv("DIST", "dist")).resolve()
assert (source / "src/boot.js").is_file()
results = []
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(source))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    for label, width, height, quality in [
        ("desktop", int(os.getenv("WIDTH", 1280)), int(os.getenv("HEIGHT", 720)), "high"),
        ("phone", 390, 844, "high"),
        ("light", 390, 844, "low"),
    ]:
        if label not in profiles:
            continue
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=flags)
        page = browser.new_page(viewport={"width": width, "height": height},
                                has_touch=label != "desktop", device_scale_factor=float(os.getenv("DPR", 1)))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
        page.set_default_timeout(240000)
        settings = json.dumps(dict(quality=quality, music=False, intro=False))
        page.add_init_script(f"""crypto.getRandomValues = a => a.fill({seed});
          localStorage.setItem("orchard.preferences",JSON.stringify({settings}));""")
        page.goto(f"http://127.0.0.1:{host.server_port}/")
        page.wait_for_function("window.GameHost || !document.querySelector('#error-panel').hidden", polling=150)
        assert page.evaluate("!!window.GameHost"), errors
        data = page.evaluate(probe, dict(n=samples, seed=seed))
        assert not errors, errors
        target = 60 if label == "desktop" else 30
        data.update(profile=label, target=target, viewport=[width, height], quality=quality,
                    browser=browser.version, seed=seed, dpr=page.evaluate("devicePixelRatio"))
        for stage in data["stages"]:
            measure(stage, target)
            print(label, stage["name"], stage["fps"], stage["p95"], stage["meanTriangles"], flush=True)
        results.append(data)
        (dest / "budget.json").write_text(json.dumps(results, indent=1) + "\n")
        browser.close()
    host.shutdown()
assert len(results) == len(profiles)

