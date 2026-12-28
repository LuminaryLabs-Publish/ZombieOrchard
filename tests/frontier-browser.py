"""Replay east clearing, construction, discovery and a physical descent.
Use ORCHARD_FIXTURES produced by tests/watch-release.mjs, with music off.
Set PORTRAIT=1 to use a narrow viewport and a single tap to complete work.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run(browser, url):
    phone=os.getenv("PORTRAIT")=="1"
    page=browser.new_page(viewport={'width':390,'height':844} if phone else {'width':900,'height':560},has_touch=True)
    page.set_default_timeout(180000)
    errors=[]
    result={'browser':browser.version, 'views':{}}
    page.on('pageerror',lambda x: errors.append(str(x)))
    page.on('console',lambda x: errors.append(x.text) if x.type=='error' else None)
    page.on('response',lambda r: errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    slots={'orchard.latest':[1,2,3],'orchard.preferences':{'music':False,'latch':phone,'quality':os.getenv("QUALITY","low")}}
    for i,k in enumerate(['front-gate','front-claim','front-clock'],1):
        slots['zombieOrchard.2.'+str(i)]=json.loads((fixtures/(k+'.json')).read_text())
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
    view("gate")
    if phone:hit("hold-hold",True)
    else:page.keyboard.down('f')
    frame(4,200)
    page.keyboard.up('f')
    assert state()['range']['cells']['1,0']['cut']==1
    boot(2)
    view("claim")
    page.keyboard.press("b")
    view("build")
    hit("preview-turret")
    page.keyboard.down("s")
    frame(1,100)
    page.keyboard.up("s")
    hit("rotate",True)
    view("preview")
    assert btn("hold-hold").is_visible()
    if phone:hit("hold-hold",True)
    else:page.keyboard.down("f")
    frame(7,200)
    page.keyboard.up("f")
    assert len(state()["built"])==1, page.locator("body").inner_text()[:220]
    hit("ledger")
    view("map")
    assert "beyond the gates" in page.locator("body").inner_text().lower()
    hit("back")
    boot(3)
    view("cave")
    hit("descend",True)
    view("inside")
    assert state()["dive"]["portal"]["key"]=="1,0"
    result['errors']=errors
    (out/'mountain.json').write_text(json.dumps(result,indent=2)+'\n')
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
