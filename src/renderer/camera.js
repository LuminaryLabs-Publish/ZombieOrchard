import { clamp } from "../orchard/rules.js";
export function framePlay(width, height, camera, compact) {
  const aspect = width / height;
  const span = compact
    ? Math.max(camera.compactSpan, 11 / aspect)
    : Math.max(camera.span, 14 / aspect);
  const right = (span * aspect) / 2;
  return { left: -right, right, top: span / 2, bottom: -span / 2 };
}
export function focusOn(p, cam, home) {
  if (home) {
    // Lead the eye up the last run of the road, so the door and rock
    // shoulders clear the clock. Leave space to see pursuit on the return.
    const lead = clamp((p.z + 9) / (home.porch.z + 9), 0, 1);
    const edge = Math.max(0, home.ends.east[0] - cam.right * 0.38);
    return [
      clamp(p.x, -edge, edge),
      0,
      Math.min(p.z - 2.45 * lead * lead * (3 - 2 * lead), home.ends.south[1] - 2.5),
    ];
  }
  const edge = Math.max(0, 20 - cam.right * 0.48);
  return [clamp(p.x, -edge, edge), 0, clamp(p.z, -12, 12)];
}
// Speed comes from presented world displacement rather than a held key. Dead
// zones and continuous easing avoid breathing at walls or on short key taps.
export function travelCamera(profile) {
  let x,
    z,
    still = 0,
    approach = 0,
    speed = 0,
    moving = false,
    grain = 0;
  const eased = (t) => t * t * (3 - 2 * t);
  const limit = (t) => clamp(t, 0, 1);
  return (p, dt, opts, { reset = false, play = true, danger = false } = {}) => {
    const d = x == null ? 0 : Math.hypot(p.x - x, p.z - z);
    x = p.x;
    z = p.z;
    if (reset || !play || opts.reduced || d > 3.5) {
      speed = grain = approach = still = 0;
      moving = false;
    } else if (dt > 0) {
      const raw = Math.min(profile.run * 1.3, d / dt);
      speed += (raw - speed) * (1 - Math.exp(-24 * dt));
      moving = raw > (moving ? profile.exit : profile.enter);
      still = moving ? 0 : still + dt;
      const settling = still >= profile.settle;
      approach = limit(
        approach +
          (settling && !danger ? dt / profile.close : -dt / profile.open),
      );
      if (!opts.zoom) approach = 0;
      const target =
        profile.walkGrain * limit(speed / profile.walk) +
        (profile.sprintGrain - profile.walkGrain) *
          limit((speed - profile.walk) / (profile.run - profile.walk));
      grain =
        opts.grain && !settling
          ? grain + (target - grain) * (1 - Math.exp(-18 * dt))
          : 0;
      if (grain < 0.00002) grain = 0;
    }
    return {
      speed,
      still,
      grain,
      zoom: 1 / (1 - profile.zoom * eased(approach)),
    };
  };
}

// A slow frame during a menu or cold shader compilation cannot reduce
// detail. Require sustained pressure and restore resolution more slowly.
export function resolutionBudget(limits){
  let scale=1,slow=0,fast=0;
  return (dt,low,active,reset=false)=>{
    if(reset){scale=1;slow=fast=0;}
    if(!active||!dt)return scale;
    const cost=dt*(low?limits.mobile:limits.desktop);
    slow=cost>1.36 ? slow+(cost>3?3:1) : Math.max(0,slow-1);
    fast=cost<1.06 ? fast+1 : 0;
    if(slow>=12){
      scale=Math.max(low ? .68 : .86,scale-.08);
      fast=slow=0;
    }else if(fast>=128){
      scale=Math.min(1,scale+.04);
      fast=slow=0;
    }
    return scale;
  };
}
