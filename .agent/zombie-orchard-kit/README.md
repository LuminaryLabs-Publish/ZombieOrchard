# Zombie Orchard Kit

Use this Nexus application for game-wide art direction, land, the ledger and simulation feedback. Start with the latest checkpoint in the [Guide 200 production spine](../production/spine.jsonl). The [project](project.json) pins the engine, authoring order and ten goals. The vendor manifest records the actual 0.0.9 branch commit. Its upstream package still declares 0.0.8.

## Make a change

From the repository root, use Node 22 or later. No dependency download is needed.

1. Choose the producer that owns the observed gap. Change its recipe and keep its declared dependencies. For a new behavior, implement its operation in the [kit](app.mjs) and its consumer in the game.
2. Run `npm run kit -- author`. It runs each producer through Nexus Sequence, reproduces its receipt and atomically updates the [runtime pack](../../src/orchard/cohesion.js). A failed producer leaves the previous pack intact.
3. Run `npm run kit -- verify`. It detects drift in the vendor, brief, recipes and generated pack. It also injects four bad inputs and a breaking grid change. Safe corrections appear in the output. The grid change must fail.
4. Run `npm run kit -- plot 9182 0 1 0` for the east pilot. The arguments are seed, valley site, column, row and optional survey revision. Append 1 to reproduce a legacy save. The command compares the recorded land producers with the synchronous gameplay and collision survey.
5. Run `npm run kit -- bench` for the local model workshop. The local game uses the same assets and engine. Start the game at the root of that server. The separate `npm run build` verifies the pack and copies only the playable site.
6. Run `npm run kit -- review 1` for Old Orchard and use the appropriate pass number through 10 on each revision. Every pass runs the full opening, earned campaign, defense, Clock, frontier, save, presentation and site checks. An optional ORCHARD_FIXTURES directory retains earned saves for Chromium. FOG_FIXTURES retains the matching gate states.
7. Record the observed defect, responsible producer, change, evidence and next goal on the spine. Repeat an affected pass after corrections. Keep previous decisions intact.

## Owners

| Producer | What it makes |
| --- | --- |
| [Orchard families](scenes/orchard-families.nexus) | Timber, iron, brass, fruit and shared track dimensions |
| [District packs](scenes/district-packs.nexus) | Wet timber, rock, leaf and water variation in six habitats |
| [Place anchors](scenes/place-anchors.nexus) | Plot revision, trail clearance, gate alignment and fence sockets |
| [Keeper light](scenes/keeper-light.nexus) | Day and night transmission and two retreat speeds |
| [Ledger binding](scenes/ledger-binding.nexus) | Three leaves, route membership, tab materials and ring spacing |
| [Work contact](scenes/work-contact.nexus) | Material, burst size, impact height and timing for each verb |
| [Working farm](scenes/working-farm.nexus) | Basket stock, visible skills and district marks |
| [Night watch](scenes/night-watch.nexus) | Warning interval, shutters and ward seals |
| [Mountain passage](scenes/mountain-passage.nexus) | Matching rail gauge, ties, dial and door markers |
| [Release checks](scenes/release-checks.nexus) | Catalogue, site, motion and rendering constraints |

The reproducible recipes govern the shared decisions. The [farm scenes](../../src/orchard/) still own individual builds and game rules. The [art workshop](../../src/art/) still owns the mesh generators. Preserve their identifiers, serialized history and random streams. A code change affecting a source mesh requires a fresh [seven-view reconciliation](../../tools/inspection/README.md).

## Release checks

Run `npm run kit -- audit play`, `npm run kit -- audit continuity` and `npm run kit -- audit render`. Each command fails on the first failed test. Use `npm run check:frontier` for 50,000 neighborhoods and 6,000 journeys through the caves. Use `npm run check:light` for opening coverage. See the [game README](../../README.md) for browser fixtures and measurement. The frame meter requires normal playback on target hardware. Controlled browser stepping checks content, input and render integrity only.

Compare Old Orchard against Riverbend, then verify all sites. Follow the current ledger branch from gear to market or from building to crew. Check the porch before discovery and a saved physical doorway afterwards. The paid ward, light, fog animation, permanent discoveries and chamber graph each have independent lifetimes.
