"""Take earned Riverbend and Clock saves from journey and watch-release.
Use these with ORCHARD_FIXTURES, JOURNEY_FIXTURES, CHROMIUM and EVIDENCE."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run(browser, url):
    phone=True
    page=browser.new_page(viewport={'width':390,'height':844} if phone else {'width':900,'height':560},has_touch=True)
    page.set_default_timeout(180000)
    errors=[]
    result={'browser':browser.version, 'views':{}}
    page.on('pageerror',lambda x: errors.append(str(x)))
    page.on('console',lambda x: errors.append(x.text) if x.type=='error' else None)
    page.on('response',lambda r: errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    slots={'orchard.latest':[1,2,3],'orchard.preferences':{'music':False,'latch':phone,'quality':os.getenv("QUALITY","low")}}
    slots['zombieOrchard.2.1']=json.loads((Path(os.environ['JOURNEY_FIXTURES'])/'ford.json').read_text())
    slots['zombieOrchard.2.2']=json.loads((fixtures/'front-clock.json').read_text())
    page.add_init_script("""window.requestAnimationFrame=f=>{window.drawFrame=f;return 1};
      if(!sessionStorage.booted) {
        for(const [k,v] of Object.entries("""+json.dumps(slots)+"""))localStorage.setItem(k,JSON.stringify(v));
        sessionStorage.booted='yes';
      }""")
    def frame(n=1,ms=0):
        for i in range(n):
            page.evaluate('(dt)=>{window.t=(window.t||0)+dt;drawFrame(t)}',ms)
    def state():return page.evaluate('GameHost.getState()["active-session"]')
    def btn(k):return page.locator('[data-act="'+k+'"]')
    def hit(k,touch=False):
        b=btn(k)
        assert b.count()==1 and b.is_enabled(),(k,page.locator("body").inner_text()[:340],errors)
        b.scroll_into_view_if_needed()
        box=b.bounding_box()
        assert box, k
        x=box['x']+box['width']/2
        y=box['y']+box['height']/2
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("button")?.dataset.act',[x,y])==k,(k,x,y)
        if touch:page.touchscreen.tap(x,y)
        else:page.mouse.click(x,y)
    def boot(i):
        page.goto(url)
        page.wait_for_function('window.GameHost || !document.querySelector("#error-panel").hidden',polling=100)
        assert page.evaluate('!!window.GameHost'),errors
        page.evaluate("document.fonts.ready")
        if not btn('load-'+str(i)).count():hit('saves')
        hit('load-'+str(i))
        frame()
    def view(name):
        frame()
        page.screenshot(path=str(out/(name+'.png')),timeout=240000)
        s=state()
        d=s.get('dive',{})
        assert not errors,errors
        stats=page.evaluate("GameHost.stats()")
        assert stats['triangles']>1000
        result['views'][name]=dict(day=s['day'],room=d.get('room'),depth=d.get('floor',{}).get('depth'),hp=s['player']['hp'],ore=d.get('ore',s.get('ore')),pests=len(s['pests']),triangles=stats['triangles'],calls=stats['calls'])
        print(name, result['views'][name],flush=True)
    boot(1)
    view("ford")
    start=state()
    assert start["voyage"]["site"]==1
    for key in ("ledger","construction","roster","trade-hire"):hit(key,True)
    assert len(state()["hands"])==len(start["hands"])+1
    assert state()["money"]==start["money"]-25 and state()["frame"]==start["frame"]
    hit("back",True)
    hit("interrupt",True)
    hit("title",True)
    hit("saves",True)
    hit("load-2",True)
    frame()
    saved=state()
    for key in ("ledger","inventory","exchange"):hit(key,True)
    text=page.locator('body').inner_text().lower()
    assert "east hollow" in text and "north porch" not in text,text
    hit("trade-sell",True)
    assert saved["apples"]-state()["apples"]==5 and state()["frame"]==saved["frame"]
    hit("back",True)
    page.set_viewport_size({"width":740,"height":360})
    page.keyboard.press("m")
    hit("trade-sell")
    assert saved["apples"]-state()["apples"]==10 and state()["frame"]==saved["frame"]
    page.keyboard.press("Escape")
    assert btn("ledger").is_visible()
    assert not errors,errors
    print("Riverbend hire, Clock location, touch and keyboard baskets, pause, short landscape and dismissal passed")
    page.close()
out=Path(os.environ['EVIDENCE'])
out.mkdir(exist_ok=True,parents=True)
fixtures=Path(os.environ['ORCHARD_FIXTURES'])
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist')) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/usr/bin/chromium"),args=['--no-sandbox','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    try:run(browser,f'http://127.0.0.1:{server.server_port}/')
    finally:
        browser.close()
        server.shutdown()

