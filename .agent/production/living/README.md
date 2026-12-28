# Zombie Orchard · The living orchard

[Play on Pages](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Runtime source](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/e69670d2d0663566fb8491a8f5c633bd1d259b1b) · [Initial plan](plan.md) · [Production decisions](../spine.jsonl) · [Review notes](reviews.md)

![Orchard title screen](review/title.webp)

**Play** starts the same five-night campaign. Walk toward the apple at the keeper’s feet. Follow the tracks to the gold Heart, spend supplies before calling dusk and protect both health bars. Press **L** for the map and field ledger. Damaged roads, shops, rescues and outbreaks belong to one continuing valley. After the 18th farm, future winters test the farms already restored.

## What changed

| Area | Evidence and limits |
|---|---|
| Movement | The fixed simulation remains at 30 Hz. The renderer blends successive poses, follows the displayed keeper, eases the canopy out of the sightline and places feet on the surveyed surface or bridge. [30, 60, 90 and 120 Hz interpolation plus 126 camera bounds](motion.json) and [six character families on a controlled stride](foot.json) measure motion separately from actual frame times. |
| Generation | Land, drainage, routes, foundations, tree rows and habitat pass through one survey. [50,000 farm layouts](placement.json) had zero blocked routes and zero failed approaches across 200,000 gates. The original 100-seed fixture now has zero misaligned gates and zero trunk centers inside the restricted band. All 100 legacy layouts kept their digest. Old saves keep their original layout, including historical imperfections. |
| Models | [440 rigged actors, 750 scenery designs and 320 field designs](models.json) reproduce through Nexus. The [catalogue](catalog.json) compares actual vertex positions independently of tint. These are 1,510 distinct procedural variants from 24 authored families. Materials and lighting use the browser renderer. A passing geometry check cannot establish photorealism. |
| Ledger | The weathered book gathers Map, Farm, Market, Crew, Satchel and Guide. It reads the active route and uses a walking margin zombie. [Six isolated display sizes](ledger.json) cover tabs, touch, shortcuts, pointer tracking and reduced motion. The separate full-game checks use WebGL. |
| Atmosphere | Three ground-following mist banks on high and one on low share the weather state. Wet soil, precipitation, wind, contact bursts and illumination react to play. Grain follows actual travel and reaches zero once still. The orthographic camera closes its visible span by up to 4%. Grain and zoom have separate settings. |
| Campaign | [6,000 direct rules simulations](matrix.json) under 12 combinations of strategy and difficulty completed without stalls. The [Nexus host journey](journey.json) restored 18 farms, followed three plots through 19 reloads and 95 nights and reached year three. The [domain report](domains.json) separates real engine checks from simulated XR and loopback networking. |

![Daytime harvest and night defense](review/field.webp)

## How the checks work

[Factory and kit bindings](../../../docs/KIT_GRAPH.md) · [Model editing](../../../tools/workshop.md) · [Reproduce all views](../../../tools/inspection/README.md) · [Full seven-view index](captures/coverage.json)

A complete generation produced 10,570 full-detail views and 560 reduced grass views. The rig repair replaced the first actor captures. All 11,130 final PNGs passed the projection, dimensions, coverage, model stamp and digest checks. The 25 contact sheets were inspected by family, with selected closer views. This was a software-assisted inspection. There is no independent human art signoff on 1,510 models. Each family receipt is a compressed JSON object keyed by design, with seven ordered image digests. Both full-size archives are supplied separately from the website to keep the player download small.

![Animated keeper, walker and channel tests](review/workshop.webp)

The [63 workshop views](workshop.json) cover walking, sprinting, harvest, repair, wading, attack, injury, shading channels and a crossing before and after repair. The [14 field views](world.json) use Old Orchard and Riverbend. The field review adds a diagnostic camera in the local test server. The gameplay screenshots above use the normal camera.

![Survey, gate views and barn threshold](review/gates.webp)
![Riverbend crossing, waterline and loaded repair](review/riverbend.webp)

## The ledger in play

![Farm map on the illustrated ledger](review/map.webp)
![Portrait title and night HUD](review/touch.webp)

The diagnostic map above isolates the interface for layout inspection. The [browser walkthrough](cycles/P5.json) and [ford retest](cycles/P4fit.json) use the integrated build. The automated ending tests load ordinary last-playable saves, advance the final ticks and retry each result. Complete campaign runs are separate from these focused browser tests.

## Frame pacing

The game retained full output resolution in the pickup optimization. The matching Riverbend repair frame dropped from 81 to 44 draw calls. On the [flooded approach](cycles/P2.json) the change was 83 to 46. Both comparisons use seed 62336. The same cost reduction need not translate directly to smoother frames.

| SwiftShader at low quality | Idle FPS | Walking FPS | First night FPS |
|---|---:|---:|---:|
| 960 × 540 before | 0.41 | 0.52 | 0.63 |
| 960 × 540 after | 0.31 | 0.61 | 0.36 |
| 390 × 844 before | 0.82 | 0.75 | 0.37 |
| 390 × 844 after | 0.51 | 0.89 | 0.44 |

[Before](pacing-before.json) · [After](pacing-after.json) · [Repeat the real-clock test](../../../tests/pacing.py)

The sandbox has no hardware GPU. These were short samples of eight animation intervals per state on a shared host, with different generated orchards. They are useful for spotting stalls and checking movement state. Frame times were inconsistent and **missed both targets**. Do not infer a hardware speedup from this table. A named desktop and phone still need a sustained 20-minute siege, latency, thermal and frame-time checks. The physical 60 and 30 FPS goals, ten-person onboarding study and independent art review remain unverified.

## Release and repeatability

[Audit decisions](audits.md) · [Hosted file digests](public.json) · [Archive hashes](archives.json) · [Event anchor test](anchors.json) · [High-quality camera set](world-high.json) · [Matched low-quality views](world-low.json) · [24 material sheets](channels.json) · [Eight detail images](details.json)

A ground-level check reopened the ford. Compare the prior lamp position at left with the repaired bank at right. The repair leaves the action ring and saved bridge state unchanged.

![The lamp moves out of the crossing](review/bank.webp)

Use Node 24 from the repository root. Run `npm run build` and then `node tools/verify-living.mjs`. This verifies the local package against retained evidence. To recalculate the key inputs use `npm test`, `node tests/anchors.mjs`, `node tests/routes.mjs 50000`, `npm run check:campaigns`, `npm run check:models` and `node tests/journey.mjs`. For live verification, retrieve the files from Pages again and compare every byte. A local receipt alone cannot prove the current public state.

The Web archive is the playable build. Serve its root over HTTP. The Actors and World archives contain the orthographic PNGs and metadata. The Reviews archive opens at index.html and includes the high and low field cameras, retained earlier crossing, workshop, ledger and gameplay checks.
