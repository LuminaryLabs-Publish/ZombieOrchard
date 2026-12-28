"""Render every family through the real WebGL authoring bench. Run from repo root."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import base64, hashlib, json, os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

out = Path(os.environ["EVIDENCE"])
out.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
errors, report = [], {}
detail = os.environ.get("DETAIL") == "1"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu-watchdog",
        "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":840, "height":530})
    page.on("pageerror", lambda e:errors.append(str(e)))
    page.on("console", lambda m:errors.append(m.text) if m.type=="error" else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/tools/workshop.html",timeout=120000)
    page.wait_for_function("document.querySelector('#stage').dataset.farm",timeout=120000)
    page.locator("#seed").fill("917")
    page.locator("#seed").dispatch_event("change")
    page.wait_for_function("document.querySelector('#stage').dataset.farm==='917/0'",timeout=120000)
    page.add_style_tag(content="main {width:176px;height:176px}")
    families = page.locator("#family option").all_text_contents()
    assert len(families) == 24
    if detail:
        page.add_style_tag(content="main {width:2048px;height:2048px}")
        families = ["keeper","king","heart","barn","tree","apple","ford","grass"]
    for family in families:
        if detail:
            info = page.evaluate("""family => {
              const $=key=>document.getElementById(key);
              $('family').value=family; $('index').value='6';
              $('pass').value='Final'; $('camera').value='Three-quarter';
              $('zoom').value=family==='grass' ? '4' : '1.28';
              $('family').dispatchEvent(new Event('change'));
              const c=$('stage');
              return {...$('stage').dataset,name:$('signature').textContent, info:$('info').textContent,
                      width:c.width, height:c.height, zoom:+$('zoom').value,
                      png:c.toDataURL().split(',')[1]};
            }""",family)
            assert not errors, errors
            assert info["width"] == info["height"] == 2048 and info["name"] == family+" · 6"
            png = base64.b64decode(info.pop("png"))
            (out/(family+".png")).write_bytes(png)
            info["sha256"] = hashlib.sha256(png).hexdigest()
            report[family] = info
            print(family, len(png), flush=True)
            continue
        info = page.evaluate("""family => {
          const $ = key => document.getElementById(key);
          $('pass').value='Final'; $('family').value=family; $('index').value='6';
          $('camera').value='Three-quarter';
          $('zoom').value=family==='grass'?'4':'1';
          $('family').dispatchEvent(new Event('change'));
          const modes=Array.from($('pass').options,x=>x.value);
          const sheet=document.createElement('canvas'), c=sheet.getContext('2d');
          sheet.width=176*4;sheet.height=200*3;
          c.fillStyle='#251f16'; c.fillRect(0,0,sheet.width,sheet.height);
          c.fillStyle='#f8e7bc'; c.font='12px monospace';
          const capture=(mode,index)=>{
            $('pass').value=mode;
            $('pass').dispatchEvent(new Event('change'));
            const x=(index%4)*176,y=Math.floor(index/4)*200;
            c.drawImage($('stage'),x,y,176,176);
            c.fillText(mode,x+8,y+191);
          };
          modes.forEach(capture);
          return {...$('stage').dataset,name:$('signature').textContent, info:$('info').textContent,
                  modes, png:sheet.toDataURL().split(',')[1]};
        }""",family)
        assert not errors, errors
        assert info["name"] == family+" · 6"
        png = base64.b64decode(info.pop("png"))
        (out / (family+".png")).write_bytes(png)
        info["sha256"] = hashlib.sha256(png).hexdigest()
        report[family] = info
        print(family,len(info["modes"]),flush=True)
    browser.close()
server.shutdown()
assert not errors,errors
(out/("details.json" if detail else "channels.json")).write_text(json.dumps(report,indent=2)+"\n")
