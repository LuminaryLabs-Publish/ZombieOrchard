"""Render the actual site and drive its buttons and keyboard with a controlled clock.
Run tests/campaign.mjs and tests/homestead-probe.mjs with the same ORCHARD_FIXTURES."""
import os,threading,functools,json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
source=Path(os.getenv('WEB_ROOT','dist')).resolve()
out=Path(os.environ['EVIDENCE'])
out.mkdir(exist_ok=True,parents=True)
fixtures=Path(os.environ['ORCHARD_FIXTURES'])
data={'orchard.latest':[1,2,3],'orchard.preferences':{'reduced':True,'quality':os.getenv('QUALITY','high'),'music':False}}
for slot,name in enumerate(('approach','won','siege'),1):
    f=fixtures/(name+'.json')
    if f.exists(): data['zombieOrchard.2.'+str(slot)]=json.loads(f.read_text())
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(source)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
errors=[]
report={}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':int(os.getenv('WIDTH','1120')),'height':int(os.getenv('HEIGHT','690'))},has_touch=True)
    page.on('pageerror',lambda e:errors.append(str(e)[:230]))
    page.on('console',lambda m:errors.append(m.text[:230]) if m.type=='error' else None)
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url.split('/')[-1]) if r.status>=400 else None)
    page.add_init_script("""window.requestAnimationFrame=f=>{window.renderFrame=f;return 1};
        if(!localStorage.booted){for(const [k,v] of Object.entries("""+json.dumps(data)+"""))localStorage.setItem(k,JSON.stringify(v));localStorage.booted=true;}""")
    page.set_default_timeout(120000)
    def boot():
        page.goto(url,timeout=240000)
        page.wait_for_function('window.GameHost || !document.querySelector("#error-panel").hidden',polling=100,timeout=240000)
        assert page.evaluate('!!window.GameHost'),errors
        page.evaluate('document.fonts.ready')
    def frame(n=1):
        for i in range(n):page.evaluate("()=>{window.t=(window.t||performance.now())+205; renderFrame(t)}")
    def state():return page.evaluate('GameHost.getState()["active-session"]')
    def click(action):
        btn=page.locator('[data-act="'+action+'"]')
        assert btn.count()==1 and btn.is_enabled(),(action,page.locator("body").inner_text()[:350],errors)
        btn.scroll_into_view_if_needed()
        b=btn.bounding_box()
        assert b,action
        x=b['x']+b['width']/2
        y=b['y']+b['height']/2
        assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("button")?.dataset.act',[x,y])==action,action
        page.mouse.click(x,y)
    def snap(name):
        frame()
        page.screenshot(path=str(out/(name+'.png')),timeout=240000)
        s=state()
        assert not errors,errors
        report[name]=dict(day=s['day'],phase=s['phase'],z=round(s['player']['z'],3),pests=len(s['pests']),ward=s.get('ward'),triangles=page.evaluate('GameHost.stats().triangles'))
        print(name,report[name],flush=True)
    boot()
    if os.getenv('SIEGE_ONLY'):
        assert 'zombieOrchard.2.3' in data
        click('saves');click('load-3');snap('siege')
        assert state()['endless'] and state()['phase']=='night' and len(state()['pests'])>5
        page.set_viewport_size({'width':390,'height':780});snap('mobile')
        assert not errors,errors
        report['browser']=browser.version
        (out/'siege.json').write_text(json.dumps(report,indent=2))
        browser.close()
        server.shutdown()
        raise SystemExit(0)
    click('load-1')
    snap("approach")
    page.keyboard.down('w');frame(3);page.keyboard.up('w')
    snap("door")
    page.set_viewport_size({'width':390,'height':780})
    snap("portrait")
    page.set_viewport_size({'width':int(os.getenv('WIDTH','1120')),'height':int(os.getenv('HEIGHT','690'))})
    click('interrupt');click('title');click('saves');click('load-2');frame(2)
    assert state()['ended']=='won',errors
    snap("victory")
    if not os.getenv('BASELINE'):
        # Reopen the settled result before choosing how to continue.
        boot();click('load-2');frame()
        assert state()['ended']=='won'
        click('stay');frame()
        assert state()['day']==6 and state()['endless']
        click('ledger');snap('map');click('inventory');click('exchange');click('trade-ward');click('back')
        assert state()['ward']==3
        click('dusk');frame(3);snap("watch")
        click("interrupt");click("save");click("title")
        boot();click('load-2');frame()
        assert state()['ward']==3 and state()['phase']=='night' and state()['endless']
        if 'zombieOrchard.2.3' in data:
            click("interrupt");click("title");click("saves");click("load-3");snap("siege")
            page.set_viewport_size({'width':390,'height':780});snap("mobile")
    assert not errors,errors
    report['browser']=browser.version
    (out/'play.json').write_text(json.dumps(report,indent=2))
    browser.close()
server.shutdown()
