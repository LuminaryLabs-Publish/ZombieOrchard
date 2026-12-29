import { build, version } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { createHash } from "node:crypto";
const src = path.resolve(process.env.NEXUS_DIR || "../engine");
const git = (...args) =>
  execFileSync("git", ["-C", src, ...args], { encoding: "utf8" }).trim();
const commit = git("rev-parse", "HEAD");
if (
  commit !== "c4820cd95900292ed1a704b8fbbc41e8580e0e51" ||
  git("status", "--porcelain")
)
  throw Error("Require clean pinned NexusEngine 0.0.9 source");
const pkg = JSON.parse(readFileSync(src + "/package.json"));
const three = path.resolve(
  path.dirname(import.meta.resolve("three").slice(7)),
  "..",
);
const tv = JSON.parse(readFileSync(three + "/package.json")).version;
if (tv !== "0.179.1" || version !== "0.25.12")
  throw Error("Pin Three.js 0.179.1 and esbuild 0.25.12");
const out = "src/vendor/";
const result = {
  commit,
  branch: "0.0.9",
  packageVersion: pkg.version,
  three: tv,
  esbuild: version,
  files: {},
};
for (const [name, file] of [
  ["nexus", "tools/nexus-entry.mjs"],
  ["three", three + "/build/three.module.js"],
]) {
  const outfile = out + name + ".js";
  const r = await build({
    entryPoints: [file],
    metafile: true,
    bundle: true,
    external: ["node:*"],
    minify: true,
    format: "esm",
    target: "es2022",
    keepNames: name === "nexus",
    outfile,
    plugins: [
      {
        name: "resolve-nexus",
        setup(b) {
          b.onResolve({ filter: /^nexusengine(\/|$)/ }, (a) => ({
            path: path.resolve(
              src,
              pkg.exports[a.path.replace(/^nexusengine/, ".")],
            ),
          }));
        },
      },
    ],
  });
  result.files[name] = {
    modules: Object.keys(r.metafile.inputs).length,
    sha256: createHash("sha256").update(readFileSync(outfile)).digest("hex"),
  };
}
copyFileSync(src + "/LICENSE", out + "NexusEngine-LICENSE.txt");
copyFileSync(three + "/LICENSE", out + "Three-LICENSE.txt");
writeFileSync(out + "versions.json", JSON.stringify(result, null, 2) + "\n");
