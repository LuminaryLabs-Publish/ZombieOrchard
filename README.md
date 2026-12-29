# Zombie Orchard

Keep the golden heart alive for five nights, then choose whether to stay and defend the mountain farmhouse. Gather apples, sell baskets, hire pickers and fortify the farm before the fallen king finds the orchard.

[Play on GitHub Pages](https://luminarylabs-publish.github.io/ZombieOrchard/)

## Orchard kit

[Open the authoring kit](.agent/zombie-orchard-kit/README.md) for the ten Nexus producers, plot replay, model workshop and release checks. Edit shared recipes there, then run `npm run kit -- author` followed by `npm run kit -- verify`. The build detects stale output.

## First Light

On a new farm the double doors open onto the actual planting. The keeper steps over the sill, tips the hat and looks down the lane. The camera rises to the normal play view. Press **Escape**, **Enter**, **Space** or **Skip intro** to take control. Walking toward the red apple works immediately. Turning away costs nothing.

The ten seconds use presentation time. No day time, pressure, rewards or inventory are spent. Continue reopens the saved position. Reduced motion bypasses the shot. After watching or skipping, use **Settings → Next farm → First Light on next new farm** to see it again on a fresh departure. Start a new plot only when you want a new run.

The [production record](.agent/production/first-light/) includes the [pilot](.agent/production/first-light/first-light.jpg), [portrait check](.agent/production/first-light/portrait.jpg), [material comparison](.agent/production/first-light/lighting.jpg) and [inspection index](.agent/production/first-light/coverage.json).

## First harvest

Press Play. Continue resumes the latest save. Use Settings for difficulty and appearance. Walk toward the red fruit. Golden apples pay more, but each harvest attracts attention. Buy the axe or build a tower before calling dusk. A cider shed pays at dawn. During a siege, intercept attackers at the heart, move out of red rings and take the fight to the armored king. The run ends if the keeper or the heart falls.

| Action | Keyboard | Touch |
|---|---|---|
| Move and sprint | WASD or arrows, Shift | Stick and run button |
| Collect and attack | E and Space | Apple and sword |
| Take a nearby opportunity | F | Gold action |
| Drink cider | H | Heart |
| Orchard and valley maps | L | Ledger → Map |
| Plans and crew | B, R | Work → Build or Crew |
| Market | M | Satchel → Market |
| Carry or stow the lantern | F at a gate or Q | Lantern action at a gate |
| Equip and learn | I, G | Satchel → Gear or Guide |
| Start night | N | Call dusk |
| Pause or return | Escape | Pause or Back |

Automatic picking and swinging start enabled. Settings include separate toggles for grain while moving, zoom at rest, the minimap, reduced motion and contrast, plus sound and lighter graphics. Opening the ledger pauses the expedition. Three local plots save independently in this browser. Starting over on an occupied plot asks for confirmation. If you close the game after reclaiming a farm, Continue brings you back to the victory choice. Starting a new orchard there or retrying the seed replaces that choice. A defeat frees the plot.

## Defend the farmhouse

Follow the north road through the lanterns to the farmhouse at the foot of the cliffs. During daylight, walk to the baskets beyond the east, south and west gates for wood, apples and scrap respectively. Each basket refills at dawn. The ledger map shows what is left. Beyond the fence at night, nearby attackers sprint after you and their melee hits deal double damage.

Select **Stay · Endless nights** after winning Night 5. The same farm, supplies, crew, tools and buildings carry into Day 6. The farmhouse door replaces the heart as your defense point. Enemies approach from three gates. On Standard, the first wave starts at 26 attackers before harvest pressure. The base count grows by four per night. The king returns on Night 10 and every fifth night thereafter. A maximum of 32 attackers fight at once, with reinforcements queued until the whole wave is spent. Losing the watch keeps the original valley payout.

Buy a **three-night ward** in the Market during the day for **75 coins**. It shields the keeper and the heart or farmhouse. Towers and other structures can still take damage. You must clear each wave. In endless play, survive one unprotected night after the ward expires before buying another. Coverage carries across victory and reloads, as does the wait to renew.

Older layouts retain their original five-night campaign. Start a new orchard to use the mountain trails on those plots. Practice runs do not offer the endless watch.

## The fog lifts as you walk

The entire fenced orchard, farmhouse and loading yard are familiar before the barn doors open. Beyond the fence, pale daylight mist catches the sunlight and fades into black over unknown ground. The bank rolls back as you explore. At dusk it darkens and your torch lights a smaller patch of the road. Previously explored land stays known through the night, on the map and after a reload. A warning can still point toward danger outside the camera.

Earlier Frontier saves keep their farms and claims. Their exploration history starts at the loaded position because older saves did not record the route. Use **Reduce motion** to stop fog animation. Underground rooms keep their own discovery map.

Pick up or stow the belt lantern at the east, west or south gate. It parts the bank more quickly. Your survey records exactly the same walked ground either way. A ward protects the farm independently. New saves follow surveyed clearings and paths to the mine. Existing saves keep the original placements.

## Beyond the gates

Walk east through the lanterns. Follow the cart track to East Hollow. Every plot is 36 × 36 world units. The valley continues in either direction, with denser woods in the lowlands and exposed slopes higher up. The cliff behind the house is still solid. Go around it.

* Hold **F** by each of three red stakes to clear blight. Each pile gives four wood. Take timber from a wild tree once per plot per day.
* Open **B** or Work → Build. Three fence runs and a gate cost nine wood. Use **R** to choose the side. Always leave a gate toward home. Hold **F** for each run. Adjacent plots share each edge.
* A flag goes up once the land is clear and enclosed. Runners can breach the rails at night. Your claim survives. Repair the missing run through Work.
* Choose a building or apple sapling. Walk with the preview, rotate with **R** and stop on clear ground. Hold **F** to finish or press **Esc** to cancel. Red means blocked. Touch controls include rotate and cancel. Settings → Play offers tap to finish. Moving or taking damage interrupts work.
* **L** shows the local survey. Look for a lit timber arch on the northern trail of East Hollow. Other mines depend on the valley seed and coordinates. The compass estimates a direct trip home. Leave extra time to get around fences.
* Returning to the same save restores your land. The game keeps a pre-expansion save under the slot's `.beforeFrontier` key when it first saves the frontier over an existing farm. If browser storage fills, keep the tab open, free space and retry Save from pause.

## Wind the Mountain Clock

Choose **Stay** after Night 5. Buy the **Mountain Clock** once for **250 coins** in the daytime Market. It stays on this plot for the rest of the watch. Approach a discovered mine entrance (the farmhouse clock also works until the first discovery) and press **F** or tap **Enter mountain**. You get one trip per day. The watch resumes with exactly the daylight and ward coverage you left. A ward cannot protect you below ground.

Walk through an open doorway to choose your route. Press **L** to read the map. Avoid glowing traps and step out of the king’s marked strike. Take a detour for ore or a healing spring. Clear the room to unlock its exits, then **X** or **Extract** banks your haul. Defeat the king to claim a relic and unlock **F** or **Deeper**. Taking the stairs risks everything carried from earlier floors. Falling returns you to your entry point with at most 25 health and costs the whole trip’s unbanked loot.

Spend your finds in the Market before dusk. Each upgrade has three ranks.

| Upgrade | Per rank | Effect |
|---|---|---|
| Hone the blade | 5 ore | +1 weapon damage on the farm and underground |
| Brace the porch | 5 ore | 10% less damage to the farmhouse |
| Etch tower bolts | 1 relic | +1 bolt tower damage |

## Rebuild the valley

From day two onward, follow the gold marker for a rescue, flooded ford, diseased tree, cider press, frost or ruined mill. Tasks cost supplies. The press gives free heals but draws runners. Cutting a diseased tree takes fewer resources than treating it and changes that night’s wave.

Choose **The valley** at the results screen, from pause or on the title after a completed expedition. The three plots share one valley on this browser. Opening a new farm snapshots the current improvements. Finishing five nights reclaims a farm. Defeat still returns salvage and rescued specialists. Retrying the same seed is practice, with no second payout.

* Use the map to revisit an outbreak or continue to the next of 18 farms. A trading post adds supplies. Watchposts protect against future outbreaks.
* Restore the sawmill, forge, nursery, caravan and bell tower. Rescue the smith to temper axes and the orchardist to graft Honeycrisp, Wintergold and Ember. Pick stock for your next run in Seeds.
* Later regions introduce mutations. Once the valley is restored, future winters bring new attacks on settled ground.

The 1,500 procedural 3D designs comprise 440 rigged characters, 740 scenery and construction models and 320 field models across 23 families. Ten additional stream crossings bring the total to 1,510. The editable [brief](src/orchard/brief.json) and [Sequence documents](src/orchard/) drive the [model factories](src/art/). Play builds the selected variants on demand. The full model audit generates each mesh twice and checks position signatures independently of material color.

## Farm and model editing

New expeditions use the fitted terrain and road generator. An existing save retains its original layout. The ledger reads the same lane, tree and crossing locations that the keeper uses. Try the [authoring bench](tools/workshop.md) locally to change a design and review the animation from multiple sides. The [capture instructions](tools/inspection/README.md) reproduce the full model review.

## Run and verify

Use Node 22 or newer and a browser with WebGL 2. Runtime dependencies are bundled. The static server also needs Python 3.

```sh
npm test
npm run build
npm run dev
```

Open [the local game](http://localhost:5173/). The existing Pages workflow tests the project and serves the contents of dist. The site needs no external CDN, account or backend. Use an HTTP server because the browser loads native modules and factory documents.

For the additional checks use a clean sibling checkout named engine at [the pinned NexusEngine commit](https://github.com/LuminaryLabs-Dev/NexusEngine/tree/c4820cd95900292ed1a704b8fbbc41e8580e0e51) or set NEXUS_DIR. Run `npm run check:domains` after building. For the browser checks, install Python Playwright and Chromium, then run `python tests/browser.py`. Set CHROMIUM for an existing executable. GAME_URL selects an alternate deployed base URL ending with a slash. The smoke test controls animation timing and uses a fresh browser context.

To rebuild the bundled providers, use the pinned checkout, esbuild 0.25.12 and three 0.179.1, then run `npm run vendor`. The engine's 0.0.9 branch retains 0.0.8 in package metadata. The commit and hashes in [versions.json](src/vendor/versions.json) identify the actual build.

[Living orchard release](.agent/production/living/) · [Production plan](.agent/production/living/plan.md) · [Kit graph and domain register](docs/KIT_GRAPH.md) · [Review log](.agent/production/living/reviews.md) · [Checks](.agent/production/valley/evidence/)

## Credits

Original character, scenery and field producers live in src/art. Day and night are two original 32-second instrumental loops generated for this game. Game events drive the effects mix. NexusEngine and Three.js retain their MIT notices in src/vendor. Bungee, Lilita One and Nunito Sans retain their font licenses in src/fonts.

## Mountain Watch checks

The [estate](src/orchard/estate.nexus) fits gates to the surveyed roads. The [watch](src/orchard/watch.nexus) compiles crowd limits, attack cadence and ward terms from the [brief](src/orchard/brief.json). The map, simulation and renderer use the resulting estate. The browser checks below run on a local build with an isolated profile and earned saves.

```sh
npm run build
export ORCHARD_FIXTURES="$(mktemp -d)"
node tests/watch-release.mjs
node tests/approaches.mjs
node tests/foothill.mjs
node tests/gates.mjs 50000 --all-sites
node tests/watch-stress.mjs
EVIDENCE="$ORCHARD_FIXTURES/house" python tests/homestead-browser.py
EVIDENCE="$ORCHARD_FIXTURES/ward" python tests/ward-browser.py
```

## Frontier checks

[Review records and browser captures](.agent/production/frontier/) cover the staged rollout. Run `npm test` for the paid campaign fixtures, crossing, construction, claims, breach, reload and recovery. Run `npm run check:frontier` for neighborhood tests, 50,000 surveys and 6,000 expeditions. For the browser route, set ORCHARD_FIXTURES to an empty directory, run `npm test`, then `npm run build`. Set EVIDENCE to another directory and CHROMIUM to a Playwright-compatible Chromium executable. Run `python tests/frontier-browser.py`. Set PORTRAIT=1 to exercise tap completion.

## Mountain Clock checks

[Five reviews, detailed test results and gameplay captures](.agent/production/mountain-clock/)

The six new Nexus 0.0.9 Sequences share the existing watch. [Farmhouse](src/orchard/farmhouse.nexus) supplies the entrance for [Clock](src/orchard/clock.nexus). [Dungeon](src/orchard/dungeon.nexus), [Chambers](src/orchard/chambers.nexus) and [Encounters](src/orchard/encounters.nexus) build connected floors from farm, seed, day and depth. [Rewards](src/orchard/rewards.nexus) prices the forge. Change terms in the [brief](src/orchard/brief.json). The simulation, map and renderer share one generated floor. Loading a save regenerates and checks its geometry.

Run from the repository root. The first two tests write earned saves to an isolated folder. The valley check forks each victory, earns the clock, descends, reloads, banks loot and defends the next night. The larger sweep uses controlled starts and includes intentional defeats.

```sh
npm run build
export ORCHARD_FIXTURES="$(mktemp -d)"
node tests/watch-release.mjs
node tests/journey.mjs
node tests/clock-valley.mjs
npm run check:depths
EVIDENCE="$ORCHARD_FIXTURES/mountain" QUALITY=high python tests/mountain-browser.py
```

The late-wave stress check uses controlled states on all 18 farms. The campaign and watch tests play through the victory handoff, the renewal gap and defeat. Pressure checks through Night 10,000 evaluate the wave formula only.

## Extended regression

Run `node tests/seasons.mjs` for 24 seeded sessions spanning Gentle, Standard and Blight. To include the last playable frame before victory and defeat in the browser check, use an empty scratch directory for ORCHARD_FIXTURES during both commands.

```sh
export ORCHARD_FIXTURES="$(mktemp -d)"
npm test
node tests/journey.mjs
npm run check:models
npm run check:campaigns
npm run build
python tests/browser.py
```

The harness uses saves reached through regular controls. It loads these into an isolated browser, advances the final ticks and presses Play again. Screenshots and draw counts describe the tested views. They cannot predict frame rate on a phone or desktop GPU.

For a test of the first pickup alone, build the site, set EVIDENCE to an empty output folder and run `python tests/opening.py`. For a late-game browser check after generating the journey fixtures, set FOCUS to rescue, ford, rot, press, frost or ruin before running `python tests/browser.py`. The local profile must be disposable. The test harness creates its own isolated browser.

[Valley production notes, counts and captures](.agent/production/valley/)

## Reproducing First Light

The browser passes `firstLight: true` to `createOrchardGame`. Older headless tests keep their original departure to compare historic saves. For the new departure, use `ORCHARD_INTRO=1` with the journey driver. The session layer in [game.js](src/game.js) owns time and saves. [The Sequence adapter](src/orchard/first-light.js) runs the twenty separate .nexus recipes. [The workshop](src/art/workshop.js) owns meshes and material bindings. Rendering code cannot grant a pickup, spend wood or complete work.

Run these from the repository root with Node 24. Use an empty temporary directory for each set of saves.

```sh
npm run build
npm test
npm run check:light
node tests/light-evidence.mjs
npm run check:frontier
export ORCHARD_FIXTURES="$(mktemp -d)"
ORCHARD_INTRO=1 node tests/journey.mjs
node tests/clock-valley.mjs
```

For browser QA install Python Playwright and set CHROMIUM to a WebGL2 Chromium executable. Run the existing build first. Use separate output directories so the first sample is retained.

```sh
export EVIDENCE="$(mktemp -d)"
MODE=wide SEED=9182 python tests/first-light-browser.py
MODE=touch SEED=4021 python tests/first-light-browser.py
MODE=skip SEED=4021 python tests/first-light-browser.py
MODE=reduced SEED=32660 python tests/first-light-browser.py
python tests/light-lab.py
SAMPLES=120 python tests/pacing.py
```

Use HARDWARE=1 for a native GPU timing run. A software renderer is useful for correctness checks. Real desktop and phone frame delivery requires separate measurements. Inspection hashes describe the rendered geometry. Lighting, cloth and movement need the additional browser checks above.

## Measuring frame delivery

[Play with the frame meter](https://luminarylabs-publish.github.io/ZombieOrchard/?fps=1) on the device you want to check. The regular URL does no timing queries. The optional meter counts frames up to a completed WebGL fence every two seconds. It shows the current scene, completed frame rate, target, and the 95th percentile interval between draws. An interval includes stalls. Fences measure completed GPU work, which may precede display presentation. Opening, play, dungeon, pause and resize boundaries clear the sampling window. No timing data leaves the device.

Detailed and Light both use the device target from [the release recipe](src/orchard/realism-release.nexus). Small coarse-pointer displays use 30 FPS, other displays use 60. First Light keeps its authored pixel ratio. During play, sustained slow frames can reduce excess pixel density before scaling back up. Screen bounds limit ground, grass and fog triangles. Shadow casters retain a separate margin. Nearby trail grids are prepared in a module worker with the same immediate path for cold loads and unsupported browsers.

Run from the repository root after building. The browser tests use disposable profiles with music off. Set CHROMIUM if Playwright needs a custom executable.

```sh
npm run build
node tests/render-budget.mjs
python tests/terrain-worker.py
export EVIDENCE="$(mktemp -d)"
MODE=touch SEED=4021 FRAME_METER=1 python tests/first-light-browser.py
HARDWARE=1 PROFILES=desktop SAMPLES=240 WIDTH=1920 HEIGHT=1080 python tests/frame-budget.py
```

For matched comparisons use an independent EVIDENCE directory for each run and set DIST to each build. The three profiles are desktop, phone and light. Both narrow layouts are emulations. Check the GPU reported in budget.json before interpreting the rates. Each raw row records interval in ms, rendered frame delta, calls, main-pass triangles and pixel ratio. FPS includes the final drain of queued graphics work. The p50, p95, p99 and over-50-ms counts describe callback intervals. Compare the saved positions and resolutions as well as the rates because adaptive scaling and real-time movement can diverge. Fixed-step opening and fog captures verify appearance and controls only.
