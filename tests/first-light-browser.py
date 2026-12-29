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
 mode=os.getenv("MODE","wide")
 seed=int(os.getenv("SEED","9182"))
 for w,h,auto in ([(390,844,False)] if mode in ("touch","skip") else [(860,510,True)]):
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu-watchdog','--num-raster-threads=2','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
  page=browser.new_page(viewport={'width':w,'height':h},has_touch=True)
  errors=[]
  def log(e):
   errors.append(str(e))
   print(str(e)[:900])
  page.on('pageerror',log)
  page.on('console',lambda e: log(e.text) if e.type=='error' else None)
  options=dict(music=False,auto=auto,reduced=mode=="reduced",quality="high" if auto else "low")
  page.add_init_script("""window.requestAnimationFrame=f=>{window.next=f;return 1};
  window.step=()=>{window.ms=(window.ms||performance.now())+250;window.next(ms)}
  crypto.getRandomValues=arr=>arr.fill("""+str(seed)+""")
  localStorage.setItem('orchard.preferences',JSON.stringify("""+json.dumps(options)+"""))""")
  meter = os.getenv('FRAME_METER') == '1'
  page.goto(f'http://127.0.0.1:{host.server_port}/dist/' + ('?fps=1' if meter else ''))
  page.wait_for_function('!!window.GameHost || !document.getElementById("error-panel").hidden',polling=150,timeout=90000)
  def button(key):
   r=page.locator('[data-act="'+key+'"]').bounding_box()
   return r['x']+r['width']/2,r['y']+r['height']/2
  page.mouse.click(*button('instant'))
  s="GameHost.getState()['active-session']"
  def frame(t):
   row=page.evaluate('''()=>{let s=GameHost.getState(),{calls,triangles,shot,travel}=GameHost.stats()
    return {calls,triangles,shot,at:s.opening?.elapsed??null,z:travel.z,y:travel.y,frame:s['active-session'].frame}}''')
   print(t,row)
   if meter:
    label = page.locator('#frame-meter')
    assert label.is_visible()
    text = label.inner_text()
    assert text.startswith('First Light' if row['shot'] else 'Day'),text
    if 'fps' in text:
     assert '/30 fps' in text and 'p95' in text,text
     print(text,flush=True)
   else:
    assert not page.locator('#frame-meter').count()
   page.screenshot(path=str(out/(mode+'-%02d.jpg'%t)),quality=92,timeout=120000)
   report.append(row)
  assert page.evaluate(s+'.seed')==seed
  if mode=="reduced":
   assert not page.evaluate('GameHost.getState().opening')
   page.evaluate("step()")
  else:
   for tick in range(1,41):
    page.evaluate('step()')
    if tick in [1,6,10,14,20,25,31,36,39,40]:frame(tick)
    if tick<40:
     assert page.evaluate(s+".frame")==0
     shot=page.evaluate("GameHost.stats().shot")
     assert shot and shot["doors"]==2 and shot["warm"]
     if tick==25:assert shot["touch"]>.99
     if tick==12:assert shot["angle"]>1
    if tick==37:page.keyboard.down("e")
    if tick==40:page.keyboard.up("e")
    if mode=="skip" and tick==3:
     page.touchscreen.tap(*button('skip'));page.evaluate('step()');break
  frame(41)
  assert not page.evaluate('GameHost.getState().opening')
  assert page.evaluate(s+".picked")==0
  if auto:
   page.keyboard.down('s');page.evaluate('step()');page.keyboard.up('s')
  else:
   assert 'tap' in page.locator('#prompt').inner_text()
   page.touchscreen.tap(*button('hold-collect'));page.evaluate('step()')
  frame(42)
  assert page.evaluate(s+".picked")>=1
  assert not errors,errors
  report.append(dict(auto=auto,seed=page.evaluate(s+".seed"),width=w,picked=page.evaluate(s+".picked"),errors=errors))
  page.close()
  browser.close()
 (out/(mode+'.json')).write_text(json.dumps(report,indent=2)+'\n')
host.shutdown()
