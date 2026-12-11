/* Optional publishing tool. The committed runtime works without a server-side build. */
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const esbuild = require(process.env.MIKKAUO_ESBUILD || "esbuild");
const root = fileURLToPath(new URL("../", import.meta.url));
await esbuild.build({
  absWorkingDir: root,
  entryPoints: ["assets/vendor/three/three.module.js"],
  outfile: "assets/vendor/three/three.fast.js",
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2022",
  legalComments: "eof",
});
const files = ["stage.js", "surfaces.js", "interior.js", "shop.js", "room.js"];
const factories = await Promise.all(
  files.map((path) => readFile(new URL("../" + path, import.meta.url), "utf8")),
);
await esbuild.build({
  absWorkingDir: root,
  stdin: { contents: 'import * as THREE from "three"; window.THREE = THREE;\n' + factories.join("\n") },
  outfile: "assets/js/tour-scene.js",
  bundle: false,
  format: "esm",
  minify: true,
  target: "es2022",
  legalComments: "eof",
});
console.log("Built local Three.js and scene runtime.");
