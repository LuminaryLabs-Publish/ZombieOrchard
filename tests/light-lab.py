"""Inspect the approved workshop pair at a fixed exposure in four lighting rigs."""
import os,json
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
out=Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True,parents=True)
with ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory="dist")) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox","--disable-gpu-watchdog","--disable-dev-shm-usage"])
    page=browser.new_page(viewport={"width":576,"height":384})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda e:errors.append(e.text) if e.type=="error" else None)
    page.route("**/lab.html",lambda route:route.fulfill(content_type="text/html",body="<body style='margin:0'></body>"))
    page.goto(f"http://127.0.0.1:{host.server_port}/lab.html")
    page.evaluate("""async()=>{
      const T=await import("./src/vendor/three.js"),
        {workshop}=await import("./src/art/workshop.js"),
        {pose}=await import("./src/art/figures.js"),
        {setGarmentWeather}=await import("./src/art/actorSurface.js"),
        {setFarmAtmosphere}=await import("./src/art/scenery.js"),
        {createOrchardGame}=await import("./src/game.js");
      const clock={value:6,wet:{value:0}},studio=workshop(clock);
      const game=await createOrchardGame({studio,fx:false,verify:true});
      const plan=game.product.light;
      const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      render.setSize(576,384);
      document.body.append(render.domElement);
      render.toneMapping=T.ACESFilmicToneMapping;
      const stage=new T.Scene(),lens=new T.OrthographicCamera(-1.56,1.56,1.04,-1.04,.01,48);
      stage.background=new T.Color(0x5d6264);
      const actor=studio.copy("keeper"+plan.approval.keeper),barn=studio.copy("barn"+plan.approval.barn);
      barn.position.set(0,0,-6.14);
      barn.scale.setScalar(1.22);
      const sky=new T.HemisphereLight(0xffffff,0x837661,1.5),
        key=new T.DirectionalLight(0xffe2b3,2.4),lamp=new T.PointLight(0xffab51,0,6);
      key.position.set(-3,5,3);lamp.position.set(1.35,2.28,.83);
      stage.add(actor,barn,sky,key,lamp);
      window.lightView=(i)=>{
        const [white,strength,direct,glow,wet]=[
          [0xffffff,1.64,2.1,0,0],[0xffdcac,1.22,1.7,5.6,.22],
          [0xb8c6e2,1.1,1.13,1,.96],[0x7086bb,.85,.31,7.5,.48]
        ][i%4];
        clock.wet.value=wet;setGarmentWeather(wet);setFarmAtmosphere(6,wet);
        sky.color.set(white);sky.intensity=strength;key.color.set(white);
        key.intensity=direct;lamp.intensity=glow;
        for(const side of [-1,1])barn.getObjectByName('door'+side).rotation.y=(i%4===1?1:0)*side*plan.door.angle;
        lens.position.set(i<4?1.28:-.15,1.53,i<4?4.1:-1.18);lens.lookAt(0,1.03,0);
        pose(actor,{time:6,distance:1.2,blend:.2,tool:"axe"});
        render.render(stage,lens);
        return {wet,calls:render.info.render.calls,triangles:render.info.render.triangles};
      };
    }""")
    report=[]
    for i in range(8):
        report.append(page.evaluate("i=>lightView(i)",i))
        page.screenshot(path=str(out/f"light-{i}.jpg"),quality=92,timeout=180000)
        assert report[i]["triangles"]>9000
        assert not errors,errors
    (out/"lighting.json").write_text(json.dumps(report,indent=2)+"\n")
    browser.close()
    host.shutdown()
