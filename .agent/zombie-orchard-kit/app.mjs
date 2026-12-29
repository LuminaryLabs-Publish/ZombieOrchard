// This host and the shipped game run the same pinned Nexus engine.
// Only file I/O and test processes live outside the reproducible sequence.
import { createEngine, defineRuntimeKit } from "../../src/vendor/nexus.js";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const root = new URL("../../",import.meta.url);
const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
const json = path => JSON.parse(read(path));
const project=json("./project.json"), runtime=json("../../src/vendor/versions.json");
assert.equal(runtime.branch,project.branch);
assert.equal(runtime.commit,project.pin);
const sha = bytes=>createHash("sha256").update(bytes).digest("hex");
assert.equal(sha(read("../../src/vendor/nexus.js")),runtime.files.nexus.sha256);
const { families,ward }=json("../../src/orchard/brief.json");
const counts=Object.fromEntries(Object.values(families).flatMap(group=>
  Object.entries(group).map(([name,v])=>[name,v[3]])));
const recipes=project.scenes.map(name=>json("./scenes/"+name+".nexus"));
const operations=recipes.map(({needs,steps:[{use}]})=>({
  id:use, version:"1",pure:true,inputs:{plan:"object",recipe:"object"},outputs:{plan:"object"},
  execute({plan,recipe}) {
    const key=use.slice(4), value=structuredClone(recipe), fixes=[...plan.fixes];
    for (const dep of needs) assert.ok(plan[dep],key+" needs "+dep);
    function fit(field,to){
      if(value[field]===to)return;
      fixes.push({owner:key,field,from:value[field]??null,to});
      value[field]=to;
    }
    const positive=(...values)=>assert.ok(values.every(n=>Number.isFinite(n)&&n>0),key+" invalid dimensions");
    switch(key){
      case "craft":
        for(const k of ["timber","iron","heart","wax","moss","paper","stone","ink","fruit","wetTimber"])
          assert.match(value[k],/^#[0-9a-f]{6}$/i);
        positive(value.railHalf,value.roughIron,value.roughWood);
        break;
      case "habitat":
        for(const k of ["old","river","hedge","mill","terrace","quarry"]){
          const [stone,leaf,wet]=value[k];
          assert.ok(wet>=0&&wet<=1);
          value[k]={stone,leaf,wet,wood:wet>.5?plan.craft.wetTimber:plan.craft.timber};
        }
        break;
      case "land":
        assert.equal(value.span,36,"save grid");
        positive(value.post,value.road,value.blend,value.spur);
        assert.equal(value.span%value.post,0);
        fit("clearance",Math.max(value.clearance,value.road+.95));
        break;
      case "light":
        positive(value.seconds,value.carried,value.dayThrough,value.range);
        assert.ok(value.dayThrough<=.4&&value.nightThrough>=0);
        if(value.carried>=value.seconds) fit("carried",value.seconds*.45);
        fit("nightThrough",Math.min(value.nightThrough,value.dayThrough*.1));
        break;
      case "book":
        assert.equal(value.leaves.length,3);
        assert.deepEqual(value.leaves.flatMap(a=>a.slice(1)).sort(),["construction","exchange","inventory","knowledge","ledger","roster"]);
        break;
      case "work":
        for(const [verb,[color,pieces,h,duration]] of Object.entries(value)){
          assert.ok(plan.craft[color],verb);positive(pieces,duration,h);
          value[verb]={color:plan.craft[color],pieces,height:h,duration};
        }
        break;
      case "life":
        assert.equal(value.tools.length,6);
        positive(value.basket,value.stock,value.fordBoards);break;
      case "watch":fit("teeth",plan.ward);positive(value.warning,value.pulse);break;
      case "mine":
        positive(value.spacing,value.approach,value.scale);
        fit("ties",Math.ceil(value.approach/value.spacing));
        value.railHalf=plan.craft.railHalf;break;
      case "quality":
        assert.equal(value.sites,Object.keys(plan.habitat).length*3);
        assert.equal(value.views,7);
        assert.equal(Object.values(plan.counts).reduce((a,b)=>a+b),1510);
        for(const cue of Object.values(plan.work))assert.ok(cue.pieces<=value.maxChips);
        break;
      default:throw Error("No producer for "+key);
    }
    return {plan:{...plan,[key]:value,fixes}};
  }
}));
const {n}=createEngine({kits:[defineRuntimeKit({id:"zombie-orchard-kit",operations})]});
export async function compose(source=recipes) {
  let plan={counts,ward:ward.nights,fixes:[]};
  for(const {recipe,needs,...scene} of source){
    const inputs={plan,recipe};
    const check=n.sequence.lint(scene,{inputs});
    assert.ok(check.ok,JSON.stringify(check.diagnostics));
    const r=await n.sequence.run(scene,inputs,{record:true});
    assert.deepEqual((await n.sequence.reproduce(r.receipt)).outputs,r.outputs);
    plan=r.outputs.plan;
  }
  assert.ok(plan.quality);
  return plan;
}
const [mode="verify",arg]=process.argv.slice(2);
const {fixes,...product}=await compose();
const target="../../src/orchard/cohesion.js";
const output="// Generated by .agent/zombie-orchard-kit. Edit its Nexus producers.\nexport const pack = "+
  JSON.stringify(product,null,2)+";\nexport const district = site => pack.habitat[[\"old\",\"river\",\"hedge\",\"mill\",\"terrace\",\"quarry\"][(site??0)%6]];\n";
if (mode==="author"){
  const path=new URL(target,import.meta.url);
  writeFileSync(new URL(target+".tmp",import.meta.url),output);
  renameSync(new URL(target+".tmp",import.meta.url),path);
} else assert.ok(read(target)===output,"Stale pack. Run npm run kit -- author");
console.log(JSON.stringify({engine:runtime.commit,scenes:recipes.length,pack:sha(output),fixes}));
if(mode==="verify"||mode==="review"){
  const bad=structuredClone(recipes);
  bad[3].recipe.carried=1;bad[2].recipe.clearance=.2;bad[7].recipe.teeth=1;bad[8].recipe.ties=2;
  const replay=await compose(bad);
  assert.deepEqual(replay.fixes.map(f=>f.owner),["land","light","watch","mine"]);
  bad[2].recipe.span=32;
  await assert.rejects(compose(bad));
  assert.ok(read(project.spine).trim().split("\n").map(JSON.parse).length);
}
if(mode==="review"){
  assert.ok(project.passes[Number(arg)-1]);
  const tests=["first-light","watch-release","cohesion"];
  for(const test of tests)execFileSync(process.execPath,["tests/"+test+".mjs"],{cwd:fileURLToPath(root),stdio:"inherit"});
  console.log(JSON.stringify({completed:project.passes[arg-1],tests,pack:sha(output)}));
}else if(!["verify","author"].includes(mode))throw Error("Use author, verify or review 1..10");
