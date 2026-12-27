"""Browser checks for the field ledger against the Riverbend journey save.
Uses actual source. LEDGER_ONLY=1 substitutes the 3D viewport for isolated
page-layout checks, with the same game, actor rig, factories and input handlers.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import functools
import json
import os

root = Path(__file__).resolve().parents[1]
out = Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True, parents=True)
fixtures = Path(os.environ["ORCHARD_FIXTURES"])
ford = json.loads((fixtures / "ford.json").read_text())
assert ford["seed"] == 62336 and ford["generator"] == 4
storage = {
    "orchard.valley.1": json.loads((fixtures / "restored.json").read_text()),
    "zombieOrchard.2.1": ford,
    "orchard.latest": [1],
    "orchard.preferences": {"quality": "low"},
}
isolated = os.getenv("LEDGER_ONLY") == "1"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
report = {"isolatedUI": isolated, "viewports": [], "captures": [], "errors": []}

with sync_playwright() as driver:
    flags = ["--no-sandbox", "--disable-dev-shm-usage"]
    if isolated:
        flags += ["--disable-gpu", "--no-zygote", "--single-process"]
    else:
        flags += ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
    browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=flags)
    page = browser.new_page(has_touch=True)
    page.on("pageerror", lambda error: report["errors"].append(str(error)))
    page.on("console", lambda event: report["errors"].append(event.text) if event.type == "error" else None)
    if isolated:
        page.route("**/src/renderer/world.js", lambda route: route.fulfill(
            content_type="application/javascript",
            body="export function createWorld(){return {draw(){},project(){return [0,0]},stats(){return {}}}}",
        ))
    page.add_init_script("""
        window.requestAnimationFrame = cb => {window.draw=cb; return 1};
        window.nextFrame=()=>{window.ms=(window.ms||performance.now())+34;draw(ms)};
        if(!localStorage.length) for(const [key,val] of Object.entries(""" + json.dumps(storage)
        + """))localStorage.setItem(key,JSON.stringify(val))""")

    def boot():
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.wait_for_function("!!window.GameHost", polling=100, timeout=120000)
        page.evaluate("document.fonts.ready")

    def frame():
        page.evaluate("nextFrame()")

    def active():
        return page.evaluate('GameHost.getState()["active-session"]')

    def inspect(action):
        return page.locator(f'[data-act="{action}"]')

    def press(action, touch=False):
        control = inspect(action)
        assert control.count() == 1 and control.is_enabled(), action
        control.evaluate("el=>el.scrollIntoView({block:'nearest'})")
        b = control.bounding_box()
        x, y = b["x"] + b["width"]/2, b["y"] + b["height"]/2
        assert page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.dataset.act",
                             [x,y]) == action, (action, x, y)
        if touch:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)

    def check(name, capture=False):
        frame()
        bad = page.evaluate("""()=>[...document.querySelectorAll('button')].filter(b=>{
            if(!b.offsetWidth)return false;
            const r=b.getBoundingClientRect();
            return r.left<0||r.right>innerWidth+1||b.offsetHeight<44||b.offsetWidth<44;
        }).map(b=>b.dataset.act)""")
        assert not bad, (name, bad)
        if capture or os.getenv("LEDGER_CAPTURE_ALL") == "1":
            page.screenshot(path=str(out/(name+".png")), timeout=90000)
            report["captures"].append(name)

    boot()
    sizes = [(320,568),(568,320),(390,844),(1152,688),(760,480),(1920,1080)]
    for w,h in sizes:
        label = f"{w}-{h}-"
        page.set_viewport_size({"width":w, "height":h})
        check(label+"title")
        press("load-1")
        check(label+"field")
        page.keyboard.down("d")
        press("ledger", touch=w<700)
        page.keyboard.up("d")
        paused = active()
        check(label+"map", True)
        assert page.locator("[data-route]").count() >= 5
        assert page.locator('[data-crossing="flooded"]').count() == 1
        assert page.locator('[data-keeper]').get_attribute("transform").startswith("translate(")
        assert page.locator(".survey").evaluate("""el=>{
            const b=el.getBoundingClientRect(), p=el.closest(".page").getBoundingClientRect();
            return b.top>=p.top-1&&b.bottom<=p.bottom+1
        }"""), (w,h,"clipped survey")
        if w == 1152:
            ink = "()=>document.querySelector('.margin').toDataURL()"
            before = page.evaluate(ink)
            page.mouse.move(w-25, h-20)
            page.wait_for_timeout(150)
            frame()
            assert before != page.evaluate(ink), "walker failed to turn"
        press("fold-valley")
        assert page.locator(".station").count() == 18
        check(label+"valley")
        for dest in ["exchange","inventory","roster","construction","knowledge"]:
            press(dest)
            check(label+dest,w==1152)
        assert active() == paused, "paused state advanced"
        page.keyboard.press("Escape")
        assert page.evaluate("document.activeElement?.dataset.act") == "ledger"
        frame()
        assert active()["player"]["x"] == paused["player"]["x"], "stuck direction"
        press("interrupt")
        press("journal")
        for i in range(4):
            press(f"tab-{i}")
            check(label+f"journal-{i}",w==1152)
        press("back")
        press("settings")
        check(label+"settings")
        press("back")
        press("title")
        report["viewports"].append([w,h])
        print("checked", w, h, flush=True)

    page.set_viewport_size({"width":1152,"height":688})
    press("settings")
    for name in ["contrast","reduced","miniMap"]:
        press("toggle-"+name)
    press("back")
    press("load-1")
    assert page.locator("#map").count()==1
    press("event-ford")
    assert active()["bridge"]
    press("interrupt")
    press("title")
    boot()
    press("load-1")
    page.keyboard.press("l")
    check("repaired", True)
    assert page.locator('[data-crossing="open"]').count()==1
    before = page.evaluate(ink)
    page.mouse.move(15, 10)
    page.wait_for_timeout(150)
    frame()
    assert page.evaluate(ink)==before, "reduced motion changed the margin"
    assert active()["bridge"]
    for key, dest in zip("bmirg",["construction","exchange","inventory","roster","knowledge"]):
        page.keyboard.press(key)
        assert page.locator("body").evaluate("(el, name)=>el.classList.contains(name)", dest)
    report["fordReload"] = True
    report["walker"] = ["motion", "reduced motion"]
    report["keyboard"] = ["L", "B", "M", "I", "R", "G", "Escape"]
    browser.close()
server.shutdown()
(out/"ledger.json").write_text(json.dumps(report,indent=2)+"\n")
assert not report["errors"], report["errors"]
