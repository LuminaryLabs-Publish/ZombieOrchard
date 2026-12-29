import * as T from "../vendor/three.js";
import {pack} from "../orchard/cohesion.js";

// Orthographic bake of the little brass rings. Shared between all books,
// including the underground one, without a second WebGL context.
let stamp;
function ring(){
  if(stamp)return stamp;
  const tile=document.createElement("canvas");
  tile.width=104;tile.height=72;
  const ctx=tile.getContext("2d"),mesh=new T.TorusGeometry(15,2.7,8,40);
  mesh.rotateX(1.08);mesh.rotateZ(-.21);
  const lamp=new T.Vector3(-.38,.62,.71).normalize(),tris=[];
  const {position,normal}=mesh.attributes;
  for(let i=0;i<mesh.index.count;i+=3){
    const ids=[0,1,2].map(k=>mesh.index.getX(i+k));
    const face=ids.map(k=>new T.Vector3().fromBufferAttribute(position,k));
    const n=ids.reduce((n,k)=>n.add(new T.Vector3().fromBufferAttribute(normal,k)),new T.Vector3()).normalize();
    if(n.z<=0)continue;
    const light=Math.max(0,n.dot(lamp));
    tris.push({face,z:face.reduce((v,p)=>v+p.z,0),color:"#"+new T.Color(pack.craft.wax)
      .multiplyScalar(.18+light*.86+Math.pow(light,8)).getHexString()});
  }
  mesh.dispose();
  ctx.translate(51,36);ctx.scale(2.5,-2.5);
  for(const {face,color} of tris.sort((a,b)=>a.z-b.z)){
    ctx.beginPath();face.forEach(v=>ctx.lineTo(v.x,v.y));ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=.38;ctx.fill();ctx.stroke();
  }
  return stamp=tile;
}
export function bindBook(el,opts){
  if(!el||opts.contrast)return;
  const strip=document.createElement("div");
  strip.className="sewn";strip.setAttribute("aria-hidden","true");
  const tile=ring();
  for(let i=0;i<pack.book.stitches;i++){
    const node=tile.cloneNode();
    node.getContext("2d").drawImage(tile,0,0);strip.append(node);
  }
  el.append(strip);
  if(!opts.reduced&&opts.quality==="high")el.classList.add("bound");
  el.querySelectorAll("nav.tabs button").forEach((b,i)=>{
    if(pack.book.ribbons[i])b.style.setProperty("--binding",pack.book.ribbons[i]);
  });
}
