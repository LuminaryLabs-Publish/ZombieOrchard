# Runtime and domain register

The starting point was a local interface shell with 12 routes and seven game domains. It advanced one fixed unit per rendered frame and drew rectangles. The replacement has one Nexus engine instance per session host. Its project kits are **orchard-production** and **orchard-season**. The renderer owns its graphics handles, the browser owns audio and input, and the game state is a Nexus world resource. The public browser inspection surface returns copied state.

A kit contributes a capability and its dependencies. A factory is a reusable Sequence definition that connects named operations and data. An operation resolves through installed code. The collection produces a seeded layout, light and particle specification. The estate sequence routes the survey through land, routes, fit, rows and habitat. The project dispatch uses the saved generator version, farm, seed and recipe inputs for each departure. The replay test compares its output with estate.nexus. The models.nexus workshop returns recipes for lazy assembly during play. Audit mode compiles the complete catalog twice and compares geometry summaries. Reproduction checks the recorded inputs and outputs. Display-side instances share geometry without sharing poses.

```mermaid
flowchart TD
    A["Pinned source"] --> B["Install Nexus kits"]
    B --> C["Run collection.nexus"]
    C --> D["Run models.nexus"]
    D --> E["Create WebGL instances"]
    C --> M["Snapshot valley"]
    M --> N["Plant chosen farm"]
    N --> F["Create orchard season"]
    G["Keyboard or touch"] --> H["Admit input"]
    H --> F
    F --> I["Advance fixed tick"]
    I --> J["Resolve outcome"]
    J --> K["Render and mix"]
    E --> K
    J --> L["Settle eligible expeditions"]
    L --> M
    classDef source fill:#ffe1a4,stroke:#885817,color:#321e15
    classDef active fill:#c8e4f6,stroke:#306783,color:#102939
    classDef output fill:#d3edcb,stroke:#437c34,color:#15291f
    class A,G source
    class B,C,D,F,H,I,J,M,N active
    class E,K,L output
```

## Living orchard connections

| Producer | Runtime consumer | Evidence |
|---|---|---|
| [Estate](../src/orchard/estate.nexus) | The fitted surface, routes, foundations, planting masks and waterline feed positions, footprints and the illustrated map. Historical layouts retain their generator. | [Clearance and replay](../.agent/production/living/placement.json) |
| [Models](../src/orchard/models.nexus) | Character, scenery and field factories share the workshop. Instances vary by seed, use and location. | [Independent model coverage](../.agent/production/living/captures/coverage.json) |
| [Presentation](../src/orchard/presentation.nexus) | Motion, camera, weather and event responses feed the rendered pose, wind, fog, particles and contact sounds. Only fixed ticks can change harvest and combat state. | [Camera](../.agent/production/living/motion.json) and [articulation](../.agent/production/living/foot.json) |
| [Ledger](../src/orchard/ledger.nexus) | The browser draws the field book and routes controls to game actions. The cursor follower has no collision or gameplay state. | [Keyboard and touch](../.agent/production/living/ledger.json) |
| [Inspection](../tools/inspection/inspection.nexus) | The offline gate checks the seven required projections. Actual images are rendered from assembled vertices outside the game download. | [Verification](../tools/inspection/README.md) |

## Baseline upgrade register

| Starting gap | Implementation and proof |
|---|---|
| Play and New could return to a dirty session | Independent seed and mode, three save plots, confirmed overwrite, pause, local reload and fresh retry. Campaign and browser tests. |
| Time, stamina, pursuit and pressure were disconnected | 30 Hz simulation, capped catch-up, day timer, pressure-based waves, sprint exhaustion, telegraphed attacks and a final siege. Identical 30/60 Hz control replay. |
| End condition lacked a win | Both loss conditions, fifth-night victory, score and retry. The scripted standard run fights all four enemy classes. |
| Market, help, inventory, worker and settings screens lacked actions | Costs and state changes share a catalog. Checked insufficient balances, repeat purchases, slot selection, assignments, repair and equipment. |
| Box sprites and fixed viewport | Authored figures, wear and folds, joint poses, dusk light change, instanced orchard, visible pickups, follow view, minimap, touch HUD and boundary tests. |
| Missing feedback | Directional hits, shrink and fall, wind, particles, additive glows, swing and impact, attack warnings, diegetic lighting, phase music, stereo cues and text. |
| Asset cost and packaging | Shared materials, vertex color, roughness and metalness maps, batched foliage and apples, capped pixel ratio, low shadow setting, local fonts and audio, staged byte comparison. |

## Valley release

The host registers one valley resource alongside the active plot. Starting a run captures the farm, rank, trade connections, specialists, workshop benefits, crop and mutation. Settlement checks a plot-specific ticket. Practice cannot claim it. A successful defense restores a broken link. The ledger persists in this browser. The offline [model inventory](../.agent/production/valley/evidence/models-summary.json) covers 1,500 planned designs plus 10 additional crossed streams. The factory outputs share their rendering materials. Rebuild with the model checks in the README.

## Engine domains

The following register distinguishes live use from development checks. An offline contract test does not establish a player feature. The complete test is in [domain-check.mjs](../tools/domain-check.mjs).

| Domain | Where the game uses it |
|---|---|
| Runtime | Realtime clock, ECS resource, Sequence, event subscriptions, simulation and resolve phases |
| Simulation | Day and wave rules in the scheduled game kit, particle state and stepping in the Core particle kit |
| Interaction | Semantic events for pickups, strikes, damage, construction and phase changes |
| Spatial | World coordinates and particle vector math |
| World | The published orchard layout, clearing, seeded rows, 18 sites, optional encounters and the retained version 2 layout |
| Object | Identity, model bounds and ground anchor registrations |
| Actor | Six actor definitions and embodiment keys, animated by the external provider |
| Asset | Provider-backed model descriptors and variant counts |
| Camera | Framing policy for the orthographic play camera. The provider also has a perspective title view |
| Material | Palette descriptors, physical surface channels and a field shader |
| Lighting | Typed harvest light, atmospheric changes and the shrine and keeper point lights |
| Physics | Contract and collision dimensions. The game resolves planar contacts in its simulation kit |
| Presentation | Layout breakpoint, route views, gauges and alerts |
| Render | Quality tiers and a local Three.js WebGL 2 provider |
| Host | Admitted viewport dimensions and pixel ratio |
| Diagnostics | Periodic renderer statistics |
| Policy | Limits for live foes, helpers and construction |
| Composition | Offline dependency closure, including a deliberately missing kit |
| Authoring | Offline topology and animated contact checks on the actual character meshes |
| Build | Offline source manifest and staged artifact integrity |
| Compute | Registered runtime capability and offline CPU distance graph |
| Inference | Local nearest-fruit selection cross-checked against measured distances |
| Network | In-memory input and save loopback with duplicate rejection |
| XR | Simulated selection frame and duplicate suppression |
| Camel | WASM affordability calculation compared with actual tower transactions |
| MCP | Local resource read of the game trial |
| Harness | Read-only access decision and denied write test |
| Agent | Verify a run goal and invalidate stale evidence |

## Qualification still needed

The shipping target is a single-player browser game. Headset rendering, multiplayer, remote inference and live MCP hosting are outside the player build. Software WebGL frames do not establish physical device frame rates, battery cost or sustained memory behavior. Before treating this as a commercially qualified release, playtest discovery, balance and the ending with new players, profile target GPUs and touch devices, review accessibility with keyboard and assistive technology users, and complete the publisher's art, audio and platform sign-off.
