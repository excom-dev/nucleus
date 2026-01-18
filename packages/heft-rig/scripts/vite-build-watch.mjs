import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rigRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const configFile = path.resolve(
  rigRoot,
  "profiles/default/config/vite.config.ts"
);
const binSuffix = process.platform === "win32" ? ".cmd" : "";
const vitePath = path.resolve(rigRoot, "node_modules/.bin/vite" + binSuffix);

execFileSync(vitePath, ["build", "--watch", "--config", configFile], {
  stdio: "inherit",
  cwd: process.cwd(),
});

