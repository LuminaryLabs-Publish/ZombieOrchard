import {keyOf,survey} from "./frontier.js";
import {passage} from "./homestead.js";
import { buildFloor } from "./depths.js";
import { requestFor } from "./clock.js";

const dt = 1 / 30;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
const yaw = (a, b) => Math.atan2(b.x-a.x,b.z-a.z);
const doors = {N: [0,-1], S: [0,1], E: [1,0], W: [-1,0]};
function message(s, text) {
  s.note = 2.6;
  s.message = text;
}
const baseStats = {
  walker: [6, 1.85, 6], runner: [4, 3.15, 5],
  brute: [15, 1.55, 12], king: [52, 1.46, 16],
};
function foe(s, spawn, i, depth) {
  const [hp, speed, damage] = baseStats[spawn.kind];
  const risk = (s.mode === "gentle" ? .77 : s.mode === "blight" ? 1.23 : 1) *
    (1 + s.voyage.site * .012 + .22 * Math.log2(depth));
  const max = Math.ceil(hp * risk);
  return {
    x: spawn.x, z: spawn.z, kind: spawn.kind, spawnIndex:i,
    max, hp:max, speed:speed*Math.min(1.45,Math.sqrt(risk)), damage:Math.ceil(damage*risk),
    yaw:0, moving:false, wind:0, stun:0, cool:.35, swing:0, hurt:0,
    ...(spawn.kind === "king" ? {slam:2.35} : {}),
  };
}

// Each reward belongs to a room and is credited only once, on clear. The
// inventory displayed above ground stays untouched until successful extraction.
function secure(s, room, emit) {
  const d = s.dive;
  if (s.pests.length || d.cleared.includes(room.id)) return;
  d.cleared.push(room.id);
  d.ore += room.reward;
  if (room.kind === "boss") {
    d.relics++;
    message(s, "Relic found · Return home or go deeper");
    emit("gold",s.player);
  } else if (room.kind === "spring") {
    s.player.hp = Math.min(100, s.player.hp + 25);
    message(s, "Spring water · Health restored");
    emit("heal",s.player);
  } else if (room.reward) {
    message(s, "+" + room.reward + " ore · Doors open");
    emit("pick",s.player);
  }
}

function enter(s, id, side, emit) {
  const d = s.dive, room = d.floor.rooms[id];
  const [x,z] = side ? doors[side] : [0,0];
  d.ticks = 0;
  d.room = id;
  if (!d.visited.includes(id)) d.visited.push(id);
  Object.assign(s.player, {x:-6.5*x || 0, z:-4.5*z || 0, yaw:side ? Math.atan2(x,z) : Math.PI,
    moving:false, swing:0, cool:0, hurt:0});
  s.pests = d.cleared.includes(id) ? [] : room.enemies.map((spawn,i) =>
    ({...foe(s, spawn, i, d.floor.depth), id:++s.serial}));
  message(s, room.name || d.floor.name);
  emit("step", s.player);
  secure(s,room,emit);
}

function home(s, success, ctx) {
  const d = s.dive;
  if (success) {
    s.ore += d.ore;
    s.relics += d.relics;
    s.bestDepth = Math.max(s.bestDepth,d.relics);
    message(s,"Home · +" + d.ore + " ore · +" + d.relics + (d.relics === 1 ? " relic" : " relics"));
  } else {
    s.player.hp = Math.min(d.entryHealth,ctx.watch.clock.recoveryHealth);
    message(s,"Pulled to safety · Unbanked loot lost");
  }
  Object.assign(s.player,{x:d.porch.x, z:d.porch.z, yaw:0, cool:0, swing:0, moving:false, hurt:0});
  s.pests = [];
  delete s.dive;
  ctx.emit(success ? "gold" : "hurt",s.player);
}

