import * as T from "../vendor/three.js";
import { Surface, costume } from "./actorSurface.js";
import { pattern, coat, arm, leg } from "./actorWardrobe.js";
import { face } from "./actorFaces.js";
import { makeTool } from "./actorTools.js";

const { sin, cos, PI, abs, sqrt, min, max } = Math,
  sides = [-1, 1];
export const actorCounts = Object.freeze({
  keeper: 60,
  hand: 80,
  walker: 100,
  runner: 80,
  brute: 70,
  king: 50,
});
const limb = 0.41,
  sole = 0.095,
  hipHeight = limb * 2 + sole;
const cache = new Map(),
  links = new WeakMap();
// All instances share immutable geometry and materials. Each clone gets its
// own bone palette so injury, gait and attack cannot propagate to its peers.
class Actor extends T.Group {
  copy(source, recursive = true) {
    super.copy(source, recursive);
    if (!recursive) return this;
    const src = source.getObjectByName("actor-surface"),
      skin = this.getObjectByName("actor-surface");
    skin.bind(
      new T.Skeleton(
        src.skeleton.bones.map((b) => skin.getObjectByName(b.name)),
        src.skeleton.boneInverses,
      ),
      src.bindMatrix,
    );
    return this;
  }
}
const tools = new Map();
function tool(kind) {
  if (!tools.has(kind)) tools.set(kind, makeTool(kind));
  return tools.get(kind).clone();
}
function sculpt(p, plan) {
  const root = new Actor();
  const { kind, variant, style, load, height: H, shoulder } = p;
  root.name = kind;
  root.userData = { kind, variant, style, load };
  const ids = {},
    bones = [],
    s = new Surface();
  function joint(name, parent, x, y, z = 0) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    ids[name] = bones.length;
    bones.push(b);
    if (parent) parent.add(b);
    return b;
  }
  const hips = joint("hips", null, 0, hipHeight),
    body = joint("body", hips, 0, 1 - hipHeight);
  joint("head", body, 0, 0.55);
  for (const a of sides) {
    const thigh = joint("leg" + a, hips, a * 0.092, 0);
    const shin = joint("knee" + a, thigh, 0, -limb);
    joint("ankle" + a, shin, 0, -limb);
    const shoulderJoint = joint("arm" + a, body, a * shoulder, H - 1);
    const elbow = joint("elbow" + a, shoulderJoint, 0, -0.311);
    if (!p.enemy && a === -1) {
      const grip = new T.Group();
      grip.name = "grip";
      grip.position.set(0, -0.342, 0.011);
      grip.add(tool("branch"), tool("axe"), tool("scythe"));
      elbow.add(grip);
    }
  }
  coat(s, p, ids);
  s.bind(ids.head);
  face(s, p);
  for (const a of sides) {
    arm(s, p, ids, a);
    leg(s, p, ids, a);
  }
  const base=s.tri.length;
  let trimmed=base;
  if(plan){
    // Raised thread, buttons, the stitched hat binding and the boot welt
    // share the same skin and vertex finish palette as the cloth.
    s.bind(ids.body);
    const pitch=plan.cloth.stitch;
    for(const sign of sides){
      s.finishType="cloth";
      for(let j=0;j<12;j++){
        const y=1.103+j*pitch;
        const z=.131+.014*Math.sin((y-1.12)*8);
        s.cord(0xd3b687,[[sign*.021,y,z],[sign*.021,y+pitch*.61,z]],.0019,4);
      }
      s.bind(ids["ankle"+sign]);
      s.finishType="hide";
      const welt=Array.from({length:19},(_,k)=>{
        const a=k*PI/9;
        return [sign*.092+.073*sin(a),.048,.061+.156*cos(a)];
      });
      s.cord(0x634026,welt,.0042,5);
      s.bind(ids.body);
    }
    trimmed=s.tri.length;
    s.finishType="iron";
    for(let k=0;k<4;k++)
      s.oval(0x986934,0,1.14+k*.063,.142,.009,.009,.005,0,7,4);
    const socket=new T.Object3D();
    socket.name="brim";
    socket.position.fromArray(plan.body.brim);
    bones[ids.head].add(socket);
    const hand=new T.Object3D();hand.name="fingertips";
    hand.position.y=-plan.body.reach;
    bones[ids.elbow1].add(hand);
    if(bones.length!==plan.body.bones)throw Error("keeper-body / rig size");
    root.userData.suit={surface:plan.surface,cloth:plan.cloth};
    root.userData.strideScale=plan.actors?.[kind]??1;
    root.userData.work=plan.work;
  }
  const skin = s.finish("actor-surface");
  if(plan)Object.assign(skin.geometry.userData,{base,trimmed});
  root.add(skin);
  skin.add(hips);
  skin.bind(new T.Skeleton(bones));
  // Bound all 13-bone poses once; Three.js would otherwise cache the rest pose.
  skin.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 0), 2.95);
  root.updateMatrixWorld(true);
  return root;
}
function bind(root) {
  const mesh = root.getObjectByName("actor-surface");
  const b = Object.fromEntries(mesh.skeleton.bones.map((o) => [o.name, o]));
  const limbs = sides.map((a) => ({
    a,
    thigh: b["leg" + a],
    shin: b["knee" + a],
    ankle: b["ankle" + a],
    arm: b["arm" + a],
    elbow: b["elbow" + a],
  }));
  const actor = {
    mesh,
    hips: b.hips,
    body: b.body,
    head: b.head,
    limbs,
    grip: mesh.getObjectByName("grip"),
    ...pattern(root.userData.kind, root.userData.variant),
  };
  links.set(root, actor);
  return actor;
}
export function figure(kind, variant = 0, plan=null) {
  if (!Object.hasOwn(actorCounts, kind))
    throw new RangeError("Unknown orchard actor " + kind);
  if (!Number.isInteger(variant) || variant < 0 || variant >= actorCounts[kind])
    throw new RangeError("Invalid " + kind + " design " + variant);
  const key = kind + "-" + variant + (plan ? JSON.stringify([plan.surface,plan.cloth,plan.body]):"");
  if (!cache.has(key)) {
    if (cache.size >= 16) cache.delete(cache.keys().next().value);
    cache.set(key, sculpt(pattern(kind, variant),plan));
  }
  return pose(cache.get(key).clone(true));
}
function clamp(n) {
  return max(0, min(1, n));
}

