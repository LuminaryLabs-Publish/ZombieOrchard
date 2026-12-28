# Frontier • production record

[Play](https://luminarylabs-publish.github.io/ZombieOrchard/) · [How to build and test](../../../README.md) · [Machine results](checks.json) · [Original proposal](plan.jsonl) · [Decision history](../spine.jsonl)

From home, take the east cart track through the lanterns. The first red stake teaches clearing. A second path leads north to a mine. The ledger shows your land and the way home. Gather, build, descend or turn back before the siege. The five-night win and the choice to stay both remain available.

![East clearing and title, recipe and placement, survey and mine, first room and the earlier isolated gate](review.jpg)

## Production order

The comparison release is b0c90f5. Guide 150 preserves optional play and the campaign. Guide 200 records the decision chain. Guide 201 reopens downstream checks after changes. Guide 199 assigns cross-scene failures to integration. Guide 080 bounds tree retries at two. Guide 140 pairs runs against the same campaign. Guide 203 governs release review. The original plan remains a proposal and includes targets beyond the measurements below.

[Frontier](../../../src/orchard/frontier.js) registers 18 operations for the pinned Nexus 0.0.7 runtime. Each has a separate editable Sequence in the same directory. The host checks the recorded pipeline against the synchronous survey used during movement. Receipt reproduction runs under verification. Per-frame collision and rendering reuse the operation outputs.

| Scenes in order | Responsibility |
|---|---|
| frontier, watershed, trails, prospect, habitat | Assign a stable address, sample continuous heights, protect roads and entrances, then place trees with bounded retries. |
| interactions, clearing, placement, construction | Choose a target, track three clearings, screen footprints and commit one charge on completion. |
| boundary, claim, expedition, siege | Share each rail, award permanent title, bind a mine to the clock seed and let runners breach the enclosure. |
| frontier-ledger, surface, plot-state, stream, orchestration | Identify discoveries, dress ground, retain edits, cache nearby surveys and reject bad joins. |

## Five build and play passes

The isolated east test preceded the 3 × 3 and 5 × 5 neighborhoods. Seeds 9182 and 4021 exercised early work. The first plot test crosses the seam 100 times, clears three stumps, cancels a partial charge, pays nine wood, plants, rejects a path obstruction and resumes a real paid watch to mine, extract and defend through dawn. The expanded walk crossed 1,000 edges over 501 plots and returned to its start.

Each pass used an isolated source copy, rebuilt the distributable, compared the copied runtime, ran the host suite and replayed the valley and all 18 paid clock routes. The comparison includes 19 victories over 95 nights, three slots and restoration of all 18 farms.

| Pass | Gap and check |
|---|---|
| 1 | Added local survey and estimated home bearing. Tested 720 foothill projections across 18 sites. |
| 2 | Added tap completion and tested costs and returns. A case-sensitive browser check missed the uppercase ledger heading. The corrected test checks the rendered heading before continuing. |
| 3 | Blended soil near shared edges, improved rail previews and allowed gate conversion. Checked 800 gates and reviewed seven browser views on high quality. |
| 4 | Moved fenced-plot spawns outside, resolved shared title awards and compressed unedited visits. Tested a breach, interrupted write, retry, older slots and 162 reopened night encounters with no timeout. |
| 5 | Rebuilt and repeated compatibility, package, browser and generated-world checks. See the spine and checks for results. |

The 50,000 surveys cover 199,996 shared edges. Flat samples average 24.37 trees, the steepest group 3.63. The 6,000 simulation fixtures start outside the gate with earned equipment simulated. The full host journey separately checks reaching that gate. Defeat is a valid outcome. There were 4,742 extractions and 1,258 deaths, including deliberately unarmed runs.

## Boundaries and recovery

Only the local neighborhood renders. The survey cache holds 64 entries. Terrain is generated on demand with a finite coordinate and browser storage budget. Saved changes persist within the current run. The clock still accepts the old farmhouse location before the first mine discovery. Red combat warnings remain for attack timing. A gate is an open passage for the keeper. The ledger estimates travel without pathfinding.

Use the normal pause and save controls to retry after storage pressure. Keep the tab open until success. The pre-expansion slot snapshot is for manual recovery. Preserve current slots before restoring any snapshot. A release rollback should restore the baseline source in a new commit and keep newer saves separate. Do not alter the deployment workflow.

Browser checks used software rendering, earned save fixtures, controlled frame time, muted music and mouse, keyboard and touch input. The portrait viewport emulates a phone. No physical device frame-rate certification, audio listening review or independent human art approval is claimed. Runtime packaging in the sandbox omitted the two unchanged music recordings. The repository tree comparison protects them.


## Release audits

[Deployed code](https://github.com/LuminaryLabs-Publish/ZombieOrchard/commit/83ad6a00db7194bc8db93243c9a00145f1f196f4) · [Pages run](https://github.com/LuminaryLabs-Publish/ZombieOrchard/actions/runs/52393483625) · [Three audit records](audits.json)

Each reconstruction used an independently read Git tree and locally cached blobs matched by Git object ID. The two music files stayed on GitHub. The public site opened Play, Saves and Settings, including the new tap option. Gameplay evidence below comes from sandbox builds.

| Audit | Additional evidence |
|---|---|
| First use | A fresh 960-pixel desktop profile picked an apple automatically. A 390-pixel touch profile picked one manually. The foothill comparison matched pass one. |
| Compatibility | Repeated the camera suite and portrait construction and dungeon route. Restored older saves and rejected stale writes. |
| Return and failure | Reopened 162 encounters. Compared the release input digest, repeated the 95-night campaign and tested recovery from storage failure. |

The follow-up commit carries evidence only. The gameplay release remains the revision linked above.

## Later update • rolling fog of war

![Same place loaded without history and with the west road explored](fog.jpg)

The shroud Sequence adds the nineteenth Frontier operation. Each current-generation surface save uses 18 bit rows per explored plot. The renderer updates a 54 × 54 local mask when a new patch opens or the active plot changes. A depth-independent overlay darkens distant terrain and crowns. Fog noise uses world position and the existing motion clock. Reduced motion freezes the noise. The dungeon keeps its own map.

The upper capture shows a save without prior travel history. In the lower capture, the keeper has walked east from the farm. The western road and gate remain exposed. The unvisited east side is still dark.

This change reopens exploration, presentation, map and persistence checks after the original Frontier audits. The full host suite, 95-night comparison, 18 site forks, four-quadrant exploration and reload checks passed. An older save opened, cleared a stump, built a turret and entered a mine. The shroud added one surface draw call and two triangles at the east gate in the low graphics test. No change to underground draw count.
