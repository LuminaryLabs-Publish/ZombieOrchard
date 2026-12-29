import assert from "node:assert/strict";
import * as T from "../src/vendor/three.js";
import {createOrchardGame} from "../src/game.js";
import {framePlay, resolutionBudget} from "../src/renderer/camera.js";
import {patchWindow, instanceWindow} from "../src/renderer/visibility.js";
import {terrainQueue} from "../src/renderer/frontier.js";
import {terrainGrid} from "../src/renderer/terrain-grid.js";
import {survey} from "../src/orchard/frontier.js";
import {orchardSurface} from "../src/art/thread.js";

const game = await createOrchardGame({verify:true, fx:false, firstLight:true});
const {release} = game.product.light;
assert.equal(release.desktop,60);
assert.equal(release.mobile,30);
const budget = resolutionBudget(release);
for(let i=0; i<240; i++) assert.equal(budget(1/30,false,true,false,true,1.6),1);
for(let i=0; i<240; i++) budget(1/30,false,true,false,false,1.6);
assert.equal(budget(0,false,true),1/1.6);
for(let i=0; i<360; i++) budget(1/20,false,false,false);
assert.equal(budget(0,false,true),1/1.6);
for(let i=0; i<1600; i++) budget(1/60,false,true,false,false,1.6);
assert.equal(budget(0,false,true),1);
assert.equal(budget(.25,false,true,true,true,1.6),1);

// Test full and compacted counts in both passes across the boundary, including
// a caster-only batch. Position and pigment must move into the same slot.
const mesh = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),13);
const entries = [];
for(let i=0;i<13;i++){
  const matrix=new T.Matrix4().makeTranslation(i-6,0,0), tint=0x804010+i;
  entries.push([matrix,tint]);
  mesh.setMatrixAt(i,matrix);
  mesh.setColorAt(i,new T.Color(tint));
}
const select = instanceWindow(mesh,entries);
const ext = new T.Vector3(1,1,1);
function space(x,width){
  return new T.Box3(new T.Vector3(x-width,-3,-3),new T.Vector3(x+width,3,3));
}
for(let i=0;i<101;i++){
  const x=Math.sin(i*.11)*13, view=space(x,2), clip=space(x,2+release.casterMetres);
  const expected=box=>entries.filter(([m])=>
    box.intersectsSphere(new T.Sphere(ext.clone().setFromMatrixPosition(m),Math.sqrt(3)/2+.12))
  ).map(([m])=>m.elements[12]).sort((a,b)=>a-b);
  select(clip,view);
  function verify(box){
    const seen=[];
    for(let n=0;n<mesh.count;n++){
      const matrix=new T.Matrix4(),color=new T.Color();
      mesh.getMatrixAt(n,matrix);mesh.getColorAt(n,color);
      const pos=matrix.elements[12];
      assert.equal(color.getHex(),entries[pos+6][1]);
      seen.push(pos);
    }
    assert.deepEqual(seen.sort((a,b)=>a-b),expected(box));
  }
  verify(view);mesh.onBeforeShadow();verify(clip);mesh.onAfterShadow();verify(view);
  const version = mesh.instanceMatrix.version;
  select(clip, view);
  assert.equal(mesh.instanceMatrix.version, version);
}

// Every triangle whose world bounds can touch the camera must survive. Compare
// against a brute-force per-triangle oracle, including tier changes and tilt.
const geo=new T.PlaneGeometry(42,36,70,60).rotateX(-Math.PI/2);
const field=new T.Mesh(geo);
field.position.set(-12,0,8);
field.rotation.y=.3;
field.updateMatrixWorld();
const original=geo.index.array.slice(), pos=geo.attributes.position;
geo.userData.leanCount=original.length/2;
const patches=patchWindow(field,release.patchMetres,.73);
let inspected=0, included=0, total=0, views=0;
const bounds=[];
for(let i=0;i<original.length;i+=3){
  const box=new T.Box3();
  for(const j of original.subarray(i,i+3))box.expandByPoint(new T.Vector3().fromBufferAttribute(pos,j));
  box.max.y+=.73;
  bounds.push(box.applyMatrix4(field.matrixWorld));
}
for(const [w,h] of [[390,844],[844,390],[1920,1080]])for(const x of [-36,-13,0,24])for(const angle of [.33,.91,1.42]){
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,150);
  Object.assign(cam,framePlay(w,h,game.product.camera,w<game.compact));
  cam.position.set(x,Math.sin(angle)*36,Math.cos(angle)*36);
  cam.lookAt(x,0,0);cam.updateMatrixWorld();cam.updateProjectionMatrix();
  const clip=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const high of [true,false]){
    patches(clip,high);views++;
    const version=geo.index.version;
    patches(clip,high);
    assert.equal(geo.index.version,version);
    const drawn = new Set(), data=geo.index.array;
    for(let i=0;i<geo.drawRange.count;i+=3)drawn.add(data[i]+"/"+data[i+1]+"/"+data[i+2]);
    const limit=high?original.length:geo.userData.leanCount;
    for(let i=0;i<original.length;i+=3){
      const key=original[i]+"/"+original[i+1]+"/"+original[i+2];
      if(i>=limit)assert(!drawn.has(key));
      else if(clip.intersectsBox(bounds[i/3])){assert(drawn.has(key));inspected++;}
    }
    included+=geo.drawRange.count;total+=limit;
  }
}
assert(included < total*.65);

// Same grid on the slow path. Stale worker responses cannot cross a farm
// reset, even if both saved games are approaching the same coordinate.
const sent=[], worker={postMessage:v=>sent.push(v),terminate(){this.dead=true}};
const queue=terrainQueue(()=>worker);
const a=survey(917,1,0),b=survey(9182,1,0);
queue.warm(a);queue.warm(a);assert.equal(sent.length,1);
queue.clear();queue.warm(b);
const reply=(id,grid)=>worker.onmessage({data:{id,key:a.key,grid}});
const ready=terrainGrid(b);
reply(sent[1].id,ready);reply(sent[0].id,terrainGrid(a));
assert.equal(queue.take(b),ready);
queue.warm(a);queue.retain(new Set());
reply(sent[2].id,ready);
assert.deepEqual(queue.take(a),terrainGrid(a));
worker.onerror({preventDefault(){}});
queue.warm(a);assert(worker.dead);assert.equal(sent.length,3);
assert.deepEqual(queue.take(b),ready);
const denied=terrainQueue(()=>{throw Error("unavailable")});
denied.warm(a);assert.deepEqual(denied.take(a),terrainGrid(a));

// Pinned material chunks must still address the right UV set, once each.
for(const timber of [true,false]){
  const orm={},finish=timber?{}:orm;
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader};
  orchardSurface(shader,{aoMap:orm,roughnessMap:finish,metalnessMap:finish});
  const code=shader.fragmentShader;
  assert.equal((code.match(/texture2D\(\s*aoMap,/g)||[]).length,1);
  assert.equal((code.match(/texture2D\(\s*roughnessMap,/g)||[]).length,+timber);
  assert(!code.includes("texture2D( metalnessMap,"));
  assert(code.includes("if ( directLight.visible ) RE_Direct"));
}
console.log(JSON.stringify({views,inspected,instanceWindows:101,workerFallback:true,staleReplyRejected:true,
  fractionSubmitted:included/total,packedMaterials:2}));
