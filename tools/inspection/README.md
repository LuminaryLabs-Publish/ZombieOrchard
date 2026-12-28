# Orchard model inspection

From the repository root, with Node, C++17, zlib and ImageMagick installed, run the following commands. Use a temporary path with no spaces.

```sh
D=$(mktemp -d)
g++ -std=c++17 -O3 tools/inspection/render.cpp -lz -o "$D/capture"
g++ -std=c++17 -O3 tools/inspection/sheet.cpp -lz -o "$D/sheet"
ORCHARD_CATALOG="$D/catalog.json" node tests/models.mjs
node tools/inspection/export.mjs "$D/views" "$D/capture"
node tools/inspection/export.mjs "$D/views" "$D/capture" '^grass$' 0 1 lean
node tools/inspection/reconcile.mjs "$D/catalog.json" "$D/views" "$D/receipts"
node tools/inspection/sheets.mjs "$D/views" "$D/sheets" "$D/sheet"
node tools/inspection/sheets.mjs "$D/views" "$D/sheets" "$D/sheet" '^grass$' lean
```

Each sheet runs in index order, two designs per row. Within each group the cameras are front, rear, left, right, top, underside and three-quarter. Side views of grass show a thin band because a single asset covers the entire field. Open the full-resolution files for individual blades. Each JSON file gives the model and view identities, projected coverage, camera direction, geometry stamp and file digests. A Nexus receipt checks the view contract on export. The separate reconciliation compares the independent catalogue, actual file bytes, image dimensions, camera roster and metadata. Compressed per-family receipts in the repository use the field order in coverage.json. The lean variants only reduce submitted grass triangles.

The orthographic pass uses flat lighting to expose silhouette and attachment faults. It cannot approve highlights, material response or movement. For the additional real-time checks open tools/workshop.html from a local HTTP server and run tests/workshop.py and tests/landscape.py. The latter needs journey saves as described in tests/journey.mjs. Full captures stay outside the web download.
