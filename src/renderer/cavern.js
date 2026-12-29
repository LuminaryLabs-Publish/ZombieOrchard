// Presentation provider for chambers.nexus. All gameplay geometry, portals and
// attack timing come from the active floor. Cosmetic RNG never advances the run.
import {district,pack} from "../orchard/cohesion.js";
import * as T from "../vendor/three.js";
import { random } from "../orchard/factory.js";
import { mix } from "../orchard/estate.js";

const { PI, sin, cos } = Math, TAU = 2 * PI;
const brass = 0xc38b47, iron = 0x353238, silver = 0xc9c6aa;
const themes = {
  // Paving, masonry, trim, seams, bounce, skylight.
  roots: [0x83786b, 0x596054, 0x939363, 0x9fd460, 0xffa758, 0xb9d8ce],
  cistern: [0x648586, 0x495f68, 0x85c6bf, 0x54f6ec, 0x55cedf, 0xbdddf4],
  forge: [0x856860, 0x514854, 0xd28b62, 0xff6d1c, 0xff6322, 0xabb6f0],
  ossuary: [0x817673, 0x574e5d, 0xd7c6ac, 0xc492fa, 0x9d6ddb, 0xced2ff],
  crystal: [0x696983, 0x4d4864, 0xc88fce, 0xff88fd, 0xc964dc, 0x91d7ff],
  frost: [0x849bab, 0x51677c, 0xc9ecff, 0x87e8ff, 0x6dcffc, 0xb8dcff],
};

// Split the faces into a worn edge and a flat center. This keeps joints visible
// under raking light, including on the low tier without a shadow map.
function ashlar() {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = g.attributes.position, n = g.attributes.normal;
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const k of ["x", "y", "z"]) {
      v[k] = Math.abs(v[k]) > 0.49 ? Math.sign(v[k]) : 0;
    }
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i,
      Math.sign(p.getX(i)) * 0.439 + v.x * 0.061,
      Math.sign(p.getY(i)) * 0.439 + v.y * 0.061,
      Math.sign(p.getZ(i)) * 0.439 + v.z * 0.061);
    g.attributes.uv.setXY(i, p.getX(i) + p.getY(i) * 0.4, p.getZ(i) + p.getY(i) * 0.7);
  }
  return g;
}

