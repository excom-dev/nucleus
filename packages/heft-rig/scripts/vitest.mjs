import { defineConfig } from "vitest/config";
import { createRigViteConfig } from "./vite-config.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";

const config = defineConfig({
  ...createRigViteConfig({
    mode: "test",
    root: process.cwd(),
    entry: undefined,
  }),
});

// Export config for when vitest loads this file
export default config;

export function runVitest({ extraArgs = [], argv = process.argv.slice(2) } = {}) {
  const rigRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const binSuffix = process.platform === "win32" ? ".cmd" : "";
  const vitestPath = path.resolve(rigRoot, "node_modules/.bin/vitest" + binSuffix);
  execFileSync(
    vitestPath,
    ["run", "--config", fileURLToPath(import.meta.url), ...extraArgs, ...argv],
    {
      stdio: "inherit",
    },
  );
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    return realpathSync(resolvedArg) === realpathSync(thisFile);
  } catch {
    return false;
  }
})();

if (isMain) {
  runVitest();
}
