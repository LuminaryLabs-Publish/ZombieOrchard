import {clockHint} from "../orchard/descent.js";
import {cell,at,addr} from "../orchard/frontier.js";
import {complete,record} from "../orchard/homestead.js";

export function routeBack(s){
 const p=s.player,x=s.heart.x-p.x,z=s.heart.z-p.z;
 const meters=Math.ceil(Math.hypot(x,z)),seconds=Math.ceil((Math.abs(x)+Math.abs(z)+6)/5.25);
 const bearing=["→","↘","↓","↙","←","↖","↑","↗"][(Math.round(Math.atan2(z,x)*4/Math.PI)+8)%8];
 return {seconds,text:bearing+" "+(s.endless?"Porch":"Heart")+" "+meters+" m · ~"+seconds+"s"}
}
export function rangeMap(game,s){
 const p=s.player,a=cell(p.x),b=cell(p.z),kit=game.product.front;
 let body="";
 for(let z=-2;z<=2;z++)for(let x=-2;x<=2;x++){
   const i=x+a,j=z+b,q=kit.get(s,i,j),c=record(s,q),seen=q.home||c;
   const name=q.home?"Home":c?.owned?(complete(s,q)?"Claim":"Breach"):!seen?"":q.title;
   const ink=q.home?"#68704b":c?.owned?"#809249":seen?q.rock>.6?"#98836b":"#d1ac6b":"#282820";
   body+='<g transform="translate('+((x+2)*82)+' '+((z+2)*55)+')"><rect x="1" y="1" rx="2" width="80" height="53" fill="'+ink+'" opacity="'+(seen?1:.93)+'"/>';
   if(seen){
    body+='<text x="41" y="17" fill="#271c13">'+name+'</text>';
    body+='<text x="41" y="39" fill="#441e13">'+(c?.found?"◆ Mine":q.home?"⌂":i+" / "+j)+'</text>';
    for(const [k,path] of ["M2 2h78","M80 2v51","M80 53H2","M2 53V2"].entries()){
      const r=s.range.rails[q.rails[k].id];
      if(r)body+='<path d="'+path+'" stroke="#4d3021" stroke-width="3" '+(r==="gate"?'stroke-dasharray="20 9"':"")+'/>';
    }
   }
   body+="</g>"
 }
 const q=kit.get(s,a,b),c=record(s,q);
 return '<section class="range-map"><h3>Beyond the gates · '+a+', '+b+'</h3><svg viewBox="0 0 410 275" text-anchor="middle" role="img" aria-label="Survey of nearby plots">'+body+
  '<path fill="#a52618" stroke="white" stroke-width="1.6" transform="translate('+(205+(p.x-q.x)*2.22)+' '+(137.5+(p.z-q.z)*1.45)+')" d="M0 -8L7 5L0 2L-7 5Z"/></svg><p>'+routeBack(s).text+'</p><p>'+
  (s.clock?"Clock · "+clockHint(s)+". ":c?.found?"Mine discovered. Look for the Clock in the Market. ":"")+
  (c?.owned?"Plant apple saplings or build defenses. Check broken runs after nightfall.":"Clear the red stumps. Build four sides with at least one gate. Rotate to choose a side.")+
  '</p><p>'+Object.values(s.range.cells).filter(r=>r.owned).length+' claimed · '+Object.values(s.range.cells).filter(r=>r.found).length+' mines found</p></section>'
}
export function pocket(canvas,s){
 const g=canvas.getContext("2d"),p=s.player;
 g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,260,202);g.fillStyle="#261e15bc";g.fillRect(0,0,260,202);
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
  const i=cell(p.x)+x,j=cell(p.z)+z,c=s.range.cells[addr(i,j)];
  const u=130+(i*36-p.x)*1.55,v=101+(j*36-p.z)*1.55;
  g.fillStyle=!i&&!j?"#ffd16d":c?.owned?"#9ba750":c?"#987b4c":"#11171a";g.fillRect(u-27,v-27,54,54);
  if(c?.found){g.fillStyle="#fff";g.fillRect(u-4,v-20,8,8)}
 }
 g.fillStyle="#fa503b";g.fillRect(125,96,10,10);g.restore()
}