// Wrap the same seeded strata at both edges. Color and microrelief describe
// the same grain at the two levels of detail.
function strata() {
  const size = 128, sample = random(0xc10c);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * TAU / size, v = y * TAU / size;
    const band = sin(7 * u - 3 * v + sin(8 * v)) + cos(2 * v + 3 * u);
    const grain = 184 + 18 * band + sample() * 42 -
      (sample() < 0.052 ? 63 : 0);
    data.fill(Math.min(255, grain), 4 * (x + y * size), 4 * (x + y * size) + 3);
    data[4 * (x + y * size) + 3] = 255;
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

// A clock is the common landmark on both sides of the cellar door.
export function makePorchClock() {
  const body = new T.Group();
  const aged = new T.MeshStandardMaterial({ color: brass, roughness: 0.38, metalness: 0.46 });
  const bezel = new T.MeshStandardMaterial({ color: iron, roughness: 0.65 });
  const face = new T.MeshBasicMaterial({color: 0xffdb8b, toneMapped: false});
  function add(g, material, x, y, z) {
    const o = new T.Mesh(g,material);
    o.position.set(x,y,z);
    body.add(o);
    return o;
  }
  add(new T.BoxGeometry(0.38, 0.38, 1.6), bezel, 0, 0, -0.73);
  const shell = add(new T.CylinderGeometry(0.75,0.76,0.24,36),bezel,0,0,0);
  shell.rotation.x = PI / 2;
  add(new T.TorusGeometry(0.69,0.09,8,40),aged,0,0,0.13);
  add(new T.CircleGeometry(0.63,36),face,0,0,0.135);
  add(new T.TorusGeometry(0.46,0.018,6,36),aged,0,0,0.144);
  const ticks = new T.InstancedMesh(new T.BoxGeometry(0.045,0.092,0.042),bezel,12);
  for (let i=0; i<12; i++) {
    const a = PI * i / 6, q = new T.Matrix4().makeRotationZ(-a);
    if (!(i % 3)) q.scale(new T.Vector3(1.4,1.5,1));
    ticks.setMatrixAt(i,q.setPosition(0.526*sin(a),0.526*cos(a),0.15));
  }
  body.add(ticks);
  const minute = add(new T.BoxGeometry(0.049,0.55,0.032).translate(0,0.18,0),bezel,0,0,0.18);
  const hour = add(new T.BoxGeometry(0.08,0.39,0.032).translate(0,0.12,0),bezel,0,0,0.205);
  add(new T.CircleGeometry(0.07,12),aged,0,0,0.23);
  body.rotation.x = -0.35;
  body.name = "Mountain Clock";
  return {body, update(s,x,y,z) {
    body.position.set(x,y + 4.08,z + 1.21);
    const day = s.phase === "day", ready = day && s.clockDay !== s.day;
    const elapsed = day ? Math.max(0, 40 - s.left) : 40;
    minute.rotation.z = -TAU * elapsed / 10;
    hour.rotation.z = -TAU * (8 + elapsed / 10) / 12;
    face.color.set(ready ? 0xffdb8b : 0x8ca3af);
  }};
}

// Batch the masonry by surface instead of issuing a draw per flagstone.
function workshop(soft) {
  const map = strata();
  const stone = new T.MeshStandardMaterial({map, roughness: 0.87, bumpMap:map, bumpScale:0.062});
  const metal = new T.MeshStandardMaterial({roughness:0.48, metalness:0.42});
  const polish = new T.MeshStandardMaterial({roughness:0.28, metalness:0.12});
  const lamp = new T.MeshBasicMaterial({toneMapped:false});
  const contact = new T.MeshBasicMaterial({map:soft, transparent:true, depthWrite:false, opacity:0.87});
  const list = {
    slab: [ashlar(),stone],
    block: [new T.BoxGeometry(),stone],
    rubble: [new T.DodecahedronGeometry(0.5),stone],
    trim: [new T.BoxGeometry(),metal],
    stem: [new T.CylinderGeometry(0.46,0.5,1,9),stone],
    brass: [new T.CylinderGeometry(0.5,0.5,1,12),metal],
    gem: [new T.OctahedronGeometry(0.5),polish],
    inlay: [new T.BoxGeometry(),lamp],
    ember: [new T.OctahedronGeometry(0.5),lamp],
    shade: [new T.PlaneGeometry(1,1).rotateX(-PI/2),contact],
    dial: [new T.CylinderGeometry(1,1,1,48),stone],
    band: [new T.TorusGeometry(1,0.022,5,48).rotateX(-PI/2),metal],
    ring: [new T.TorusGeometry(1,0.018,5,48).rotateX(-PI/2),lamp],
  };
  function begin() {
    const obj = new T.Object3D(), blocks = new Map();
    function put(type,col,x,y,z,w,h=w,d=w,yaw=0,tilt=0,roll=0) {
      if (!blocks.has(type)) blocks.set(type,[]);
      obj.rotation.set(tilt, yaw, roll, "YXZ");
      obj.position.set(x,y,z);
      obj.scale.set(w,h,d);
      obj.updateMatrix();
      blocks.get(type).push([obj.matrix.clone(),new T.Color(col)]);
    }
    function end(parent) {
      for (const [type,parts] of blocks) {
        const [geometry, material] = list[type];
        const mesh = new T.InstancedMesh(geometry,material,parts.length);
        mesh.name = type;
        parts.forEach(([mat,tint],i)=>{
          mesh.setMatrixAt(i,mat);
          mesh.setColorAt(i,tint);
        });
        mesh.receiveShadow = material !== lamp && material !== contact;
        mesh.castShadow = mesh.receiveShadow && type !== "dial" && type !== "band";
        parent.add(mesh);
      }
    }
    return {put,end};
  }
  function dispose() {
    for (const [g] of Object.values(list)) g.dispose();
    for (const m of [map,stone,metal,polish,lamp,contact]) m.dispose();
  }
  return {begin, dispose};
}

// Coordinates in each wall's frame are distance along the sill and distance
// beyond it. Only a generated door interrupts the wall. Low south courses
// keep the keeper and the feet of a pursuing crowd in view.
const walls = {
  N:[0,-1,6,8], E:[1,0,8,6], S:[0,1,6,8], W:[-1,0,8,6],
};
function buildRoom(dive, kit, group, fixture) {
  const { floor, room:id } = dive, room = floor.rooms[id];
  const rand = random(mix(floor.seed, id + floor.depth * 257 + 37 * floor.site));
  const {put,end} = kit.begin();
  const theme = floor.theme;
  const [tile, rock, edge, accent] = themes[theme];
  const area=district(floor.site), stone=new T.Color(rock).lerp(new T.Color(area.stone),.39);
  const {railHalf,spacing,ties,teeth}=pack.mine;
  const tone = (c,k=0.78 + 0.38*rand()) => new T.Color(c).multiplyScalar(k);
  const shadow = (x,z,w,d=w) => put("shade",0x0c0813,x,0.021,z,w,1,d);
  const warning = room.kind === "boss";
  const metal = warning ? 0xcb6751 : brass;
  put("block",0x18181e,0,-0.35,0,17.2,0.38,13.2);
  // Stagger the courses with dark grout and a field of irregular broken stones.
  for (let j=0; j<12; j++) {
    const z = j-5.5;
    for (let i=0; i<12; i++) {
      const x = (i - 5.5) * 1.5 + ((j%2)-0.5)*0.74;
      const light = 1.18 - Math.hypot(x,z)*0.048 + 0.20*rand();
      put("slab",tone(tile,light),x,-0.11-0.012*rand(),z,
        1.47 + 0.016*rand(),0.22,0.983,rand()*0.019-0.01);
      if (rand()<0.46) {
        const a = rand()*PI, dx=x+0.28*cos(a), dz=z-0.28*sin(a);
        put("block",tone(stone,0.54),dx,-0.002,dz,0.57,0.009,0.022,a);
        put("block",tone(stone,0.66),x,-0.002,z,0.25,0.009,0.017,a-0.71);
      }
    }
  }
  // Trim around the playable floor, with a second line of metal set flush.
  for (const [side,[dx,dz,r,half]] of Object.entries(walls)) {
    const yaw = Math.atan2(dx,dz);
    const hasDoor = room.doors.some(o=>o.side===side);
    const courses = side==="S" ? 1 : side==="N" ? 6 : 4;
    const X = (u,v) => dx*(r+v)+dz*u;
    const Z = (u,v) => dz*(r+v)-dx*u;
    function wall(type,c,u,v,y,width,height,depth,a=0) {
      put(type,c,X(u,v),y,Z(u,v),width,height,depth,yaw,0,a);
    }
    wall("trim",metal,0,-0.51,0,2*half,0.022,0.042);
    wall("trim",iron,0,-0.60,0,2*half,0.024,0.077);
    put("shade",0x110a14,X(0,0),0.024,Z(0,0),half*3.2,1,3,yaw);
    for (const sign of [-1,1]) {
      const start = hasDoor ? 1.31 : 0, length = half-start;
      wall("block",tone(stone,0.42),sign*(start+length/2),0.66,
        courses*0.235,length,0.47*courses,0.74);
      for (let c=0;c<courses;c++) {
        let u = start;
        while (u < half - 0.01) {
          let len = Math.min(half-u, 0.8 + rand()*0.67);
          if (half-u-len < 0.45) len=half-u;
          wall("slab",tone(c===courses-1 ? edge : stone),
            sign*(u+len*0.5),0.58 + rand()*0.05,c*0.49+0.21,len-0.018,0.48,0.97);
          u+=len;
        }
      }
      // A column at the shoulder of each vault, a keystone at each corner.
      for (const u of [hasDoor ? 1.66 : 2.27,half-0.49]) {
        const h = side==="S" ? 0.49 : courses*0.53;
        wall("slab",tone(edge,0.8),sign*u,0.43,h/2,0.81,h,1.26);
        for (const k of [0.10,0.86]) {
          wall("slab",tone(edge),sign*u,0.43,h*k,0.98,0.23,1.45);
          wall("trim",metal,sign*u,0.43,h*k+0.12,0.9,0.065,1.34);
        }
        if (h>1) wall("trim",iron,sign*u,-0.21,h/2,0.19,h*0.6,0.052);
      }
      if (side!=="S") {
        const u = sign*(side==="N" ? 3.83 : 3.5);
        const y=side==="N" ? 1.67 : 1.21;
        wall("trim",iron,u,-0.11,y-0.47,0.21,0.21,0.81);
        put("brass",iron,X(u,-0.4),y-0.32,Z(u,-0.4),0.38,0.26,0.38);
        put("brass",metal,X(u,-0.4),y-0.22,Z(u,-0.4),0.46,0.071,0.46);
        fixture.fire(X(u,-0.4),y,Z(u,-0.4));
      }
      // Warm chips, damp soil, lichen and gem seams cluster against the wall.
      for(let i=0;i<24;i++) {
        const u=sign*(start+length*rand()),v=-(rand()**2)*1.32;
        const size=0.025+rand()**3*0.17;
        put("rubble",tone(rand()<0.76?stone:edge),X(u,v),0.018,Z(u,v),size,size*0.7,size*1.67,rand()*PI);
      }
      for(let i=0;i<22;i++) {
        const u=sign*(start+length*rand()),v=1.28+rand()*3.6;
        const size=1.66+rand()*1.51, k=0.48/(v*v);
        if (hasDoor && Math.abs(u)<1.8) continue;
        put("rubble",tone(stone,k),X(u,v),-0.53,Z(u,v),size,size*(side==='S'?0.62:1.42),size,rand()*PI,rand()*0.41);
      }
    }
    if (hasDoor) {
      if(room.kind==="entry"){
        for(let k=0;k<ties;k++)wall("block",area.wood,0,-.36-k*spacing,.029,2.03,.032,.25);
        for(const sign of [-1,1]){
          wall("trim",iron,railHalf*sign,-1.56,.064,.099,.055,spacing*ties);
          wall("block",area.wood,1.48*sign,-.45,.67,.24,1.44,.22);
          wall("trim",pack.craft.wax,1.48*sign,-.45,1.26,.28,.106,.24);
        }
      }
      for(let i=0;i<teeth;i++)
        wall("trim",pack.craft.wax,2.08*(i+.5)/teeth-1.04,-.475,.074,.053,.034,.168);
      // Recessed stairs carry the same compass bearing as the generated link.
      for (let i=0; i<8; i++)
        wall("slab",tone(edge,0.9**(i*3)),0,i*0.41+0.16,-0.18-i*0.099,2.64,0.34,0.396);
      for (const u of [-1.16,1.16]) {
        wall("trim",metal,u,-0.46,0.013,0.08,0.029,1.1);
        for(let i=0; i<3;i++)
          wall("trim",brass,u,0.19+i*0.56,-0.052-i*0.14,0.063,0.03,0.47);
      }
      if(side==="N") {
        for (let i=0; i<13; i++) {
          const a = PI*(i+0.5)/13;
          wall("slab",tone(i===6 ? metal : edge),1.56*cos(a),0.45,
            2.64+sin(a)*1.56,0.67,i===6?0.85:0.61,1.22,a-PI/2);
        }
      }
      fixture.door(dx,dz,r,room.doors.find(o=>o.side===side).to);
    } else if (side==="N") {
      // In a dead end the arch becomes an inset shrine, never a false exit.
      wall("block",iron,0,-0.05,1.48,2.81,2.71,0.45);
      for (let i=-3;i<=3;i++)
        wall("trim",metal,i*0.32,-0.32,1.48,0.045,1.86-0.18*Math.abs(i),0.045);
      wall("trim",metal,0,-0.32,1.62,0.91,0.91,0.12,PI/4);
      wall("inlay",accent,0,-0.41,1.62,0.54,0.54,0.066,PI/4);
    }
  }
  // The floor dial is flush. Standable tiles never acquire a collider here.
  const radius = warning ? 2.68 : room.kind==="entry" ? 2.16 : 1.5;
  const inner = room.kind==="spring" ? 0x316d74 : tone(stone,0.71);
  put("dial",inner,0,-0.022,0,radius,0.077,radius);
  for (const r of [radius,radius*0.81,radius*0.54])
    put("band",metal,0,0.025,0,r,0.65,r);
  for(let i=0;i<teeth*4;i++) {
    const a=i*TAU/(teeth*4), large=i%4===0;
    const k=radius*0.9;
    put("trim",large ? edge : brass,k*sin(a),0.031,k*cos(a),
      large ? 0.095 : 0.036,0.021,radius*(large?0.155:0.066),a);
    if (large) {
      const q=radius*0.679;
      put("trim",metal,q*sin(a),0.029,q*cos(a),
        0.136,0.017,0.136,a+PI/4);
    }
  }
  put("band",metal,0,0.035,0,0.28,0.69,0.28);
  for(const a of [room.style*PI/6 + 0.15,PI*1.37]) {
    put("trim",edge,radius*sin(a)*0.26,0.036,radius*cos(a)*0.26,0.06,0.017,radius*0.55,a);
  }
  if (room.kind==="entry" || room.kind==="boss")
    fixture.portal(room.kind==="entry",radius);
  if (room.kind==="spring" || room.kind==="treasure") {
    for (let i=0;i<18;i++) {
      const r = 0.41+rand()*0.7, a=i*2.4;
      put("ember",room.kind==="spring" ? 0x77eed9 : 0xfbbb54, r*sin(a),0.04,r*cos(a),0.068,0.04,0.068);
    }
  }
  for (const {x,z,r} of room.traps) {
    shadow(x,z,r*3.5);
    put("dial",iron,x,-0.036,z,r,0.094,r);
    put("band",metal,x,0.04,z,r,1,r);
    for(let i=-2; i<=2; i++)
      put("trim",0x191921,x+i*r*0.31,0.032,z,0.16*r,0.029,r*(1.56-0.21*Math.abs(i)));
    fixture.trap(x,z,r);
  }
  // One shadow and one physical base per surveyed collision disc. Additional
  // props outside the room never occupy walkable terrain.
  function outcrop(x,z,r,height) {
    shadow(x,z,4*r);
    put("rubble",tone(stone,0.58),x,r*0.24,z,r*1.93,r*0.92,r*1.92,rand()*PI);
    if(theme==="roots") {
      // Knotted apple roots wrap a broken dressed stone.
      put("slab",tone(edge),x,height*0.36,z,1.38*r,height*0.79,1.31*r,room.style*0.58);
      for(let i=0;i<6;i++) {
        const a=i*PI/3;
        for(let j=0;j<5;j++) {
          const b=a+j*0.26, rad=r*(0.9-j*0.137), w=r*(0.15+j*0.025);
          put("stem",tone(0x735036),x+rad*sin(b),height*(0.12+j*0.17),
            z+rad*cos(b),w,height*0.4,w,b,-0.29,0.37);
        }
        const q = r*rand()*0.71;
        put("rubble",tone(0x608449),x+q*sin(a),height*0.81,z+q*cos(a),0.56*r,0.49*r,0.58*r);
        for(let j=0;j<4;j++)
          put("gem",tone(0x85b254),x+q*sin(a),height*0.87,z+q*cos(a),0.19,0.54,0.146,a+j,0.93);
      }
    } else if (theme==="crystal" || theme==="frost") {
      const icicle = theme==="frost";
      for (let j=0;j<9;j++) {
        const a=j*2.4, w=(0.35+rand()*0.24)*r, q=j*r/11;
        const h=height*(1.9-j*0.13);
        put("gem",tone(j%2 ? accent : edge),x+q*sin(a),h*0.39,z+q*cos(a),
          w,h,w*1.28,a,0.35*q);
        put("ember",icicle ? 0xc3fbff : 0xffb3ff,x+q*sin(a),h*0.73,z+q*cos(a),0.076,h*0.24,0.061,a,0.35*q);
      }
    } else if (theme==="cistern" || theme==="forge") {
      const hot = theme==="forge";
      const material = hot ? iron : edge;
      for (let i=0;i<4;i++) {
        const k=r*(i%3 ? 1.43:1.85);
        put("stem",tone(material),x,(i+0.5)*height/5,z,k,height/5,k,i*0.19);
        put("brass",brass,x,(i+1)*height/5,z,k+0.045,0.05,k+0.045);
      }
      put("dial",accent,x,height*0.79,z,r*0.81,0.068,r*0.81);
      put("ring",accent,x,height*0.825,z,0.7*r,1,0.7*r);
      if(hot) fixture.fire(x,height*0.98,z);
      else put("gem",accent,x,height,z,0.29,height*0.41,0.29);
    } else {
      put("slab",tone(edge),x,height*0.37,z,r*1.51,height*0.73,r*1.53);
      put("slab",tone(stone),x,height*0.75,z,r*1.77,height*0.14,r*1.74);
      for(let i=-1; i<=1; i++) {
        const xx=x+i*r*0.48, yy=height*0.87;
        put("rubble",tone(0xf1d9a5),xx,yy,z,0.44*r,0.52*r,0.57*r);
        for (const j of [-1,1]) put("rubble",iron,xx+j*0.1*r,yy+0.068*r,z+0.22*r,0.105*r);
        put("block",edge,xx,yy-0.09*r,z+0.23*r,0.17*r,0.09*r,0.12*r);
      }
    }
  }
  for(const o of room.obstacles) outcrop(o.x,o.z,o.r,o.r*(1.38+rand()*0.42));
  for(const s of [-1,1]) for(const q of [-1,1]) {
    // Outboard stonework continues beyond the playable walls into darkness.
    outcrop(8.99*s,5.05*q,0.81,1.72);
    if(q<0) outcrop(5.81*s,-7.18,0.9,3.18);
  }
  if (room.kind==="treasure") {
    for (const {x,z,r} of room.obstacles) {
      for(let j=0; j<27; j++){
        const a=j*2.4, k=rand()*r*0.64+r;
        put("brass",tone(0xf4b343),x+sin(a)*k,0.046,z+cos(a)*k,0.159,0.05,0.162,a,rand()*0.32);
      }
    }
  }
  if(warning) {
    // The court has no obstacle in the central cross.
    for(const sign of [-1,1]) for(const q of [-1,1]){
      for(let i=0;i<7;i++)
        put("trim",metal,sign*(2.46+i*0.46),0.03,q*(2.46+i*0.25),0.22,0.036,0.22,PI/4);
    }
  }
  end(group);
}

function fixtures(group,kit,soft,accent) {
  const emitters = [], doors = [], spikes = [];
  const portal = new T.Group(), needles = new T.Group();
  const trap = new T.Group(), seals = new T.Group();
  const light = new T.PointLight(accent,0,5,1.72);
  const fixed = kit.begin(), sigil = kit.begin(), gates = kit.begin();
  const warning = kit.begin(), teeth = kit.begin();
  let gateRadius = 0;
  group.add(portal,needles,trap,seals,light);
  function glow(c,x,y,z,r) {
    const g = new T.Sprite(new T.SpriteMaterial({map:soft,color:c,
      transparent:true,depthWrite:false,opacity:0.58,
      blending:T.AdditiveBlending,toneMapped:false}));
    g.position.set(x,y,z);
    g.scale.set(r,r,1);
    group.add(g);
    return g;
  }
  const build = {
    fire(x,y,z) {
      fixed.put("ember",0xff7423,x,y,z,0.34,0.77,0.35,0,0,0.1);
      fixed.put("ember",0xffef98,x-0.03,y-0.046,z+0.059,0.26,0.56,0.32,0,0,-0.17);
      emitters.push(glow(0xff922c,x,y,z+0.12,2.71));
    },
    door(dx,dz,r,to) {
      const yaw = Math.atan2(dx,dz);
      const center = new T.Group();
      center.position.set(dx*(r-0.97),0.067,dz*(r-0.97));
      center.rotation.y = yaw;
      group.add(center);
      // Backtracking stays available. Sealed links replace arrows with bars.
      const face = new T.MeshBasicMaterial({toneMapped:false});
      const wood = new T.BoxGeometry(0.71,0.057,0.138);
      for(const sign of [-1,1]) for(let k=0;k<2;k++) {
        const arm = new T.Mesh(wood,face);
        arm.position.set(0.28*sign,0,-k*0.38);
        arm.rotation.y=sign*0.58;
        center.add(arm);
      }
      const halo = glow(0xffad42,dx*r,0.29,dz*r,2.56);
      doors.push({to,center,face,wood,halo,anchor:center.position.x});
      const h=dz===1?0.46:2.18;
      for(let i=-4;i<=4;i++) {
        gates.put("trim",0x342c30,dx*(r+0.35)+dz*i*0.287,h*0.49,
          dz*(r+0.35)-dx*i*0.287,0.104,h,0.12,yaw);
      }
      for(const sign of [-1,1])
        gates.put("inlay",0xf05e34,dx*(r+0.2),h*0.52,dz*(r+0.2),
          1.42,0.066,0.068,yaw,0,sign*(h<1?0.21:0.78));
    },
    portal(isEntry,radius) {
      const color = isEntry ? 0xffc061 : 0x83f8ee;
      gateRadius = radius;
      light.color.set(color);
      light.position.set(0,1.38,0);
      sigil.put("ring",color,0,0.054,0,radius*0.803,0.5,radius*0.803);
      for(let i=0; i<12; i++){
        const a=i*TAU/12, k=radius*0.665;
        sigil.put("inlay",color,k*sin(a),0.056,k*cos(a),0.106,0.028,0.106,a+PI/4);
      }
    },
    trap(x,z,r) {
      warning.put("ring",0xffffff,x,0.057,z,r*0.96,1,r*0.96);
      for(let i=-2; i<=2; i++) {
        const count = 5-Math.abs(i);
        for (let j=0;j<count;j++) {
          const X=x+i*r*0.31,Z=z+(j-(count-1)/2)*r*0.32;
          teeth.put("gem",silver,X,0.04,Z,0.21,1.43,0.21);
          warning.put("ember",0xffffff,X,0.073,Z,0.093,0.072,0.093);
        }
      }
      spikes.push(glow(0xff2e13,x,0.22,z,r*2.7));
    },
  };
  function finish() {
    fixed.end(group);
    sigil.end(portal);
    gates.end(seals);
    warning.end(trap);
    teeth.end(needles);
    const alert = new T.MeshBasicMaterial({toneMapped:false});
    for (const o of trap.children) o.material=alert;
    return {
      update(s,time,cameraX,halfWidth) {
        const {ticks,cleared}=s.dive;
        const sealed=s.pests.length>0;
        seals.visible=sealed;
        for (const {to,center,face,halo,anchor} of doors) {
          // On portrait screens keep a hint pointing at either off-camera
          // stair. The aperture, trigger, lock and light stay at the threshold.
          if (anchor) center.position.x = T.MathUtils.clamp(anchor,
            cameraX - halfWidth + 0.48, cameraX + halfWidth - 0.48);
          center.visible=!sealed;
          face.color.set(cleared.includes(to)?0x82cece:0xffcf74);
          halo.material.color.set(sealed?0xff381a:face.color);
          halo.material.opacity = 0.27+0.097*sin(time*3);
        }
        portal.visible=gateRadius>0 && !sealed;
        light.intensity=portal.visible?3.6+1.2*sin(time*2.5):0;
        for(let i=0;i<emitters.length;i++)
          emitters[i].material.opacity=0.52+0.1*sin(time*7.4+i*4)+0.06*sin(time*11.5+i*3);
        // The warning is part of the collision contract, even with motion reduced.
        const phase=ticks%90, active=phase>=60, ready=phase>=36;
        alert.color.set(active?0xff3b22:ready?0xffb52c:0x996451);
        needles.visible=active;
        for (const halo of spikes) halo.material.opacity=active?0.81:ready?0.39:0.023;
      },
      dispose() {
        alert.dispose();
        for (const {wood,face} of doors) {
          face.dispose();
          wood.dispose();
        }
        group.traverse(o=>{
          if (o.isSprite) o.material.dispose();
          if (o.isInstancedMesh) o.dispose();
        });
        group.clear();
      },
    };
  }
  return {build,finish};
}

// The valley stays resident during a dive. This separate scene borrows the
// host's animated actors, combat telegraphs, particles and WebGL context.
export function cavern(soft) {
  const scene = new T.Scene(), shells = new T.Group();
  const camera = new T.OrthographicCamera(-12,12,9,-9,0.1,75);
  const kit = workshop(soft);
  scene.background = new T.Color(0x0b0c15);
  const sky = new T.HemisphereLight(0x9fa5b0,0x6f4c44,1.12);
  const key = new T.DirectionalLight(0xc3e1f5,1.86);
  key.position.set(-5,13,3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:0.25,far:31});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-0.00036;
  key.shadow.normalBias=0.018;
  const lamp = new T.PointLight(0xffc578,11.8,6,1.72);
  const torches = [-1,1].map(sign=>{
    const fire = new T.PointLight(0xff9d45,19,7,1.74);
    fire.position.set(sign*3.83,1.89,-5.16);
    return fire;
  });
  const spill = new T.PointLight(0xff9d45,26,11,1.71);
  spill.position.set(0,3,5);
  const dust = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({map:soft,transparent:true,size:0.15,opacity:0.82,
      depthWrite:false,blending:T.AdditiveBlending}),
  );
  const rand = random(0xd35c), points=[];
  for(let i=0;i<139;i++) points.push((rand()-0.5)*16,rand()*3,(rand()-0.5)*12);
  dust.geometry.setAttribute("position", new T.Float32BufferAttribute(points,3));
  scene.add(shells,sky,key,lamp,...torches,spill,dust);
  const focus = new T.Vector3();
  let view, previous;
  function draw(s, dt, opts, w, h, reset, zoom, time) {
    const d=s.dive, p=s.player, room=d.floor.rooms[d.room];
    const changed = room!==previous;
    if (changed) {
      view?.dispose();
      const [,,,accent,bounce,skylight]=themes[d.floor.theme];
      spill.color.set(bounce);
      key.color.set(skylight);
      dust.material.color.set(accent);
      const batch=fixtures(shells,kit,soft,accent);
      buildRoom(d,kit,shells,batch.build);
      view=batch.finish();
      previous=room;
    }
    const seconds = opts.reduced ? 0 : time;
    lamp.position.set(p.x,2.39,p.z+0.87);
    for(const [i,fire] of torches.entries())
      fire.intensity=23+1.9*sin(seconds*6.4+i*4)+1.2*sin(seconds*8+i);
    dust.position.set(0.38*sin(0.56*seconds),0.18*sin(seconds),0.35*cos(0.39*seconds));
    dust.visible=!opts.reduced;
    // Keep the whole floor in landscape. On narrow portrait displays follow
    // only the horizontal component and keep both vertical exits visible.
    const aspect=w/h, span=Math.max(16.5,13.7/aspect);
    camera.right=span*aspect*0.5;
    camera.left=-camera.right;
    camera.top=span*0.5;
    camera.bottom=-camera.top;
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
    const edge = Math.max(0,10-camera.right/zoom);
    const k=changed || reset || opts.reduced ? 1 : 1-Math.exp(-12*dt);
    focus.x+=(p.x*edge/7.65-focus.x)*k;
    focus.z=-0.45;
    camera.position.set(focus.x,27,focus.z+16.4);
    camera.lookAt(focus);
    view.update(s,seconds,focus.x,camera.right/zoom);
    return changed;
  }
  return {
    scene,camera,focus,draw,
    dispose() {
      view?.dispose();
      kit.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
      key.shadow.dispose();
      scene.clear();
    },
  };
}
