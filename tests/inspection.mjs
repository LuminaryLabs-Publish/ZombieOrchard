import assert from "node:assert/strict";
import { angles, axis, gateFactory, sha } from "../tools/inspection/gate.mjs";
const gate = gateFactory();
const hash = sha("marked fixture");
const fixture = {
  modelId: "asymmetric",
  candidateSha256: hash,
  projection: "orthographic",
  quality: "test",
  axisConvention: axis,
  representation: "mesh",
  views: Object.entries(angles).map(([view, direction]) => ({
    view,
    direction,
    candidateSha256: hash,
    sha256: sha(view),
    width: 1024,
    height: 1024,
    path: view + ".png",
    coverage: 100,
  })),
};
assert.equal((await gate(fixture)).status, "CAPTURE_READY");
for (const alter of [
  (m) => m.views.pop(),
  (m) => (m.axisConvention = "Y up"),
  (m) => (m.views[1] = m.views[0]),
  (m) => (m.views[2].candidateSha256 = sha("old")),
  (m) => (m.views[1].direction = [1, 0, 0]),
  (m) => (m.views[1].coverage = 0),
  (m) => (m.views[0].width = 32),
]) {
  const bad = structuredClone(fixture);
  alter(bad);
  assert.equal((await gate(bad)).status, "HOLD");
}
console.log(
  "Nexus Sequence inspection replay · one complete fixture accepted, seven invalid fixtures held",
);
