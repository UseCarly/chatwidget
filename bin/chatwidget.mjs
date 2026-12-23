#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);

if (args[0] === "setup" && args.includes("--interactive")) {
  const res = spawnSync(process.execPath, [path.join(__dirname, "setup.mjs")], {
    stdio: "inherit",
    cwd: process.cwd(),
  });
  process.exit(res.status ?? 0);
}

const script = args[0] === "mcp" ? path.join(__dirname, "mcp.ts") : path.join(__dirname, "cli.ts");
const forward = args[0] === "mcp" ? args.slice(1) : args;
const tsxBin = path.join(root, "node_modules", ".bin", "tsx");

const res = spawnSync(tsxBin, [script, ...forward], {
  stdio: "inherit",
  cwd: process.cwd(),
});
process.exit(res.status ?? 0);
