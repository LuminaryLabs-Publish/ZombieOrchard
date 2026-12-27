"""Open the actual Nexus authoring bench and record synchronized views."""
from pathlib import Path
import base64, functools, json, os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(os.environ["EVIDENCE"])
out.mkdir(exist_ok=True, parents=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

host = ThreadingHTTPServer(("127.0.0.1",0), functools.partial(Quiet,directory=str(root)))
threading.Thread(target=host.serve_forever,daemon=True).start()
errors, results = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle",
        "--use-angle=swiftshader", "--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width": 840, "height": 530})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
    page.goto(f"http://127.0.0.1:{host.server_port}/tools/workshop.html",wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("!!document.querySelector('#report').innerText",timeout=120000)
    page.add_style_tag(content="main {width:300px;height:300px}")
    def sheet(label, family, poses, views, weather="Day", index=15, mode="Final"):
        # Capture real WebGL canvas pixels into a contact sheet at each pose.
        result=page.evaluate("""async ([family,index,poses,views,weather,mode])=>{
          const $=id=>document.getElementById(id), stage=$('stage');
          const set=(id,value,event='change')=>{const el=$(id);
            if(el.type==='checkbox')el.checked=!!value;else el.value=value;
            el.dispatchEvent(new Event(event));};
          set('family',family);
          set('index',index);
          set('pose','Rest');
          set('weather',weather);
          set('pass',mode);
          const board=document.createElement('canvas');
          board.width=300*views.length;board.height=322*poses.length;
          const ctx=board.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#1d241d';ctx.fillRect(0,0,board.width,board.height);
          ctx.font='13px monospace';ctx.fillStyle='#ffebbc';
          for(let [r,[name,time]] of poses.entries()){
            if (name==='Flooded'||name==='Bridged'){
              set('flood',name==='Flooded');set('farm',r===2);
            } else if(name==='Albedo'||name==='Roughness'||name==='Normals'||name==='Metalness'||name==='Final') set('pass',name);
            else set('pose',name);
            set('clock',time,'input');
            for(let [c,angle] of views.entries()){
              set('camera',angle);
              const image=new Image();
              image.src=stage.toDataURL('image/png');
              await image.decode();
              ctx.drawImage(image,300*c,322*r,300,300);
              await new Promise(resolve=>requestAnimationFrame(resolve));
              ctx.fillText(name+' '+time+'s • '+angle,c*300+8,r*322+316);
            }
          }
          return {name:$('signature').innerText, model:$('info').innerText, png:board.toDataURL().split(',')[1]};
        }""",[family,index,poses,views,weather,mode])
        (out/(label+".png")).write_bytes(base64.b64decode(result.pop('png')))
        results.append(dict(**result,label=label,views=views,poses=poses,weather=weather))
        print(label, len(poses)*len(views), flush=True)
        assert not errors, errors
    views=["Front","Left","Rear","Play"]
    sheet("keeper-gait","keeper",[["Walk",2.17],["Walk",2.25],["Walk",2.36],["Sprint",2.1]],views)
    sheet("keeper-action","keeper",[["Harvest",.5],["Repair",.5],["Wade",.27],["Attack",.5]],views)
    sheet("walker-gait","walker",[["Walk",.24],["Attack",.45],["Injury",.5]],views,"Dusk")
    sheet("keeper-finish","keeper",[[k,0] for k in ["Final","Albedo","Normals","Roughness","Metalness"]],["Front","Three-quarter"])
    page.locator('#seed').fill("62336")
    page.locator('#site').select_option("Riverbend")
    page.wait_for_function("document.querySelector('#stage').dataset.farm==='62336/1'")
    sheet("crossing","ford",[["Flooded",0],["Bridged",0],["Bridged",1]],["Top","Three-quarter","Play"],"Rain",6)
    browser.close()
host.shutdown()
assert not errors,errors
(out/"workshop.json").write_text(json.dumps(results,indent=2))
