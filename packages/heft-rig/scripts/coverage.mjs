import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rigRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const binSuffix = process.platform === "win32" ? ".cmd" : "";
const vitestPath = path.resolve(
  rigRoot,
  "node_modules/.bin/vitest" + binSuffix
);

execFileSync(vitestPath, ["run", "--coverage", ...process.argv.slice(2)], {
  stdio: "inherit",
});

