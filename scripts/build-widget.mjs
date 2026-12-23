import * as esbuild from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const watch = process.argv.includes("--watch");

const options = {
  entryPoints: [path.join(root, "widget/src/index.ts")],
  bundle: true,
  minify: !watch,
  sourcemap: watch,
  format: "iife",
  target: ["es2020"],
  outfile: path.join(root, "public/widget.js"),
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log("[widget] watching widget/src...");
} else {
  await esbuild.build(options);
}
