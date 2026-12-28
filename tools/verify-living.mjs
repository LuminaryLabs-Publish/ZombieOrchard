// Verify retained evidence against a rebuilt production package, offline.
// Use the hosted check as a separate release action. No credentials required.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync as read, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { resolve, sep } from "node:path";

const dir = ".agent/production/living/";
const json = name => JSON.parse(read(dir + name + ".json"));
const sum = data => createHash("sha256").update(data).digest("hex");
const coverage = json("captures/coverage");
const catalog = json("catalog");
assert.deepEqual(coverage.report, catalog.report);
assert.equal(sum(JSON.stringify(catalog.models)), catalog.report.sha256);
assert.equal(new Set(Object.values(catalog.models).map(x => x.geometry)).size, 1510);
const previous = JSON.parse(read(".agent/production/valley/evidence/models.json"));
assert.deepEqual(Object.keys(catalog.models).sort(), Object.keys(previous.models).sort());
for (const [key, now] of Object.entries(catalog.models)) {
  const old = previous.models[key];
  assert.notEqual(now.geometry, old.geometry, key + " geometry unchanged");
  assert.notEqual(now.triangles, old.triangles, key + " topology unchanged");
}
const cameras = ["front", "rear", "left", "right", "top", "underside", "three-quarter"];
assert.deepEqual(coverage.fields, ["stamp", "candidateSha256", ...cameras]);
const names = new Set();
let frames = 0;
for (const [file, rec] of Object.entries(coverage.index)) {
  assert(/^[a-z]+\.json\.gz$/.test(file));
  const bytes = read(dir + "captures/" + file);
  assert.equal(sum(bytes), rec.sha256);
  const rows = JSON.parse(gunzipSync(bytes));
  assert.equal(Object.keys(rows).length, rec.representations);
  for (const [id, [stamp, ...hashes]] of Object.entries(rows)) {
    assert(!names.has(id));
    names.add(id);
    const source = catalog.models[id.replace(/-lean$/, "")];
    assert.equal(stamp, source.stamp);
    assert.equal(file, source.id + ".json.gz");
    assert.equal(hashes.length, 1 + cameras.length);
    assert(hashes.every(v => /^[0-9a-f]{64}$/.test(v)));
    frames += hashes.length - 1;
  }
}
for (const [id, m] of Object.entries(catalog.models)) {
  assert(names.has(id));
  if (m.id === "grass") assert(names.has(id + "-lean"));
}
assert.equal(frames, 11130);
assert.equal(frames, coverage.total);
assert.deepEqual(coverage.counts, {full:10570, lean:560});
// Match rendered assets to the same estate and wetness. Terrain and grass are
// cut to the live survey. Weather tints the shared timber material.
const site = json("site-models");
const channels = json("channels"), details = json("details");
assert.deepEqual(Object.keys(channels).sort(), Object.keys(catalog.report.types).sort());
const modes = ["Final","Clay","Wireframe","Section","Shadow","Occlusion",
               "Albedo","Normals","Roughness","Metalness","Emissive","UV checker"];
for (const [family, shot] of Object.entries(channels)) {
  assert.equal(shot.farm, "917/0");
  assert.equal(shot.name, family+" · 6");
  assert.equal(shot.geometry, site[family].geometry);
  assert.equal(+shot.triangles, site[family].triangles);
  assert(shot.info.endsWith(site[family].stamp));
  if (!["ground", "grass"].includes(family)) {
    assert.equal(shot.geometry, catalog.models[family+"6"].geometry);
    assert.equal(+shot.triangles, catalog.models[family+"6"].triangles);
  }
  assert.deepEqual(shot.modes, modes);
  assert.match(shot.sha256, /^[a-f0-9]{64}$/);
}
assert.equal(Object.keys(details).length, 8);
for (const [family, shot] of Object.entries(details)) {
  for(const field of ["farm", "name", "info", "geometry", "triangles"])
    assert.equal(shot[field], channels[family][field]);
  assert.equal(shot.width, 2048);
  assert.equal(shot.height, 2048);
  assert.match(shot.sha256, /^[a-f0-9]{64}$/);
}
const low = json("world-low"), high = json("world-high");
assert.deepEqual(Object.keys(high).sort(), Object.keys(low).sort());
assert.equal(Object.keys(high).length, 14);
for (const [name, shot] of Object.entries(high)) {
  assert.equal(shot.quality, "high");
  assert.equal(low[name].quality, "low");
  assert.deepEqual(shot.pose, low[name].pose);
  assert.notEqual(shot.sha256, low[name].sha256);
}
const before = json("previous/world-high");
assert.notEqual(high.water.sha256, before.water.sha256);
for (const view of ["first-harvest","survey","deck","profile","reopened"])
  assert.equal(high[view].sha256, before[view].sha256);
