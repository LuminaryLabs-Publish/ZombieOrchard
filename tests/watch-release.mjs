// Replay the earned victory through the production host. Leave explicit fixtures
// for real browser tests, otherwise use a fresh temporary directory.
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const external = process.env.ORCHARD_FIXTURES;
const root = external || mkdtempSync(join(tmpdir(), "orchard-watch-"));
if (external) mkdirSync(root, { recursive: true });
process.env.ORCHARD_FIXTURES = root;
try {
  await import("./campaign.mjs");
  await import("./homestead-probe.mjs");
  await import("./watch.mjs");
  await import("./continuation.mjs");
  await import("./clock.mjs");
  await import("./clock-effects.mjs");
  await import("./frontier.mjs");
  await import("./roaming.mjs");
  await import("./claims.mjs");
  await import("./shroud.mjs");
  await import("./farm-visibility.mjs");
} finally {
  if (!external) rmSync(root, { recursive: true, force: true });
}
