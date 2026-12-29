// Opt-in via ?fps=1. The normal play loop has no diagnostic GL work.
// Count submitted frames up to the most recent completed GPU fence, leaving
// the render queue asynchronous. p95 describes unmodified wall intervals.
export function frameMeter(canvas, game) {
  const gl = canvas.getContext("webgl2");
  const target = game.product.light.release;
  const coarse = matchMedia("(pointer: coarse)");
  const label = document.createElement("div");
  label.id = "frame-meter";
  label.setAttribute("aria-hidden","true");
  label.style.cssText = [
    "position:fixed","z-index:100","pointer-events:none","white-space:nowrap",
    "bottom:max(3px,env(safe-area-inset-bottom))","left:50%","transform:translateX(-50%)",
    "color:#f9efc8","background:#10150ee6","font:12px/16px monospace",
    "padding:0 6px","border-radius:3px",
  ].join(";");
  label.hidden = true;
  document.body.append(label);
  let pending, scene="", frames=0, finished=0, prior=0, last=0, since=0, goal=0;
  const intervals=[];
  function reset() {
    if(pending && !gl.isContextLost())gl.deleteSync(pending.fence);
    pending=null;
    scene="";
    frames=finished=prior=intervals.length=0;
    label.hidden=true;
  }
  document.addEventListener("visibilitychange",reset);
  window.addEventListener("resize",reset);
  return drawn => {
    if(!drawn || document.hidden || game.route!=="active-session" || gl.isContextLost()){
      if(scene)reset();
      return;
    }
    const state=game.view();
    const section=game.opening?"First Light":state.dive?"Dungeon":state.phase==="night"?"Night":"Day";
    const now=performance.now();
    if(section!==scene){
      reset();
      scene=section;
      goal=coarse.matches && Math.min(canvas.clientWidth,canvas.clientHeight)<=1024
        ? target.mobile : target.desktop;
      label.hidden=false;
      label.textContent=scene+" · Measuring…";
      last=since=now;
    }else{
      intervals.push(now-last);
      last=now;
    }
    if(pending){
      const status=gl.clientWaitSync(pending.fence,0,0);
      if(status===gl.WAIT_FAILED){reset();return;}
      if(status!==gl.TIMEOUT_EXPIRED){
        finished=pending.frame;
        gl.deleteSync(pending.fence);
        pending=null;
      }
    }
    if(now-since>=2000 && intervals.length){
      intervals.sort((a,b)=>a-b);
      const p95=intervals[Math.ceil(.95*intervals.length)-1];
      label.textContent=scene+" · "+(1000*(finished-prior)/(now-since)).toFixed(1)+"/"+goal+
        " fps · p95 "+Math.round(p95)+" ms";
      intervals.length=0;
      prior=finished;
      since=now;
    }
    frames++;
    if(!pending){
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence)pending={frame:frames,fence};
    }
  };
}
