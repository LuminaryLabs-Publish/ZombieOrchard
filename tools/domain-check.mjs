// Offline, read-only QA against a clean NexusEngine 0.0.7 checkout.
// Run after npm run build with node tools/domain-check.mjs --dist.
// No network transport, hosted model, MCP server or headset is required.
// This tests contracts and a real round trip through gameplay. It does not
// provide multiplayer, an XR renderer or runtime AI services.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { figure, pose } from "../src/art/figures.js";
import { Box3 } from "../src/vendor/three.js";
import { createOrchardGame } from "../src/game.js";
import { catalog, dist, STEP, validateSave } from "../src/orchard/rules.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const engine = resolve(process.env.NEXUS_DIR || join(root, "../engine"));
const pin = JSON.parse(readFileSync(join(root, "src/vendor/versions.json")));
const git = (...args) =>
  execFileSync("git", ["-C", engine, ...args], { encoding: "utf8" }).trim();
assert.equal(pin.commit, "ca2a2584b3d173b245a11101ecf7abd0c8fd968b");
assert.equal(
  git("rev-parse", "HEAD"),
  pin.commit,
  "Wrong NexusEngine checkout",
);
assert.equal(git("status", "--porcelain"), "", "Engine checkout must be clean");
const domain = (path) => join(engine, "src/core-domains", path);
const load = (name, file = "index.js") =>
  import(pathToFileURL(domain(join(name, file))).href);
const [
  build,
  composition,
  authoring,
  compute,
  inference,
  harness,
  mcp,
  network,
  xr,
  camel,
  agent,
] = await Promise.all([
  load("build/artifact"),
  load("composition"),
  load("authoring/mesh", "geometry.js"),
  load("compute"),
  load("inference"),
  load("harness"),
  load("mcp"),
  load("network"),
  load("xr"),
  load("camel/runtime", "asyncify.js"),
  load("agent"),
]);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
for (const [name, data] of Object.entries(pin.files)) {
  assert.equal(
    hash(readFileSync(join(root, "src/vendor", name + ".js"))),
    data.sha256,
  );
}
const evidence = { engine: pin.commit };
const staged = process.argv.includes("--dist");
const manifest = await build.createArtifactManifestService().create({
  root: join(root, "src"),
  target: "browser",
  planId: "orchard-offline",
});
const verifyFiles = async () => {
  const service = build.createArtifactIntegrityService();
  const source = await service.verify(join(root, "src"), manifest);
  return staged && source.ok
    ? service.verify(join(root, "dist/src"), manifest)
    : source;
};
assert.deepEqual(
  (await verifyFiles()).failures,
  [],
  "Missing or different source files",
);
if (staged)
  assert.deepEqual(
    readFileSync(join(root, "index.html")),
    readFileSync(join(root, "dist/index.html")),
  );
evidence.build = {
  src: manifest.contentHash,
  files: manifest.files.length,
  comparedToDist: staged,
};

// Reproduce the actual Sequence before comparing the installed kit closure.
const game = await createOrchardGame({ verify: true, fx: false });
const { estate, models } = game.product;
const ids = game.capabilities();
const registry = composition.createKitRegistryService(
  composition.createEngineRegistrySnapshot(),
);
const kits = ids.filter((id) => registry.getKit(id));
assert.deepEqual(ids.filter((id) => !registry.getKit(id)).sort(), [
  "orchard-production",
  "orchard-season",
]);
const planner = composition.createCompositionPlanningService(
  registry,
  composition.createCapabilityGraphService(registry),
);
const plan = planner.plan({ kits });
assert(plan.ok, JSON.stringify(plan.missing));
assert.deepEqual(plan.selected, [...kits].sort(), "Missing dependency in game");
assert(!planner.plan({ kits: [...kits, "missing-orchard-kit"] }).ok);
evidence.composition = {
  registeredKits: kits.length,
  projectKits: ids.length - kits.length,
};

