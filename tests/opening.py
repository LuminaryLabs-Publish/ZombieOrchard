"""Check the entrance on a fresh profile with automatic and manual collection."""
import json,os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
host=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=host.serve_forever,daemon=True).start()
out=Path(os.environ['EVIDENCE'])
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 report=[]
 for w,h,auto in [(960,580,True),(390,844,False)]:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu-watchdog','--num-raster-threads=2','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
  page=browser.new_page(viewport={'width':w,'height':h},has_touch=True)
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.on('console',lambda e: errors.append(e.text) if e.type=='error' else None)
  page.add_init_script("""window.requestAnimationFrame=f=>{window.next=f;return 1};
  window.step=()=>{window.ms=(window.ms||performance.now())+200;window.next(ms)}
  localStorage.setItem('orchard.preferences',JSON.stringify({auto:"""+json.dumps(auto)+"""}))""")
  page.goto(f'http://127.0.0.1:{host.server_port}/dist/')
  page.wait_for_function('!!window.GameHost',polling=150,timeout=90000)
  def button(key):
   r=page.locator('[data-act="'+key+'"]').bounding_box()
   return r['x']+r['width']/2,r['y']+r['height']/2
  page.mouse.click(*button('instant'));page.evaluate('step()')
  if page.evaluate("!!GameHost.getState().opening"):
   page.keyboard.press("Escape");page.evaluate("step()")
  page.screenshot(path=str(out/('opening-'+str(w)+'.png')),timeout=120000)
  s="GameHost.getState()['active-session']"
  assert page.evaluate(s+".picked")==0
  if auto:
   page.keyboard.down('s');page.evaluate('step()');page.keyboard.up('s')
  else:
   assert 'tap' in page.locator('#prompt').inner_text()
   page.touchscreen.tap(*button('hold-collect'));page.evaluate('step()')
  assert page.evaluate(s+".picked")>=1
  assert not errors,errors
  report.append(dict(auto=auto,seed=page.evaluate(s+".seed"),width=w,picked=page.evaluate(s+".picked"),errors=errors))
  page.close()
  browser.close()
 print(report)
 (out/'opening.json').write_text(json.dumps(report,indent=2)+'\n')

host.shutdown()
