// Fast independent verification of the compact inspection ledger. Use
// tools/inspection/reconcile.mjs to recheck the source PNGs themselves.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {angles,sha} from "../tools/inspection/gate.mjs";
import {createOrchardGame} from "../src/game.js";
import {workshop} from "../src/art/workshop.js";
const read=file=>readFileSync(".agent/production/first-light/"+file);
const record=JSON.parse(read("coverage.json"));
const studio=workshop({value:0});
const {product}=await createOrchardGame({studio,verify:true,fx:false});
const keys=new Set(Object.keys(product.manifest));
assert.deepEqual(record.fields.slice(2),Object.keys(angles));
assert.deepEqual(product.light.review.views,Object.keys(angles));
const actual={full:0,lean:0};
for(const [file,summary] of Object.entries(record.index)){
  const compressed=read(file);
  assert.equal(sha(compressed),summary.sha256);
  const models=JSON.parse(gunzipSync(compressed));
  assert.equal(Object.keys(models).length,summary.representations);
  for(const [key,[stamp,mesh,...images]] of Object.entries(models)){
    const lean=key.endsWith("-lean");
    const base=lean?key.slice(0,-5):key;
    const recipe=product.manifest[base];
    assert(recipe&&file===recipe.id+".json.gz",key);
    if(!lean)assert(keys.delete(key));
    else assert(recipe.id==="grass"&&stamp===models[base][0]);
    assert.equal(images.length,7);
    assert([mesh,...images].every(s=>/^[a-f0-9]{64}$/.test(s)));
    if(["keeper51","barn5"].includes(key)){
      assert.equal(studio.inspect(recipe.id,recipe.index).stamp,stamp);
    }
    actual[lean?"lean":"full"]+=images.length;
  }
}
assert.equal(keys.size,0);
assert.deepEqual(actual,record.counts);
assert.equal(actual.full,product.light.release.models*7);
assert.equal(actual.lean,product.models.grass.count*7);
assert.equal(record.total,actual.full+actual.lean);
const starts=JSON.parse(read("starts.json"));
assert.equal(starts.farms,product.light.composition.farms);
assert.equal(starts.naturalPairs,3600);
assert.equal(starts.n,50000);
assert.equal(JSON.parse(read("simulations.json")).stalls,0);
console.log(JSON.stringify({verified:record.total,...actual}));
