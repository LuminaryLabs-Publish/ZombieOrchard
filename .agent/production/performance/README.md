# Zombie Orchard performance review

[Play with the frame meter](https://luminarylabs-publish.github.io/ZombieOrchard/?fps=1) · [Runtime change](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/ee8dad0827a5005c8371901e62ccdd860513bcd9) · [Deployment](https://github.com/LuminaryLabs-Publish/ZombieOrchard/actions/runs/52554608841) · [Production spine](../spine.jsonl)

**Physical device validation remains open.** Chromium 158.0.8127.0 used ANGLE SwiftShader on this host. It missed both the 60 FPS desktop and 30 FPS mobile targets. A narrow touch viewport tests layout and the mobile rendering policy. It cannot predict phone performance.

## What changed

Nexus 0.0.7 provides the device budgets, patch size and shadow margin in the [release recipe](../../../src/orchard/realism-release.nexus). Each view submits the parts of the soil, meadow and mist that can reach the frame. Nearby trees can still cast shadows into the shot. Materials reuse packed texture samples, and a worker prepares nearby frontier grids with the same output as the synchronous path. The opening keeps its authored resolution. Gameplay can adjust pixel density under sustained load.

## First Light and the farm

The 12 sampled views from the opening through the first pickup used fewer main-pass triangles. Recorded shot, position and simulation fields matched the [previous release](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/8fc406c7e55c3150d69a7832ea6ae171c11486c5). These counts exclude the shadow pass.

| Old Orchard, seed 9182 | Previous triangles | New triangles | Draw calls before → after |
|---|---:|---:|---:|
| [Hat tip, 6.25 s](first-light.jpg) | 225,017 | 42,927 | 50 → 31 |
| [Control handoff](handoff.jpg) | 295,055 | 133,255 | 61 → 56 |

The day, night and return views at the east gate matched all nine [previous brightness samples](../farm-visibility/checks.json) to two decimals. The illuminated bank fell from 124.66 by day to 24.68 at night. The farm was known on arrival, the road beyond was dark until exploration, and the return trip retained discovery. Checks covered manual movement, automatic handoff, skip, reload, siege, claiming a plot, build preview, the map and entering the dungeon.

| East gate in daylight | Same position at night |
|---|---|
| ![Sunlit fog along the rail](day.png) | ![The keeper’s torch lights the bank](night.png) |

## Browser timings

Each stage covers 12 real browser intervals on seed 9182. FPS includes waiting for queued graphics work to finish. The timing file retains raw intervals, drain time, positions, buffer sizes and device pixel ratios. The short samples include machine load variation. Walking distance and adaptive resolution differed between runs.

| Layout and quality | Idle FPS | Walking FPS | Night FPS | Walking triangles before → after |
|---|---:|---:|---:|---:|
| 960 × 540 Detailed | 0.19 → 0.63 | 0.24 → 0.83 | 0.40 → 0.62 | 331,120 → 150,509 |
| 390 × 844 Detailed | 0.34 → 1.03 | 0.71 → 1.12 | 0.65 → 1.15 | 291,594 → 72,045 |
| 390 × 844 Light | 1.19 → 3.43 | 1.94 → 1.79 | 3.53 → 1.15 | 186,698 → 68,369 |

The initial Light walking and night samples slowed down. Three subsequent comparisons fixed the simulation step, position, camera focus and pixel ratio. Each compared 48 frames per build per scene in four-frame batches, alternating which build went first. Lower wall cost per frame is better.

| Light | Mean ms per frame before → after | Median batch cost per frame before → after | Faster batches |
|---|---:|---:|---:|
| Walking | 661.06 → 645.83 | 619.12 → 516.42 | 6 of 12 |
| Night | 449.67 → 396.70 | 348.95 → 409.40 | 6 of 12 |

The averages fell by 2.3% and 11.8%. The median night batch slowed down, and both scenes split evenly by batch. These comparisons leave the Light preset speed change inconclusive.

## Correctness and release

- The game, model and opening suites covered 50,000 starts across 18 farms, 1,510 variants, 601 pose samples and 720 gate tests. The campaign replay covered 19 wins, 19 reloads and 95 nights. All 20 generated save fixtures matched the previous release byte for byte.
- The culling check inspected 131,080 triangle bounds across 72 views and 101 shadow windows. The terrain worker matched 648,416 bytes across 24 buffers. Stale replies and worker fallback were tested.
- Six seconds of identical input at 30 and 60 Hz produced identical session state on the porch, during a siege and in a dungeon fight. CPU update and presentation p95 ranged from 0.38 to 6.64 ms. Ten of 1,620 samples exceeded their respective budgets, with a maximum of 107.85 ms. This check excludes WebGL, UI layout and display.
- The Nexus domain check matched source to the local build. The deployed runtime matched all 119 files checked on Pages. Two unchanged music files were excluded. The workflow file retained its original Git blob.

[Full checks](checks.json) · [Browser samples and matched comparisons](timing.json) · [Browser test instructions](../../../README.md#measuring-frame-delivery)

## Repeating the checks

Run in the project root with Node, Python and Playwright Chromium. Set BASE_DIST to a separately built copy of the previous release. Set CHROMIUM for a custom executable.

```sh
export ORCHARD_FIXTURES="$(mktemp -d)" FOG_FIXTURES="$(mktemp -d)"
npm test
npm run check:light
npm run build
node tests/render-budget.mjs
node tests/step-budget.mjs
python tests/terrain-worker.py
EVIDENCE="$(mktemp -d)" PROFILE=light python tests/matched-frames.py
EVIDENCE="$(mktemp -d)" WIDTH=960 HEIGHT=540 SAMPLES=12 python tests/frame-budget.py
```

For device acceptance, record the GPU, viewport, quality and frame intervals on a physical desktop and phone. Check First Light, handoff, walking through fog, streaming across a plot, siege and dungeon combat. Inspect sustained delivery against 16.67 ms and 33.33 ms budgets and repeat after warm-up. The opt-in meter reports completed GPU frames and p95 draw intervals. Use display traces to confirm presentation.
