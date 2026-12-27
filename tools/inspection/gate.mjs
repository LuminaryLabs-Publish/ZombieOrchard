// Project adapter for the Luminary Asset Production Kit's shared capture contract.
// Validate the actual bytes before handing immutable hashes to Nexus Sequence.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createCore } from "../../src/orchard/factory.js";
import assert from "node:assert/strict";
export const sha = (b) => createHash("sha256").update(b).digest("hex");
export const angles = {
  front: [0, -1, 0],
  rear: [0, 1, 0],
  left: [-1, 0, 0],
  right: [1, 0, 0],
  top: [0, 0, 1],
  underside: [0, 0, -1],
  "three-quarter": [1, -1, 0.75],
};
export const axis = "Blender-Z-up; front=-Y; left=-X";
export function readView(b) {
  assert.equal(b.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(b.subarray(12, 16).toString(), "IHDR");
  assert.equal(b.subarray(-8, -4).toString(), "IEND");
  return {
    sha256: sha(b),
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
  };
}
export function inspect(m) {
  const errors = [];
  if (
    m.axisConvention !== axis ||
    m.projection !== "orthographic" ||
    !m.quality
  )
    errors.push("convention");
  if (
    !m.modelId ||
    !m.representation ||
    !/^[0-9a-f]{64}$/.test(m.candidateSha256)
  )
    errors.push("candidate");
  if (m.views.length !== 7 || new Set(m.views.map((v) => v.view)).size !== 7)
    errors.push("roster");
  const verified = {};
  for (const [name, dir] of Object.entries(angles)) {
    const v = m.views.find((v) => v.view === name);
    if (
      !v ||
      !v.path ||
      v.candidateSha256 !== m.candidateSha256 ||
      v.width < 128 ||
      v.height < 128 ||
      !Number.isInteger(v.width) ||
      !Number.isInteger(v.height) ||
      JSON.stringify(v.direction) !== JSON.stringify(dir) ||
      !/^[0-9a-f]{64}$/.test(v.sha256) ||
      !(v.coverage > 0)
    )
      errors.push(name);
    else verified[name] = v.sha256;
  }
  return {
    target: m.modelId + "|" + m.representation,
    revision: m.candidateSha256,
    status: errors.length ? "HOLD" : "CAPTURE_READY",
    verified,
    failures: errors,
  };
}
const doc = JSON.parse(
  readFileSync(new URL("./inspection.nexus", import.meta.url)),
);
export function gateFactory() {
  const operation = {
    id: "asset-validate-multiview",
    version: "1",
    inputs: { capture: "object" },
    outputs: { gate: "object" },
    pure: true,
    execute: ({ capture }) => ({ gate: inspect(capture) }),
  };
  const { n } = createCore([], [operation]);
  return async (capture) => {
    const inputs = { capture };
    const check = n.sequence.lint(doc, { inputs });
    assert.ok(check.ok, JSON.stringify(check.diagnostics));
    const r = await n.sequence.run(doc, inputs, { record: true });
    const replay = await n.sequence.reproduce(r.receipt);
    assert.deepEqual(replay.outputs, r.outputs);
    return r.outputs.gate;
  };
}
