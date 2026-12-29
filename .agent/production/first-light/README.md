# First Light

[Play Zombie Orchard](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Runtime commit](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/7883ed5498b08e8e13883ab24bf9be8e75a5884c) · [Pages build and deploy](https://github.com/LuminaryLabs-Publish/ZombieOrchard/actions/runs/52462087879)

**Deployed on main.** The ten-second entrance is available on a new farm. Continue keeps the existing position and inventory. After the first viewing, enable **Settings → First Light on next new farm** to replay on a fresh plot. Escape, Enter, Space and Skip intro go straight to the yard. Reduced motion skips the sequence.

**Performance remains open.** Short software-rendered tests missed the active frame rate targets by a wide margin. The work below establishes visual and gameplay coverage. Native GPU timing and an uncoached playtest still need separate evidence.

![The lanterns catch the doors. The farmer crosses the sill, adjusts the hat and walks into the playable orchard.](release.jpg)

[Capture record](capture.json) · The silent preview was captured from the matching local build on seed 9182 at 24 evenly spaced samples per game second. It shows the ten-second shot followed by a deliberate walk and first pickup. The capture clock is independent of real-time performance.

## What changed in play

| Goal | Factory responsibility | What we checked |
| --- | --- | --- |
| Opening cinematic | The site, preload, camera and handoff scenes use the current farm and farmer. The camera rises over the same path the player walks. | [Watch and skip](pilot.json) agree at the first controllable tick. The shot spends no sunlight and grants no fruit. |
| Movement and actions | The keeper and work scenes drive the walk, hat touch, harvesting, repairs, construction, clearing, carrying and combat poses. The game commits each action. | [Rig checks](materials.json) inspect 440 actors, contact on all 60 keepers and every one of the 3,600 keeper and barn combinations. Minimum sampled margin was 0.309 m. |
| Clothing and form | The workshop generates the keeper body, face, clothing, footwear and tool details. Actor copies use independent skeletons. | [Farmer and barn](pair.jpg) and [front and reverse lighting](lighting.jpg) show the references used to review silhouette, cloth and pose. |
| Materials | Family recipes share procedural texture sets and preserve existing custom shaders. Standard surfaces use color, normal, occlusion, roughness and metalness channels. Rain alters the response. | 2,290 PBR material bindings across 24 families. Separate emissive elements can retain their own shader. Shared maps keep the number of textures bounded. |
| Environment and atmosphere | The same dark frontier stays outside the starting lane. Fog, dust, the lamps, contact sounds and the transition to the normal gameplay camera follow the shot. | [Second layout](second-layout.jpg), [mobile navigation](journey.jpg) and [verified public run](online.json). Fog and saved exploration remain tied to the active farm. |

The [Nexus Sequence adapter](../../../src/orchard/first-light.js) binds 20 separate editable scenes to the existing game. The [workshop](../../../src/art/workshop.js) applies those recipes to the models. The [engine record](domains.json) pins Nexus 0.0.7 at `ca2a2584b3d173b245a11101ecf7abd0c8fd968b`. Its upstream package metadata still reads 0.0.5. XR and network checks in this record are simulated and loopback checks.

## Farmer and barn before expansion

[The pilot](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/40d76d7f1f52759b7d2bf398490d1b39d29943b7) used Old Orchard seed 9182, keeper 51 and barn 5. We isolated that pair for 14 views and checked 601 motion samples, ten exit comparisons and both pickup controls. The early cut showed an empty doorway, a large foreground apple and a sky gap on tall screens. Changing the reveal time, door recess, apple scale, first hint and camera pitch fixed those views.

[Original pilot](first-light.jpg) · [Portrait with the pair held fixed](portrait.jpg) · [New layout using its own keeper and barn](second-layout.json) · [Final landscape](release.json)

The pilot ran 15 scenes. [Catalog expansion](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/798b243a2bacc11a2eddac4a84b7b14305c0cbb9) brought the total to 20. The second natural layout on seed 4021 used keeper 42 and barn 39. The same opening still allowed a manual pickup. A held input through the transition produced no accidental harvest.

| Catalog | Designs |
| --- | ---: |
| Keeper, crew and undead | 440 |
| Buildings, trees, props and crossings | 750 |
| Field and gameplay detail | 320 |
| **Total** | **1,510** |

The [coverage index](coverage.json) links family receipts for 10,570 geometric renders and 560 additional reduced grass views. The seven views were front, rear, left, right, top, underside and three-quarter. The inspection tool checked full images, dimensions, visible content, membership and hashes. Reprocessing the source images reproduced every compressed receipt. [Family samples](groups.jpg), the pilot, [barn recheck](barn-recheck.jpg) and browser lighting were visually inspected. The flat-light inspection images establish geometric coverage. Visual judgment and material review were sampled. The repository holds sample sheets and receipts, with the raw batch retained only in the temporary workspace.

## Five complete passes

Each pass rebuilt the game, tested both pickup controls, replayed the historical campaign and all 18 Mountain Clock journeys, then compared 63 earlier save fixtures byte for byte. From P2 the campaign comparison also made the actual journey from the barn. The [pass register](reviews.json) includes separate package hashes, routes and results.

| Pass | What failed or was missing | Repair and recheck |
| --- | --- | --- |
| P1 · First minute | Seed 32660 put a second windfall within automatic pickup range. A held key could cross the transition. | Move the competing windfall around its own tree, clear input at transfer and honor system reduced motion. [50,000 starts](starts.json) covered all 18 farms and all 3,600 pairings. |
| P2 · Choices | The older automation began near the heart. Work motions were hard to distinguish. | Start a second replay on the porch and drive poses from the active job. [95 nights](porch-campaign.json), 19 wins, 19 reloads, three slots and [18 paid clock trips](porch-clock.json) on that route. |
| P3 · Motion and light | The barn tint changed. Dry clothing and missing near-field particles weakened the rain and dawn shots. | Reopen the barn images and check the same geometry fingerprint. Add wet response, dust and timed audio cues. [Inspect eight light and angle combinations](lighting.json). |
| P4 · Access and cost | Dense groups slowed the software renderer. A door obscured the reverse inspection view. | Trim distant detail, avoid unseen work, bound resolution and reposition the review camera. [162 sieges](siege.json) reached 32 attackers, with no timeout. Touch claim, preview, map and mine entry were checked. |
| P5 · Release | Optional camera compilation could block entry. Image receipts needed a link to the release manifest. | Direct transfer on failure, handoff in the standard tests and a manifest check. The final clean build retained campaign and save results. Active frame rate remains below target in the sandbox. |

The separate [frontier survey](delivery.json) visited 50,000 neighborhoods and checked 199,996 shared edges. The [6,000 dungeon simulations](simulations.json) made 13,488,302 steps across 18 farms, with 4,742 extractions, 1,258 deaths and zero stalls.

## Three release audits

| Audit | Result |
| --- | --- |
| A1 · Intent | Checked each promise against its owning scene and images. The motion, exits and restored state matched the pilot. The release passed the actor, door, campaign, save and domain rechecks. |
| A2 · Reconstruction | Restored 240 source, test, tool and evidence files by Git blob identity. Rebuilt and rechecked the catalog. The package digest matched P5, A1 and A3. Seven bad inspection cases were correctly rejected. Physical replay remains open. |
| A3 · Delivery | [115 served files](livechecks.json) matched GitHub, including the index and 114 source files. Fresh Play through the first pickup, save and cached Continue worked on Pages. Both full campaign runs used the matching sandbox build. A disposable checkout of the previous release rebuilt, passed the standard tests and reproduced its historical journey. |

![Live Pages page on a new farm, before the handoff and after a cached return.](online.jpg)

The public run used an isolated Chromium profile on seed 76523496. Reload reused 53 cached resources. The first apple and seed survived. The browser used the sandbox proxy and controlled presentation time. A separate HTTPS byte comparison verified the served code. The two unchanged music tracks were excluded from the comparison and playback tests. The original Pages workflow blob stayed at `2532acdfb94fe786eae0b40da8927ec803a553a6`.

## Frame delivery and remaining checks

Six interval samples per active condition in low quality on Chromium with SwiftShader. These are short software-renderer diagnostics. The [original trace](timing-before.json) and [repeat trace](timing-after.json) include frame percentiles and renderer counters.

| Viewport | Walking, before → after | At night, before → after |
| --- | ---: | ---: |
| 960 × 540 | 0.46 → 0.76 FPS | 0.20 → 1.13 FPS |
| 390 × 844 | 0.46 → 0.92 FPS | 0.27 → 1.56 FPS |

[Ten warm starts and returns](cycles.json) held 25 textures and 36 event listeners after returning to the title. The test used one browser session, forced garbage collection and fixed time. It cannot establish sustained memory behavior. The open checks are sustained 60 FPS at 1080p on desktop, 30 FPS on a physical midrange phone, rotation, device memory, input latency and a first-time player finding the first action without coaching.

## Production record

Guide 150 protected player choice. Guide 200 connected intent to the records below. Guide 201 reopened dependent work after changes. Guide 199 made the whole opening responsible for legibility. Guide 080 bounded the corrections each factory could make. Guide 140 compared the five passes. Guide 203 tracked integration, publication and the three 15-step audits.

[Original plan](plan.jsonl) · [Current First Light spine](spine.jsonl) · [Project timeline](../spine.jsonl) · [Five reviews and 45 audit entries](reviews.json) · [Delivery and rollback](delivery.json) · [Reproduction commands](../../../README.md#reproducing-first-light)
