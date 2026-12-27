# Zombie Orchard · valley campaign

[Play the current game](https://luminarylabs-publish.github.io/ZombieOrchard/) · [Plan](plan.md) · [Production reviews](reviews.md) · [Domain register](../../../docs/KIT_GRAPH.md) · [Forward spine](../spine.jsonl)

The first expedition begins with a movement prompt, a ripe apple and a golden refuge. Build, trade or recruit at your own pace. The first gate is marked on the map. Win five nights to claim the farm. Explore a different farm next, or return to a threatened trade route to defend it. Rescues, disease, frost, flooded ground, a cider press and salvage offer optional choices after the first night.

## Persistent decisions

| Choice | Effect on later expeditions |
|---|---|
| Rescue six specialists | Unlock forging and grafting, stronger walls, more healing, better prices and faster turrets. |
| Invest in five facilities | Gain planks, temper the axe, graft cultivars, connect trade routes and dispatch wardens. |
| Upgrade an occupied farm | Improve supplies and income. A watchpost prevents new outbreaks there. |
| Plant a cultivar | Change the chance of gold, every fourth harvest or the damage of a provisioned keeper. |
| Reclaim 18 farms | Return for winters with stronger waves, mutations and repeated defenses. |
| Lose a farm | Keep the rescue and salvage. An unfinished plot resumes with its original departure benefits. |
| Retry a seed | Practice the same farm without settling the same reward twice. |

## What was generated

The [recipe inventory](evidence/models-summary.json) covers 440 skinned actors, 740 farm designs and 320 field designs across the original 23 families. Ten additional modeled crossings bring the total to **1,510**. Each [catalog row](evidence/models.json) identifies the family, recipe number, geometry signature, mesh and triangle counts, and the checksum of the resulting attributes. Color is excluded from the geometry uniqueness check. The procedural source is the deliverable. The browser compiles a subset at a time.

The [gameplay checks](evidence/campaigns.json) cover 500 seeds, four strategies, three difficulties and 50,000 separately generated starts. A repeat in this test means an opening fingerprint repeated within the ten-entry history. Duplicate games across the entire player population remain possible. [Long-term progression](evidence/journey.json) uses real game actions, one saved valley, three plots and 19 expeditions. The fast matrix drives simulation rules directly. The journey exercises the Nexus host and save boundaries. The browser checks use real input and representative game saves to reach later content quickly.

## Qualification

The visual direction is a weathered, stylized orchard with physical materials and dynamic lighting. The checks establish software-rendered behavior and structural differences between designs. They do not certify hyperrealism, production readiness on specific GPUs, an exact playtime or human balance. The remaining external checks are a first-time player study, target-device frame pacing over a 20-minute peak siege and a sustained human playthrough of the late winters. Saves are local to one browser profile.

## In-game captures

These are sandbox Chromium captures from the integration reviews. They are compressed for the repository. The first harvest shows the corrected foreground canopy. The crossing uses a real second-day save on the lighter graphics setting.

![Title and the keeper in front of the barn](evidence/title.webp)

![First apple and golden refuge](evidence/harvest.webp)

![Rebuilt ford in the rain](evidence/bridge.webp)

[Audit scope and outcomes](audits.md) · [First harvest controls](evidence/opening.json) · [Complete browser route](evidence/P5-initial.json)
