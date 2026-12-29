"""Sample browser animation intervals from dist without replacing the clock.
A short sandbox diagnostic. Emulated viewports do not certify physical devices.
Set HARDWARE=1 on a GPU-enabled host. Increase SAMPLES for sustained runs.
"""
import functools
import json
import os
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

out = Path(os.environ["EVIDENCE"])
out.mkdir(parents=True, exist_ok=True)
src = Path(__file__).resolve().parents[1] / "dist"
host = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(src)))
threading.Thread(target=host.serve_forever, daemon=True).start()
samples = int(os.getenv("SAMPLES", 12))
flags = ["--disable-dev-shm-usage", "--disable-gpu-watchdog", "--no-sandbox"]
if os.getenv("HARDWARE") != "1":
    flags += ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
results = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=flags)
    for w, h, touch in [(960, 540, False), (390, 844, True)]:
        page = browser.new_page(viewport={"width": w, "height": h}, has_touch=touch)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(120000)
        page.add_init_script("localStorage.setItem('orchard.preferences',JSON.stringify({quality:'low',intro:false,music:false}))")
        page.goto(f"http://127.0.0.1:{host.server_port}/")
        page.wait_for_function("!!window.GameHost", polling=150)
        renderer = page.evaluate("""()=>{
          const gl = document.querySelector('#world').getContext('webgl2')
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
        }""")
        page.locator('[data-act=instant]').click()
        page.wait_for_function("GameHost.getState()['interface-composition'].active==='active-session'")
        def probe(label):
            data = page.evaluate("""n=>new Promise(done=>{
                const dt=[], start=performance.now()
                let last, skip=3
                const frame=()=>{
                    const t=performance.now()
                    if(skip--<=0)dt.push(t-last)
                    last=t
                    if(dt.length<n)return requestAnimationFrame(frame)
                    const sorted=[...dt].sort((a,b)=>a-b)
                    const q=p=>sorted[Math.ceil(p*n)-1]
                    done({n, elapsed:t-start, fps:1000*n/dt.reduce((s,v)=>s+v,0),
                          p50:q(.5),p95:q(.95),p99:q(.99),over50ms:dt.filter(x=>x>50).length,
                          stats:GameHost.stats(),route:GameHost.getState()['interface-composition'].active})
                }
                requestAnimationFrame(frame)
            })""", samples)
            assert data["route"] == "active-session" and data["stats"]["triangles"] > 1000
            data.update(viewport=[w, h], renderer=renderer, label=label, quality="low")
            results.append(data)
            (out / "pacing.json").write_text(json.dumps(results, indent=2) + "\n")
            print(w, label, round(data["fps"], 2), round(data["p95"], 2), flush=True)
            return data["stats"]["travel"]
        still = probe("idle")
        assert still["grain"] == 0
        page.keyboard.down("d")
        moving = probe("walk")
        page.keyboard.up("d")
        assert moving["x"] > still["x"]
        page.locator("[data-act=dusk]").click()
        probe("night")
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        assert page.evaluate("GameHost.getState()['interface-composition'].active") == "interrupt"
        assert not errors, errors
        page.close()
    browser.close()
host.shutdown()
