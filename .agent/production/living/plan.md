# Zombie Orchard | The living orchard

**End-to-end production plan · Nexus Engine 0.0.7 · 27 December 2026**

[Game](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Audited source](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/6bb1dbf3437f2103554feef99bda19ca27babf67) · [Existing production spine](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/.agent/production/spine.jsonl) · [Prior release evidence](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/main/.agent/production/valley/evidence)

**Status** — Proposed upgrade, grounded in the current release. New factory names, thresholds and screen treatments below are design decisions to test. Prior release results remain a comparison point. Implementation, publication and fresh acceptance are separate milestones.

## What a player should experience

Press Play and see a ripe apple just beyond the keeper. A worn track leads back to the golden Heart. Ruts bend toward the gate, grass thickens along the verge, and the rows leave room to run. As the keeper walks, boots land on the visible ground. Leaves stir and a trace of grain enters the world image. Stop and the camera eases closer. The grain disappears completely. In the distance, mist drifts through a low hollow without hiding an attacker.

Open a weathered orchard ledger. A small, top-down zombie shuffles after the pointer along its margins. A folded map shows the actual route to a flooded ford. Pay for the bridge. The deck appears between its banks, the crossing becomes faster and the map redraws that connection. An extra attack route makes the choice matter that night. Reopening the save restores all three changes.

**Protect the game already there.** Keep one Play or Continue entry, five nights, optional opportunities, three protected plots, six landscapes, 18 persistent farms, six specialists, five facilities, three grafts, outbreaks and recurring winters. Preserve the 1,510 designs, keyboard and touch controls, automatic and manual play, difficulty, practice without duplicate rewards and both failure conditions. Aim for believable materials, contact and movement while preserving recognizable silhouettes and the warm Heart against cold night scenes.

## Evidence and the first decision

| Current evidence | Consequence for production |
|---|---|
| In a controlled 60 Hz browser trace, ten frame callbacks returned five distinct keeper X positions. The 30 Hz simulation advanced 0.175 m at a time and the renderer places the keeper directly at those coordinates. | Interpolate the visible pose and follow camera together. Preserve the gameplay clock. Measure physical device performance separately. |
| Across seeds 0–99 with site = seed modulo 18, 359 of 4,396 trunk centers scored below 0.6 on the [track sampler](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/src/art/landscape.js), affecting 96 farms. In 46 cases the active gate scored above 1.25. | Rebuild placement around connected paths. The sampler approximates distance to painted tracks. Confirm obstruction separately by testing footprints along the entire movement path. |
| Dirt and grass share a track sampler, but orchard rows, gates and event positions come from separate logic. The player is positioned on a plane. Foreground trees switch size abruptly. | Give the renderer, movement, collision, map, foliage and events one source for the terrain and routes. Remove the abrupt size switch. |
| The hills are distant scenery. The play camera is orthographic at 52 degrees. Cliff detail uses local coordinates while marks in the soil use world space. | Check scale, silhouette, texture filtering and motion separately. Test any new walkable slopes explicitly. No single low-resolution bug has been established. |
| The bottom dock has five permanent menu buttons alongside status panels, map and touch controls. The journal presents the valley as numbered circles. | Concentrate secondary actions in one ledger. Keep urgent information and direct controls in play. |
| The current weather includes fog density changes, precipitation, dust and event bursts. | Reuse existing events, wind and lighting. Add spatial fog and material-specific responses with a shared cost limit. |

**First playable proof** — Open two separate fixtures from the [journey driver](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/tests/journey.mjs). Use Gentle with seed 62335 at Old Orchard and day two of seed 62336 at Riverbend. Start in Old Orchard, pick fruit, walk to the Heart and defend it. In rainy Riverbend, open the ledger, reach the ford, repair it, fight, save and reopen. Check the alternate choice of leaving the ford flooded. Complete the five-night arc and confirm the valley update. Do this with representative assets before scaling to all sites. A component becomes useful when the player can see its effect and act on it.

## Production authority and editable source

Use the Luminary Framework Master, Strategic Direction and current Master Guide Tracker on the shared drive at each new work session. Use Guide 033 for this action plan, 200 and 201 for production memory and forward decisions, 011, 092, 150, 199 and 203 for the integrated game and release, and 010 and 140 for capture and production reviews. Use the live 0.0.7 code to resolve API differences in older guidance.

