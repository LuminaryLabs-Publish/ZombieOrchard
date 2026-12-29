import {unveilYard} from "./shroud.js";

// Each editable scene is a recorded Sequence with the upstream plan and its
// own recipe as declared inputs. The plan contains no renderer handles.
export const stages = ["opening-site","material-library","keeper-body","keeper-clothing","barn-workshop","keeper-motion","work-actions","yard-light","opening-shroud","opening-camera","opening-preload","first-light","opening-handoff","model-inspection","opening-approval"];
const fields = ["site","surface","body","cloth","door","motion","work","yard","fog",
 "lens","warmup","cut","transfer","review","approval","actors","materials","lod","composition","release"];
function make(i, plan, recipe) {
  const r = {...recipe}, name = fields[i];
  const require = (ok, cause) => {
    if (!ok) throw Error(stages[i] + " / " + cause);
  };
  switch (name) {
    case "site": require(r.apple>1.25 && r.apple<=1.6 && r.offset>.6,"first reach"); break;
    case "surface": require((r.size & (r.size-1))===0 && r.size>=128 && r.channels.length===3,"PBR set"); break;
    case "body": require(r.brim.length===3 && r.reach>0 && r.bones>=13,"rig");break;
    case "cloth": require(plan.surface.size%r.threads===0 && r.twill>0,"thread repeat");break;
    case "door":
      r.clearance=2*(r.hinge*(1-Math.cos(r.angle))-.15);
      require(r.clearance>2*plan.site.half,"swept clearance"); break;
    case "motion":
      require(r.out[0]>=plan.door.open[0] && r.out[1]<=plan.door.close[0] && r.brim[0]>r.out[1],"contact before clear"); break;
    case "work": require(Object.values(r).every(x=>x>0&&x<1),"contact phase");break;
    case "yard": require(r.range>plan.site.offset&&r.dust<=96,"lamp falloff");break;
    case "fog": require(r.path>=plan.site.offset+plan.site.apple&&r.side>=8,"roof or pickup hidden");break;
    case "lens": require(r.rise>=plan.motion.brim[2] && Math.min(...r.span)>2,"framing");break;
    case "warmup": require(r.warm.includes("play")&&r.fallback==="direct","no exit view");break;
    case "cut": require(r.duration>Math.max(plan.lens.rise,plan.fog.fade[1],plan.door.close[1],...r.cues.map(c=>c[0])),"unfinished beat");break;
    case "transfer": require(r.exit.includes("skip")&&r.exit.includes("resume"),"exit missing");break;
    case "review": require(new Set(r.views).size===7,"missing camera");break;
    case "approval": require(plan.review && plan.cut && r.keeper<60 && r.barn<60,"pilot"); break;
  }
  return {...plan,[name]:r};
}
export const lightOps=stages.map((slug,i)=>({
  id:"orchard.light-"+slug,version:"1",pure:true,
  inputs:{plan:"object",recipe:"object"},outputs:{result:"object"},
  execute:({plan,recipe})=>({result:make(i,plan,recipe)})
}));
export async function assembleLight(n,source,verify) {
  let plan={};
  const docs=await Promise.all(stages.map(id=>source(id+".nexus")));
  for (const {recipe,...doc} of docs) {
    const inputs={plan,recipe},lint=n.sequence.lint(doc,{inputs});
    if(!lint.ok)throw Error(doc.id+JSON.stringify(lint.diagnostics));
    const {outputs,receipt}=await n.sequence.run(doc,inputs,{record:true});
    if(verify&&JSON.stringify((await n.sequence.reproduce(receipt)).outputs)!==JSON.stringify(outputs))
      throw Error(doc.id+" reproduction");
    plan=outputs.plan;
  }
  return plan;
}
export function placeKeeper(s,estate,plan) {
  const porch=estate.homestead?.porch,barn=estate.props.find(p=>p.kind==="barn");
  if(!porch||!barn||s.generator!==4)return null;
  const {approval:a,site}=plan;
  if(a.scope==="pair"&&(a.keeper!==s.hero||a.barn!==barn.variant))return null;
  const z=porch.z+site.offset, x=porch.x;
  const apple=s.fruit.find(f=>f.id===1&&f.tree===0);
  if(!apple||Math.abs(x-barn.x)>site.half||z<=barn.z+plan.door.sill*barn.scale)
    throw Error("opening-site / obstructed sill");
  Object.assign(s.player,{x,z,yaw:0});
  Object.assign(apple,{x,z:z+site.apple});
  unveilYard(s,porch,plan.fog);
  return {elapsed:0,porch,threshold:barn.z+barn.scale*plan.door.sill, duration:plan.cut.duration};
}

export function ramp(t,a,b){
  const v=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return v*v*(3-2*v);
}
export function blocking(open,plan,run){
  const {elapsed:t,threshold}=open,{door,motion,fog}=plan,[a,b,c,d]=motion.brim;
  const progress=ramp(t,...motion.out), rest=ramp(t,plan.lens.rise,open.duration);
  const p=run.player;
  return {
    player:{...p,z:threshold+.22+(p.z-threshold-.22)*progress},
    step:motion.drop*(1-ramp(progress,0,.32)),
    leaf:door.angle*(ramp(t,...door.open)-ramp(t,...door.close)),
    touch:ramp(t,a,b)-ramp(t,c,d),
    fog:ramp(t,...fog.fade),rest,progress,
    visible:t>=door.open[0]+.17
  };
}
