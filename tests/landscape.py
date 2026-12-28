"""Inspect the same farm from survey, route, foot and play cameras.
Set ORCHARD_FIXTURES to the journey captures and EVIDENCE to a fresh directory.
The handler adds a camera and collision display only to the local test response.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import base64,os,json,hashlib,functools
root=Path(__file__).resolve().parents[1]
out=Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True,parents=True)
ford=json.loads((Path(os.environ["ORCHARD_FIXTURES"])/"ford.json").read_text())
assert ford["generator"]==4 and ford["itinerary"][0]["kind"]=="ford" and ford["seed"]==62336
class Serve(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path!="/":
            return super().do_GET()
        page=b'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas id="field"></canvas>'
        self.send_response(200)
        self.send_header("Content-type","text/html")
        self.end_headers()
        self.wfile.write(page)
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Serve,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()

def view(route):
    original=(root/"src/renderer/world.js").read_text()
    marker="const active = isTitle ? menuCam : cam;"
    assert marker in original
    override="""
    let active = isTitle ? menuCam : cam;
    const shot=window.inspectField;
    if(shot){
      const a=canvas.width/canvas.height;
      const [x,y,z,tx,ty,tz,half]=shot;
      active=half?new T.OrthographicCamera(-half*a,half*a,half,-half,.05,180):
                  new T.PerspectiveCamera(53,a,.06,165);
      active.position.set(x,y,z);
      if(half)active.up.set(0,0,-1);
      active.lookAt(tx,ty,tz);
      if(shot[7]){
        const overlay=new T.Group();
        const road=new T.LineBasicMaterial({color:0xffe46b,depthTest:false,transparent:true});
        const trunk=new T.LineBasicMaterial({color:0xe3512e,depthTest:false,transparent:true});
        const line=(points,pen)=>{
          const wire=new T.Line(new T.BufferGeometry().setFromPoints(
            points.map(([x,z])=>new T.Vector3(x,.5,z))),pen);
          wire.renderOrder=810;
          overlay.add(wire);
        };
        for(const route of estate.routes)line(route.points,road);
        for(const tree of estate.trees)line(Array.from({length:21},
          (_,i)=>[tree.x+.53*Math.cos(i*Math.PI/10),tree.z+.53*Math.sin(i*Math.PI/10)]),trunk);
        scene.add(overlay);window.removeOverlay=()=>scene.remove(overlay);
      }
    }
    """
    route.fulfill(body=original.replace(marker,override),content_type="text/javascript")
shots={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--num-raster-threads=2','--disable-background-networking'])
    page=b.new_page(viewport={"width":800,"height":500})
    page.route("**/src/renderer/world.js",view)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda e:errors.append(e.text) if e.type=='error' else None)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate("""async ([ford,tier])=>{
       const {createOrchardGame}=await import('/src/game.js'),{workshop}=await import('/src/art/workshop.js'),{createWorld}=await import('/src/renderer/world.js');
       const clock={value:0,wet:{value:0}}, studio=workshop(clock);
       localStorage.setItem('zombieOrchard.2.2', JSON.stringify(ford));
       const game=window.game=await createOrchardGame({studio,storage:localStorage,verify:true});
       game.settings.quality=tier;
       if(!game.act('start',{seed:62335,plot:1,mode:'gentle'}))throw Error('start');
       const world=createWorld(document.getElementById('field'),game,studio,clock);
       window.take=shot=>{
         window.removeOverlay?.();
         window.inspectField=shot;
         world.draw(1/60);
         return document.getElementById('field').toDataURL('image/png').split(',')[1];
       };
    }""",[ford,os.getenv("QUALITY","high")])
    def frame(name,pose=None):
        raw=base64.b64decode(page.evaluate('pose=>take(pose)',pose))
        assert len(raw)>10000 and not errors,errors
        (out/(name+".png")).write_bytes(raw)
        shots[name]={"quality":os.getenv("QUALITY","high"),"pose":pose or "play","sha256":hashlib.sha256(raw).hexdigest()}
        print(name,len(raw),flush=True)
    frame("first-harvest")
    frame("survey",[0,48,0,0,0,0,17])
    frame("clearance",[0,48,0,0,0,0,17,True])
    for gate,x,z in [("north",0,-14),("south",0,14),("east",18,0),("west",-18,0)]:
        frame(gate,[x,1.65,z,0,1.28,0,0])
    frame("threshold",[0,1.44,-10,0,2,-18,0])
    assert page.evaluate("game.act('title') && game.act('load',2)")
    frame("rain")
    frame("water",[-6.7,1.57,2.9,-4,.58,0,0])
    assert page.evaluate("game.act('event','use')&&game.view().bridge")
    frame("deck",[-6.7,1.57,2.9,-4,.58,0,0])
    frame("profile",[-4,.51,3.1,-4,.17,0,0])
    assert page.evaluate("game.act('title') && game.act('load',2)&&game.view().bridge")
    frame("reopened")
    assert page.evaluate("game.act('dusk')")
    page.evaluate("for(let i=0;i<95;i++)game.step(1/30,{})")
    # Capture settled light instead of the very first dusk transition frame.
    page.evaluate("game.settings.reduced=true")
    frame("night")
    assert len(set(s["sha256"] for s in shots.values()))==len(shots)
    (out/"angles.json").write_text(json.dumps(shots,indent=2))
    b.close()
server.shutdown()