| Existing source | Responsibility in the upgrade |
|---|---|
| [Nexus pin](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/src/vendor/versions.json) | Verify branch 0.0.7, commit ca2a2584b3d173b245a11101ecf7abd0c8fd968b, actual imports and bundle digests. Package metadata still says 0.0.5. |
| [Collection](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/main/src/orchard) | Keep collection.nexus as the composition entry. Extend estate.nexus and models.nexus with versioned inputs and outputs. Keep the content brief and named authoring parameters editable. |
| [Project operations](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/src/orchard/factory.js) | Register trusted operations through orchard-production. Project operations own generation. Nexus kits supply world, asset, object, actor, spatial, physics, material, lighting, render, particle, camera, presentation and diagnostics capabilities. |
| [Host](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/src/game.js) | Keep orchard-season authoritative for time, input, economy, damage and saves. Make new departures and verified replays resolve through the same production path. |
| [Models](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/main/src/art) and [presentation](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/main/src/renderer) | Existing local providers build meshes and draw WebGL, UI and sound from the published state. Keep GPU handles, DOM nodes and browser sound objects outside portable receipts. |

A **kit** provides a reusable capability. A **factory** combines named operations and editable inputs into a reproducible result. The proposed .nexus files are project-owned Nexus Sequence definitions. The existing Three.js WebGL provider remains responsible for drawing the results under the Nexus host. They prepare geometry recipes, settings, rules and bindings at build time or when a farm opens. The runtime consumes those results on each tick and frame. Avoid re-running a production sequence every frame.

### Dependency order

```mermaid
flowchart TD
    A["Pin baseline and saves"] --> B["Prove Sequence replay"]
    B --> C["Author model footprints"]
    B --> D["Shape terrain and drainage"]
    C --> E["Connect gates and landmarks"]
    D --> E
    E --> F["Fit rows and crossings"]
    F --> G["Publish surfaces and collision"]
    G --> H["Move and animate"]
    G --> I["Layer foliage and shade"]
    G --> J["Draw ledger and map"]
    H --> K["Tune camera and effects"]
    I --> K
    J --> L["Review playable farm"]
    K --> L
    L --> M{"All checks pass?"}
    M -->|No| N["Repair responsible factory"]
    N --> L
    M -->|Yes| O["Expand and recheck"]
    classDef source fill:#ede3cb,stroke:#846b40,color:#30291c
    classDef process fill:#d7e7f3,stroke:#507b99,color:#142d42
    classDef check fill:#fff0bd,stroke:#926316,color:#422c0c
    classDef repair fill:#f5d9cf,stroke:#9e4a35,color:#47231b
    classDef good fill:#d9ead8,stroke:#44794d,color:#203d24
    class A,B,C,D source
    class E,F,G,H,I,J,K process
    class L,M check
    class N repair
    class O good
```

**Concrete Sequence wiring.** Follow the current collection’s named steps and explicit input bindings. The following additions are proposed project operations. The host will continue using the pinned engine’s existing Sequence API.

| Named operation | Reads | Returns to the next operation |
|---|---|---|
| orchard.forms | Existing brief plus family recipe bindings | Stable model IDs, geometry references, bounds and sockets |
| orchard.land | Seed, generator version, site and extent | Terrain, water and buildable masks |
| orchard.routes | Land, mission anchors, actor radii and crossing state | Route graph, lane widths, exclusion zones and travel costs |
| orchard.fit | Forms, land, routes and saved choices | Supported placements, surfaces, collision and visible paths |
| orchard.present | Fitted farm, actor profiles, time, quality and preferences | Render, weather, camera, event and ledger bindings |
| orchard.inspect | Candidate, view set and reference state | Versioned evidence, failure locations and review status |

For the ford, keep one stable crossing ID. On a confirmed repair tick, validate proximity and resources, commit the payment and reward once, then publish the changed surface, navigation edge, enemy approach and map revision together. Prepare both presentation states in advance and switch them on the same update as the route. Replaying a load rebuilds the bindings without emitting the purchase again.

**Where edits belong.** Keep the Sequence definitions, family parameters and operations in `src/orchard/`. Extend `estate.js` for deterministic placement, `rules.js` for traversal and `valley.js` for the saved consequences. Bind simulation and save versions in `src/game.js`. Use `src/art/` for editable model producers, surface generation and rigs. Connect `src/boot.js` and `src/renderer/world.js` to an interpolated presentation snapshot. Put framing in `camera.js`, page interaction in `ui.js` and `journal.js`, paper treatments in `src/styles.css` and synchronized cues in `src/audio/mixer.js`. Keep production inspection tools separate from the browser bundle.

**Factory contract.** Bind world seed, generator version, site, saved decisions, art set and quality tier. Use stable child seeds per site, zone, object and purpose. Gameplay randomness stays independent of cosmetic variation. Publish stable IDs, metres, axis convention, transforms, sockets, bounds, support surfaces, occupied footprints, route permissions and dependency versions. Visual density must never change the collision layout, reward stream or enemy timing.

