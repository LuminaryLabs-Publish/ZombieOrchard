"""Check both sides of the renewal boundary with the shipped UI.

Run tests/campaign.mjs and tests/watch.mjs with the same ORCHARD_FIXTURES,
then npm run build. Set EVIDENCE and CHROMIUM before running this test.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, fixtures, out):
    rest, renew = [
        json.loads((fixtures / f"ward-{name}.json").read_text())
        for name in ("rest", "renew")
    ]
    assert rest["day"] + 1 == renew["day"]
    assert rest["seed"] == renew["seed"] and rest["ticket"] == renew["ticket"]
    assert rest["money"] >= 75 and renew["money"] >= 75
    assert renew["kills"] > rest["kills"]
    start = {
        "orchard.latest": [1, 2],
        "orchard.preferences": {"reduced": True, "quality": "low", "music": False},
        "zombieOrchard.2.1": rest,
        "zombieOrchard.2.2": renew,
    }
    page = browser.new_page(viewport={"width": 960, "height": 640}, has_touch=True)
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    # Freeze wall time. Only install the two earned saves on the first visit.
    page.add_init_script("""
        window.requestAnimationFrame = callback => { window.drawFrame = callback; return 1 };
        if (!sessionStorage.seeded) {
          for (const [key, value] of Object.entries(""" + json.dumps(start) + """))
            localStorage.setItem(key, JSON.stringify(value));
          sessionStorage.seeded = "yes";
        }""")
    report = {"browser": browser.version, "seed": rest["seed"]}

    def state():
        return page.evaluate('GameHost.getState()["active-session"]')

    def button(action):
        return page.locator(f'button[data-act="{action}"]')

    def hit(action, touch=False):
        target = button(action)
        assert target.count() == 1 and target.is_enabled(), (action, errors)
        target.scroll_into_view_if_needed()
        box = target.bounding_box()
        assert box, action
        point = [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2]
        actual = page.evaluate(
            '([x,y]) => document.elementFromPoint(x,y)?.closest("button")?.dataset.act',
            point,
        )
        assert actual == action, (action, actual)
        if touch:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)

    def load(slot, reload=True):
        if reload:
            page.goto(url)
            page.wait_for_function(
                'window.GameHost || !document.querySelector("#error-panel").hidden',
                polling=100,
            )
            assert page.evaluate("!!window.GameHost"), errors
            page.evaluate("document.fonts.ready")
        if not button(f"load-{slot}").count():
            hit("saves")
        hit(f"load-{slot}")
        # Draw the exact saved instant. Even a single day tick can sell produce.
        page.evaluate("drawFrame(0)")
        s = state()
        assert s["endless"] and s["phase"] == "day" and not s["ended"]
        assert s["heart"]["z"] < -14 and s["player"]["z"] < -14
        assert page.locator('#health meter[aria-label="Home"]').is_visible()
        assert page.evaluate("GameHost.stats().triangles") > 0
        return s

    def capture(name):
        page.screenshot(path=str(out / f"ward-{name}.png"), timeout=240000)
        assert not errors, errors
        s = state()
        report[name] = {k: s[k] for k in ("day", "money", "ward", "wardRest")}

    def unavailable():
        assert not page.locator('button[data-act="trade-ward"]:enabled').count()

    def locked():
        s = state()
        assert s["day"] == rest["day"] and s["money"] == rest["money"]
        assert s["wardRest"] == 1 and s["ward"] == 0
        page.keyboard.press("m")
        explanation = page.locator("article.page").get_by_text(
            "Survive one unprotected night to renew your ward.", exact=False
        )
        assert explanation.is_visible(), page.locator("article.page").inner_text()
        assert explanation.evaluate("""e => {
            const box=e.getBoundingClientRect(), article=e.closest("article").getBoundingClientRect();
            return box.top >= article.top && box.bottom <= article.bottom &&
                   e.scrollWidth <= e.clientWidth + 1;
        }""")
        unavailable()
        assert state()["money"] == rest["money"]

    load(1)
    locked()
    capture("waiting")
    page.keyboard.press("Escape")
    hit("interrupt")
    hit("save")
    hit("title")
    page.set_viewport_size({"width": 390, "height": 780})
    load(1)
    locked()
    capture("waiting-mobile")
    page.keyboard.press("Escape")
    hit("interrupt")
    hit("title")

    s = load(2, reload=False)
    assert s["day"] == renew["day"] and s["wardRest"] == s["ward"] == 0
    assert s["money"] == renew["money"]
    hit("ledger", touch=True)
    hit("exchange", touch=True)
    offer = button("trade-ward")
    assert "75 coins" in offer.inner_text()
    assert offer.evaluate("""e => {
        const box=e.getBoundingClientRect(), article=e.closest("article").getBoundingClientRect();
        return box.top >= article.top && box.bottom <= article.bottom;
    }"""), "Renewal should be visible on opening Market"
    capture("offer")
    hit("trade-ward", touch=True)
    unavailable()
    assert state()["money"] == renew["money"] - 75 and state()["ward"] == 3
    # Reload while still in Market so pagehide cannot save by pausing active play.
    s = load(2)
    assert s["ward"] == 3 and s["wardRest"] == 0 and s["money"] == renew["money"] - 75
    assert page.locator("#phase .ward").inner_text() == "3"
    capture("renewed")
    page.keyboard.press("m")
    unavailable()
    assert "3 nights left" in page.locator("article.page").inner_text()
    capture("reopened")
    page.close()
    return report


if __name__ == "__main__":
    output = Path(os.environ["EVIDENCE"])
    output.mkdir(exist_ok=True, parents=True)
    handler = partial(Quiet, directory=os.getenv("WEB_ROOT", "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
                args=["--no-sandbox", "--disable-gpu-watchdog", "--enable-unsafe-swiftshader",
                      "--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
            )
            report = exercise(browser, f"http://127.0.0.1:{server.server_port}/",
                              Path(os.environ["ORCHARD_FIXTURES"]), output)
            browser.close()
            (output / "ward.json").write_text(json.dumps(report, indent=2) + "\n")
            print(json.dumps(report))
        finally:
            server.shutdown()
