import { defineConfig } from "vitest/config";
import { createRigViteConfig } from "./vite-config.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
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

// If this file is being executed directly (not imported), run vitest
// When vitest imports this file as a config, process.argv[1] won't match our file
// When node executes this file directly, process.argv[1] will be our file
const currentFileUrl = fileURLToPath(import.meta.url);
const executedScript = process.argv[1];

// Run vitest if we're being executed directly (not imported as a config)
if (executedScript) {
  try {
    // Resolve both paths to their real paths (handles symlinks)
    const realCurrent = realpathSync(currentFileUrl);
    const realExecuted = realpathSync(path.resolve(process.cwd(), executedScript));
    
    // If the real paths match, we're being executed directly
    if (realCurrent === realExecuted) {
    const rigRoot = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      ".."
    );
    const binSuffix = process.platform === "win32" ? ".cmd" : "";
    const vitestPath = path.resolve(
      rigRoot,
      "node_modules/.bin/vitest" + binSuffix
    );

    execFileSync(
      vitestPath,
      ["run", "--config", fileURLToPath(import.meta.url), ...process.argv.slice(2)],
      {
      stdio: "inherit",
    }
  );
    }
  } catch (e) {
    // If realpath fails (e.g., file doesn't exist), skip execution
    // This handles the case where we're being imported
  }
}