Register each operation’s input and output shapes. Run `n.sequence.lint(doc, { inputs })`, then `n.sequence.run(doc, inputs, { record: true })` and `n.sequence.reproduce(result.receipt)`. Compare portable outputs. Record external images and measurements as hashed references after capture. Reproduce the camera and configuration inputs independently of GPU-specific pixel results. Change one parameter and verify that only its intended dependents change. Reopen a clean build. Rebuild an interrupted batch from completed records without duplicating artifacts or rewards.

**Compatibility check before bulk work.** The inspected Luminary Asset Production Kit uses a shared multi-view gate, but its inspection helper imports an older factory service absent at the pinned 0.0.7 location. Preserve the gate’s camera and hash checks. Bind them through a project-local Sequence operation and compare a valid fixture with one missing view, a wrong axis, duplicate angle and stale model hash. Require rejection of every invalid fixture. Use the Asset Production Kit’s inspection/factories/shared-multiview-gate.nexus as the reference. Keep the engine, shared kits and GitHub workflows unchanged.

## 1 · Smooth movement, camera and animation

**Factories proposed** — motion.nexus publishes movement and pose profiles by actor, speed, surface and tool. camera.nexus publishes framing, visibility, motion limits and reduced-motion settings. Use Guides 078, 080, 089 and 159.

1. Retain the fixed 30 Hz authoritative simulation and input buffering. Store previous and current transforms by stable entity ID. Interpolate position, shortest-angle facing, tool sockets and the camera target using the remaining fraction of a tick. Advance the camera from that same visual pose. Keep hit tests, pickups and saves on authoritative state.
2. Reset history on spawn, teleport, pause, load, resize where projection changes, and farm replacement. Never blend between unrelated entities. Emit hits and footsteps once per event. Measure input latency and use immediate input feedback if interpolation adds noticeable delay.
3. Drive stride from actual distance traveled. Blend idle, walk, sprint, turn, stop, wade, attack, recoil, harvest, repair and collapse. Give each enemy class a recognizable cadence and anticipation. Match swing contact to the existing damage tick. Sample ground normals and bridge decking for foot placement, pelvis, tools and shadows.
4. Replace the instant tree shrink with a gradual canopy fade or cutaway along the camera-to-player line. Use separate enter and exit thresholds. Retain trunks, roots, collision and cover. Ensure the shadow and silhouette stay stable.

**Review and acceptance.** Run the same input at 30, 60, 90 and 120 Hz plus uneven frame timing. Compare gameplay state at identical ticks. In a straight unobstructed 60 Hz walk, require no recurring hold-then-jump pair in the presented pose after startup. Inspect world-space position and screen-relative drift separately. Film front, side, rear, foot close-up and actual play camera through starts, reversals, gates, bridge transitions and combat. Proposed target for a planted foot is at most 2 cm of sliding on level ground. Reject clipped tools, body snaps, doubled effects or a changed hit window.

## 2 · Build one connected, fitted orchard

**Factories proposed** — terrain.nexus, routes.nexus, settlement.nexus, planting.nexus and habitat.nexus, coordinated by estate.nexus. Use Guides 080, 089, 160, 182 and 183.

| Stage | Generate and publish | Must be true before continuing |
|---|---|---|
| Land | Metre-scale elevation, slope, drainage, stream beds, soil, moisture and distant ridge silhouettes. Define buildable, walkable and backdrop zones. | Ground sampler, rendered terrain and collision use the same heights. Ridge projections stay outside the usable strip at both zoom limits. |
| Anchors | Heart clearing, safe start, four gate approaches, barn apron, building pads, ford banks, encounter sockets and reserved retreat zones. | Entrances face reachable ground. Pads fit their intended footprints and leave approach space. |
| Routes | Connect anchors with farm lanes, orchard paths, tool tracks and return loops. Route around steep or wet ground, grade the terrain, verify slopes again and publish actual width, tangent, travel cost and crossing state. | Flood-fill and traverse with player and enemy body radii. Preserve a safe return in every required event state. Gates align with their visual tracks. |
| Construction | Fit foundations, fences, gate posts, bank stones, bridge beams, stairs, ramps and paths to compatible sockets. Use support samples at corners and feet. | No air gaps, buried thresholds, unsupported spans or blocking clearance. Repairing a bridge updates movement, scenery and map together. |
| Productive rows | Fit apple trees into remaining parcels using mature crown and root footprints, machinery turning space and playable row gaps. Keep the first apple in clear view. | No trunk footprint intrudes on a reserved lane. Preserve at least 26 eligible fruit sites, the first pickup, supply access, healing and reachable event costs. |
| Ground cover | Place understory, grasses, weeds, edge growth, fallen leaves, windfalls, stones, mud and puddles using moisture, shade, traffic and exclusion masks. | Clear lanes stay clear. Each plant has a surface contact. Wear follows travel, water follows drainage and vegetation respects doors, foundations and loot. |
| Runtime updates | Apply local changes after building, cutting, treatment, flood repair and advancing seasons. Recompute affected surface, route and map records together. | Stable IDs and distant placements survive. Runtime construction keeps a viable escape route. Save and replay restore both visuals and rules. |

