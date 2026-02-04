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

// Use --passWithNoTests to exit with code 0 when no test files are found
const args = process.argv.slice(2);
if (!args.includes("--passWithNoTests") && !args.includes("--passWithNoTests=false")) {
  args.push("--passWithNoTests");
}

execFileSync(vitestPath, args, { stdio: "inherit" });

