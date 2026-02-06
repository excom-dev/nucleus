import { defineConfig } from "vitest/config";
import { createRigViteConfig } from "./vite-config.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";

const config = defineConfig({
  ...(await createRigViteConfig({
    mode: "test",
    root: process.cwd(),
    entry: undefined,
  })),
});

// Export config for when vitest loads this file
export default config;

export async function runVitest({ extraArgs = [], argv = process.argv.slice(2) } = {}) {
  const rigRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const binSuffix = process.platform === "win32" ? ".cmd" : "";
  const vitestPath = path.resolve(rigRoot, "node_modules/.bin/vitest" + binSuffix);
  await new Promise((resolve, reject) => {
    execFile(
      vitestPath,
      ["run", "--config", fileURLToPath(import.meta.url), ...extraArgs, ...argv],
      {
        stdio: "inherit",
      },
      (error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      },
    );
  });
}

async function isMain() {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    const [argRealPath, fileRealPath] = await Promise.all([
      realpath(resolvedArg),
      realpath(thisFile),
    ]);
    return argRealPath === fileRealPath;
  } catch {
    return false;
  }
}

if (await isMain()) {
  await runVitest();
}