Keep the first fruit tree beside a visible spur that rejoins the main lane. Update safeRows, reserveRows and the opening pickup test together for the new generator. Preserve the legacy tree at (0, 5.75) for active old saves. Check that the apple stays within easy reach as the tree moves off the centerline. The terrain and the ledger map read the same route graph. Paint packed earth, wheel marks and worn edges from the graph’s distance field. Make informal paths narrower and less worn than cart lanes. A missed event must remain skippable. Reject or reposition a bad local placement, try a bounded deterministic repair, then use a verified fallback layout and record the failing seed.

**Review and acceptance.** Inspect a full overhead map, path and collision overlays, a side section across slopes and planks, low eye-level sequences along all four approaches, and the actual camera by day, in rain and at night. Re-run the 100-seed diagnosis, then test 50,000 starts across all sites. Require zero unintended trunk or building overlaps with reserved routes, zero disconnected mandatory anchors, zero blocked required approaches and zero ridge intrusions. Check the optional ford both ways. Preserve sound, path and pickup cues in small-screen play.

## 3 · Author models, shade surfaces and give actions weight

**Factories proposed** — models.nexus composes editable family definitions. materials.nexus, daylight.nexus and responses.nexus bind the surfaces, lighting and event responses. Use Guides 080, 089, 161, 163, 183 and 186.

**Authoring.** Build a sandbox model viewer around the same factory and game renderer. Pick a family, recipe, seed, age, damage, weather, animation and camera. Show the asset beside a keeper for scale and inside its intended location. Editing one parameter rebuilds the affected recipe and highlights changed bounds, sockets, materials, LODs and dependent placements. Save accepted inputs and the source mesh or rig alongside their receipt. Review the family extremes before expanding the batch.

Start with the keeper, one zombie, an apple tree, the barn, a gate, a ford and a ridge. Author anatomical landmarks, face, hands, clothing layers, deformed joints, bark forks, roof joinery and worn edges as deliberate forms. Use the Blender Kit for detailed sculpt, retopology, UV work, skin weights or bakes where appropriate. Import through versioned Nexus asset bindings. Keep the original editable model and derive cheaper distance representations from it. Preserve socket positions and physical dimensions at every detail level.

**Worked example — a mature apple tree.** A tree recipe takes trunk taper, root flare, fork heights, branch angles, crown spread and fruit clusters. It emits joined roots and limbs, visible stems, fruit sockets, wind weights, contact points, a trunk collider and a mature planting footprint. A wider crown forces a new parcel clearance check for new farms. Keep accepted older footprints and compatible art for in-progress saves. Raising the first fork changes the under-canopy sightline. Adjusting leaf tint changes neither. Recheck the family in an orchard row, beside a gate and with the keeper collecting fruit beneath it.

| Surface | What to build | What to check |
|---|---|---|
| Ridge and exposed rock | Break the outline into real strata. Blend world-scale stone, scree, moss and wet seams by slope. Match the foothills to the playable ground. | Compare the same face at equal screen coverage with fog off, forced detail and normal filtering. Isolate texture resolution, render scale, geometry and haze before increasing cost. |
| Soil, water and paths | Blend granular dirt, compressed tracks, gravel and damp edges from drainage and traffic. Add shallow reflections and ripples at contacts. | At the ford, boot position, ripple, shadow and waterline must agree. Avoid stretched banks and flickering surface layers. |
| Foliage and fruit | Use clustered leaf silhouettes, two-sided light response, translucent tips, rough bark, waxy fruit and a consistent wind field. | Check backlight, cutout edges, canopy fading and distant shimmer. Ripe fruit must remain identifiable. |
| Actors, buildings and props | Separate skin, worn cloth, leather, wood, oxidized metal and glass through geometry, normals and roughness. Keep clean contact shadows. | Verify hands grip tools, foundations meet soil, boards have thickness, and damage reveals the correct material. |

Calibrate colour space, exposure, direction of sunlight, ambient fill and shadow bias on a neutral reference scene. Lock a warm daytime, cold rain, dusk and moonlight comparison. Preserve the golden Heart and readable enemy warnings. Use projected size with separate approach and retreat thresholds for detail transitions. Instance repeated forms, cache bounded working sets and stream visible variants first. Keep low quality consistent in scale, palette, route visibility and interaction feedback.

