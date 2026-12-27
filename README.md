# Zombie Orchard

Keep the golden heart alive for five nights. Gather apples, sell baskets, hire pickers and fortify the farm before the fallen king finds the orchard.

[Play on GitHub Pages](https://luminarylabs-publish.github.io/ZombieOrchard/)

## First harvest

Choose a plot and difficulty. Walk toward the red fruit. Golden apples pay more, but each harvest attracts attention. Buy the axe or build a tower before calling dusk. A cider shed pays at dawn. During a siege, intercept attackers at the heart, move out of red rings and take the fight to the armored king. The run ends if the keeper or the heart falls.

| Action | Keyboard | Touch |
|---|---|---|
| Move and sprint | WASD or arrows, Shift | Stick and run button |
| Collect and attack | E and Space | Apple and sword |
| Drink cider | H | Heart |
| Build, trade, hire | B, M, R | Build, Market, Crew |
| Equip and learn | I, G | Gear, Guide |
| Start night | N | Call dusk |
| Pause or return | Escape | Pause or Back |

Automatic picking and swinging start enabled. Settings also include reduced motion, contrast, volume and lighter graphics. Three local plots save independently in this browser. Starting over on an occupied plot asks for confirmation. A completed run clears that plot.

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

[Production plan](.agent/production/plan.md) · [Kit graph and domain register](docs/KIT_GRAPH.md) · [Review log](.agent/production/reviews.md) · [Checks](.agent/production/evidence/)

## Credits

Original character, scenery and field producers live in src/art. Day and night are two original 32-second instrumental loops generated for this game. Game events drive the effects mix. NexusEngine and Three.js retain their MIT notices in src/vendor. Bungee, Lilita One and Nunito Sans retain their font licenses in src/fonts.

## Extended regression

Run `node tests/seasons.mjs` for 24 seeded sessions spanning Gentle, Standard and Blight. To include the last playable frame before victory and defeat in the browser check, use an empty scratch directory for ORCHARD_FIXTURES during both commands.

```sh
export ORCHARD_FIXTURES="$(mktemp -d)"
npm test
npm run build
python tests/browser.py
```

The harness uses saves reached through regular controls. It loads these into an isolated browser, advances the final ticks and presses Play again. Screenshots and draw counts describe the tested views. They cannot predict frame rate on a phone or desktop GPU.
