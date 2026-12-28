# Zombie Orchard

Keep the golden heart alive for five nights. Gather apples, sell baskets, hire pickers and fortify the farm before the fallen king finds the orchard.

[Play on GitHub Pages](https://luminarylabs-publish.github.io/ZombieOrchard/)

## First harvest

Press Play. Continue resumes the latest save. Use Settings for difficulty and appearance. Walk toward the red fruit. Golden apples pay more, but each harvest attracts attention. Buy the axe or build a tower before calling dusk. A cider shed pays at dawn. During a siege, intercept attackers at the heart, move out of red rings and take the fight to the armored king. The run ends if the keeper or the heart falls.

| Action | Keyboard | Touch |
|---|---|---|
| Move and sprint | WASD or arrows, Shift | Stick and run button |
| Collect and attack | E and Space | Apple and sword |
| Take a nearby opportunity | F | Gold action |
| Drink cider | H | Heart |
| Orchard and valley maps | L | Ledger → Map |
| Build, trade, hire | B, M, R | Ledger → Farm, Market, Crew |
| Equip and learn | I, G | Ledger → Satchel, Guide |
| Start night | N | Call dusk |
| Pause or return | Escape | Pause or Back |

Automatic picking and swinging start enabled. Settings include separate toggles for grain while moving, zoom at rest, the minimap, reduced motion and contrast, plus sound and lighter graphics. Opening the ledger pauses the expedition. Three local plots save independently in this browser. Starting over on an occupied plot asks for confirmation. A completed run clears that plot.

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

For the additional checks use a clean sibling checkout named engine at [the pinned NexusEngine commit](https://github.com/LuminaryLabs-Dev/NexusEngine/tree/ca2a2584b3d173b245a11101ecf7abd0c8fd968b) or set NEXUS_DIR. Run `npm run check:domains` after building. For the browser checks, install Python Playwright and Chromium, then run `python tests/browser.py`. Set CHROMIUM for an existing executable. GAME_URL selects an alternate deployed base URL ending with a slash. The smoke test controls animation timing and uses a fresh browser context.

To rebuild the bundled providers, use the pinned checkout, esbuild 0.25.12 and three 0.179.1, then run `npm run vendor`. The engine's 0.0.7 branch retains 0.0.5 in package metadata. The commit and hashes in [versions.json](src/vendor/versions.json) identify the actual build.

[Living orchard release](.agent/production/living/) · [Production plan](.agent/production/living/plan.md) · [Kit graph and domain register](docs/KIT_GRAPH.md) · [Review log](.agent/production/living/reviews.md) · [Checks](.agent/production/valley/evidence/)

## Credits

Original character, scenery and field producers live in src/art. Day and night are two original 32-second instrumental loops generated for this game. Game events drive the effects mix. NexusEngine and Three.js retain their MIT notices in src/vendor. Bungee, Lilita One and Nunito Sans retain their font licenses in src/fonts.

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