**Interaction effects.** Map an authoritative event ID, position, material, strength and direction to a single synchronized contact response. Dust yields to splashes on wet ground. Picking shakes the branch and drops leaves. Chopping ejects chips along the cut. Repair produces grit and settling boards. Attacks show anticipation before impact. Hits, healing, infection, frost, structure damage and Heart danger each have a distinct response. Pair sound with the same event and suppress duplicates on replay. Pool particles within the existing Nexus 1,024-particle ceiling, reserving room for threats and contacts by shedding distant ambience first. Measure any separate precipitation cost too.

**Review and acceptance.** Compare the seven model views in section 6, then watch walk-up, turn, contact, recoil and retreat in the actual game. Inspect material channels, shadow-only, wind-off and effects-off comparisons. Require grounded geometry, stable silhouettes, no visible seam or severe texture blur at intended distance, and one response per confirmed event. Reject palette-only duplicates from the unique geometry count.

## 4 · Replace the dock with an orchard ledger

**Factories proposed** — ledger.nexus defines page content, focus order, shortcuts, state and layout rules. cartography.nexus draws from the surveyed farm and saved valley. margin-zombie.nexus reuses a reviewed zombie rig. Use Guides 092, 159 and 161.

**During play.** Keep a slim keeper and Heart health strip, time until dusk or surviving wave, one nearby action and a small ledger tab. Leave pause and essential touch inputs directly reachable. Show inventory changes briefly near the action and costs when they matter. Use a directional warning for off-screen danger. Retain the existing map as an optional compact aid. Carry the same restrained style through Play, Continue, plots, settings, defeat, victory and winter.

**On opening.** Pause safely and clear held actions. Open a creased sheet with a torn silhouette, soft edge shadows, apple-crate stamps and handwritten place names. Keep ink clear over quiet paper. Use visibly different folded tabs, backed by familiar text labels and a lifted active edge. Give each page one main action at a time.

| Tab | Player use | Existing access preserved |
|---|---|---|
| Map | Fold between the current orchard and the wider valley. Show lanes, gates, Heart, keeper, ford state, danger, settled farms, named districts and outbreaks. | Entry and outcome valley journal, in-run local position and next-farm choice where permitted |
| Farm | Place defenses and inspect permanent works with costs and consequences. | B for Build, Works between expeditions |
| Market | Trade, provision and see the effect of a purchase before confirming. | M for Market |
| Crew | Recruit help and inspect rescued specialists and their benefits. | R for Crew, People in the valley |
| Satchel | Inspect equipment, supplies, seed varieties and grafts. | I for Gear, Seeds in the valley |

Keep G as a direct illustrated field guide inside the cover. Keep settings, assistance and plot management available in their existing contexts. Preserve E, F, Space, H, N, P and Escape. Preserve restrictions on where spending and departures are legal. An active expedition keeps its departure snapshot.

**The margin zombie.** In menu space a little top-down zombie walks toward the cursor, turns with a limp, leaves fading muddy prints and loses interest when the reader stops. Project the target onto the clear paper margin so it cannot cover text, consume clicks or interfere with a map gesture. Follow the last tap briefly on touch. Use a still ink drawing for reduced motion or a narrow page. Give it a separate clock and random stream.

**Review and acceptance.** Capture closed, opening, every tab, selected, unaffordable, empty, urgent and return states at 320×568, 390×844, 568×320, 1152×688 and 1920×1080. Test mouse, keyboard-only, touch, interrupted gestures, resizing, high contrast and reduced motion. Aim for 44 CSS-pixel touch targets and at least 4.5:1 contrast on ordinary text. Check focus returns, no hidden critical controls, no lost action, no time spent under menus and no stuck attack on resume. Overlay map coordinates on the world before and after a bridge repair and reload.

## 5 · Roll fog through the valley and let stillness clear the image

**Factories proposed** — weather.nexus produces regional wind, moisture and fog settings. atmosphere.nexus and camera.nexus share movement and visibility inputs. Use Guides 161, 163, 182 and 186.

Use slowly advected layers of ground mist in hollows, along water and beneath canopy gaps. Break banks of fog around landforms. Make gusts move grass, leaves, drizzle, mist and smoke together. Use depth-aware blending on high quality and sparse terrain-following layers on low quality. Protect the nearby play area, enemy wind-ups, loot glints, Heart and route markers. Leave distant fog in place when the grain clears.

The play camera is orthographic. Use its visible span to create the requested subtle zoom. Preserve the separate perspective title camera and the current 17.5 m and 18.5 m base spans with narrow-screen framing safeguards. The following are starting values for comparison.

| Player state | Framing | World-only static |
|---|---|---|
| Still for 0.3 seconds | Ease up to 4% closer over 0.45 seconds, limited by safe margins. | Fade to exactly zero and bypass the grain pass once settled. |
| Walking | Return smoothly to travel framing in about 0.25 seconds. | Introduce fine luminance grain around 0.7% amplitude. |
| Sprinting | Hold travel framing without repeated pulses. | Increase gradually up to roughly 1.5%. Avoid flashes and full-screen distortion. |
| Threat close or near an edge | Keep every critical warning in view. Limit the zoom if needed. | A stationary keeper still gets a fully clear image. |
| Ledger, pause or reduced motion | Freeze framing or use a fixed safe view. | Disable grain. Keep all interface lettering clean. |

