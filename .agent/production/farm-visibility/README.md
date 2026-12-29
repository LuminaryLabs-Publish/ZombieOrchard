# The farm is familiar at first light

[Play Zombie Orchard](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Check results and reproduction commands](checks.json) · [Production spine](../spine.jsonl)

The opening and the two paper maps now agree on the fence, loading yard and farmhouse. This is true before the first tick, on a skipped intro and when resuming earlier farms. The keeper can walk up to a gate without uncovering the neighboring land. Stepping through the gate adds permanent discovery to the current save.

## Same opening and seed

Top shows the previous release. Bottom shows the new handoff. Both are Old Orchard seed 9182, keeper 51, barn 5.

![The original restricted view above the familiar farm in the revised handoff.](opening.jpg)

## East gate

From left to right, the top row shows the same position before and after dusk. The lower row shows the open road after an outward trip and the orchard map before crossing.

![Sunlit gray mist, torch light after dusk, the previously explored road and the orchard map.](gate.jpg)

The [farm layout](../../../src/orchard/land.js) supplies the same rail positions to the builder and the survey. This matters because the outer rails cross the 36 m plot grid. The silhouette pass protects the roof and fence posts. The [opening recipe](../../../src/orchard/opening-shroud.nexus) sets the two bank widths, colors and night density. The sun, keeper's torch and defense beacon illuminate the mist. Darkness can reduce visibility without changing the stored survey.

The [gameplay test](../../../tests/farm-visibility.mjs) walks from the barn through the east gate and back, then saves, reloads and starts night. It checks the maps, pre-survey recovery, a retained distant discovery and a separate underground map. The [browser test](../../../tests/fog-browser.py) replays the earned positions in a disposable profile with a desktop-sized and a portrait viewport. These controlled Chromium checks use software rendering and leave device performance unverified.
