import * as T from "../vendor/three.js";
import {ramp} from "../orchard/first-light.js";

// Both cameras see the live scene. At the last frame their frusta, target,
// projection and distance are identical, including the current idle zoom.
export function dawnCamera(plan){
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,150);
  const at=new T.Vector3(),mix=T.MathUtils.lerp;
  return function frame(open,beat,play,focus,aspect,ground){
    const t=open.elapsed, r=beat.rest, lens=plan.lens;
    const approach=ramp(t,0,3.65),near=ramp(t,2.95,6.67);
    const curve=([a,b,c])=>mix(mix(a,b,approach),c,near);
    const aim=curve([2.38,1.42,1.28]);
    at.set(open.porch.x,ground+aim,beat.player.z-.33*(1-approach)).lerp(focus,r);

    const yaw=curve(lens.azimuth)*(1-r),d=mix(curve([6.2,4.9,3.8]),36,r);
    const safe=Math.max(curve(lens.span),curve([4.3,2.75,1.42])/aspect);
    const half=mix(safe*.5,play.top/play.zoom,r);
    // Keep the bottom of the near plane above the path on tall phones.
    // Solving for pitch avoids exposing the underside of the apron.
    const floor=Math.atan2(half,d-.1)+Math.asin((.34-at.y)/Math.hypot(half,d-.1));
    const angle=Math.max(floor,mix(curve(lens.angles),Math.asin((play.position.y-focus.y)/36),r));
    camera.position.set(Math.sin(yaw)*Math.cos(angle),Math.sin(angle),
      Math.cos(yaw)*Math.cos(angle)).multiplyScalar(d).add(at);
    camera.lookAt(at);
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
    camera.updateProjectionMatrix();
    return camera;
  };
}
