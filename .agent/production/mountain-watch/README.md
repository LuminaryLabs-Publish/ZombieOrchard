# Mountain Watch · Zombie Orchard 0.4.0

[Play](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Game revision](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/4fbed2ad915a4fd32eb6f279de721c72c16bcb63) · [Pages build and deployment](https://github.com/LuminaryLabs-Publish/ZombieOrchard/actions/runs/52237760953) · [Production spine](../spine.jsonl) · [Measured results](results.json)

Seed 9182 begins at the heart. Take the north lane to the farmhouse. East, west and south are supply trails. Night 5 pays for the farm once. Stay opens Day 6 on that same plot. A ward shields the keeper and the target for three nights. Once that coverage ends during the watch, the next night must be fought without it.

| Return to the farm | Hold the door |
| --- | --- |
| ![Daytime approach](door.jpg) | ![Night six siege](siege.jpg) |
| ![Victory choice](victory.jpg) | ![Ledger and trails](map.jpg) |

[Portrait siege](mobile.jpg) · [Day 9 wait](ward-waiting-mobile.jpg) · [Day 10 renewal](ward-offer.jpg)

The views come from the local release build in Chromium with a controlled frame clock. The game produced the saves through ordinary controls. The stress test uses separate constructed states. See the [reproduction steps](../../../README.md#mountain-watch-checks).

## Review decisions

| Pass | What could break | Result and decision |
| --- | --- | --- |
| P1 | The keeper reaches a decorative end to the road, loses the victory screen or escapes pursuit on the shoulder | Fit the final road to the doorway, retain a settled choice and steer through the opening. The approach ended 0.41 m from the threshold. |
| P2 | Continuous renewals erase the danger, or a second tab rewinds the campaign | Keep the 75-coin price. Require a completed exposed wave between wards in endless play. A stale outcome cannot replace a new plot. A second plot can settle without an old watch overwriting it. |
| P3 | Camera, lamps, labels and controls disagree about the defended object | Keep the heart before victory and identify Home after Stay. Inspect the map, gate crossings, dusk, desktop and portrait views. Walking grain cleared fully at rest. |
| P4 | Late waves or a saved chase stall the game | Keep the queue and lane correction. Recheck site variants, corrupt data, controls, previous save formats and the bulk session driver with the actual estate. |
| P5 | The clean package differs from the tested source | Rebuild, compare the site files and run the host and watch suites from packaged source. Keep the verified revision. |

Every review included the seeded 18-farm journey, a repeat defense, and an earned continuation through Night 11. The early results exposed the missing victory choice and stale saves. Later checks used the repaired sources. Repeated results describe the same scripted route and are counted once.

## Release audits

The three reviews below use the same fifteen questions. A1 follows the game promise, A2 checks reproducibility, and A3 checks what reached players. The [test results](results.json) include the shared replay summaries and an identity check for each run.

| Check | A1 · Intent | A2 · Rebuild | A3 · Delivery |
| --- | --- | --- | --- |
| 01 Authority | Restore the existing farm and keep the choice to leave | Check the accepted brief and constraints | Verify the published settings against the same goal |
| 02 Dependencies | Use the game's existing factory and kit graph | Verify pinned runtime and renderer hashes | Preserve vendor files, fonts, music and legal notices |
| 03 Nexus | Inspect the gate and watch outputs | Reproduce Sequence receipts | Match the served ward and wave terms |
| 04 Spine | Trace the original five-night goal | Compare recovered inputs with the planned review | Link source, run and retained evidence |
| 05 Game | Forage in daylight, retreat at dusk | Buy, fight, save and continue | Check the live title and replay both victory and defeat locally |
| 06 Repository | Compare against d694728 | Match local bytes to Git blobs | Compare the entire release tree including the workflow |
| 07 Campaign | Follow 18 farms, 19 wins, 95 nights | Restore all three plot slots | Recheck return, practice and one-time settlement |
| 08 Domains | Check world, actors, combat, transitions and effects | Recheck model signatures and migration | Keep the existing audio assets, with playback untested |
| 09 Plan | Gate access precedes enemy routing | Ward terms feed the Market and save logic | Player guidance reflects that contract |
| 10 Execution | Keep repairs inside the source that owns them | Inspect the build and tests | Use the existing push-triggered Pages process |
| 11 Integration | Trace all three lanes back to the door | Open saves on the actual game host | Inspect a populated siege and reopen the Market |
| 12 Quality | Compare day and night against the same threshold | Inspect reduced-detail framing and a narrow screen | Retain the visible daytime route and nighttime goal |
| 13 Reviews | Reopen the first two repaired cases | Match P3–P5 output with the earlier runs | Compare all five saved journey and watch summaries |
| 14 Delivery | Confirm the game commit and successful Pages jobs | Compare rebuilt site files with staged inputs | Open the public game and read the published brief |
| 15 Disposition | Preserve the existing campaign reward | Retain the identical replay | Release with the measurement limits below |

## Limits

The public check covered startup and the served brief. Gameplay, reloads, loss and renewal were exercised in sandbox builds. The late-wave tests used controlled states at Nights 6, 10 and 21. Only the growth formula and selected pursuit cases were exercised at Night 10,000. The checks do not establish long-term human balance or physical phone and desktop frame rates.

The sandbox used the game's pinned Nexus 0.0.7 runtime. The full external engine checkout and its independent domain harness were outside these tests. The hosted workflow built the whole repository. Sandbox source copies omitted the two original music tracks, whose Git identities were unchanged. Screen-size tests used Chromium software rendering. The screenshots are compressed copies of captured frames.
