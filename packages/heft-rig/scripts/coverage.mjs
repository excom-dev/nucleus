import { fileURLToPath } from "node:url";
import path from "node:path";
import { realpathSync } from "node:fs";
import vitestConfig, { runVitest } from "./vitest.mjs";

export default vitestConfig;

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
  runVitest({ extraArgs: ["--coverage"], argv: process.argv.slice(2) });
}