// Convert the exact compiled character buffers into Nexus mesh records.
// Check triangle winding, closed edge counts and manifold fans, including tools.
let actors = 0,
  parts = 0,
  triangles = 0,
  variants = 0,
  soleError = 0;
for (const model of Object.values(models).filter((m) => m.family === "actor")) {
  // Sample each costume on a full stride through the hit pose. One
  // centimetre is the most visible sole offset allowed at farm scale.
  for (let v = 0; v < model.count; v++) {
    const moving = figure(model.id, v).clone(true);
    variants++;
    for (let i = 0; i <= 30; i++) {
      const tool = ["branch", "axe", "scythe"][i % 3];
      pose(moving, { time: i * STEP, attack: i / 30, moving: true, tool });
      const box = new Box3().setFromObject(moving, true);
      soleError = Math.max(soleError, Math.abs(box.min.y));
      assert(
        Number.isFinite(box.max.y) && soleError < 0.01,
        "Unseated or invalid rig " + model.id,
      );
      const grip = moving.getObjectByName("grip");
      if (grip)
        assert.deepEqual(
          grip.children.filter((m) => m.visible).map((m) => m.name),
          [tool],
        );
    }
  }
  const obj = figure(model.id);
  actors++;
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const {
      attributes: { position },
      index,
    } = m.geometry;
    const vertices = Array.from({ length: position.count }, (_, i) => ({
      id: "v" + i,
      position: [position.getX(i), position.getY(i), position.getZ(i)],
    }));
    const faces = Array.from({ length: index.count / 3 }, (_, i) => ({
      id: "f" + i,
      vertices: [0, 1, 2].map((j) => "v" + index.getX(i * 3 + j)),
    }));
    const checked = authoring.inspectAuthoringMesh({
      vertices,
      faces,
      attributes: [],
    });
    assert.equal(
      checked.faces * 3,
      checked.edges * 2,
      model.id + "/" + m.name + " has an open edge",
    );
    triangles += checked.faces;
    parts++;
  });
}
assert.equal(actors, 6);
evidence.authoring = {
  actors,
  parts,
  triangles,
  variants,
  maximumSoleErrorMm: Math.ceil(soleError * 1000),
  scope: "Topology of base costumes and tools. Pose checks cover all 440 skinned designs.",
};

// On the same starting plot, calculate the maximum affordable tower count
// independently in the pinned Camel WASM interpreter and compare live debits.
assert(game.act("play"));
const start = game.snapshot()["active-session"];
const wasm = readFileSync(domain("camel/runtime/artifacts/camel-browser.wasm"));
assert.equal(
  hash(wasm),
  JSON.parse(
    readFileSync(domain("camel/runtime/artifacts/browser-integrity.json")),
  ).sha256,
);
const vm = await camel.createAsyncifiedInterpreter(wasm, {
  request: () => {
    throw Error("Camel host calls disabled");
  },
});
const cost = catalog.turret[2];
const budget = await vm.execute({
  id: "orchard-tower-budget",
  filename: "budget.camel",
  entry: "Main",
  action: "run",
  source: `workflow int Main(int coins, int planks, int metal, int price, int lumber, int iron) {
  int count=0;
  while (coins >= price && planks >= lumber && metal >= iron) {
    count+=1; coins-=price; planks-=lumber; metal-=iron;
  }
  return count;
 }`,
  args: [
    start.money,
    start.wood,
    start.scrap,
    cost.money,
    cost.wood,
    cost.scrap,
  ],
  steps: 1000,
  tasks: 1,
  callDepth: 16,
  hostCapabilities: [],
  resolveImports: false,
  timeoutMs: 2000,
});
assert.equal(budget.status, "PASS");
assert.equal(
  budget.value,
  1,
  "Opening balance no longer buys exactly one tower",
);
assert(game.act("construction") && game.act("trade", "turret"));
for (let i = 0; i < 17; i++) game.step(STEP, { x: 1 });
assert(dist(game.view().built[0], game.view().player) > 2);
assert(game.act("construction") && !game.act("trade", "turret"));
assert.match(game.view().message, /supplies/i);
for (const [key, price] of Object.entries(cost))
  assert.equal(game.view()[key], start[key] - price);
