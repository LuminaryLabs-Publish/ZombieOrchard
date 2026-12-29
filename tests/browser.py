"""Run from the repository after npm run build. Use CHROMIUM for a local binary.
Only the frame scheduler is controlled. All actions use the displayed interface.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json,sys,subprocess,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
root=Path(__file__).resolve().parents[1]
out=Path(os.getenv("EVIDENCE","browser-output"))
out.mkdir(parents=True,exist_ok=True)
host=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=host.serve_forever,daemon=True).start()
url=os.getenv('GAME_URL',f'http://127.0.0.1:{host.server_port}/dist/')
errors=[]
report={}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu-watchdog','--num-raster-threads=2','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1152,'height':688},has_touch=True)
 page.on('pageerror',lambda e:errors.append(str(e)[:256]))
 page.on('console',lambda m:errors.append(m.text[:260]) if m.type=='error' else None)
 page.on('response',lambda r:errors.append(str(r.status)+' '+r.url.split('/')[-1]) if r.status>=400 else None)
 page.add_init_script("""window.requestAnimationFrame=f=>{window.run=f;return 1};
 window.advanceClock=()=>{window.tm=(window.tm||performance.now())+208;window.run(window.tm)};""")
 def boot():
  page.goto(url,timeout=120000)
  page.wait_for_function('window.GameHost || !document.querySelector("#error-panel").hidden',polling=100,timeout=120000)
  assert page.evaluate('!!window.GameHost'),errors
  page.evaluate('document.fonts.ready')
 def frame(n=1):
  for i in range(n):page.evaluate('advanceClock()')
 def state():
  return page.evaluate('GameHost.getState()["active-session"]')
 def route(name):
  assert page.evaluate('GameHost.getState()["interface-composition"].active')==name
  assert page.evaluate("document.querySelector('#error-panel').hidden"),errors
 def click(a):
  target=page.locator('[data-act="'+a+'"]')
  assert target.count()==1 and target.is_enabled(),a
  target.scroll_into_view_if_needed()
  box=target.bounding_box()
  assert box,a
  x,y=box['x']+box['width']/2,box['y']+box['height']/2
  assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest("button")?.dataset.act',[x,y])==a,a
  page.mouse.click(x,y)
 def proof(name):
  frame();page.wait_for_timeout(80)
  page.screenshot(path=str(out/(name+'.png')),timeout=90000)
  report[name]=page.evaluate('GameHost.stats()')
  assert report[name]['triangles']>1000
  travel=report[name]['travel']
  if name in ('day','ford','bridge'):
   assert travel['visibleFruit'] > 0 and travel['visibleFruit'] <= len(state()['fruit'])
  if name=='title':assert travel['particles']==travel['visibleFruit']==0
  print('Captured',name,flush=True)
 focus=os.environ.get("FOCUS")
 if focus:
  base=Path(os.environ["ORCHARD_FIXTURES"])
  def fixture(k):return json.loads((base/(k+'.json')).read_text())
  saves={'orchard.valley.1':fixture('restored'),'orchard.latest':[1,2,3],'orchard.preferences':{'quality':'low','reduced':focus=='frost'}}
  for i,f in enumerate([focus,'won','heart']):saves['zombieOrchard.2.'+str(i+1)]=fixture(f)
  page.add_init_script("for(const [key,value] of Object.entries("+json.dumps(saves)+"))localStorage.setItem(key,JSON.stringify(value))")
  page.set_viewport_size({'width':760,'height':480})
  boot();route('entry');frame()
  assert page.evaluate('GameHost.stats().models')<65
  assert page.evaluate('GameHost.stats().travel.particles')==0
  report['entry']=page.evaluate('GameHost.stats()')
  original=page.evaluate("localStorage.getItem('zombieOrchard.2.1')")
  click('instant');route('run-setup');click('start');route('run-setup')
  assert page.evaluate("localStorage.getItem('zombieOrchard.2.1')")==original
  click('back');click('load-1');route('active-session')
  proof(focus);prior=state();idx=prior['day']-2
  if focus=='rescue':page.keyboard.press('f')
  else:click('event-'+focus)
  assert state()['solved'][idx]==focus
  if focus=='ford':proof('bridge')
  click('interrupt');click('journal');route('journal')
  assert '18 / 18' in page.locator('.valley').inner_text()
  if focus=='ford':proof('restored')
  click('tab-1');click('tab-2');click('tab-3');click('tab-0')
  click('back');route('interrupt');click('title');click('saves');click('load-1')
  assert state()['solved'][idx]==focus
  report['tested']=['full plot protection','field action '+focus,'action persisted','all journal tabs','restored map','audio decode']
 else:
  boot();route('entry');proof('title')
  click('settings');route('preferences');click('toggle-contrast');click('toggle-contrast');click('back')
  click('instant');route('active-session');frame();click('skip');frame();click('interrupt');click('title');click('instant');route('active-session');proof('day')
  assert page.evaluate('GameHost.capabilities().includes("runtime-sequence-kit")')
  page.keyboard.down('s');frame();page.keyboard.up('s');assert state()['picked']>0;frame()
  page.keyboard.down('d');frame(2);page.keyboard.up('d')
  assert state()['player']['x']>1
  page.keyboard.press('Space');frame();assert state()['player']['cool']>0
  page.keyboard.press('Escape');route('interrupt');saved=state();frame();assert state()==saved
  click('settings');click('quality');click('back');click('save');click('title')
  boot();click('load-2');route('active-session');assert state()==saved
  click('ledger');route('ledger');click('inventory');click('exchange');click('trade-axe');assert state()['tool']=='axe';click('back')
  for a in ['knowledge','inventory','roster','construction']:
   click('ledger');route('ledger');
   if a in ['knowledge','roster']:click('inventory' if a=='knowledge' else 'construction')
   click(a);route(a);before=state();frame();assert state()==before;click('back')
  click('dusk');frame(4);proof('night');assert len(state()['pests'])>=1
  e=state()['pests'][0]
  assert [e['x']>13,e['z']>9,e['x']< -13,e['z']< -9][state()['gate']]
  report['gateMatchesSpawn']=True
  page.set_viewport_size({'width':390,'height':844});proof('compact')
  pad=page.locator('#stick').bounding_box();assert pad
  x,y=pad['x']+pad['width']/2,pad['y']+pad['height']/2
  client=page.context.new_cdp_session(page)
  def touch(event,points):client.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
  before=state()['player']['x'];touch('touchStart',[{'x':x,'y':y}]);touch('touchMove',[{'x':x-33,'y':y}]);frame(2);touch('touchEnd',[])
  assert state()['player']['x']<before
  for w,h in [(568,320),(320,568)]:
   page.set_viewport_size({'width':w,'height':h})
   frame()
   assert page.evaluate("""()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>{let r=b.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b})"""),(w,h)
   proof('view-'+str(w))
  page.set_viewport_size({'width':390,'height':844})
  click('interrupt');click('title');proof('portrait')
  page.set_viewport_size({'width':984,'height':640})
  # Reopen the unedited simulation state from the frame before each outcome.
  if os.getenv('ORCHARD_FIXTURES'):
   for ending in ['won','heart']:
    data=json.loads((Path(os.environ['ORCHARD_FIXTURES'])/(ending+'.json')).read_text())
    assert data and not data['ended']
    page.evaluate("value=>{localStorage.setItem('zombieOrchard.2.3',JSON.stringify(value));localStorage.setItem('orchard.latest','[3,2,1]')}",data)
    boot();click('load-3');route('active-session');frame(2)
    route('outcome');assert state()['ended']==ending
    proof(ending);finished=state();click('journal');route('journal');proof('valley-'+ending);click('tab-1');click('tab-2');click('tab-3');click('tab-0');click('back');click('retry');route('active-session');assert state()['day']==1 and state()['kills']==0
    assert state()['practice'] and state()['seed']==finished['seed'] and state()['itinerary']==finished['itinerary']
    frame();click('interrupt');click('title')
   report['outcomes']=['victory and retry','heart defeat and retry']
 report['sound']=page.evaluate("""async()=>{const context=new AudioContext();const durations=[];
 for(const file of ['day','night']){const r=await fetch('./src/audio/'+file+'.mp3');const buf=await context.decodeAudioData(await r.arrayBuffer());durations.push(+buf.duration.toFixed(2))}await context.close();return durations}""")
 assert all(31.9<=d<=32.1 for d in report['sound'])
 if not focus:report['tested']=['render','keyboard','touch','settings','pause','reload plot 2','store','tool','menus','night wave','mobile','audio decode']
 report['errors']=errors
 report['browser']=browser.version
 if not focus:report['compactViewports']=[[390,844],[568,320],[320,568]]
 browser.close()
host.shutdown()
print(json.dumps(report))
(out/'browser.json').write_text(json.dumps(report,indent=2)+'\n')
assert not errors,errors
