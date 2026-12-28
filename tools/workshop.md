# Zombie Orchard model workshop

Run `python -m http.server 5173 --bind 127.0.0.1` in the repository root. Open [the workbench](http://127.0.0.1:5173/tools/workshop.html). This tool stays outside the shipped game. It loads the game’s pinned Nexus runtime, verifies the collection and model receipts and draws the same WebGL meshes and shaders as the game.

## Review an asset

- Pick a family and zero-based design index. Tree 15 shows the high-standard form in its second age band. Enter seed 62335 at Old Orchard to inspect an opening and 62336 at Riverbend for a rainy crossing.
- Use the camera selector for seven fixed directions and the playing angle. Add the keeper for scale. Place on farm shows nearby props at the first matching instance. If the seed uses another design in this family the bench previews a substitution. The exact placements count distinguishes those cases.
- Change the pose, adjust the time slider, or clear Hold frame for playback. Walk, sprint and wade advance by distance. Pick the axe or scythe to check the grip. Use Flooded crossing to compare the blocked and bridged states.
- Compare the final surface with normals, roughness, metalness, emissive, UV checker, albedo, clay and wireframe. The grass detail control switches the actual draw range. A full-detail-only mesh keeps its original geometry.
- Width and height scale a local preview. The tree controls alter actual trunk taper, crown spread and first fork height. Exposure varies the vertex colour independently of geometry. Reset cuts restores that recipe. No edits affect a player's save.
- Save review exports the current frame and JSON of the input controls, selected seed, view, component surfaces, placement coordinates, bounds, sockets and source model receipt. The recorded game recipe and the local modifications are separate. Check new geometry against every affected planting and route before promoting an edit into the source.

## Source and checks

`src/orchard/models.nexus` binds surface descriptors from `src/art/surfaces.js` to the workshop's sculpt operation. Shared geometry lives in the figure, scenery and field modules. Keep changes in those producers so each consumer uses the same mesh.

Run `node tests/articulation.mjs` for deterministic canopy edit isolation and sole contact on the field and ford. With Playwright and Chromium available, run `EVIDENCE=../review-workshop CHROMIUM=/path/to/chromium python tests/workshop.py` for synchronized browser contact sheets. Inspect the original PNGs before deciding whether to accept an edit. The seven-direction inventory gate is a separate whole-catalog test.

## Making comparable images

A survey changes the ground and grass meshes. Weather changes the material tint used by the model stamp. Keep the farm, site, wetness, control values and index constant when comparing two revisions. The browser check uses Old Orchard, seed 917, design 6, daylight and 0.22 wetness. Run these from the root with CHROMIUM set to a Chromium executable and Python Playwright installed.

```sh
node tools/inspection/site.mjs > ../site-models.json
EVIDENCE=../channels python tools/inspection/materials.py
EVIDENCE=../details DETAIL=1 python tools/inspection/materials.py
```

The first command builds independent signatures for these exact conditions. The second exports a 12-panel sheet per family. The last exports eight 2,048-pixel detail crops. The grass asset spans the field, so its diagnostic crop uses four times magnification. For the whole-catalog geometry inventory use the [inspection procedure](inspection/README.md).

Section cuts actors through their body pivot. A long weapon can shift the bounds away from the torso. For scenery, the cutting plane goes through the selected object's bounds before adding the keeper for comparison. Shadow shows self-shadowing on the object. Occlusion is a mask diagnostic. White means no separate ambient occlusion texture is bound. Use the final and albedo images to inspect shading in the vertex colors. For cast shadows on soil use the field views.
