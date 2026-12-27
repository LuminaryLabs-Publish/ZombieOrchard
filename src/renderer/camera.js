import { clamp } from "../orchard/rules.js";
export function framePlay(width, height, camera, compact) {
  const aspect = width / height;
  const span = compact
    ? Math.max(camera.compactSpan, 11 / aspect)
    : Math.max(camera.span, 14 / aspect);
  const right = (span * aspect) / 2;
  return { left: -right, right, top: span / 2, bottom: -span / 2 };
}
export function focusOn(p, cam) {
  const edge = Math.max(0, 20 - cam.right * 0.48);
  return [clamp(p.x, -edge, edge), 0, clamp(p.z, -12, 12)];
}
