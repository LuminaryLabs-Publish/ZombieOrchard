import assert from "node:assert/strict";
import {createOrchardGame} from "../src/game.js";
import {workshop,measure} from "../src/art/workshop.js";
import {pose} from "../src/art/figures.js";
import {detailBand} from "../src/art/relief.js";
import {Box3,Vector3,SRGBColorSpace,NoColorSpace} from "../src/vendor/three.js";
import {angles} from "../tools/inspection/gate.mjs";

const studio=workshop({value:0});
const {product:p}=await createOrchardGame({studio,fx:false,verify:true});
const {approval,review,lod}=p.light;
assert.deepEqual(review.views,Object.keys(angles));
const records=[],doors=[],families={},textures=new Set(),gap=new Vector3();
let slots=0,rigs=0,contacts=0,draws=0;
for(const [key,{id,index,family}] of Object.entries(p.manifest)){
  const model=studio.copy(key);
  const before=slots;
  model.traverse(m=>{
    if(!m.isMesh)return;
    draws++;
    const g=m.geometry,mat=m.material;
    if(!mat.isMeshStandardMaterial){
      assert(mat.isMeshBasicMaterial && /light|lamp/i.test(m.name+" "+mat.name),key+" bypass");
      return;
    }
    assert(g.attributes.uv && g.attributes.uv.array.every(Number.isFinite),key+" UV");
    for(const k of ["map","normalMap","roughnessMap","metalnessMap","aoMap"]){
      const t=mat[k];
      assert(t?.image?.width>0&&t.image.height>0,key+" / "+m.name+" / "+k);
      if(k!=="map")assert.equal(t.colorSpace,NoColorSpace);
      else if(family==="actor")assert.equal(t.colorSpace,SRGBColorSpace);
      if(t.channel===1)assert(g.attributes.uv1);
      textures.add(t.uuid);
    }
    slots++;
  });
  assert(slots>before,key+" unbound");
  families[id]=(families[id]??0)+1;
  if(id==="keeper"&&index===approval.keeper || id==="barn"&&index===approval.barn)
    assert.equal(measure(model).stamp,(approval.relit??approval.pilot)[id],"reopen pilot for "+id);
  if(family==="actor"){
    const other=studio.copy(key);
    assert.notEqual(model.getObjectByName("head"),other.getObjectByName("head"));
    const bind=other.getObjectByName("head").quaternion.clone();
    for(const [action,t] of [["",0],["harvest",.32],["repair",.49],["build",.51],["clear",.68],["carry",.65],["attack",.33],["hurt",.5]]){
      pose(model,{action,actionT:t,time:t,distance:t,speed:5,blend:action?0:1,ground:()=>0,attack:action==="attack"?t:0,hurt:action==="hurt"?1:0});
      for(const b of model.getObjectByName("actor-surface").skeleton.bones)
        assert(b.matrixWorld.elements.every(Number.isFinite),key);
    }
    assert(other.getObjectByName("head").quaternion.equals(bind));
    if(id==="keeper"){
      pose(model,{time:6,touch:1,distance:2.4});
      const pos=name=>model.getObjectByName(name).getWorldPosition(new Vector3());
      assert(pos("fingertips").distanceTo(pos("brim"))<.006,key);
      pose(model,{time:3.4,distance:1,speed:1.4,blend:1});
      const box=new Box3().setFromObject(model,true);
      records.push({key,height:box.max.y,half:Math.max(-box.min.x,box.max.x)});
      contacts++;
    }
    model.getObjectByName("actor-surface").skeleton.dispose();
    other.getObjectByName("actor-surface").skeleton.dispose();
    rigs++;
  }else if(id==="barn"){
    let clear=Infinity;
    for(const sign of [-1,1]){
      const leaf=model.getObjectByName("door"+sign);
      leaf.rotation.y=sign*p.light.door.angle;
      leaf.updateMatrixWorld();
      const g=leaf.geometry.attributes.position;
      for(let i=0;i<g.count;i++)clear=Math.min(clear,sign*gap.fromBufferAttribute(g,i).applyMatrix4(leaf.matrixWorld).x*1.22);
    }
    doors.push({key,clear});
  }
  if(index%10===9)studio.reset(p.estate);
}
let combinations=0,min=Infinity;
for(const door of doors)for(const actor of records){
  const margin=Math.min(door.clear-actor.half,2.76*1.22-actor.height);
  assert(margin>.035,door.key+" x "+actor.key+" "+margin);
  min=Math.min(min,margin);combinations++;
}
assert.equal(combinations,3600);assert.equal(rigs,440);
const sweep=[12,64,75,109,215,243,210,185,172,62,53,15];
const bands=sweep.reduce((v,n)=>v.concat(detailBand(v.at(-1),n,lod)),[]);
assert.deepEqual(bands,[0,0,1,1,1,2,2,2,1,1,0,0]);
console.log(JSON.stringify({families,rigs,contacts,draws,slots,textures:textures.size,combinations,minMarginM:min,bands}));
