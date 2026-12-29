"""Verify module loading and transferred buffers on an actual browser worker."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory="dist")) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--no-sandbox"])
    page = browser.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.route("**/probe.html", lambda route: route.fulfill(content_type="text/html", body="<title>Worker probe</title>"))
    page.goto(f"http://127.0.0.1:{server.server_port}/probe.html")
    result = page.evaluate("""async () => {
      const {survey} = await import('./src/orchard/frontier.js');
      const {terrainGrid} = await import('./src/renderer/terrain-grid.js');
      const worker = new Worker('./src/renderer/terrain-worker.js',{type:'module'});
      let checked=0, buffers=0, bytes=0;
      for (const [seed,i,j] of [[9182,1,0],[917,0,-1],[502,-3,4],[292,75,-41]]) {
        const plot=survey(seed,i,j);
        const reply=new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('terrain worker timeout')),30000);
          worker.onmessage=e=>{clearTimeout(timer);resolve(e.data)};
          worker.onerror=e=>reject(Error(e.message));
        });
        worker.postMessage({id:checked,plot});
        const ref=terrainGrid(plot), {id,key,grid}=await reply;
        if(key!==plot.key || id!==checked)throw Error('wrong survey');
        for(const [name,source] of Object.entries(ref)){
          const a=new Uint8Array(source.buffer),b=new Uint8Array(grid[name].buffer);
          if(b.length!==a.length||a.some((v,k)=>v!==b[k]))throw Error('worker drift '+name);
          buffers++;bytes+=a.length;
        }
        checked++;
      }
      worker.terminate();
      return {checked,buffers,bytes}
    }""")
    assert result['checked'] == 4 and result['buffers'] == 24
    assert not any(url.endswith("/vendor/nexus.js") for url in requests)
    print(json.dumps(result))
    browser.close()
    server.shutdown()