// The porch is a fallback only until a physical mine is discovered.
export function clockTarget(s) {
  const here=passage(s);
  if(here)return {...here.door,name:here.title,inside:true};
  let best=null,min=Infinity;
  for(const [id,c] of Object.entries(s.range?.cells??{})){
    if(!c.found)continue;
    const [i,j]=id.split(",").map(Number);
    const q=survey(keyOf(s),i,j,s.landVersion??1);
    if(!q.door)continue;
    const meters=dist(s.player,q.door);
    if(meters<min){min=meters;best={...q.door,name:q.title}}
  }
  return best??{...s.heart,name:"North porch",fallback:true};
}
export function clockHint(s){
  const q=clockTarget(s),dx=q.x-s.player.x,dz=q.z-s.player.z;
  const dir=["→","↘","↓","↙","←","↖","↑","↗"][(Math.round(Math.atan2(dz,dx)*4/Math.PI)+8)%8];
  return q.inside?"Enter "+q.name:q.name+" "+dir+" "+Math.ceil(dist(s.player,q))+" m";
}
export function canUseClock(s, action, watch) {
  const d = s.dive, clock = watch.clock;
  if (!s.clock || !s.endless || s.practice || s.phase !== "day" || s.ended ||
      s.day < clock.opens || s.left <= 0 || s.pests.length) return false;
  if (action === "descend"){
    if(d||s.clockDay===s.day)return false;
    const target=clockTarget(s);
    return !!(target.inside||target.fallback&&dist(s.player,target)<=clock.radius);
  }
  if (!d || !d.cleared.includes(d.room)) return false;
  if (action === "extract") return d.room !== 0 || d.ticks >= 10;
  return action === "deeper" && d.room === d.floor.boss;
}

export function useClock(s, action, ctx) {
  if (!canUseClock(s,action,ctx.watch)) return false;
  const d = s.dive;
  if (action === "extract") {
    home(s,true,ctx);
    return true;
  }
  // Resolve the whole next room graph before consuming a day or replacing
  // a reachable exit. A failed assembly leaves the previous scene playable.
  const request = requestFor(s,(d?.floor.depth ?? 0)+1);
  const outer=d?null:passage(s);
  const portal=d?.portal??(outer?{seed:outer.portal,key:outer.key}:null);
  if(portal)request.seed=portal.seed;
  let floor;
  try {
    floor = ctx.mine.floor(request);
  } catch {
    message(s, "The passage is blocked · Your progress is safe");
    return false;
  }
  s.clockDay = s.day;
  s.dive = {
    ...(portal?{portal}:{}),floor, room:0, visited:[], cleared:[], ticks:0,
    porch:d?.porch ?? {x:s.player.x,z:s.player.z},
    entryHealth:d?.entryHealth ?? s.player.hp,
    ore:d?.ore ?? 0, previousOre:d?.ore ?? 0, relics:d?.relics ?? 0,
  };
  enter(s,0,null,ctx.emit);
  message(s, floor.name + " · Depth " + floor.depth);
  return true;
}

// Room coordinates are local. Each door faces its reciprocal opening and
// movement into the next room cannot immediately bounce back across the seam.
function confine(v,room) {
  for (const o of room.obstacles) {
    const r = o.r + .31, distance = dist(o,v);
    if (distance >= r) continue;
    const angle = yaw(o,v);
    v.x = o.x + Math.sin(angle)*r;
    v.z = o.z + Math.cos(angle)*r;
  }
  v.x = clamp(v.x,-7.65,7.65);
  v.z = clamp(v.z,-5.65,5.65);
}
function cool(v) {
  for (const key of ["swing","cool","hurt","stun"])
    if (v[key] > 0) v[key] = Math.max(0,v[key]-dt);
}
function hurt(s, n, emit) {
  const p = s.player;
  if (p.hurt > 0) return;
  p.hp = Math.max(0,p.hp-n);
  p.hurt = .42;
  emit("hurt",p);
}