Filter actual ground speed with a small dead zone and separate start and stop thresholds. A held key against a wall must settle. Never feed camera scale back into movement, enemy range or targeting. Recalculate pointer projection from the displayed camera. Provide independent grain and zoom controls and keep the existing reduced-motion setting in control of shake.

**Review and acceptance.** Replay identical stop, start, sprint, blocked movement, repeated taps and threat sequences at all four display rates. Inspect both screen edges, a ridge crop, a fog-filled ford and the keeper under branches. Record span, speed and grain strength. With all other animation frozen, compare the settled frame against a grain-disabled render and require zero grain difference. Check a complete fog cycle in motion. Reject pumping, banding, doubled edges, legibility loss or unresponsive aiming.

## 6 · Multi-view review and release quality

**Factories proposed** — inspection.nexus enumerates candidates, camera poses and evidence. review-scenes.nexus opens reproducible world, interaction and menu fixtures. Use Guides 010, 140, 183, 199, 200, 201 and 203 and the Asset Production Kit’s shared multi-view checks.

### Review every model in isolation and in place

1. **Identify the candidate.** Freeze the factory input, representation, model ID, material dependencies, rig, revision and geometry signature. Record the recipe and model artifact SHA-256, camera convention, renderer, lighting, quality and image hashes. Any mismatch invalidates the affected evidence.
2. **Capture seven orthographic views.** Use front, rear, left, right, top, underside and three-quarter. Match the shared convention of Blender Z up, front −Y, left −X. For a Y-up, +Z-facing model the coordinate conversion is (x, −z, y). Prove orientation with an asymmetric marked fixture. Normalize family scale and padding. Use 1,024-pixel square PNGs for review and 2,048-pixel detail crops for hero assets.
3. **Count coverage.** The [current inventory](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/.agent/production/valley/evidence/models-summary.json) has 440 actors, 750 scenery designs and 320 field designs across 24 families. One representation per design requires **10,570 views**. Register each additional LOD or distinct state separately. Include new designs in the denominator. Preserve one verified capture set per unchanged revision, reused across disciplines.
4. **Judge the actual images.** Review all candidates in indexed family sheets with access to full-resolution views. Check silhouette, scale, proportions, connections, support, unseen backs and undersides. Use clay, wireframe, section cuts, UV checker, base colour, normals, roughness, metalness, occlusion and emissive diagnostics for each family and suspect part. Record a visual decision per representation. Automated capture readiness proves file coverage only.
5. **Inspect the assembly.** Walk from the wide farm to player height and into reachable openings. Inspect inside, beneath and behind joined parts. Follow a fence to its gate, across its hinge and back to the whole approach. Repeat with the actual gameplay camera, collisions and worn routes visible. Check highest and lowest detail and watch the transition in both directions.
6. **Review motion in time.** Synchronize front, side, rear, foot or hand detail and play views to the same input ticks. Review loops at normal speed and individual frames from anticipation through contact and recovery. Include sound timing, openings, menu interruptions, visibility fades, weather and world changes. A still image cannot clear an animation or jitter defect.
7. **Repair at source.** Link a defect to its input and responsible factory. Reproduce it, correct the operation or authored source, rebuild its dependents and compare the same camera, tick, seed, weather, resolution and quality with the best accepted revision. Recheck adjacent families and the full farm. Retain before and after evidence and any rejected candidate. Block sign-off while a required view, visual judgment or affected replay is missing.

Store full-size review evidence outside the shipped game bundle. Keep a versioned manifest, accessible evidence links, representative contact sheets, recorded findings and linked fixes with the production record. Report expected, captured, rejected, visually approved and still-open counts separately. The release check reconciles the entire current roster against its accepted hashes.

### The game must survive these tests

