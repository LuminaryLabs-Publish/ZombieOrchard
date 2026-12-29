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

// A single small point buffer catches the doorway light. Its phase is a
// function of shot time, so skipping, losing focus or pausing cannot emit
// deferred bursts into play. The final grains settle before control returns.
export function chaff(scene,plan,map,wind){
  const count=plan.yard.dust;
  const geometry=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(3*count),3);
  geometry.setAttribute("position",points);
  const mat=new T.PointsMaterial({color:0xffcc75,transparent:true,map,
    blending:T.AdditiveBlending,depthWrite:false,size:.054,opacity:0});
  const cloud=new T.Points(geometry,mat);
  cloud.frustumCulled=false;
  cloud.visible=false;
  scene.add(cloud);
  const beats=plan.cut.cues.filter(c=>c[1]==="step").map(c=>c[0]);
  return (open,beat)=>{
    cloud.visible=!!open&&open.elapsed>1.55&&!beat.rest;
    if(!cloud.visible)return;
    const t=open.elapsed;
    mat.opacity=.55*ramp(t,1.55,3)*(1-ramp(t,5.2,7.05));
    for(let i=0;i<count;i++){
      const id=i*13.764,a=id+t*.7;
      let x,y,z;
      if(i<count/2){
        const age=Math.max(0,t-beats[i%beats.length]);
        const life=Math.min(1,age/.63);
        x=(.18+age*.3)*Math.sin(id);
        z=beat.player.z-.52*age+.16*Math.cos(id);
        y=age>0&&life<1 ? .013+Math.sin(life*Math.PI)*(.042+.04*Math.sin(id)):-1;
      }else{
        x=1.32*Math.sin(id)+.18*Math.cos(a)+wind[0]*.09*t;
        y=1.26+1.04*Math.cos(id*1.45)+.17*Math.sin(a);
        z=open.porch.z+1.6+.69*Math.sin(a*.8)+wind[1]*.09*t;
      }
      points.setXYZ(i,x+open.porch.x,y,z);
    }
    points.needsUpdate=true;
  };
}
