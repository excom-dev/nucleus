import { defineConfig } from "vitest/config";
import { createRigViteConfig } from "./vite-config.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";

const config = defineConfig({
  ...(await createRigViteConfig({
    mode: "test",
    root: process.cwd(),
    entry: undefined,
  })),
});

// Export config for when vitest loads this file
export default config;

const WATCH_FLAGS = ["--watch", "-w"];

export async function runVitest({ extraArgs = [], argv = process.argv.slice(2) } = {}) {
  const watchMode = argv.some((arg) => WATCH_FLAGS.includes(arg));
  const vitestArgs = [
    ...(watchMode ? [] : ["run"]),
    "--config",
    fileURLToPath(import.meta.url),
    ...extraArgs,
    ...argv,
  ];
  const rigRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const binSuffix = process.platform === "win32" ? ".cmd" : "";
  const vitestPath = path.resolve(rigRoot, "node_modules/.bin/vitest" + binSuffix);
  await new Promise((resolve, reject) => {
    const child = spawn(vitestPath, vitestArgs, {
      stdio: "inherit",
    });

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`vitest exited with code ${code ?? "null"}${signal ? ` (signal: ${signal})` : ""}`));
    });
  });
}

function shouldRunVitest() {
  const argv1 = process.argv[1];
  if (!argv1) return false;

  const thisFile = fileURLToPath(import.meta.url);
  const resolvedArg = path.resolve(process.cwd(), argv1);
  let shouldRun = false;

  try {
    shouldRun = realpathSync(resolvedArg) === realpathSync(thisFile);
  } catch {
    shouldRun = resolvedArg === thisFile;
  }

  return shouldRun;
}

if (shouldRunVitest()) {
  await runVitest();
}