assert.equal(game.view().built.length, budget.value);
evidence.camel = {
  runtime: "WASM",
  affordableTowers: budget.value,
  blockedDoubleSpend: true,
};

// A local read-only resource makes the seed and targets available to the
// picker probe. Only the context-read decision can pass through the harness.
const trial = await createOrchardGame({ fx: false });
assert(trial.act("play"));
assert(trial.act("pref", { key: "auto", value: false }));
const uri = "orchard://trial/harvest";
const resources = mcp.createMcpRegistry();
resources.registerProvider({
  id: "orchard",
  resources: [
    {
      name: "harvest",
      uri,
      mimeType: "application/json",
      read: () => {
        const { player, fruit, seed } = trial.view();
        return { player, fruit, seed };
      },
    },
  ],
});
const router = harness.createDecisionRouter({
  discover: () => resources.listResources().map((r) => ({ id: r.name })),
  authorize: ({ decision }) =>
    decision.action === "request_context" &&
    decision.capabilityId === "harvest",
});
const decision = {
  decisionId: "fruit",
  loopId: "trial",
  action: "request_context",
  capabilityId: "harvest",
};
assert.equal(
  router.resolve({ ...decision, action: "invoke_capability" }).code,
  "UNAUTHORIZED",
);
const route = router.resolve(decision);
assert(route.ok);
const targetUri = resources
  .listResources()
  .find((r) => r.name === route.route.capabilityId).uri;
const data = JSON.parse(
  (await resources.readResource(targetUri)).contents[0].text,
);
assert.deepEqual(data.fruit, start.fruit);
evidence.harness = { route: route.route.capabilityId, writeDenied: true };
evidence.mcp = { localResource: targetUri, fruit: data.fruit.length };

// Match a local 1-nearest-neighbor prediction to the CPU compute kernel.
// No paid or remote model is used. Actual game commands must collect it.
const provider = compute.createJavaScriptComputeProvider({
  kernels: {
    distances: ({ input }) =>
      input.fruit.map((f) => ({
        targetId: String(f.id),
        distance: dist(input.player, f),
      })),
  },
});
const host = compute.createComputeHost({ providers: [provider] });
const graph = {
  id: "orchard-distance",
  nodes: [
    {
      id: "distances",
      kernelId: "distances",
      reads: [],
      writes: [],
      bindings: [],
      dispatch: { x: 1, y: 1, z: 1 },
      indirect: null,
    },
  ],
};
const kernels = { distances: { id: "distances", entryPoint: "distances" } };
host.syncDescriptors({ buffers: {}, kernels, graphs: { [graph.id]: graph } });
const computed = await host.executeGraph({
  graph,
  executionOrder: ["distances"],
  buffers: {},
  kernels,
  input: data,
  context: {},
});
const hits = computed.outputs.distances;
assert.equal(hits.length, data.fruit.length);
evidence.compute = { provider: computed.providerId, distances: hits.length };
const modelId = "local-1nn";
const pool = inference.createInferenceProviderPool({
  providers: [{ id: "orchard", protocol: "offline" }],
  instances: [
    {
      id: "picker",
      providerId: "orchard",
      models: [modelId],
      capacity: 1,
      free: true,
    },
  ],
});
const answer = await inference.executeInference({
  pool,
  request: inference.createInferenceRequest({
    id: "nearest",
    modelId,
    input: data,
  }),
  adapter: {
    async infer({
      request: {
        input: { player, fruit },
      },
    }) {
      const distance = (f) => (player.x - f.x) ** 2 + (player.z - f.z) ** 2;
      return {
        status: "ok",
        output: fruit.reduce((best, f) =>
          distance(f) < distance(best) ? f : best,
        ),
      };
    },
  },
});
assert.equal(answer.status, "ok");
assert.equal(pool.snapshot().leases.length, 0);
const target = answer.output,
  targetId = String(target.id);
