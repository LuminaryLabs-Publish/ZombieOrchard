"""Pair identical WebGL workloads at controlled game times.

This is a wall-time cost comparison, not a measure of display FPS. Use
frame-budget.py for real-time play. BASE_DIST must be a separate release.
"""
import json
import os
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


servers = []
out = Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True, parents=True)
errors = []
profile = os.getenv("PROFILE", "light")
assert profile in ("desktop", "phone", "light")
width, height = (960, 540) if profile == "desktop" else (390, 844)
quality = "low" if profile == "light" else "high"
dt = 1000 / (60 if profile == "desktop" else 30)
args = ["--disable-dev-shm-usage", "--disable-gpu-watchdog", "--no-sandbox"]
if os.getenv("HARDWARE") != "1":
    args.extend(["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
    pages = {}
    for key, root in [("base", os.environ["BASE_DIST"]), ("game", "dist")]:
        host = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
        servers.append(host)
        threading.Thread(target=host.serve_forever, daemon=True).start()
        page = browser.new_page(viewport=dict(width=width, height=height), has_touch=profile != "desktop")
        page.set_default_timeout(120000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:280]) if m.type=="error" else None)
        prefs = dict(music=False, intro=False, quality=quality)
        page.add_init_script("""
          crypto.getRandomValues=a=>a.fill(9182);
          window.requestAnimationFrame=fn=>{window.draw=fn;return 1};
          localStorage.setItem('orchard.preferences',JSON.stringify(""" + json.dumps(prefs) + """));""")
        page.goto(f"http://127.0.0.1:{host.server_port}/")
        page.wait_for_function("!!window.GameHost", polling=150)
        page.evaluate("""dt=>{
          const canvas=document.getElementById("world"),gl=canvas.getContext("webgl2");
          const px=new Uint8Array(4);
          const drain=()=>{
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
            if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("WebGL failure");
            return performance.now();
          };
          let t=performance.now();
          draw(t);
          document.querySelector("[data-act=instant]").click();
          window.sample=(count)=>{
            const start=drain();
            for(let i=0;i<count;i++)draw(t+=dt);
            const ms=drain()-start;
            const {travel:s,ratio,triangles}=GameHost.stats();
            const state=GameHost.getState();
            if(state["interface-composition"].active!=="active-session")throw Error("game paused");
            const run=state['active-session'];
            return {ms:+ms.toFixed(2),triangles,position:[s.x,s.z,s.focusX,s.focusZ],
                    phase:run.phase,seed:run.seed,frame:run.frame,ratio};
          };
          sample(2);
        }""", dt)
        pages[key] = page
        print(key, "ready", flush=True)
    results = []
    for name in ("walk", "night"):
        for page in pages.values():
            if name == "walk":
                page.keyboard.down("s")
            else:
                page.keyboard.up("s")
                page.evaluate("document.querySelector('[data-act=dusk]').click()")
            page.evaluate("sample(3)")
        for n in range(4):
            batch = {"stage": name, "pairs": 4}
            order = ("game", "base") if n in (1,2) else ("base", "game")
            for key in order:
                batch[key] = pages[key].evaluate("sample(4)")
            a, b = batch["base"], batch["game"]
            assert all(a[k] == b[k] for k in ["seed","frame","ratio","phase"]), batch
            assert max(abs(x-y) for x,y in zip(a["position"], b["position"])) < 1e-8, batch
            assert a["seed"] == 9182 and a["ratio"] == 1
            assert a["phase"] == ("day" if name == "walk" else "night")
            assert not errors, errors
            print(name, n, a["ms"], b["ms"], a["triangles"], b["triangles"], flush=True)
            results.append(batch)
    assert results[3]["game"]["position"][1] > results[0]["game"]["position"][1]
    (out / (profile+"-matched.json")).write_text(json.dumps(results,indent=1)+"\n")
    browser.close()
for host in servers:
    host.shutdown()