function pursue(e, p, room, pack) {
  let angle = yaw(e,p);
  const distance = dist(e,p);
  // Follow a tangent when a column crosses the line to the keeper.
  for (const o of room.obstacles) {
    const r = o.r+.37, d = dist(e,o), a = yaw(e,o);
    if (d > distance || d > r+1.1) continue;
    const delta = Math.atan2(Math.sin(angle-a), Math.cos(angle-a));
    const edge = Math.asin(Math.min(1, r/Math.max(.01,d)));
    if (Math.abs(delta) < edge) angle = a + (delta < 0 ? -edge : edge);
  }
  e.yaw = angle;
  e.x += Math.sin(angle)*dt*e.speed;
  e.z += Math.cos(angle)*dt*e.speed;
  e.moving = true;
  for (const other of pack) {
    if (e === other || other.hp <= 0) continue;
    const d = dist(e,other);
    if (d >= .79) continue;
    const n = yaw(other,e);
    e.x += Math.sin(n)*(.79-d)*.45;
    e.z += Math.cos(n)*(.79-d)*.45;
  }
  confine(e,room);
}

export function underground(s, input, ctx, weapon, damage) {
  const d = s.dive, room = d.floor.rooms[d.room], p = s.player, emit = ctx.emit;
  d.ticks++;
  s.note = Math.max(0,s.note-dt);
  cool(p);
  const len = Math.hypot(input.x,input.z);
  p.moving = len > .05;
  const sprint = p.moving && input.run && !p.exhausted && p.stamina > 0;
  p.stamina = clamp(p.stamina + (sprint ? -24 : 16)*dt,0,100);
  if (!p.stamina) p.exhausted = true;
  if (p.stamina > 24) p.exhausted = false;
  if (p.moving) {
    const speed = (sprint ? 8.7 : 5.25)*dt/Math.max(1,len);
    p.x += input.x*speed;
    p.z += input.z*speed;
    p.yaw = Math.atan2(input.x,input.z);
    confine(p,room);
    if (!s.pests.length) for (const {side,to} of room.doors) {
      const [x,z] = doors[side];
      if (x*input.x+z*input.z > .05 && Math.hypot(p.x-8*x,p.z-6*z) <= 1.05) {
        enter(s,to,side,emit);
        return;
      }
    }
  }
  if (d.ticks%90 >= 60 && room.traps.some(t=>dist(t,p) <= t.r)) hurt(s,10,emit);
  let closest, range = weapon.reach;
  for (const e of s.pests) {
    cool(e);
    if (dist(e,p) <= range) { range = dist(e,p); closest = e; }
  }
  if (!p.cool && (input.attack || (input.assist && closest))) {
    if (closest) p.yaw = yaw(p,closest);
    p.cool = weapon.delay;
    p.swing = .33;
    emit("swing",p);
    for (const e of s.pests) {
      if (dist(e,p) > weapon.reach ||
          (s.tool !== "scythe" && Math.cos(yaw(p,e)-p.yaw) <= -.25)) continue;
      e.hp -= damage;
      e.hurt = .24;
      e.stun = e.kind === "king" ? 0 : .1;
      emit(e.hp <= 0 ? "kill" : "hit",e);
    }
  }
  s.pests = s.pests.filter(e=>e.hp>0);
  for (const e of s.pests) {
    e.moving = false;
    if (e.kind === "king") {
      e.slam -= dt;
      if (e.slam < 1 && !e.mark) e.mark = {x:p.x,z:p.z};
      if (e.slam <= 0) {
        if (dist(p,e.mark) < 2.1) hurt(s,Math.ceil(e.damage*1.25),emit);
        emit("smash",e.mark);
        e.mark = null;
        e.slam = 3.6;
      }
    }
    if (e.stun > 0) continue;
    if (e.wind > 0) {
      e.wind = Math.max(0,e.wind-dt);
      if (!e.wind) {
        e.swing = .35;
        e.cool = 1.12;
        if (dist(e,p)<1.78) hurt(s,e.damage,emit);
      }
    } else if (dist(e,p)>1.26) pursue(e,p,room,s.pests);
    else if (!e.cool) {
      e.yaw = yaw(e,p);
      e.wind = e.kind === "king" ? .8 : .48;
    }
  }
  if (!p.hp) return home(s,false,ctx);
  secure(s,room,emit);
}

