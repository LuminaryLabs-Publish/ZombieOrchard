"""Compare loaded routes from tests/farm-visibility.mjs in a disposable profile.
Build dist first. Set FOG_FIXTURES and EVIDENCE to separate directories.
"""
import json
import os
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


out = Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True, parents=True)
fixtures = Path(os.environ["FOG_FIXTURES"])
slots = {"orchard.latest": [1, 2, 3], "orchard.preferences": {
    "music": False, "quality": "low", "zoom": False, "reduced": True}}
for i, key in enumerate(["rail", "back", "porch"], 1):
    slots["zombieOrchard.2." + str(i)] = json.loads((fixtures / (key + ".json")).read_text())

with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory="dist")) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    url = os.getenv("GAME_URL", f"http://127.0.0.1:{host.server_port}/")
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu-watchdog",
        "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
    page = b.new_page(viewport={"width": 800, "height": 480}, has_touch=True)
    page.set_default_timeout(160000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:320]) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(str(r.status)+" "+r.url) if r.status >= 400 else None)
    result = {"browser": b.version, "views": {}, "errors": errors}
    page.add_init_script("""window.requestAnimationFrame=f=>{window.next=f;return 1}
    window.step=()=>{window.t=(window.t||performance.now())+250;window.next(t)}
    if(!sessionStorage.fogTest){
      for(const [key,value] of Object.entries("""+json.dumps(slots)+"""))
        localStorage.setItem(key,JSON.stringify(value));
      sessionStorage.fogTest='1';
    }""")

    def button(key):
        t = page.locator('[data-act="'+key+'"]')
        assert t.count() == 1 and t.is_enabled(), (key, errors)
        t.evaluate("b=>b.scrollIntoView({block:'center'})")
        rect = t.bounding_box()
        x, y = rect['x']+rect['width']/2, rect['y']+rect['height']/2
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("button")?.dataset.act', [x,y]) == key
        page.touchscreen.tap(x,y)

    def load(i):
        page.goto(url)
        page.wait_for_function("window.GameHost||!document.querySelector('#error-panel').hidden", polling=150)
        assert page.evaluate("!!window.GameHost"), errors
        page.evaluate("document.fonts.ready")
        if not page.locator(f'[data-act=load-{i}]').count():
            button("saves")
        button(f"load-{i}")
        assert not page.evaluate("GameHost.getState().opening")

    def view(name):
        page.evaluate("step()")
        page.screenshot(path=str(out/(name+".png")))
        assert not errors, errors
        data = page.evaluate("""()=>{const s=GameHost.getState()['active-session'];
          const gl=document.getElementById('world').getContext('webgl2');
          return {x:s.player.x,z:s.player.z,phase:s.phase,frame:s.frame,
            revision:s.mist?.revision??0,seed:s.seed,stencil:gl.getParameter(gl.STENCIL_BITS),
            calls:GameHost.stats().calls}}""")
        assert data["stencil"] > 0 and data["calls"] > 0
        result["views"][name] = data
        print(name, data, flush=True)
        return data

    load(1)
    day = view("day")
    assert day['revision']==0 and day['phase']=='day'
    button("lantern")
    assert page.evaluate("!!GameHost.getState()['active-session'].lantern")
    assert page.evaluate("GameHost.getState()['active-session'].mist?.revision??0")==0
    page.keyboard.press("f")
    assert not page.evaluate("GameHost.getState()['active-session'].lantern")
    button("ledger")
    assert page.locator("svg.survey [data-unexplored]").count()==1
    view("map")
    button("back")
    button("dusk")
    night = view("night")
    assert night["phase"]=="night" and night["revision"]==0
    assert (night['x'],night['z'])==(day['x'],day['z'])
    load(2)
    visited = view("revisited")
    assert visited["revision"] > 0
    before = page.evaluate("GameHost.getState()['active-session'].mist.plots")
    button("interrupt")
    button("save")
    button("title")
    load(2)
    assert page.evaluate("GameHost.getState()['active-session'].mist.plots")==before
    page.set_viewport_size({"width":390,"height":844})
    view("return-phone")
    load(3)
    home = view("home-phone")
    assert home["phase"]=="day" and home["revision"]==0 and not errors,errors
    (out/"views.json").write_text(json.dumps(result,indent=2)+"\n")
    b.close()
    host.shutdown()
