# Mountain Clock and the deep galleries

[Play Zombie Orchard](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Controls and reproduction](../../../README.md#wind-the-mountain-clock) · [Decisions](../spine.jsonl) · [Results](results.json) · [Browser](browser.json)

## Player decision

A five-night victory still pays the valley once. Stay at the farmhouse and decide how much to spend on ward coverage before investing 250 coins in a clock. A trip can earn permanent improvements for this watch, but defeat leaves the keeper hurt just before a siege. The player can always continue defending the farm without buying a clock.

The entrance follows the actual porch. The clock stops farm time and allows one entry for the day. A spring heals the keeper once. A fight locks the doors until the last enemy falls. A defeated king opens stairs to a different seam. Taking the stairs risks the whole haul. Extracting after a clear returns the keeper to the exact spot on the porch. Ward nights tick only when a siege ends, and the required night without protection still applies.

![Clock over the north porch, entrance, ledger and portrait combat](first.jpg)

## First acceptance

Old Orchard, seed 9182, Standard. A real five-night win led to Stay. A second earned route with the three covered nights complete reached Day 9 with 278 coins and a required exposed night. The clock cost 250 and left 28. The keeper cleared nine chambers in The Taproot and took 25 ore and one relic into the second floor. Extraction banked that haul. Three upgrades consumed 10 ore and the relic. The keeper faced the same 38 attackers that evening. On Day 10 a failed run returned the keeper with 25 health and forfeited the new cargo. The original valley payment and banked supplies survived. The first acceptance preceded the other 17 sites.

![Boss, stairs, second floor, forge and return to the siege and separate trap preview](return.jpg)

## Factory ownership

| Editable source | Contract and check |
|---|---|
| [Brief](../../../src/orchard/brief.json), [house](../../../src/orchard/farmhouse.nexus), [clock](../../../src/orchard/clock.nexus) | The existing watch supplies its porch and campaign boundary. Refuse an invalid entrance, repeated purchase or second entry. |
| [Dungeon](../../../src/orchard/dungeon.nexus) | Seed, site, day and depth choose a branching graph with reciprocal doors, a loop, a spring, a cache and a reachable boss. |
| [Chambers](../../../src/orchard/chambers.nexus) | Preserve the center crossing. Move a conflicting hazard to a free socket within the repair allowance. Fail without spending a day if assembly fails. |
| [Encounters](../../../src/orchard/encounters.nexus) | Place guards in open sockets, telegraph damage, award each clear once and lock the next floor behind the king. |
| [Rewards](../../../src/orchard/rewards.nexus) | Bank on extraction only. The same blade works on both sides of the door. Brace and rune affect the porch and bolt towers. |
| [Host](../../../src/game.js), [descent](../../../src/orchard/descent.js) | The 30 Hz simulation retains the paid run. Rebuild the floor on load, check the saved room and return coordinates, reject stale writes and keep an exposed night exposed. |

The [project runtime](../../../docs/KIT_GRAPH.md) uses the [pinned Nexus 0.0.7 branch](../../../src/vendor/versions.json). Sequences run on the existing engine. A synchronous transition uses the same pure operations if the next floor is still preparing. Recorded replay checks compare both products. Each generated room feeds collision, map, visuals and combat. The six starting themes repeat across the 18 farms with different seeds, then rotate with depth.

![Root, cistern, ossuary, forge, frost and crystal entry previews](themes.jpg)

## Five production reviews

Each review replays the original campaign and watch, the paid valley journey through 19 victories and 95 nights, and all 18 paid victory forks. Every fork walks to the porch, earns the price, loads a boss fight, extracts, purchases armor and survives the next night. The [review evidence](results.json) includes hashes of equivalent outputs across reviews. P4fix is a recheck inside P4.

| Review | Finding and response | Evidence |
|---|---|---|
| P1, first use | Corrected signed zero on entry and aligned reload sampling with the saved tick. Kept the optional purchase after Day 5. All 18 farms afforded it on Days 7–9 on these routes. | [Clock](../../../tests/clock.mjs), [valley forks](../../../tests/clock-valley.mjs) |
| P2, balance | Checked prices, damage at ranks 0–3, ward exclusion and failed assembly. Kept the choice to leave early. Blight players who push deeper face substantial risk. The controlled strategy extracted 97 times in 324 tries. | [Effects](../../../tests/clock-effects.mjs), [runs](../../../tests/depth-runs.mjs) |
| P3, presentation | Adjusted camera framing for portrait exits, compact map headings and reduced motion. Checked 18 chamber previews, 540 isolated map arrangements, 720 foothill projections, two quality settings and desktop, portrait and short landscape captures. | [Browser trace](browser.json), [reproduction](../../../tests/mountain-browser.py) |
| P4, recovery | Restricted the porch return record to coordinates, required numeric health and tightened bounds. Rejected 14 malformed saves and prevented duplicate extraction from a stale tab. Repeated the affected journey and 162 later-night cases with zero timeouts. | [Recovery](../../../tests/recovery.mjs), [crowds](../../../tests/watch-stress.mjs) |
| P5, clean build | Rebuilt in a new directory. Compared source with the packaged index and runtime, replayed npm test, repeated high and low browser runs and checked mobile ward renewal. Preserved the original workflow and pinned dependencies. | [Release suite](../../../tests/watch-release.mjs), [ward](../../../tests/ward-browser.py) |

## Coverage and limits

The [generator sweep](../../../tests/depths.mjs) checked 50,000 floors with 575,882 rooms and 50,000 reachable bosses. It recorded 274,964 local fixture relocations and 54 receipt replays. The 6,000 controlled simulations used post-victory starts across three difficulties and six strategies. There were 4,737 extractions, 1,263 defeats including 990 deliberate losses, and zero stalls. Players defended 4,908 following nights and lost 1,092. Repeating the sweep after the recovery change produced the same results.

The browser used Chromium 158 with software WebGL and music disabled. Earned saves place it at selected milestones. It performs real keyboard, pointer and touch actions and verifies reload, scene changes and return to combat. The separate fixed-step runs play full campaigns. Local validation excluded audio binaries. The remote tree comparison preserves them. No physical GPU frame rate, device battery test or human balance study is claimed.