// Never run saved geometry as authority. Reproduce it from the site's seed,
// then verify the player reached this room through a connected cleared chain.
export function checkDescent(s, field, watch) {
  const fields = ["clockDay","ore","relics","blade","brace","rune","bestDepth"];
  const fail = () => { throw Error("Invalid mountain save"); };
  const nat = n => Number.isSafeInteger(n) && n >= 0;
  if (s.clock === undefined) {
    if (s.dive !== undefined || fields.some(k=>s[k]!==undefined)) fail();
    return;
  }
  if (!s.endless || s.clock !== true || !watch?.clock ||
      !fields.every(k=>nat(s[k])) || s.clockDay > s.day ||
      (s.clockDay !== 0 && s.clockDay < watch.clock.opens) ||
      Math.max(s.blade,s.brace,s.rune)>3) fail();
  const d = s.dive;
  if (d === undefined) return;
  if (!d || s.clockDay !== s.day || s.phase !== "day" || !(s.left>0) ||
      s.remaining || !nat(d.ticks) || !nat(d.room) || !nat(d.ore) ||
      !nat(d.previousOre) || !nat(d.relics) || !Number.isFinite(d.entryHealth) ||
      !(d.entryHealth>0 && d.entryHealth<=100) ||
      !Number.isFinite(d.porch?.x) || !Number.isFinite(d.porch?.z) ||
      Object.keys(d.porch).length!==2 ||
      (d.portal?(!s.range||passage(s)?.key!==d.portal.key||passage(s)?.portal!==d.portal.seed):dist(d.porch,field.homestead.porch)>watch.clock.radius)) fail();
  const floor = buildFloor(requestFor(s, d.floor.depth));
  const room = floor.rooms[d.room];
  if (!room || JSON.stringify(floor)!==JSON.stringify(d.floor)) fail();
  for (const list of [d.visited,d.cleared])
    if (!Array.isArray(list) || list[0]!==0 || new Set(list).size!==list.length ||
        list.some(i=>!nat(i)||!floor.rooms[i])) fail();
  const seen = new Set();
  for (const i of d.visited) {
    if (i && !floor.rooms[i].doors.some(e=>seen.has(e.to))) fail();
    if (i!==d.room && !d.cleared.includes(i)) fail();
    seen.add(i);
  }
  if (!seen.has(d.room) || d.cleared.some(i=>!seen.has(i)) ||
      d.cleared.includes(d.room)!==(s.pests.length===0) ||
      d.ore!==d.previousOre+d.cleared.reduce((n,i)=>n+floor.rooms[i].reward,0) ||
      d.previousOre>64*(floor.depth-1) ||
      d.relics!==floor.depth-1+Number(d.cleared.includes(floor.boss))) fail();
  const inRoom = a => Math.abs(a.x)<=7.65 && Math.abs(a.z)<=5.65;
  if (!inRoom(s.player) || new Set(s.pests.map(e=>e.spawnIndex)).size!==s.pests.length) fail();
  for (const e of s.pests) {
    const spawn = room.enemies[e.spawnIndex];
    if (!nat(e.spawnIndex) || !spawn || !inRoom(e) || e.kind!==spawn.kind) fail();
    const expected = foe(s,spawn,e.spawnIndex,floor.depth);
    if (e.hp>expected.max || e.speed!==expected.speed || e.max!==expected.max ||
        e.damage!==expected.damage || e.wind<0 || e.wind>1) fail();
  }
}