assert.equal(json("anchors").orientations, 24);
assert.equal(json("anchors").total, 200000);
const opening = json("opening");
assert.deepEqual(opening.map(x => [x.width, x.auto]), [[960,true],[390,false]]);
assert(opening.every(x => x.picked > 0 && x.errors.length === 0));
const archives = json("archives");
assert.equal(archives["Zombie-Orchard-Actors.zip"].items, 440*7);
assert.equal(archives["Zombie-Orchard-World.zip"].items, frames-440*7);
const placement = json("placement"), simulation = json("matrix");
assert.equal(placement.seeds, 50000);
assert.equal(placement.gates, 200000);
assert.equal(placement.approachFailures + placement.obstructions, 0);
assert.equal(placement.sites.length, 18);
assert.equal(simulation.worlds.starts, 50000);
assert.equal(simulation.sessions, 6000);
assert.equal(simulation.stalls, 0);
assert.equal(Object.keys(simulation.groups).length, 12);
for (const run of Object.values(simulation.groups))
  assert.equal(run.won + run.keeper + run.heart, 500);
const files = readdirSync("dist", {recursive:true, withFileTypes:true})
  .filter(x => x.isFile())
  .map(x => resolve(x.parentPath, x.name).slice(resolve("dist").length+1).split(sep).join("/"))
  .sort();
const manifest = files.map(name => {
  const expected = sum(read(name));
  assert.equal(sum(read("dist/" + name)), expected, name);
  return expected + "  " + name + "\n";
}).join("");
assert.equal(archives["Zombie-Orchard-Web.zip"].items, files.length);
const release = sum(manifest);
const ids = ["P1","P2","P3","P4","P4fit","P5","A1","A2","A3"];
const baseline = json("cycles/P1");
for (const id of ids) {
  const r = json("cycles/" + id);
  assert.equal(r.cycle, id);
  assert.equal(r.matchedKitFiles, 2366);
  assert.equal(r.workflowTree, baseline.workflowTree);
  assert.equal(r.engine, json("domains").engine);
  assert.equal(r.strategy.stalls, 0);
  assert.equal(r.routes.obstructions + r.sight.exposed, 0);
  assert.equal(r.campaigns.length, 2);
  assert(r.campaigns.every(c => c.waves.length === 5 && c.ended === "won"));
  assert.deepEqual(r.journey, json("journey"));
  assert.deepEqual(r.browser.sound, [32,32]);
  assert.deepEqual(r.browser.errors, []);
  if (id === "P4fit") assert.equal(r.runtimeDigest, json("previous/P5").runtimeDigest);
  if (id === "P5" || id.startsWith("A"))
    assert.equal(r.runtimeDigest, release);
  if (!id.startsWith("A")) continue;
  assert.equal(r.framework.sharedDrive, true);
  assert(Object.values(r.framework.documents).every(v => v.unchanged));
  assert.equal(r.routes.legacy, 100);
  assert.equal(r.routes.replays, 18);
  const live = json("public");
  assert.equal(r.public.manifest, sum(read(dir + "public.json")));
  assert.equal(r.domainReport, sum(read(dir + "domains.json")));
  assert.equal(r.public.expectedCommit, r.runtimeCommit);
  assert.equal(r.public.checked, files.length);
  assert.equal(r.public.matched, files.length);
  assert.deepEqual(live.files.map(f => f.file).sort(), files);
  for (const item of live.files) {
    assert(item.ok);
    assert.equal(sum(read("dist/" + item.file)), item.sha256);
  }
}
console.log({release, files:files.length, frames, reviews:5, audits:3});