| Test | Coverage and proposed acceptance |
|---|---|
| Variety and access | Generate 50,000 starts distributed over all 18 sites. Record path lengths, gate choices, event reachability, tree count, fallback rate and first-action visibility. Check the ten-start repeat history and reproducibility. Investigate repeated openings or biased fallback use. Report measured variety within the tested history window. |
| Strategy and fairness | Run 500 seeds × Gentle, Standard and Blight × harvest, fortify, crew and combat for 6,000 sessions. Require no stalls or impossible starts. Compare each strategy’s survival, income, losses and completion time with the pinned release. Investigate any unplanned win-rate shift above five percentage points per group. |
| Full journey | Play five nights with automatic and manual controls. Exercise keeper death, Heart loss, retry, victory, all three plots and all six opportunities, including both rot choices and declined events. Replay 19 expeditions, 95 nights and 19 reloads through restoration and later winters. Verify six specialists, five facilities, three grafts, provisions, mutations, outbreaks, defenses and no double settlement. |
| State continuity | Give existing v2 and v3 saves their original layout rules and random streams. Test the new generator with a fresh departure using the same seed and check the same changes to resources even if balances differ. Persist a generator version for new departures, introducing a new save version only if required. Test migration, interrupted writes, blocked storage, damaged data, tab suspension and context loss. Preserve a recoverable copy before migration. Verify identical next actions after restoring a save. |
| Camera and terrain | Retain 63 boundary projections and the [512-seed ridge test](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/tests/sight.mjs) covering 5,120 southern placements. Extend it across new geometry, both zoom limits, all legal aspect ratios in the test matrix and camera transitions. Require zero intrusions. |
| Performance | On named physical desktop and phone configurations, run a 20-minute peak siege. Target 60 and 30 displayed frames per second respectively. Measure 95th-percentile frame intervals against 16.7 and 33.3 ms, plus 99th percentile, hitches, input latency, CPU, GPU, memory, allocations, thermal drift, visible instances and draw calls. Check repeated farm changes for growth. |
| Human readability | Observe ten new players without coaching. Target at least eight collecting a first apple within ten seconds of control and identifying the Heart before dusk. Test finding the map, explaining the repaired route, seeing attacks in fog and returning from the ledger under pressure. Complete a sustained late-winter playthrough. Record where people hesitate or become uncomfortable. |

Profile with and without each costly effect. Fix unnecessary work, culling, batching and resource disposal first. If necessary reduce distant plants, fog samples, cosmetic particles and shadow distance before touching actor clarity. Report browser automation, physical device measurements, human play and art approval separately. A sandbox software renderer cannot certify a phone or desktop GPU. Qualify those targets only with actual device evidence.

## Execution through the Guide 200 production spine

**Working rule.** Resume from the opening direction and latest applicable checkpoint in the existing spine. Read the linked decisions before each new project instruction. Maintain a current summary and preserve earlier accepted evidence. Update the relevant decision when a test changes the diagnosis. Record what remains uncertain and which downstream claims must be reopened. Use Guide 201 to carry the strongest working result into the next comparison.

**Planning checkpoint** — The accepted starting point is main 6bb1dbf with the prior valley release. The observed motion cadence and path alignment risks justify investigating shared motion and route data first. The apparent mountain softness still needs a controlled comparison. The new design is proposed. The next deliverable is the pinned Old Orchard and Riverbend comparison with a working multi-view compatibility test.

Each milestone records the exact revision, seed, save, factory inputs, responsibility, dependency, expected outcome, actual observation, evidence path, disposition, unresolved risks and next test. Keep proposed, built, tested, accepted and deployed states separate. A change to shared terrain reopens movement, foliage, map, fog and camera evidence. A paper texture change reopens readability and contrast.

| Order | Owner and output | Advance only when |
|---|---|---|
| 1 | Production and QA pin source, engine, kits, guide routes, old saves, traces, camera fixtures, input recordings and timing baseline. | The original journey and defects can be replayed. A clean checkout matches the reference. |
| 2 | Engine and art prove Sequence replay, inspection compatibility, model viewer and one example of each high-risk asset family. | Valid fixtures pass, corrupted fixtures fail and an edit reaches the world through the correct bindings. |
| 3 | World and gameplay publish shared surfaces and paths. Integrate the first keeper, camera, attack, foliage and contact effects in Old Orchard. | The first harvest, gate, fight, stop and return are legible and smooth in desktop and touch views. |
| 4 | Gameplay, presentation and UI integrate the rainy Riverbend crossing, weather, ledger, map, zombie and reload. | The existing test save moves from 19 wood, 0 apples and 32 coins to 15 wood, 5 apples and 50 coins. The deck and approach open once. A second claim fails. Reload preserves the result. Declining remains viable. Complete the five nights and verify settlement. |
| 5 | Content production extends accepted rules to all 24 families, six landscapes and their West and Ridge versions. | Every design has a reviewed home, every farm has viable routes and the full generation, balance and recovery suites pass. |
| 6 | Integration and QA complete performance, accessibility, human play, audio, state continuity and multi-view coverage. | Compare the full build with the strongest prior version. Close defects or record missing qualification as open. |
| 7 | Production runs five whole-game reviews, publishes the verified candidate when authorized, then performs three complete audits. | Remote revision, live bytes, tested behavior, evidence and final spine agree. No workflow changes. |

