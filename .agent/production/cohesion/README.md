# Orchard cohesion review · 29 December 2026

[Play](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Authoring app](../../zombie-orchard-kit/) · [Guide 200 spine](../spine.jsonl) · [Measurements](results.json)

The ten reviews cover the opening, regional materials, land, visibility, ledger, interactions, farm economy, siege, dungeon and regression checks. Each entry in the spine names its owner and repair. The three release audits ran against the final recipe digest. The play audit includes historical saves and failed writes. The continuity audit runs the journey and First Light. The render audit covers motion, sight lines, geometry and budgets.

## Evidence

- 50,000 openings on 18 farms and a separate 50,000 frontier neighborhoods. The seam test checked 25,920 posts.
- 6,000 controlled Clock runs from the paid handoff with 6,000 reloads, 4,742 extractions, 1,258 deaths and zero stalls. This is separate from the earned valley journey with 95 nights, 19 victories and 18 farms restored.
- 28 menu inspections at two widths plus touch, keyboard, short landscape, pause, trading and hiring in Chromium. The worker check passed four cases with 24 buffers.
- 1,510 designs at seven angles plus 560 reduced grass captures. The repeated inspection reproduced the [existing coverage records](../first-light/coverage.json). These checks are automated. The sheets below sample the visual review during production.
- [Deployed build](https://github.com/LuminaryLabs-Publish/ZombieOrchard/actions/runs/52578544359) at [f58a602](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/f58a602d07bda11e77bc0f8c8e031d224df63d81) matched all 125 checked files on Pages. The two unchanged music files were excluded. The workflow blob is unchanged from a300597. [Engine provenance](../../../src/vendor/versions.json) records the Nexus 0.0.9 branch revision and the upstream 0.0.8 package label.

Chromium used software WebGL and controlled frames. The remaining hardware check is sustained frame rate at the gate and during a large siege, targeting 60 FPS on desktop and 30 FPS on a phone.

## Same crossing at three light levels

Rows show daylight, carried light and night at three matching positions. The lamp shortens retreat from 0.76 to 0.34 seconds. The same cells become permanently known on all three walks. These are development captures. The final gate uses the contextual action for the lamp.

![East gate with and without a lamp, then at night](gate.webp)

## Work, exploration and defense

![Frontier, ledger, preview, trails, portal, dungeon, farmhouse and siege](route.webp)

## Shape checks

![Keeper, barn, orchard tree, lamps and walker seen from seven directions](silhouettes.webp)

## Reproduce the ledger test

Use Node 22 or newer, Python Playwright and Chromium. Run from the repository root with CHROMIUM set to the browser executable. The fixture directories can be temporary.

```sh
npm run build
export EVIDENCE="$(mktemp -d)"
export JOURNEY_FIXTURES="$EVIDENCE/river"
export ORCHARD_FIXTURES="$EVIDENCE/clock"
mkdir -p "$JOURNEY_FIXTURES" "$ORCHARD_FIXTURES"
ORCHARD_INTRO=1 ORCHARD_FIXTURES="$JOURNEY_FIXTURES" node tests/journey.mjs
node tests/watch-release.mjs
python tests/ledger-browser.py
```
