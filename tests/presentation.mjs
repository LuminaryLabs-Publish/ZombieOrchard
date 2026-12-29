import assert from 'node:assert/strict'
import {createOrchardGame} from '../src/game.js'
import {workshop} from '../src/art/workshop.js'
import {travelCamera,framePlay,focusOn} from '../src/renderer/camera.js'
import {present} from '../src/renderer/motion.js'
import {groundHeight} from '../src/orchard/land.js'
import {readFileSync} from 'node:fs'
const records=new Map();
const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)}
const g=await createOrchardGame({storage,verify:true,fx:false,studio:workshop({value:0})})
const checks=[]
let snapshot
for (const hz of [30,60,90,120]){
 assert(g.act('start',{mode:'gentle',seed:62335,plot:1}))
 let xs=[],camera=travelCamera(g.product.focus),prior
 const dt=1/hz
 for(let i=0;i<hz/2;i++){
  g.step(dt,{x:1})
  const s=g.presentation();xs.push(s.player.x)
  prior=camera(s.player,dt,g.settings)
 }
 if(snapshot)assert.deepEqual(g.view().player,snapshot)
 else snapshot=structuredClone(g.view().player)
 const start=Math.ceil(hz/30);const delta=xs.slice(start).map((x,i)=>x-xs[i+start-1])
 const error=Math.max(...delta.map(d=>Math.abs(d-5.25/hz)))
 assert(error<1e-7,'movement discontinuity '+error)
 assert(prior.grain>0&&prior.zoom===1)
 let result
 for(let i=0;i<hz;i++){g.step(dt,{});result=camera(g.presentation().player,dt,g.settings)}
 assert.equal(result.grain,0);assert(Math.abs(result.zoom-1/.96)<1e-6)
 assert.deepEqual(camera({x:0,z:1},dt,{...g.settings,reduced:true}).zoom,1)
 assert(g.act('ledger'));assert(g.act('page','exchange'));const frame=g.view().frame;g.step(.25,{attack:true});assert.equal(g.view().frame,frame)
 assert(g.act('back'));assert.equal(g.presentation().player.x,g.view().player.x)
 assert(g.act('interrupt'));assert(g.act('save'));assert(g.act('title'));assert(g.act('load',1))
 assert.equal(g.view().generator,4);assert.equal(g.presentation().player.x,g.view().player.x)
 assert(g.act('title'))
 checks.push({hz,error,walkGrain:prior.grain,settled:result})
}
const turn={x:0,z:0,yaw:-Math.PI+.02}
const sample=present({player:turn,hands:[],pests:[],bolts:[]},new Map([[turn,{x:0,z:0,yaw:Math.PI-.02,swing:0}]]),.5,1)
assert(Math.abs(sample.player.yaw-Math.PI)<.0001)
for(const [width,height] of [[320,568],[390,844],[568,320],[800,600],[1280,720],[1920,1080],[2560,1080]]){
 const c=framePlay(width,height,g.product.camera,width<g.compact)
 for(const zoom of [1,1/.96])for(const x of [-18,0,18])for(const z of [-14,0,14]){
   const [cx,,cz]=focusOn({x,z},c)
   assert(Math.abs(x-cx)*zoom<c.right&&Math.abs(z-cz)*zoom<c.top)
 }
}
const old=JSON.parse(readFileSync(new URL('./fixtures/river-v3.json',import.meta.url)))
storage.setItem('zombieOrchard.2.1',JSON.stringify(old))
assert(g.act('load',1));assert.deepEqual(g.view(),old)
assert.deepEqual(g.product.estate.trees[0],{x:0,z:5.75});assert(!g.product.estate.land)
assert(g.act('event','use'));assert.equal(g.view().money,50);assert(!g.act('event','use'))
assert(g.act('title'));assert(g.act('load',1));assert(g.view().bridge)
assert.equal(groundHeight(g.product.estate,-4,0,g.view()),.178)
console.log(JSON.stringify({checks,cameraBounds:126,legacyFord:true}))

// Quality changes stay bounded and never react to menus or a single long load.
const {resolutionBudget}=await import("../src/renderer/camera.js");
for(const low of [false,true]){
 const ratio=resolutionBudget(g.product.light.release);
 assert.equal(ratio(.25,low,true),1);
 for(let n=0;n<200;n++)assert.equal(ratio(.25,low,false),1);
 for(let n=0;n<100;n++)ratio(.1,low,true);
 assert.equal(ratio(0,low,true),low ? .68 : .86);
 for(let n=0;n<1300;n++)ratio(1/90,low,true);
 assert.equal(ratio(0,low,true),1);
}
