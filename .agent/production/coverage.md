# Release review matrix

Each column covers the same ten objectives after the first five integrated passes. The [cycle record](evidence/cycles.json) contains the build hashes and simulation results. Rerun instructions are in the [project README](../../README.md).

| Objective | Review A | Review B | Review C |
|---|---|---|---|
| Shared source | Framework, strategy, tracker and spine guide current | Rechecked shared records | Rechecked revisions and spine recovery |
| Kit checkout | Verified both trees after upstream moved | Same contents and file modes | Recomputed the two tree identities |
| Engine authoring | Checked branch commit, typed inputs and replay | Verified kit closure and output summaries | Replayed collection and geometry in clean tests |
| Baseline gaps | Found incorrect plot fallback | Found short-screen collisions to guard | Found missing browser outcome coverage |
| Domain upgrades | Reviewed ownership against the game and offline probes | Added boss and best-score feedback | Checked domain evidence and public feature limits |
| Direct plan | Added recency and full economic journey | Added seed and viewport matrix | Added browser end states and delivery comparison |
| Implementation | Ordered slots and compatible reads | Refined HUD and result view | Added generated checkpoints and retry checks |
| Quality evidence | Campaign with trade, gear and 66 kills | 24 completed sessions and small control targets checked | Staged visual and input checks, see device limits below |
| Five-pass audit | Revisited integrity and balance | Revisited camera, geometry and instancing | Revisited input, staging and all earlier regression checks |
| Main and Pages | First deployment matched 31 files | Verified first public title and workflow identity | Compare the final Git tree and deployed files against the local hashes after push |

## Source and evidence boundaries

The shared kit checkout contains 31 plugin folders and three execution kit folders, totaling 2,366 files. The live Git tree corrected stale catalog expectations. Only game-specific code, notices and evidence are retained here. The engine source and bundled provider versions are pinned in [versions.json](../../src/vendor/versions.json).

The current build's [domain checks](evidence/domains.json) cover the pinned engine interfaces. See the [domain register](../../docs/KIT_GRAPH.md) for the split between gameplay, external providers, and isolated probes. The [browser record](evidence/browser.json) covers actual WebGL renders, controlled inputs, touch and audio decode. The [run matrix](evidence/seasons.json) uses a single automated strategy across three modes. It measures finishability under those inputs. Headset hardware, sustained performance on physical GPUs, cross-browser compatibility, storefront acceptance and independent art direction review remain unverified.