// With a distance source the feet follow a C1 stride. On the planted
// interval the local ankle moves backwards by exactly the body's advance.
// During recovery a Hermite arc has the same velocity at either end.
function strideFoot(leg, phase, period, stance, blend, lift) {
  const f = (phase + (leg.a < 0 ? 0.5 : 0) + stance * 0.5) % 1;
  const u = clamp((f - stance) / (1 - stance));
  const travel = period * blend;
  leg.z = travel * (stance * 0.5 - f + u * u * (3 - 2 * u));
  const t = sin(PI * u);
  leg.lift = blend * lift * t * t * (1.29 - 0.58 * u);
  leg.roll = blend * t * t * (0.59 - u) * 0.61;
}
// The actor faces +Z. Pose is a pure function of the elapsed simulation time
// and countdowns from the game. Foot targets are solved in the sagittal plane.
export function pose(
  root,
  {
    time = 0,
    touch = 0,
    moving = false,
    distance,
    speed = 0,
    blend = moving ? 1 : 0,
    action = "",
    actionT = 0,
    ground,
    attack = 0,
    hurt = 0,
    tool = "branch",
    dead = 0,
  } = {},
) {
  const p = links.get(root) || bind(root);
  const {
    body,
    head,
    limbs,
    hips,
    mesh,
    grip,
    king,
    brute,
    runner,
    hand,
    enemy,
    variant,
    set,
    cut,
  } = p;
  const scale =
    (king ? 1.415 : brute ? 1.3 : runner ? 0.937 : hand ? 0.95 : 1) *
    (1 + 0.013 * sin(cut * 2.17 + set));
  const pace = runner ? 14 : brute ? 6.4 : king ? 7 : enemy ? 7.8 : 11;
  const byDistance = Number.isFinite(distance);
  const period = (runner ? 2.18 : enemy ? 1.22 : 2.54)*(root.userData.strideScale??1);
  const stride =
    (Math.max(0, distance ?? 0) / (period * scale) +
      (enemy ? (variant * 0.347) % 1 : 0)) %
    1;
  const cycle = byDistance
    ? (stride + 0.5) * PI * 2
    : time * pace + variant * 2.08;
  const weight = clamp(blend),
    run = clamp((speed - 4.9) / 3.7) * weight;
  const step = weight * sin(cycle),
    phase = weight * cos(cycle);
  const work=root.userData.work;
  const contact=work?.[action==="harvest"?"pick":action]??.5;
  const progress=clamp(actionT);
  const useHand=sin(PI*.5*(progress<=contact?progress/contact:
    1+(progress-contact)/(1-contact)))*(1-clamp(attack));
  const reachDown = action === "harvest" ? useHand : 0;
  const hammer = ["repair","build","clear"].includes(action) ? useHand : 0;
  const carry=action==="carry" ? work?.carry??0 : 0;
  const water = action === "wade" ? weight : 0;
  const breathe = sin(time * 3.04 + variant * 1.73),
    flinch = clamp(hurt),
    fall = clamp(dead);
  const attackT = clamp(attack),
    swing = sin(PI * attackT) + hammer * 0.64,
    twist = swing * cos(PI * attackT);
  mesh.material = costume(root.userData.suit,flinch > 0.64);
  hips.scale.set(
    scale * (brute ? 1.41 : king ? 1.19 : runner ? 0.9 : 1),
    scale,
    scale * (brute ? 1.2 : 1),
  );
  const span = runner ? 0.33 : enemy ? 0.214 : 0.289;
  const footZ = span * step;
  const crouch = enemy ? (runner ? 0.082 : 0.045) : 0.021;
  let support =
    sqrt(4 * limb * limb - footZ * footZ) -
    crouch -
    0.022 * swing -
    0.009 * phase * phase;
  if (byDistance) {
    const stance = runner ? 0.31 : enemy ? 0.47 : 0.25;
    const clearance =
      (runner ? 0.187 : enemy ? 0.099 : 0.186) + run * 0.106 + water * 0.084;
    let load = 1;
    const yaw = root.rotation.y,
      dx = sin(yaw),
      dz = cos(yaw);
    for (const leg of limbs) {
      strideFoot(
        leg,
        stride,
        (period * scale) / hips.scale.z,
        stance,
        weight,
        clearance,
      );
      if (ground) {
        const x = leg.a * 0.092 * hips.scale.x,
          z = leg.z * hips.scale.z;
        const floor = ground(
          root.position.x + x * dz + z * dx,
          root.position.z + z * dz - x * dx,
        );
        if (Number.isFinite(floor))
          leg.lift += (floor - root.position.y) / scale;
      }
      load = min(
        load,
        sqrt(max(0.001, 4 * limb * limb - leg.z * leg.z)) + leg.lift,
      );
    }
    // Keep the pelvis below both extension limits. A small double-time
    // rise passes through mid stance instead of snapping at foot exchange.
    const rolling =
      0.82 -
      crouch -
      weight * (enemy ? 0.038 : 0.075) +
      weight * 0.018 * cos(cycle * 2);
    support =
      min(load - 0.012, rolling) -
      0.022 * swing -
      0.15 * reachDown -
      0.072 * hammer;
  }
  hips.position.y = scale * (sole + support - 0.47 * fall);
  hips.rotation.set(-1.46 * fall, 0, 0.16 * fall);
  const lean = runner
    ? 0.45
    : brute
      ? 0.234
      : king
        ? 0.139
        : enemy
          ? 0.298
          : hand
            ? 0.046
            : 0.026;
  const bodyX =
    lean +
    weight * 0.065 +
    run * 0.134 +
    reachDown * 0.44 +
    hammer * 0.23 +
    0.013 * breathe +
    0.18 * swing -
    flinch * 0.17;
  body.rotation.set(
    bodyX,
    0.121 * step + 1.49 * twist + (enemy ? 0 : 0.43 * swing),
    0.018 * breathe -
      0.069 * swing +
      (enemy ? 0.034 * sin(variant + cycle * 0.5) : 0),
  );
  head.rotation.set(
    -0.61 * bodyX -
      (enemy ? 0.128 : 0.044) +
      0.023 * breathe +
      0.57 * reachDown +
      0.19 * hammer,
    -0.075 * step - 0.62 * twist + 0.099 * sin(time * 1.55 + variant),
    enemy ? 0.095 * cos(variant + time * 1.93) : 0.019 * step,
  );
  head.rotation.x+=.18*touch;
  head.rotation.y+=.19*touch;
  for (const leg of limbs) {
    const { a, thigh, shin, ankle, arm, elbow } = leg;
    const lift = byDistance
      ? leg.lift
      : max(0, a * phase) * (runner ? 0.177 : enemy ? 0.114 : 0.123);
    const down = support - lift,
      z = byDistance ? leg.z : a * footZ;
    const bend = Math.acos(min(1, Math.hypot(down, z) / (2 * limb)));
    const hip = -Math.atan2(z, down) - bend;
    thigh.rotation.set(hip, 0, 0);
    shin.rotation.set(2 * bend, 0, 0);
    ankle.rotation.set(
      -hip - 2 * bend + (byDistance ? leg.roll : 0),
      a * 0.098,
      0,
    );
    if (enemy) {
      const reach = runner ? -0.97 : king ? -0.26 : brute ? -0.39 : -0.788;
      arm.rotation.set(
        reach + a * (0.167 + 0.48 * step) + 0.057 * breathe - 0.65 * swing,
        -a * 0.203 - a * flinch * (work?.recoil??0),
        a * (0.136 + 0.15 * swing),
      );
      elbow.rotation.x =
        -(runner ? 0.79 : brute ? 0.482 : 0.555) +
        0.187 * step * a +
        0.14 * twist;
    } else if (a === -1) {
      arm.rotation.set(
        -0.352 + 0.163 * step - 1.13 * swing - carry*2,
        -0.061 + 0.104 * swing,
        -0.188 + 0.083 * swing,
      );
      elbow.rotation.x = -0.691 + 0.323 * swing;
    } else {
      arm.rotation.set(
        0.136 +
          (0.65 + run * 0.24) * step +
          0.29 * swing +
          0.036 * breathe -
          0.64 * reachDown,
        0.061,
        0.144 + 0.15 * swing,
      );
      elbow.rotation.set(-0.294 - 0.13 * step - 0.58 * run + 0.18 * reachDown,0,0);
      if(touch && root.userData.suit){
        // Solve the two-link reach in the moving torso frame.
        const tip=root.getObjectByName("brim").position.clone()
          .applyQuaternion(head.quaternion).add(head.position).sub(arm.position);
        const up=-elbow.position.y,low=-root.getObjectByName("fingertips").position.y;
        const length=Math.min(up+low-.0001,tip.length()),axis=tip.clone().normalize();
        const along=(up*up-low*low+length*length)/(2*length);
        const pole=new T.Vector3(.69,-.55,.9);
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        const hinge=axis.multiplyScalar(along).addScaledVector(pole,sqrt(max(0,up*up-along*along)));
        const down=new T.Vector3(0,-1,0);
        const fore=new T.Quaternion().setFromUnitVectors(down,tip.sub(hinge).normalize());
        const upper=new T.Quaternion().setFromUnitVectors(down,hinge.normalize());
        arm.quaternion.slerp(upper,touch);
        elbow.quaternion.slerp(upper.invert().multiply(fore),touch);
      }
    }
  }
  if (grip) {
    grip.rotation.set(
      1.486 + 1.787 * swing,
      -0.16 + 0.98 * swing,
      0.326 - 0.12 * step - 0.41 * swing,
      "XZY",
    );
    const selected = tool === "scythe" || tool === "axe" ? tool : "branch";
    for (const m of grip.children) m.visible = m.name === selected;
  }
  root.updateMatrixWorld(true);
  return root;
}