assert.equal(xr.focusTarget(hits, Math.hypot(...estate.extent) * 2), targetId);
evidence.inference = { adapter: modelId, selectedFruit: target.id };

// Synthetic XR hand selection, deterministic loopback and replay rejection.
const rig = xr.createXRRig();
const frame = {
  frame: 1,
  hands: { right: { intent: "select", pressed: true, targetId } },
  targets: hits.map((h) => ({ id: h.targetId })),
};
const selected = rig.update(frame).events.find((e) => e.type === "select");
assert.equal(selected.targetId, targetId);
assert.equal(rig.update(frame).events.length, 0);
evidence.xr = { simulated: true, targetId, duplicateSuppressed: true };
let record = network.createReplicationRecord();
const send = (input) => {
  const tick = trial.view().frame;
  const packet = network.createInputEnvelope({
    sequence: tick + 1,
    tick,
    peerId: "local",
    input,
  });
  const rx = network.acceptInputEnvelope(
    record,
    JSON.parse(JSON.stringify(packet)),
  );
  assert(rx.accepted);
  record = rx.record;
  assert.equal(network.acceptInputEnvelope(record, packet).reason, "stale");
  trial.step(STEP, rx.envelope.input);
};
for (let i = 0; i < 90 && dist(trial.view().player, target) > 1.65; i++) {
  const p = trial.view().player,
    range = dist(p, target);
  send({ x: (target.x - p.x) / range, z: (target.z - p.z) / range });
}
assert.equal(trial.view().picked, 0);
send({ collect: true });
const run = trial.view();
assert.equal(run.picked, 1);
assert(!run.fruit.some((f) => f.id === target.id), "Wrong fruit picked");
const packet = network.createSnapshotEnvelope({
  sequence: 1,
  tick: run.frame,
  state: run,
});
const accepted = network.acceptSnapshotEnvelope(
  record,
  JSON.parse(JSON.stringify(packet)),
);
assert(accepted.accepted);
assert.equal(
  network.acceptSnapshotEnvelope(accepted.record, packet).reason,
  "stale",
);
assert.deepEqual(validateSave(accepted.envelope.state, trial.product.estate), run);
evidence.network = {
  loopbackFrames: run.frame,
  collected: targetId,
  duplicateSnapshotRejected: true,
};

// Bind the proof to the source version. A later build must requalify.
const id = "orchard-harvest",
  sourceRevision = manifest.contentHash;
const goals = agent.createAgentGoalMap({
  graph: agent.createAgentGraph({ id: "orchard-checks" }),
  verifiers: {
    harvest: async () => ({
      ok: (await verifyFiles()).ok && run.picked === 1 && run.apples === 1,
      receiptRef: "harvest:" + run.frame,
      evidenceRefs: [sourceRevision, "fruit:" + targetId],
    }),
  },
});
goals.add({
  operationId: "plan",
  expectedRevision: 0,
  id,
  goal: {
    outcome: "Pick one selected apple and round-trip a valid save",
    origin: "inferred",
    sourceRevision,
    gates: [{ id: "pick", check: "harvest" }],
  },
});
goals.implemented({
  operationId: "implementation",
  expectedRevision: 1,
  id,
  sourceRevision,
  receiptRef: sourceRevision,
});
const result = await goals.verify({
  operationId: "verify",
  expectedRevision: 2,
  id,
  context: { sourceRevision, facts: {} },
});
assert.equal(result.result.status, "verified");
assert.equal(
  goals.evaluate(id, { sourceRevision: sourceRevision + "-changed", facts: {} })
    .status,
  "stale",
);
evidence.agent = {
  goal: id,
  status: result.result.status,
  changedSource: "stale",
};
console.log(JSON.stringify(evidence, null, 2));