**Make each landscape earn its identity.** Old Orchard teaches row navigation. Riverbend makes water and the ford matter. Briar Hollow uses hedge breaks and sightlines. Cider Mill organizes lanes around deliveries and the press. High Terrace benches paths across gentle slopes. Slate Quarry uses rock shelves and broad haul routes. Scale complexity through route choices, materials, weather and existing decisions while keeping one familiar game. Keep any required opportunity reachable wherever the game selects it.

### Reproducible tests and publication

Use the existing project commands from a clean sandbox checkout of the candidate. Save the baseline fixtures under a separate revision before running the new candidate. Provide a local Chromium executable, writable evidence directories, the pinned Nexus source and matching kit dependencies. Retain separate output for each run. Expand the present tests to cover new contracts and controls before treating a green result as evidence for the upgrade.

```bash
npm test
npm run check:models
npm run check:campaigns
mkdir -p review/fixtures
ORCHARD_FIXTURES=review/fixtures node tests/journey.mjs
node tests/seasons.mjs
npm run build
npm run check:domains
EVIDENCE=review/opening python tests/opening.py
EVIDENCE=review/browser python tests/browser.py
```

Add dedicated tests for render interpolation, map and route agreement, saved layout versions, stale inspection receipts, motion settings, shader comparisons and performance. Keep a real-time browser run separate from controlled frame stepping. Record the exact engine, local renderer and host responsibilities in the [domain register](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/docs/KIT_GRAPH.md). Generate a new release manifest for the new build. Preserve the old verification records against their own revision.

### Five production reviews, then three release audits

Start **P1–P5** after full integration. Each pass reopens all six areas and the entire campaign, produces a gap list and ordered upgrade plan, implements justified repairs, compares against the strongest accepted revision, replays protected paths and records a decision. Correct a failure under its original pass number. The following are different starting questions for complete reviews.

| Pass | First question |
|---|---|
| P1 | Can a new player harvest, recognize danger, defend the Heart and explain what changed? |
| P2 | Do the hardest layouts, alternative strategies, losses and late winters stay fair and varied? |
| P3 | Do feet, tools, light, materials, mist, audio, effects and pages agree in motion? |
| P4 | Can a small screen, weak device, interrupted save or reduced-motion player finish the same journey? |
| P5 | Can a clean build reproduce every approved asset and carry a new player through restoration and winter? |

**Publication boundary.** Repository edits remain outside this planning request. During authorized execution, work in the sandbox and publish small, verified, runnable milestones directly to [LuminaryLabs-Publish/ZombieOrchard main](https://github.com/LuminaryLabs-Publish/ZombieOrchard/tree/main). Fetch and reconcile the remote tip before each push, check the changed paths, exclude workflow edits, verify the resulting commit and keep the preceding known-good package. Use the existing deployment path. Verify every public file against the new build manifest and replay Play, Continue, repair, victory, defeat and reload on the hosted game. For a regression, restore the last compatible build by a forward correction, preserve new saves and recheck the public result.

After deployment, perform **A1** from the original brief, **A2** from a clean environment and **A3** from the public entry. Each independently reopens all 15 rows of the [audit register](https://github.com/LuminaryLabs-Publish/ZombieOrchard/blob/main/.agent/production/valley/audits.md) covering framework, kits, engine, spine, definition, repository, campaign, domains, plan, execution, integration, quality, reviews, deployment and audit coverage. Record 45 decisions with revision, evidence and any recheck. Reopen affected work, correct it and verify changed deployments again within the same audit. Earlier release passes remain historical evidence. Do not start nested review loops.

**Closeout.** Deliver editable factories and art sources, playable build, save compatibility fixtures, model and multi-view manifests, representative synchronized captures, test and device results, five review records, three audit records and the reconciled spine. Leave any missing evidence explicitly open. Only claim publication when the hosted game and verified source match.

### Luminary references

[Direct Action Planning · 033](https://docs.google.com/document/d/13WtEJCfQZjPLbEcaVVWE_gYt80-8V05MVzPCBGPiMwg/edit) · [Production Passes · 140](https://docs.google.com/document/d/1KDszvxW5Ib9Ju61cdTzWknR2yL2sUD_YP1h12J0ol70/edit) · [Agent Spines · 200](https://docs.google.com/document/d/1wjwOAoJr3D4LvEdteFACqwXM9uYOdIERYzEq9q4vGUU/edit) · [Forward Spine Development · 201](https://drive.google.com/open?id=15S-jwMTE3AkUOK8wU0YvIBPuHQjh2FFL) · [From Game Seed to Published Game · 203](https://docs.google.com/document/d/10BZVLpSMXptaq_qDr_TUMsziTpxeM3Ny0X1h0UzsqQk/edit) · [3D Modeling and Spatial Composition · 183](https://docs.google.com/document/d/1TXxwLzVMs1CHQhPQVIwZwm7pEVj8_pyKB0ll7UEjKwo/edit)
