import { clamp } from "../orchard/rules.js";
// A separate projected state keeps the collision step, seed streams and saves exact.
export function capturePoses(s, previous) {
  const poses = previous || new Map();
  poses.clear();
  for (const v of [s.player, ...s.pests, ...s.hands, ...s.bolts])
    poses.set(v, { x: v.x, z: v.z, yaw: v.yaw || 0, swing: v.swing || 0 });
  return poses;
}
export function present(s, poses, fraction, jump) {
  if (!poses) return s;
  const f = clamp(fraction, 0, 1);
  const blend = (v) => {
    const last = poses.get(v);
    if (!last || Math.hypot(last.x - v.x, last.z - v.z) > jump) return v;
    const dy = (v.yaw || 0) - last.yaw;
    return {
      ...v,
      x: last.x + (v.x - last.x) * f,
      z: last.z + (v.z - last.z) * f,
      yaw: last.yaw + Math.atan2(Math.sin(dy), Math.cos(dy)) * f,
      swing:
        v.swing > last.swing
          ? v.swing
          : last.swing + ((v.swing || 0) - last.swing) * f,
    };
  };
  return {
    ...s,
    player: blend(s.player),
    hands: s.hands.map(blend),
    pests: s.pests.map(blend),
    bolts: s.bolts.map(blend),
  };
}
